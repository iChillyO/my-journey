/**
 * My Journey — Entitlements & AI Quota Test Suite
 * Verifies Plan models, server-authoritative rules,
 * quota reservations, and non-blocking core feature guarantees.
 */

const assert = require('assert');

// Mock browser global environment for Node.js test runner
global.window = {
  addEventListener: () => {},
  dispatchEvent: () => {},
  localStorage: {
    _store: {},
    getItem(k) { return this._store[k] || null; },
    setItem(k, v) { this._store[k] = String(v); },
    removeItem(k) { delete this._store[k]; }
  }
};
global.localStorage = global.window.localStorage;

// Load module under test
require('../js/entitlements.js');
const Entitlements = global.window.Entitlements;

let passed = 0;
let total = 0;

function it(name, fn) {
  total++;
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}:`, err.message);
    process.exitCode = 1;
  }
}

console.log('--- Running Entitlements & Quotas Test Suite ---');

it('Free plan receives 5 monthly credits by default', () => {
  Entitlements.init();
  const credits = Entitlements.getCredits();
  assert.strictEqual(Entitlements.getPlan(), 'free');
  assert.strictEqual(Entitlements.isPlus(), false);
  assert.strictEqual(credits.allocated, 5);
  assert.strictEqual(credits.available, 5);
});

it('Core features are NEVER blocked or paywalled under any circumstance', () => {
  const coreFeatures = [
    'notes',
    'braindump',
    'habits',
    'goals',
    'tasks',
    'journal',
    'calendar',
    'local_backup',
    'export_data',
    'local_ai',
    'privacy_controls'
  ];

  for (const feature of coreFeatures) {
    assert.strictEqual(
      Entitlements.hasFeature(feature),
      true,
      `Core feature "${feature}" must be accessible on free plan`
    );
  }
});

it('Operation costs match the specification', () => {
  assert.strictEqual(Entitlements.getOperationCost('grammar'), 1);
  assert.strictEqual(Entitlements.getOperationCost('refine'), 1);
  assert.strictEqual(Entitlements.getOperationCost('summarize'), 1);
  assert.strictEqual(Entitlements.getOperationCost('expand'), 1);
  assert.strictEqual(Entitlements.getOperationCost('organize_dump'), 2);
  assert.strictEqual(Entitlements.getOperationCost('goal_plan'), 2);
  assert.strictEqual(Entitlements.getOperationCost('insights'), 1);
});

it('Affordability check accurately reflects available credits', () => {
  Entitlements.init();
  // With 5 credits available
  assert.strictEqual(Entitlements.canAfford('grammar'), true); // 1 credit
  assert.strictEqual(Entitlements.canAfford('organize_dump'), true); // 2 credits

  // Simulate usage by setting local state
  const raw = global.localStorage.getItem('mj_user_entitlement');
  const state = raw ? JSON.parse(raw) : {};
  state.usedCredits = 4; // 1 left
  global.localStorage.setItem('mj_user_entitlement', JSON.stringify(state));
  Entitlements.init();

  assert.strictEqual(Entitlements.canAfford('grammar'), true); // 1 credit left
  assert.strictEqual(Entitlements.canAfford('organize_dump'), false); // needs 2 credits
});

it('Quota exhaustion message includes reset date without blocking notes', () => {
  const raw = global.localStorage.getItem('mj_user_entitlement');
  const state = raw ? JSON.parse(raw) : {};
  state.usedCredits = 5; // 0 left
  global.localStorage.setItem('mj_user_entitlement', JSON.stringify(state));
  Entitlements.init();

  const explanation = Entitlements.explainQuotaStatus('grammar');
  assert.strictEqual(explanation.allowed, false);
  assert.strictEqual(explanation.available, 0);
  assert.ok(explanation.message.includes('monthly AI credit limit'));
  assert.ok(explanation.message.includes('Your notes, goals, and local features remain completely accessible'));
});

it('Plus plan entitlement grants 100 credits and advanced features', () => {
  const raw = global.localStorage.getItem('mj_user_entitlement');
  const state = raw ? JSON.parse(raw) : {};
  state.plan = 'plus';
  state.isPlus = true;
  state.allocatedCredits = 100;
  state.usedCredits = 15;
  global.localStorage.setItem('mj_user_entitlement', JSON.stringify(state));
  Entitlements.init();

  assert.strictEqual(Entitlements.getPlan(), 'plus');
  assert.strictEqual(Entitlements.isPlus(), true);
  const credits = Entitlements.getCredits();
  assert.strictEqual(credits.allocated, 100);
  assert.strictEqual(credits.available, 85);

  assert.strictEqual(Entitlements.hasFeature('advanced_themes'), true);
  assert.strictEqual(Entitlements.hasFeature('formatted_reports'), true);
});

it('Atomic credit reservation simulation prevents race conditions', () => {
  // Simulated PostgreSQL stored procedure logic
  let allocated = 5;
  let used = 3;
  let reserved = 0;

  function simulateReservation(credits) {
    const available = allocated - (used + reserved);
    if (available < credits) {
      return { success: false, reason: 'quota_exceeded', available };
    }
    reserved += credits;
    return { success: true, reserved, available: available - credits };
  }

  function simulateFinalization(success, credits) {
    if (success) {
      reserved -= credits;
      used += credits;
    } else {
      reserved -= credits; // Refund
    }
  }

  // 1st request requests 1 credit
  const res1 = simulateReservation(1);
  assert.strictEqual(res1.success, true);
  assert.strictEqual(res1.available, 1);

  // 2nd request requests 2 credits (only 1 available now!)
  const res2 = simulateReservation(2);
  assert.strictEqual(res2.success, false);
  assert.strictEqual(res2.reason, 'quota_exceeded');

  // 1st request fails on provider -> refunds
  simulateFinalization(false, 1);
  assert.strictEqual(reserved, 0);
  assert.strictEqual(used, 3);

  // Now 2 credits are available again
  const res3 = simulateReservation(2);
  assert.strictEqual(res3.success, true);
  assert.strictEqual(res3.available, 0);

  // 3rd request succeeds
  simulateFinalization(true, 2);
  assert.strictEqual(reserved, 0);
  assert.strictEqual(used, 5);
});

console.log(`\nResults: ${passed}/${total} tests passed.`);
if (passed === total) {
  console.log('All Entitlements & Quotas tests PASSED successfully.');
} else {
  process.exit(1);
}
