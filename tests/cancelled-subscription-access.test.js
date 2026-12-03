const { test } = require("node:test");
const assert = require("node:assert/strict");

global.window = {
  addEventListener: () => {},
  dispatchEvent: () => {},
  localStorage: {
    _store: {},
    getItem(k) { return this._store[k] || null; },
    setItem(k, v) { this._store[k] = String(v); },
    removeItem(k) { delete this._store[k]; },
  },
};
global.localStorage = global.window.localStorage;
require("../js/entitlements.js");
const Entitlements = global.window.Entitlements;

function mockClient(entRow) {
  return {
    from(table) {
      const q = {
        select() { return q; },
        eq() { return q; },
        async maybeSingle() { return { data: table === "user_entitlements" ? entRow : null, error: null }; },
      };
      return q;
    },
  };
}

async function planFor(entRow) {
  global.window.SupabaseClient = { client: mockClient(entRow) };
  global.window.Auth = { getUser: () => ({ id: "u1" }) };
  Entitlements.init();
  await Entitlements.refresh();
  return Entitlements.isPlus();
}

const DAY = 86400000;

test("cancelled subscription keeps Plus until the paid period ends", async () => {
  const exp = new Date(Date.now() + 10 * DAY).toISOString();
  assert.equal(await planFor({ plan: "plus", status: "cancelled", expires_at: exp }), true);
});

test("cancelled subscription loses Plus after expiry", async () => {
  const exp = new Date(Date.now() - DAY).toISOString();
  assert.equal(await planFor({ plan: "plus", status: "cancelled", expires_at: exp }), false);
});

test("cancelled subscription without an expiry date does not grant Plus", async () => {
  assert.equal(await planFor({ plan: "plus", status: "cancelled", expires_at: null }), false);
});

test("on_hold and paused still do not grant Plus", async () => {
  const exp = new Date(Date.now() + 10 * DAY).toISOString();
  assert.equal(await planFor({ plan: "plus", status: "on_hold", expires_at: exp }), false);
  assert.equal(await planFor({ plan: "plus", status: "paused", expires_at: exp }), false);
});

test("server computeServerEntitlement honors cancelled until expiry", async () => {
  const { computeServerEntitlement } = await import("../supabase/functions/_shared/referral-core.mjs");
  const mk = (row) => ({
    from(table) {
      const q = {
        select() { return q; },
        eq() { return q; },
        async maybeSingle() { return { data: table === "user_entitlements" ? row : null, error: null }; },
      };
      return q;
    },
  });
  const future = new Date(Date.now() + 5 * DAY).toISOString();
  const past = new Date(Date.now() - DAY).toISOString();
  const a = await computeServerEntitlement({ supabaseAdmin: mk({ plan: "plus", status: "cancelled", expires_at: future }), userId: "u1" });
  const b = await computeServerEntitlement({ supabaseAdmin: mk({ plan: "plus", status: "cancelled", expires_at: past }), userId: "u1" });
  assert.equal(a.isPlus, true);
  assert.equal(b.isPlus, false);
});
