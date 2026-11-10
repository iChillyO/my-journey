// ====================================================================
// My Journey — Referrals Core Service (Shared Module)
// Runtime: Deno & Node.js Compatible ESM
// Purpose: Implements business logic for referral codes, claims,
//          eligibility checks, and server-side Plus entitlements.
// ====================================================================

export const MAX_REFERRAL_DAYS = 180;
export const DAYS_PER_REWARD = 30;
export const MAX_REWARDS_PER_USER = 6; // 180 / 30
export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
export const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
export const CODE_LENGTH = 8;
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/**
 * Generate an unambiguous 8-character random referral code.
 * Excludes easily confused characters: 0, O, 1, I.
 */
export function generateReferralCode() {
  let result = "";
  const randomBytes = new Uint8Array(CODE_LENGTH);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(randomBytes);
  } else {
    // Node.js fallback if crypto.getRandomValues not globally available
    const nodeCrypto = require("crypto");
    const bytes = nodeCrypto.randomBytes(CODE_LENGTH);
    for (let i = 0; i < CODE_LENGTH; i++) randomBytes[i] = bytes[i];
  }
  for (let i = 0; i < CODE_LENGTH; i++) {
    result += CODE_ALPHABET[randomBytes[i] % CODE_ALPHABET.length];
  }
  return result;
}

/**
 * Validate format of a referral code (8 uppercase alphanumeric chars).
 */
export function isValidReferralCodeFormat(code) {
  return typeof code === "string" && /^[A-Z0-9]{8}$/.test(code.trim().toUpperCase());
}

/**
 * Retrieve or create a referral code for the signed-in user.
 */
export async function processGetCode({ supabaseAdmin, userId, now = new Date() }) {
  if (!userId) {
    return { ok: false, status: 401, error: "unauthorized", message: "Authentication required" };
  }

  // 1. Check for existing code
  const { data: existing, error: selectErr } = await supabaseAdmin
    .from("referral_codes")
    .select("code, created_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (selectErr) {
    return { ok: false, status: 500, error: "database_error", message: "Failed to query referral code" };
  }

  if (existing && existing.code) {
    return { ok: true, status: 200, data: { code: existing.code } };
  }

  // 2. Generate and insert a new code with retry on collision
  let code = "";
  let inserted = false;
  let attempts = 0;

  while (!inserted && attempts < 5) {
    attempts++;
    code = generateReferralCode();
    const { error: insertErr } = await supabaseAdmin
      .from("referral_codes")
      .insert({
        user_id: userId,
        code: code,
        created_at: now.toISOString(),
      });

    if (!insertErr) {
      inserted = true;
    } else if (insertErr.code !== "23505") {
      return { ok: false, status: 500, error: "database_error", message: "Failed to create referral code" };
    }
  }

  if (!inserted) {
    return { ok: false, status: 500, error: "code_generation_failed", message: "Could not allocate unique referral code" };
  }

  return { ok: true, status: 200, data: { code: code } };
}

/**
 * Claim a referral code as a new user.
 * Rejects:
 * - Missing or invalid codes
 * - Self-referral (referrer_id === referred_id)
 * - Unknown codes
 * - Accounts older than 7 days
 * - Accounts that already claimed a code
 * - Rate limit exceeded
 */
export async function processClaim({ supabaseAdmin, user, code, now = new Date() }) {
  if (!user || !user.id) {
    return { ok: false, status: 401, error: "unauthorized", message: "Authentication required" };
  }

  // 1. Rate-limit check per user
  try {
    const { data: rateCheck } = await supabaseAdmin.rpc("check_referral_claim_rate_limit", {
      p_user_id: user.id,
      p_limit: 5,
      p_window_minutes: 15,
    });

    if (rateCheck && rateCheck.allowed === false) {
      return {
        ok: false,
        status: 429,
        error: "rate_limited",
        message: "Too many referral claim attempts. Please try again later.",
        retryAfter: rateCheck.retry_after_seconds || 60,
      };
    }
  } catch (_e) {
    // If RPC is unavailable (e.g. in test sandbox), rate limit check falls back gracefully
  }

  // 2. Code format validation
  if (!isValidReferralCodeFormat(code)) {
    return { ok: false, status: 400, error: "invalid_code", message: "Invalid referral code format" };
  }
  const cleanCode = code.trim().toUpperCase();

  // 3. Reject accounts older than 7 days
  const accountCreatedAt = user.created_at ? new Date(user.created_at).getTime() : now.getTime();
  const accountAgeMs = now.getTime() - accountCreatedAt;
  if (accountAgeMs > SEVEN_DAYS_MS) {
    return {
      ok: false,
      status: 400,
      error: "account_too_old",
      message: "Referral codes can only be claimed within 7 days of account creation",
    };
  }

  // 4. Reject accounts that already claimed a code
  const { data: existingClaim, error: claimErr } = await supabaseAdmin
    .from("referrals")
    .select("id, status")
    .eq("referred_id", user.id)
    .maybeSingle();

  if (claimErr) {
    return { ok: false, status: 500, error: "database_error", message: "Failed to check existing claims" };
  }

  if (existingClaim) {
    return {
      ok: false,
      status: 400,
      error: "already_claimed",
      message: "A referral code has already been claimed for this account",
    };
  }

  // 5. Look up referral code
  const { data: codeRow, error: codeErr } = await supabaseAdmin
    .from("referral_codes")
    .select("user_id, code")
    .eq("code", cleanCode)
    .maybeSingle();

  if (codeErr) {
    return { ok: false, status: 500, error: "database_error", message: "Failed to verify referral code" };
  }

  if (!codeRow || !codeRow.user_id) {
    return { ok: false, status: 404, error: "unknown_code", message: "Referral code not found" };
  }

  // 6. Reject self-referral
  if (codeRow.user_id === user.id) {
    return {
      ok: false,
      status: 400,
      error: "self_referral",
      message: "You cannot claim your own referral code",
    };
  }

  // 7. Insert pending referral record
  const { data: newReferral, error: insertErr } = await supabaseAdmin
    .from("referrals")
    .insert({
      referrer_id: codeRow.user_id,
      referred_id: user.id,
      status: "pending",
      created_at: now.toISOString(),
    })
    .select("id, referrer_id, referred_id, status, created_at")
    .single();

  if (insertErr) {
    if (insertErr.code === "23505") {
      return { ok: false, status: 400, error: "already_claimed", message: "A referral has already been recorded for this account" };
    }
    return { ok: false, status: 500, error: "database_error", message: "Failed to record referral claim" };
  }

  return {
    ok: true,
    status: 200,
    data: {
      referral_id: newReferral.id,
      status: "pending",
      message: "Referral code claimed successfully",
    },
  };
}

/**
 * Grants server-side Plus credit to a user through the user_entitlements table.
 * Capped at 180 referral days per user.
 * Must not disrupt active Google Play subscriptions.
 */
export async function grantReferralCredit({ supabaseAdmin, userId, now = new Date() }) {
  if (!userId) {
    return { granted: false, daysGranted: 0, reason: "invalid_user" };
  }

  // 1. Calculate how many referral rewards the user has received so far
  const { count: asReferrer } = await supabaseAdmin
    .from("referrals")
    .select("id", { count: "exact", head: true })
    .eq("referrer_id", userId)
    .eq("status", "rewarded");

  const { count: asReferred } = await supabaseAdmin
    .from("referrals")
    .select("id", { count: "exact", head: true })
    .eq("referred_id", userId)
    .eq("status", "rewarded");

  const totalRewarded = (asReferrer || 0) + (asReferred || 0);
  // Note: the current referral is already marked 'rewarded' before grantReferralCredit is called
  const previousRewards = Math.max(0, totalRewarded - 1);
  const previousDays = previousRewards * DAYS_PER_REWARD;

  if (previousDays >= MAX_REFERRAL_DAYS) {
    return {
      granted: false,
      daysGranted: 0,
      reason: "cap_reached",
      totalReferralDays: MAX_REFERRAL_DAYS,
    };
  }

  const daysToGrant = Math.min(DAYS_PER_REWARD, MAX_REFERRAL_DAYS - previousDays);

  // 2. Fetch current entitlement row
  const { data: ent } = await supabaseAdmin
    .from("user_entitlements")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  // 3. Determine store and preservation of Google Play
  const isPlayBilling = ent && ent.store === "google_play" && ent.status === "active";
  const store = isPlayBilling ? "google_play" : "promotional";
  const productId = isPlayBilling ? ent.product_id : "referral_credit_30d";

  // 4. Calculate expiration timestamp
  const isCurrentlyActivePlus = ent && ent.plan === "plus" && ent.status === "active" && ent.expires_at;
  const currentExpiresMs = isCurrentlyActivePlus ? new Date(ent.expires_at).getTime() : 0;
  const baseTime = currentExpiresMs > now.getTime() ? new Date(currentExpiresMs) : now;
  const newExpiresAt = new Date(baseTime.getTime() + daysToGrant * 24 * 60 * 60 * 1000);

  // 5. Update user_entitlements table
  const { error: upsertErr } = await supabaseAdmin
    .from("user_entitlements")
    .upsert({
      user_id: userId,
      plan: "plus",
      status: "active",
      store: store,
      product_id: productId,
      starts_at: ent?.starts_at || now.toISOString(),
      expires_at: newExpiresAt.toISOString(),
      updated_at: now.toISOString(),
    });

  if (upsertErr) {
    return { granted: false, daysGranted: 0, reason: "entitlement_update_failed" };
  }

  // 6. Refresh AI usage period quota (100 credits for Plus)
  try {
    await supabaseAdmin.rpc("get_or_create_current_period", { p_user_id: userId });
  } catch (_e) {
    // Allowed to fail gracefully in environments without stored procedure
  }

  return {
    granted: true,
    daysGranted: daysToGrant,
    expiresAt: newExpiresAt.toISOString(),
    totalReferralDays: previousDays + daysToGrant,
  };
}

/**
 * Check and reward pending referrals when the referred account is at least 3 days old.
 */
export async function processCheck({ supabaseAdmin, user, referralId, now = new Date() }) {
  if (!user || !user.id) {
    return { ok: false, status: 401, error: "unauthorized", message: "Authentication required" };
  }

  // 1. Fetch pending referral(s)
  let query = supabaseAdmin
    .from("referrals")
    .select("id, referrer_id, referred_id, status, created_at")
    .eq("status", "pending");

  if (referralId) {
    query = query.eq("id", referralId);
  } else {
    // Only check referrals related to the signed-in user
    query = query.or(`referrer_id.eq.${user.id},referred_id.eq.${user.id}`);
  }

  const { data: pendingReferrals, error: queryErr } = await query;

  if (queryErr) {
    return { ok: false, status: 500, error: "database_error", message: "Failed to query pending referrals" };
  }

  if (!pendingReferrals || pendingReferrals.length === 0) {
    return {
      ok: true,
      status: 200,
      data: { checked: 0, rewarded: [], message: "No pending referrals found" },
    };
  }

  const rewarded = [];

  for (const ref of pendingReferrals) {
    // 2. Fetch referred user account creation timestamp
    let referredCreatedAt = null;

    try {
      if (supabaseAdmin.auth && supabaseAdmin.auth.admin && supabaseAdmin.auth.admin.getUserById) {
        const { data: userData } = await supabaseAdmin.auth.admin.getUserById(ref.referred_id);
        if (userData && userData.user && userData.user.created_at) {
          referredCreatedAt = new Date(userData.user.created_at);
        }
      }
    } catch (_e) {
      // Fallback below
    }

    // Fallback to referral record creation timestamp if user admin lookup is unavailable
    if (!referredCreatedAt && ref.created_at) {
      referredCreatedAt = new Date(ref.created_at);
    }

    if (!referredCreatedAt) {
      continue;
    }

    const ageMs = now.getTime() - referredCreatedAt.getTime();
    if (ageMs < THREE_DAYS_MS) {
      // Account is not yet 3 days old; remains pending
      continue;
    }

    // 3. Mark referral as rewarded atomically
    const { data: updatedRef, error: updateErr } = await supabaseAdmin
      .from("referrals")
      .update({
        status: "rewarded",
        rewarded_at: now.toISOString(),
      })
      .eq("id", ref.id)
      .eq("status", "pending")
      .select()
      .maybeSingle();

    if (updateErr || !updatedRef) {
      continue;
    }

    // 4. Grant 30 days of Plus to referrer
    const referrerCredit = await grantReferralCredit({
      supabaseAdmin,
      userId: ref.referrer_id,
      now,
    });

    // 5. Grant 30 days of Plus to referred new user
    const referredCredit = await grantReferralCredit({
      supabaseAdmin,
      userId: ref.referred_id,
      now,
    });

    rewarded.push({
      referral_id: ref.id,
      referrer_id: ref.referrer_id,
      referred_id: ref.referred_id,
      referrer_credit: referrerCredit,
      referred_credit: referredCredit,
    });
  }

  return {
    ok: true,
    status: 200,
    data: {
      checked: pendingReferrals.length,
      rewarded,
    },
  };
}
