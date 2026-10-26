-- ====================================================================
-- My Journey — Migration: Entitlements, AI Quotas & Billing Foundation
-- Version: 20261026000001
-- Description: Creates authoritative user_entitlements, ai_usage_periods,
--              ai_usage_ledger, user_ai_settings, and billing_purchases tables
--              with Row Level Security and atomic credit reservation functions.
-- ====================================================================

-- 1. User Entitlements (Authoritative Plan State)
CREATE TABLE IF NOT EXISTS public.user_entitlements (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'plus')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'grace_period', 'on_hold', 'paused', 'cancelled', 'expired')),
    product_id TEXT,
    base_plan_id TEXT,
    store TEXT DEFAULT 'web' CHECK (store IN ('google_play', 'web', 'promotional', 'manual')),
    starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for entitlement lookups
CREATE INDEX IF NOT EXISTS idx_user_entitlements_plan ON public.user_entitlements (plan, status);

-- Enable RLS
ALTER TABLE public.user_entitlements ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own entitlement
DROP POLICY IF EXISTS "Users can read own entitlement" ON public.user_entitlements;
CREATE POLICY "Users can read own entitlement"
    ON public.user_entitlements
    FOR SELECT
    USING (auth.uid() = user_id);

-- Policy: Modification is strictly service-role only (client cannot self-grant Plus)
-- (No INSERT/UPDATE/DELETE policies for authenticated/anon roles)


-- 2. AI Usage Periods (Monthly UTC Quota Tracking)
CREATE TABLE IF NOT EXISTS public.ai_usage_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    period_start TIMESTAMPTZ NOT NULL,
    period_end TIMESTAMPTZ NOT NULL,
    allocated_credits INT NOT NULL DEFAULT 5 CHECK (allocated_credits >= 0),
    used_credits INT NOT NULL DEFAULT 0 CHECK (used_credits >= 0),
    reserved_credits INT NOT NULL DEFAULT 0 CHECK (reserved_credits >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_user_period UNIQUE (user_id, period_start)
);

-- Indexes for period lookups
CREATE INDEX IF NOT EXISTS idx_ai_usage_periods_user_dates ON public.ai_usage_periods (user_id, period_start, period_end);

-- Enable RLS
ALTER TABLE public.ai_usage_periods ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own period quota status
DROP POLICY IF EXISTS "Users can read own AI usage periods" ON public.ai_usage_periods;
CREATE POLICY "Users can read own AI usage periods"
    ON public.ai_usage_periods
    FOR SELECT
    USING (auth.uid() = user_id);

-- Modification is service-role only


-- 3. AI Usage Ledger (Audit Trail of AI Operations - Content Free)
CREATE TABLE IF NOT EXISTS public.ai_usage_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    request_id TEXT NOT NULL,
    idempotency_key TEXT,
    operation TEXT NOT NULL CHECK (operation IN ('grammar', 'refine', 'summarize', 'expand', 'organize_dump', 'goal_plan', 'insights')),
    model TEXT NOT NULL,
    prompt_tokens INT NOT NULL DEFAULT 0,
    completion_tokens INT NOT NULL DEFAULT 0,
    total_tokens INT NOT NULL DEFAULT 0,
    credits_deducted INT NOT NULL DEFAULT 0,
    estimated_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0.000000,
    latency_ms INT,
    status TEXT NOT NULL CHECK (status IN ('reserved', 'success', 'failed', 'refunded')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for ledger querying & idempotency
CREATE INDEX IF NOT EXISTS idx_ai_usage_ledger_user_time ON public.ai_usage_ledger (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_usage_ledger_request ON public.ai_usage_ledger (request_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_ledger_idempotency ON public.ai_usage_ledger (idempotency_key);

-- Enable RLS
ALTER TABLE public.ai_usage_ledger ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own ledger entries
DROP POLICY IF EXISTS "Users can read own AI usage ledger" ON public.ai_usage_ledger;
CREATE POLICY "Users can read own AI usage ledger"
    ON public.ai_usage_ledger
    FOR SELECT
    USING (auth.uid() = user_id);

-- Modification is service-role only


-- 4. User AI Settings (Privacy Consent and Writing Preferences)
CREATE TABLE IF NOT EXISTS public.user_ai_settings (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    cloud_consent_granted BOOLEAN NOT NULL DEFAULT false,
    consent_version TEXT NOT NULL DEFAULT '1.0',
    consent_timestamp TIMESTAMPTZ,
    writing_style_prefs JSONB NOT NULL DEFAULT '{"wordingMode":"clearer","preserveStyle":true,"confirmApply":false}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_ai_settings ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read and update their own AI settings
DROP POLICY IF EXISTS "Users can manage own AI settings" ON public.user_ai_settings;
CREATE POLICY "Users can manage own AI settings"
    ON public.user_ai_settings
    FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);


-- 5. Billing Purchases (Verified In-App Purchases & Lifecycle Records)
CREATE TABLE IF NOT EXISTS public.billing_purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    store TEXT NOT NULL CHECK (store IN ('google_play', 'web', 'promotional')),
    purchase_token_hash TEXT NOT NULL,
    order_id TEXT,
    product_id TEXT NOT NULL,
    base_plan_id TEXT,
    purchase_state TEXT NOT NULL,
    payload_json JSONB,
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for purchase verification
CREATE INDEX IF NOT EXISTS idx_billing_purchases_user ON public.billing_purchases (user_id);
CREATE INDEX IF NOT EXISTS idx_billing_purchases_token_hash ON public.billing_purchases (purchase_token_hash);

-- Enable RLS (Service role only for sensitive billing tokens)
ALTER TABLE public.billing_purchases ENABLE ROW LEVEL SECURITY;


-- ====================================================================
-- Stored Procedures: Quota Management & Atomic Reservations
-- ====================================================================

-- Function: Get or Initialize Current UTC Calendar Month Period
CREATE OR REPLACE FUNCTION public.get_or_create_current_period(p_user_id UUID)
RETURNS public.ai_usage_periods
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_start TIMESTAMPTZ;
    v_end TIMESTAMPTZ;
    v_plan TEXT := 'free';
    v_status TEXT := 'active';
    v_alloc INT := 5;
    v_period public.ai_usage_periods;
BEGIN
    -- Determine current UTC calendar month boundaries
    v_start := date_trunc('month', timezone('UTC', now()));
    v_end := v_start + interval '1 month';

    -- Look up current plan entitlement
    SELECT plan, status INTO v_plan, v_status
    FROM public.user_entitlements
    WHERE user_id = p_user_id;

    IF v_plan = 'plus' AND v_status = 'active' THEN
        v_alloc := 100;
    ELSE
        v_alloc := 5;
    END IF;

    -- Upsert the period
    INSERT INTO public.ai_usage_periods (user_id, period_start, period_end, allocated_credits, used_credits, reserved_credits)
    VALUES (p_user_id, v_start, v_end, v_alloc, 0, 0)
    ON CONFLICT (user_id, period_start)
    DO UPDATE SET
        allocated_credits = CASE 
            WHEN v_plan = 'plus' AND v_status = 'active' THEN GREATEST(public.ai_usage_periods.allocated_credits, 100)
            ELSE public.ai_usage_periods.allocated_credits
        END,
        updated_at = now()
    RETURNING * INTO v_period;

    RETURN v_period;
END;
$$;


-- Function: Atomic Credit Reservation
CREATE OR REPLACE FUNCTION public.reserve_ai_credits(
    p_user_id UUID,
    p_credits INT,
    p_request_id TEXT,
    p_operation TEXT,
    p_model TEXT,
    p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_period public.ai_usage_periods;
    v_available INT;
    v_existing_ledger public.ai_usage_ledger;
BEGIN
    -- 1. Idempotency check: if key already used, return existing reservation
    IF p_idempotency_key IS NOT NULL THEN
        SELECT * INTO v_existing_ledger
        FROM public.ai_usage_ledger
        WHERE user_id = p_user_id AND idempotency_key = p_idempotency_key;

        IF FOUND THEN
            RETURN jsonb_build_object(
                'success', true,
                'idempotent', true,
                'request_id', v_existing_ledger.request_id,
                'status', v_existing_ledger.status,
                'credits_deducted', v_existing_ledger.credits_deducted
            );
        END IF;
    END IF;

    -- 2. Obtain / lock the user's current period row
    PERFORM public.get_or_create_current_period(p_user_id);

    SELECT * INTO v_period
    FROM public.ai_usage_periods
    WHERE user_id = p_user_id
      AND period_start = date_trunc('month', timezone('UTC', now()))
    FOR UPDATE;

    v_available := v_period.allocated_credits - (v_period.used_credits + v_period.reserved_credits);

    -- 3. Check quota sufficiency
    IF v_available < p_credits THEN
        RETURN jsonb_build_object(
            'success', false,
            'reason', 'quota_exceeded',
            'available_credits', GREATEST(v_available, 0),
            'required_credits', p_credits,
            'period_end', v_period.period_end
        );
    END IF;

    -- 4. Atomically reserve credits
    UPDATE public.ai_usage_periods
    SET reserved_credits = reserved_credits + p_credits,
        updated_at = now()
    WHERE id = v_period.id;

    -- 5. Record reservation in ledger
    INSERT INTO public.ai_usage_ledger (
        user_id,
        request_id,
        idempotency_key,
        operation,
        model,
        credits_deducted,
        status
    ) VALUES (
        p_user_id,
        p_request_id,
        p_idempotency_key,
        p_operation,
        p_model,
        p_credits,
        'reserved'
    );

    RETURN jsonb_build_object(
        'success', true,
        'idempotent', false,
        'request_id', p_request_id,
        'reserved_credits', p_credits,
        'available_credits', v_available - p_credits,
        'period_end', v_period.period_end
    );
END;
$$;


-- Function: Finalize Credit Reservation (Succeed or Refund on Failure)
CREATE OR REPLACE FUNCTION public.finalize_ai_credits(
    p_user_id UUID,
    p_request_id TEXT,
    p_success BOOLEAN,
    p_prompt_tokens INT DEFAULT 0,
    p_completion_tokens INT DEFAULT 0,
    p_latency_ms INT DEFAULT NULL,
    p_estimated_cost_usd NUMERIC DEFAULT 0.000000
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_ledger public.ai_usage_ledger;
    v_period public.ai_usage_periods;
    v_credits INT;
BEGIN
    -- 1. Locate the ledger record
    SELECT * INTO v_ledger
    FROM public.ai_usage_ledger
    WHERE user_id = p_user_id AND request_id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'reason', 'request_not_found');
    END IF;

    IF v_ledger.status != 'reserved' THEN
        RETURN jsonb_build_object('success', true, 'status', v_ledger.status, 'already_finalized', true);
    END IF;

    v_credits := v_ledger.credits_deducted;

    -- 2. Lock current period
    SELECT * INTO v_period
    FROM public.ai_usage_periods
    WHERE user_id = p_user_id
      AND period_start = date_trunc('month', timezone('UTC', now()))
    FOR UPDATE;

    -- 3. Adjust balances based on outcome
    IF p_success THEN
        UPDATE public.ai_usage_periods
        SET reserved_credits = GREATEST(reserved_credits - v_credits, 0),
            used_credits = used_credits + v_credits,
            updated_at = now()
        WHERE id = v_period.id;

        UPDATE public.ai_usage_ledger
        SET status = 'success',
            prompt_tokens = p_prompt_tokens,
            completion_tokens = p_completion_tokens,
            total_tokens = p_prompt_tokens + p_completion_tokens,
            latency_ms = p_latency_ms,
            estimated_cost_usd = p_estimated_cost_usd
        WHERE id = v_ledger.id;
    ELSE
        -- Provider failure: refund reserved credits safely
        UPDATE public.ai_usage_periods
        SET reserved_credits = GREATEST(reserved_credits - v_credits, 0),
            updated_at = now()
        WHERE id = v_period.id;

        UPDATE public.ai_usage_ledger
        SET status = 'refunded',
            latency_ms = p_latency_ms
        WHERE id = v_ledger.id;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'final_status', CASE WHEN p_success THEN 'success' ELSE 'refunded' END,
        'credits_deducted', CASE WHEN p_success THEN v_credits ELSE 0 END,
        'available_credits', v_period.allocated_credits - (v_period.used_credits + CASE WHEN p_success THEN v_credits ELSE 0 END)
    );
END;
$$;


-- ====================================================================
-- Trigger: Automatic Entitlement Initialization for New Auth Users
-- ====================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user_entitlement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Initialize Free plan entitlement
    INSERT INTO public.user_entitlements (user_id, plan, status, store)
    VALUES (NEW.id, 'free', 'active', 'web')
    ON CONFLICT (user_id) DO NOTHING;

    -- Initialize AI settings with consent pending
    INSERT INTO public.user_ai_settings (user_id, cloud_consent_granted, consent_version)
    VALUES (NEW.id, false, '1.0')
    ON CONFLICT (user_id) DO NOTHING;

    -- Initialize current month's usage period (5 credits)
    PERFORM public.get_or_create_current_period(NEW.id);

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_entitlements ON auth.users;
CREATE TRIGGER on_auth_user_created_entitlements
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_entitlement();
