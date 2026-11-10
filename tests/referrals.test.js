/**
 * Test Suite: Server-Side Referrals & Plus Credits
 * Validates:
 * 1. Supabase migration schema for referral_codes and referrals tables,
 *    Row Level Security (RLS) policies, service_role permissions,
 *    and content-free guarantees.
 * 2. get_code: returns signed-in user's code, generating 8-char code if missing.
 * 3. claim: new user submits code once; rejects self-referral, unknown codes,
 *    accounts older than 7 days, accounts that already claimed, and enforces rate-limiting.
 * 4. check: rewards pending referral >= 3 days old with 30 days Plus in user_entitlements,
 *    caps at 180 referral days per user, preserves Play Billing, and never locks data on expiry.
 * 5. Privacy: never logs user content or referral codes beyond IDs.
 */

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

// Helper to create an in-memory mock Supabase client for testing
function createMockSupabase() {
  const db = {
    referral_codes: new Map(),
    referrals: new Map(),
    user_entitlements: new Map(),
    ai_usage_periods: new Map(),
    auth_users: new Map(),
    claim_attempts: [],
    rpcCalls: [],
  };

  const client = {
    _db: db,
    from(tableName) {
      return {
        select(columns = '*', options = {}) {
          let rows = Array.from(db[tableName]?.values() || []);
          let filters = [];

          const query = {
            eq(col, val) {
              filters.push((r) => r[col] === val);
              return query;
            },
            or(conditionStr) {
              // Simple OR parser for conditions like "referrer_id.eq.X,referred_id.eq.Y"
              const parts = conditionStr.split(',');
              filters.push((r) => {
                return parts.some((part) => {
                  const [c, op, v] = part.split('.');
                  if (op === 'eq') return r[c] === v;
                  return false;
                });
              });
              return query;
            },
            async maybeSingle() {
              let filtered = rows.filter((r) => filters.every((f) => f(r)));
              return { data: filtered[0] || null, error: null };
            },
            async single() {
              let filtered = rows.filter((r) => filters.every((f) => f(r)));
              if (filtered.length === 0) return { data: null, error: { message: 'Not found' } };
              return { data: filtered[0], error: null };
            },
            then(resolve) {
              let filtered = rows.filter((r) => filters.every((f) => f(r)));
              if (options.count === 'exact') {
                return Promise.resolve({ data: filtered, count: filtered.length, error: null }).then(resolve);
              }
              return Promise.resolve({ data: filtered, error: null }).then(resolve);
            },
          };
          return query;
        },

        insert(record) {
          const rec = { id: record.id || `ref_${Math.random().toString(36).substring(2, 9)}`, ...record };
          const table = db[tableName];
          if (!table) db[tableName] = new Map();

          // Unique constraint checks
          if (tableName === 'referral_codes') {
            for (const existing of db.referral_codes.values()) {
              if (existing.code === rec.code) {
                return {
                  select: () => ({ single: async () => ({ data: null, error: { code: '23505', message: 'duplicate code' } }) }),
                  then: (res) => Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate code' } }).then(res),
                };
              }
            }
            db.referral_codes.set(rec.user_id, rec);
          } else if (tableName === 'referrals') {
            for (const existing of db.referrals.values()) {
              if (existing.referred_id === rec.referred_id) {
                return {
                  select: () => ({ single: async () => ({ data: null, error: { code: '23505', message: 'already referred' } }) }),
                  then: (res) => Promise.resolve({ data: null, error: { code: '23505', message: 'already referred' } }).then(res),
                };
              }
            }
            db.referrals.set(rec.id, rec);
          }

          return {
            select(cols = '*') {
              return {
                single: async () => ({ data: rec, error: null }),
              };
            },
            then(resolve) {
              return Promise.resolve({ data: rec, error: null }).then(resolve);
            },
          };
        },

        upsert(record) {
          const table = db[tableName];
          if (!table) db[tableName] = new Map();
          const key = record.user_id || record.id;
          const existing = table.get(key) || {};
          const merged = { ...existing, ...record };
          table.set(key, merged);
          return {
            select() {
              return {
                single: async () => ({ data: merged, error: null }),
              };
            },
            then(resolve) {
              return Promise.resolve({ data: merged, error: null }).then(resolve);
            },
          };
        },

        update(updates) {
          let filters = [];
          const query = {
            eq(col, val) {
              filters.push((r) => r[col] === val);
              return query;
            },
            select() {
              return {
                maybeSingle: async () => {
                  const table = db[tableName];
                  let matched = null;
                  for (const [k, row] of table.entries()) {
                    if (filters.every((f) => f(row))) {
                      const updated = { ...row, ...updates };
                      table.set(k, updated);
                      matched = updated;
                      break;
                    }
                  }
                  return { data: matched, error: null };
                },
              };
            },
            then(resolve) {
              const table = db[tableName];
              let updatedCount = 0;
              for (const [k, row] of table.entries()) {
                if (filters.every((f) => f(row))) {
                  table.set(k, { ...row, ...updates });
                  updatedCount++;
                }
              }
              return Promise.resolve({ data: null, count: updatedCount, error: null }).then(resolve);
            },
          };
          return query;
        },
      };
    },

    rpc(funcName, params) {
      db.rpcCalls.push({ funcName, params });
      if (funcName === 'check_referral_claim_rate_limit') {
        const userId = params.p_user_id;
        const attempts = db.claim_attempts.filter((a) => a.userId === userId);
        const limit = params.p_limit || 5;
        if (attempts.length >= limit) {
          return Promise.resolve({ data: { allowed: false, retry_after_seconds: 60 } });
        }
        db.claim_attempts.push({ userId, timestamp: Date.now() });
        return Promise.resolve({ data: { allowed: true, retry_after_seconds: 0, remaining: limit - (attempts.length + 1) } });
      }
      if (funcName === 'get_or_create_current_period') {
        return Promise.resolve({ data: { success: true } });
      }
      return Promise.resolve({ data: null });
    },

    auth: {
      admin: {
        async getUserById(userId) {
          const u = db.auth_users.get(userId);
          if (u) return { data: { user: u }, error: null };
          return { data: null, error: { message: 'User not found' } };
        },
      },
    },
  };

  return client;
}

describe('Referrals & Plus Credits Test Suite', async () => {
  const {
    processGetCode,
    processClaim,
    processCheck,
    grantReferralCredit,
    generateReferralCode,
    isValidReferralCodeFormat,
    MAX_REFERRAL_DAYS,
    DAYS_PER_REWARD,
    SEVEN_DAYS_MS,
    THREE_DAYS_MS,
  } = await import('../supabase/functions/_shared/referral-core.mjs');

  // ---- 1. Database Migration Checks ----
  test('migration file exists with valid name and timestamp', () => {
    const dir = path.join(root, 'supabase', 'migrations');
    const files = fs.readdirSync(dir);
    const migration = files.find((f) => f.includes('referrals_schema.sql'));
    assert.ok(migration, 'Expected migration file matching *_referrals_schema.sql');
    assert.ok(/^2026\d{10}_referrals_schema\.sql$/.test(migration), 'Must follow standard timestamp format');
  });

  test('migration enforces schema, unique constraints, and cascade delete', () => {
    const dir = path.join(root, 'supabase', 'migrations');
    const files = fs.readdirSync(dir);
    const migration = files.find((f) => f.includes('referrals_schema.sql'));
    const sql = fs.readFileSync(path.join(dir, migration), 'utf8');

    // referral_codes table
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.referral_codes'), 'Must create referral_codes table');
    assert.ok(/user_id UUID PRIMARY KEY REFERENCES auth\.users\(id\) ON DELETE CASCADE/i.test(sql), 'referral_codes must reference auth.users on delete cascade');
    assert.ok(/code TEXT NOT NULL UNIQUE/i.test(sql), 'referral_codes must have unique code');
    assert.ok(/created_at TIMESTAMPTZ/i.test(sql), 'referral_codes must track created_at');

    // referrals table
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.referrals'), 'Must create referrals table');
    assert.ok(/referrer_id UUID NOT NULL REFERENCES auth\.users\(id\) ON DELETE CASCADE/i.test(sql), 'referrals must reference referrer user');
    assert.ok(/referred_id UUID NOT NULL UNIQUE REFERENCES auth\.users\(id\) ON DELETE CASCADE/i.test(sql), 'referred_id must be UNIQUE to prevent multiple rewards');
    assert.ok(/status TEXT NOT NULL DEFAULT 'pending' CHECK \(status IN \('pending', 'rewarded'\)\)/i.test(sql), 'status must be pending or rewarded');
    assert.ok(/rewarded_at TIMESTAMPTZ/i.test(sql), 'referrals must have rewarded_at timestamp');

    // No content columns, names, or emails
    const forbiddenColumns = ['title', 'name', 'email', 'content', 'text', 'notes', 'description', 'subject'];
    for (const col of forbiddenColumns) {
      const reg = new RegExp(`\\b${col}\\s+(?:TEXT|VARCHAR|JSON)`, 'i');
      assert.ok(!reg.test(sql), `Migration must not contain user content or identifiable column: ${col}`);
    }

    // RLS enabled on both tables
    assert.ok(/ALTER TABLE public\.referral_codes ENABLE ROW LEVEL SECURITY;/i.test(sql), 'RLS must be enabled on referral_codes');
    assert.ok(/ALTER TABLE public\.referrals ENABLE ROW LEVEL SECURITY;/i.test(sql), 'RLS must be enabled on referrals');

    // Policy: Users can read only their own code
    assert.ok(/CREATE POLICY "Users can read own referral code"[\s\S]*?ON public\.referral_codes[\s\S]*?USING \(auth\.uid\(\) = user_id\);/i.test(sql),
      'Must have policy allowing users to read only their own referral code');

    // Policy: Referrers can read only referrals where they are referrer_id
    assert.ok(/CREATE POLICY "Referrers can read own referrals"[\s\S]*?ON public\.referrals[\s\S]*?USING \(auth\.uid\(\) = referrer_id\);/i.test(sql),
      'Must have policy allowing referrers to read only their own referrals');

    // Modification restricted to service_role
    assert.ok(/REVOKE ALL ON TABLE public\.referral_codes FROM anon,\s*authenticated;/i.test(sql), 'Must revoke client writes on referral_codes');
    assert.ok(/REVOKE ALL ON TABLE public\.referrals FROM anon,\s*authenticated;/i.test(sql), 'Must revoke client writes on referrals');
    assert.ok(/GRANT ALL ON TABLE public\.referral_codes TO service_role;/i.test(sql), 'Must grant service_role to referral_codes');
    assert.ok(/GRANT ALL ON TABLE public\.referrals TO service_role;/i.test(sql), 'Must grant service_role to referrals');
  });

  // ---- 2. get_code Rules ----
  test('get_code returns existing code when present', async () => {
    const mock = createMockSupabase();
    const userId = 'user_existing_123';
    mock._db.referral_codes.set(userId, { user_id: userId, code: 'JOURNEY1', created_at: new Date().toISOString() });

    const result = await processGetCode({ supabaseAdmin: mock, userId });
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.data.code, 'JOURNEY1');
  });

  test('get_code generates and persists an 8-character code when missing', async () => {
    const mock = createMockSupabase();
    const userId = 'user_new_456';

    const result = await processGetCode({ supabaseAdmin: mock, userId });
    assert.strictEqual(result.ok, true);
    assert.strictEqual(typeof result.data.code, 'string');
    assert.strictEqual(result.data.code.length, 8);
    assert.ok(isValidReferralCodeFormat(result.data.code), 'Code must match 8-char uppercase format');

    // Verify persisted
    const stored = mock._db.referral_codes.get(userId);
    assert.ok(stored, 'Must store generated code in database');
    assert.strictEqual(stored.code, result.data.code);
  });

  // ---- 3. claim Rules ----
  test('claim creates pending referral for new valid account', async () => {
    const mock = createMockSupabase();
    const referrerId = 'referrer_111';
    const referredId = 'referred_222';
    const code = 'FRIEND01';

    mock._db.referral_codes.set(referrerId, { user_id: referrerId, code, created_at: new Date().toISOString() });

    const newAccountUser = {
      id: referredId,
      created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), // 1 day old
    };

    const res = await processClaim({ supabaseAdmin: mock, user: newAccountUser, code });
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.status, 'pending');

    // Verify record in DB
    const referral = Array.from(mock._db.referrals.values())[0];
    assert.ok(referral);
    assert.strictEqual(referral.referrer_id, referrerId);
    assert.strictEqual(referral.referred_id, referredId);
    assert.strictEqual(referral.status, 'pending');
  });

  test('claim rejects self-referral with 400', async () => {
    const mock = createMockSupabase();
    const userId = 'user_self_999';
    const code = 'MYSELF01';

    mock._db.referral_codes.set(userId, { user_id: userId, code, created_at: new Date().toISOString() });

    const user = { id: userId, created_at: new Date().toISOString() };
    const res = await processClaim({ supabaseAdmin: mock, user, code });

    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.error, 'self_referral');
  });

  test('claim rejects unknown referral code with 404', async () => {
    const mock = createMockSupabase();
    const user = { id: 'new_user_1', created_at: new Date().toISOString() };

    const res = await processClaim({ supabaseAdmin: mock, user, code: 'NONEXIST' });
    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.error, 'unknown_code');
  });

  test('claim rejects accounts older than 7 days with 400', async () => {
    const mock = createMockSupabase();
    const referrerId = 'ref_old_owner';
    const code = 'VALID001';
    mock._db.referral_codes.set(referrerId, { user_id: referrerId, code, created_at: new Date().toISOString() });

    // Account created 8 days ago
    const oldUser = {
      id: 'old_account_user',
      created_at: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
    };

    const res = await processClaim({ supabaseAdmin: mock, user: oldUser, code });
    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.error, 'account_too_old');
  });

  test('claim rejects account that already claimed a code with 400', async () => {
    const mock = createMockSupabase();
    const referrer1 = 'ref_1';
    const referrer2 = 'ref_2';
    const newUserId = 'claimed_user';

    mock._db.referral_codes.set(referrer1, { user_id: referrer1, code: 'CODE0001', created_at: new Date().toISOString() });
    mock._db.referral_codes.set(referrer2, { user_id: referrer2, code: 'CODE0002', created_at: new Date().toISOString() });

    // Existing claim in database
    mock._db.referrals.set('ref_row_1', {
      id: 'ref_row_1',
      referrer_id: referrer1,
      referred_id: newUserId,
      status: 'pending',
      created_at: new Date().toISOString(),
    });

    const user = { id: newUserId, created_at: new Date().toISOString() };
    const res = await processClaim({ supabaseAdmin: mock, user, code: 'CODE0002' });

    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.error, 'already_claimed');
  });

  test('claim enforces rate limiting per user with 429 and retry_after', async () => {
    const mock = createMockSupabase();
    const referrerId = 'ref_target';
    const code = 'RATECODE';
    mock._db.referral_codes.set(referrerId, { user_id: referrerId, code, created_at: new Date().toISOString() });

    const spamUser = { id: 'spam_user', created_at: new Date().toISOString() };

    // Fill attempt allowance (5 attempts)
    for (let i = 0; i < 5; i++) {
      mock._db.claim_attempts.push({ userId: spamUser.id, timestamp: Date.now() });
    }

    const res = await processClaim({ supabaseAdmin: mock, user: spamUser, code });
    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.status, 429);
    assert.strictEqual(res.error, 'rate_limited');
    assert.ok(res.retryAfter > 0);
  });

  // ---- 4. check & Reward Rules ----
  test('check leaves referral pending if referred account is less than 3 days old', async () => {
    const mock = createMockSupabase();
    const referrerId = 'referrer_A';
    const referredId = 'referred_B';

    // Account created 2 days ago (< 3 days)
    mock._db.auth_users.set(referredId, {
      id: referredId,
      created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    });

    mock._db.referrals.set('ref_100', {
      id: 'ref_100',
      referrer_id: referrerId,
      referred_id: referredId,
      status: 'pending',
      created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    });

    const user = { id: referrerId };
    const res = await processCheck({ supabaseAdmin: mock, user, referralId: 'ref_100' });

    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.data.rewarded.length, 0, 'Must not reward when account age < 3 days');

    const refInDb = mock._db.referrals.get('ref_100');
    assert.strictEqual(refInDb.status, 'pending', 'Status must remain pending');
  });

  test('check marks referral rewarded and grants 30 days Plus when account is >= 3 days old', async () => {
    const mock = createMockSupabase();
    const referrerId = 'referrer_C';
    const referredId = 'referred_D';

    // Account created 4 days ago (>= 3 days)
    mock._db.auth_users.set(referredId, {
      id: referredId,
      created_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
    });

    mock._db.referrals.set('ref_200', {
      id: 'ref_200',
      referrer_id: referrerId,
      referred_id: referredId,
      status: 'pending',
      created_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
    });

    const user = { id: referrerId };
    const res = await processCheck({ supabaseAdmin: mock, user, referralId: 'ref_200' });

    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.data.rewarded.length, 1);

    const refInDb = mock._db.referrals.get('ref_200');
    assert.strictEqual(refInDb.status, 'rewarded');
    assert.ok(refInDb.rewarded_at);

    // Verify entitlements updated for referrer
    const referrerEnt = mock._db.user_entitlements.get(referrerId);
    assert.ok(referrerEnt);
    assert.strictEqual(referrerEnt.plan, 'plus');
    assert.strictEqual(referrerEnt.status, 'active');
    assert.strictEqual(referrerEnt.store, 'promotional');

    // Verify entitlements updated for referred user
    const referredEnt = mock._db.user_entitlements.get(referredId);
    assert.ok(referredEnt);
    assert.strictEqual(referredEnt.plan, 'plus');
    assert.strictEqual(referredEnt.status, 'active');
    assert.strictEqual(referredEnt.store, 'promotional');
  });

  test('grants are capped at 180 referral days per user', async () => {
    const mock = createMockSupabase();
    const powerReferrer = 'power_referrer_1';

    // Pre-populate 6 rewarded referrals (6 * 30 = 180 days already earned)
    for (let i = 1; i <= 6; i++) {
      mock._db.referrals.set(`ref_old_${i}`, {
        id: `ref_old_${i}`,
        referrer_id: powerReferrer,
        referred_id: `other_user_${i}`,
        status: 'rewarded',
        rewarded_at: new Date().toISOString(),
      });
    }

    // 7th referral is being rewarded
    const newReferredId = 'referred_new_7';
    mock._db.auth_users.set(newReferredId, {
      id: newReferredId,
      created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    });

    mock._db.referrals.set('ref_700', {
      id: 'ref_700',
      referrer_id: powerReferrer,
      referred_id: newReferredId,
      status: 'pending',
      created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    });

    const user = { id: powerReferrer };
    const res = await processCheck({ supabaseAdmin: mock, user, referralId: 'ref_700' });

    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.data.rewarded.length, 1);

    const rewardDetails = res.data.rewarded[0];
    assert.strictEqual(rewardDetails.referrer_credit.granted, false, 'Power referrer must not receive additional days beyond 180');
    assert.strictEqual(rewardDetails.referrer_credit.reason, 'cap_reached');
    assert.strictEqual(rewardDetails.referrer_credit.daysGranted, 0);

    // But the new referred user still receives their 30 days!
    assert.strictEqual(rewardDetails.referred_credit.granted, true);
    assert.strictEqual(rewardDetails.referred_credit.daysGranted, 30);
  });

  test('reward extends existing Plus expiry and preserves active Google Play store', async () => {
    const mock = createMockSupabase();
    const playSubscriber = 'play_user_1';
    const futureExpiry = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000); // 10 days left

    // User is on Google Play Plus
    mock._db.user_entitlements.set(playSubscriber, {
      user_id: playSubscriber,
      plan: 'plus',
      status: 'active',
      store: 'google_play',
      product_id: 'plus_monthly',
      expires_at: futureExpiry.toISOString(),
      starts_at: new Date().toISOString(),
    });

    const creditResult = await grantReferralCredit({ supabaseAdmin: mock, userId: playSubscriber });
    assert.strictEqual(creditResult.granted, true);
    assert.strictEqual(creditResult.daysGranted, 30);

    const updated = mock._db.user_entitlements.get(playSubscriber);
    assert.strictEqual(updated.store, 'google_play', 'Must NOT overwrite store: google_play (must not touch Play Billing)');
    assert.strictEqual(updated.product_id, 'plus_monthly', 'Must NOT overwrite Play Billing product_id');

    // Expiry extended by 30 days from the future date: 10 + 30 = 40 days
    const updatedExpiry = new Date(updated.expires_at).getTime();
    const expectedExpiry = futureExpiry.getTime() + 30 * 24 * 60 * 60 * 1000;
    assert.ok(Math.abs(updatedExpiry - expectedExpiry) < 5000, 'Expiration must be extended by 30 days from previous future date');
  });

  // ---- 5. Privacy & Content Logging Checks ----
  test('Edge Function and core module never log user content or referral codes', () => {
    const fnPath = path.join(root, 'supabase', 'functions', 'referral', 'index.ts');
    const corePath = path.join(root, 'supabase', 'functions', '_shared', 'referral-core.mjs');

    const fnContent = fs.readFileSync(fnPath, 'utf8');
    const coreContent = fs.readFileSync(corePath, 'utf8');

    // Never log raw code string or request body in console
    assert.ok(!/console\.log\([^)]*\bcode\b[^)]*\)/i.test(fnContent), 'Must not console.log code in index.ts');
    assert.ok(!/console\.log\([^)]*\bbody\b[^)]*\)/i.test(fnContent), 'Must not console.log body in index.ts');
    assert.ok(!/console\.log\([^)]*\bcode\b[^)]*\)/i.test(coreContent), 'Must not console.log code in referral-core.mjs');

    // Emojis check
    const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;
    assert.ok(!emojiRegex.test(fnContent), 'Edge function must contain zero emojis');
    assert.ok(!emojiRegex.test(coreContent), 'Core module must contain zero emojis');
  });
});
