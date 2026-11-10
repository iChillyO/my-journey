-- ====================================================================
-- My Journey — Migration: Referrals Foundation (Server-Side)
-- Version: 20261110120000
-- Description: Creates referral_codes and referrals tables with Row Level
--              Security, no content columns, and atomic rate limit helpers.
-- ====================================================================

-- 1. Referral Codes (Short 8-character unique code per user)
CREATE TABLE IF NOT EXISTS public.referral_codes (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    code TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_referral_code_format CHECK (code ~ '^[A-Z0-9]{8}$')
);

-- Index for fast lookup by code
CREATE UNIQUE INDEX IF NOT EXISTS idx_referral_codes_code ON public.referral_codes (code);

-- Enable RLS
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read only their own code
DROP POLICY IF EXISTS "Users can read own referral code" ON public.referral_codes;
CREATE POLICY "Users can read own referral code"
    ON public.referral_codes
    FOR SELECT
    USING (auth.uid() = user_id);

-- Modification is strictly service-role only (Edge Function writes)
REVOKE ALL ON TABLE public.referral_codes FROM anon, authenticated;
GRANT SELECT ON TABLE public.referral_codes TO authenticated;
GRANT ALL ON TABLE public.referral_codes TO service_role;


-- 2. Referrals (Relationship tracking: referrer -> referred new user)
CREATE TABLE IF NOT EXISTS public.referrals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referrer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    referred_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'rewarded')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    rewarded_at TIMESTAMPTZ,
    CONSTRAINT chk_no_self_referral CHECK (referrer_id <> referred_id)
);

-- Indexes for lookups
CREATE INDEX IF NOT EXISTS idx_referrals_referrer_id ON public.referrals (referrer_id);
CREATE INDEX IF NOT EXISTS idx_referrals_referred_id ON public.referrals (referred_id);
CREATE INDEX IF NOT EXISTS idx_referrals_status ON public.referrals (status);

-- Enable RLS
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read only the referrals where they are referrer_id
DROP POLICY IF EXISTS "Referrers can read own referrals" ON public.referrals;
CREATE POLICY "Referrers can read own referrals"
    ON public.referrals
    FOR SELECT
    USING (auth.uid() = referrer_id);

-- Modification is strictly service-role only (Edge Function writes)
REVOKE ALL ON TABLE public.referrals FROM anon, authenticated;
GRANT SELECT ON TABLE public.referrals TO authenticated;
GRANT ALL ON TABLE public.referrals TO service_role;


-- 3. Rate Limit Table for Referral Claims
CREATE TABLE IF NOT EXISTS public.referral_claim_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_claim_attempts_user_created
    ON public.referral_claim_attempts (user_id, created_at DESC);

ALTER TABLE public.referral_claim_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.referral_claim_attempts FROM anon, authenticated;
GRANT ALL ON TABLE public.referral_claim_attempts TO service_role;


-- 4. Atomic Rate Limit Check Function
CREATE OR REPLACE FUNCTION public.check_referral_claim_rate_limit(
    p_user_id UUID,
    p_limit INT DEFAULT 5,
    p_window_minutes INT DEFAULT 15
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_now TIMESTAMPTZ := clock_timestamp();
    v_window TIMESTAMPTZ := v_now - (p_window_minutes || ' minutes')::interval;
    v_count INT;
    v_oldest TIMESTAMPTZ;
    v_retry_after INT := 0;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtext('referral_claim_' || p_user_id::text));

    DELETE FROM public.referral_claim_attempts
    WHERE created_at < v_now - interval '24 hours';

    SELECT count(*), min(created_at)
    INTO v_count, v_oldest
    FROM public.referral_claim_attempts
    WHERE user_id = p_user_id
      AND created_at >= v_window;

    IF v_count >= p_limit THEN
        v_retry_after := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_oldest + (p_window_minutes || ' minutes')::interval - v_now)))::INT);
        RETURN jsonb_build_object(
            'allowed', false,
            'retry_after_seconds', v_retry_after,
            'limit', p_limit
        );
    END IF;

    INSERT INTO public.referral_claim_attempts (user_id, created_at)
    VALUES (p_user_id, v_now);

    RETURN jsonb_build_object(
        'allowed', true,
        'retry_after_seconds', 0,
        'remaining', p_limit - (v_count + 1)
    );
END;
$$;
