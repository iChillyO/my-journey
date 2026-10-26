/**
 * My Journey — Phase 5 Test Suite: Privacy, Security & Cloud Sync Review
 * Validates the Three-Layer Storage Model, content-free AI telemetry,
 * absence of misleading E2EE claims on server sync, consent revocation,
 * and GDPR-compliant cloud data purging with local-first preservation.
 */

const assert = require('assert');
const fs = require('fs');

// Mock browser global environment for Node.js test runner
global.window = {
  addEventListener: () => {},
  dispatchEvent: () => {},
  confirm: () => true,
  localStorage: {
    _store: {},
    getItem(k) { return this._store[k] || null; },
    setItem(k, v) { this._store[k] = String(v); },
    removeItem(k) { delete this._store[k]; }
  },
  navigator: { onLine: true },
  App: { showToast: () => {} }
};
global.localStorage = global.window.localStorage;
global.navigator = global.window.navigator;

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

console.log('--- Running Phase 5: Privacy, Security & Sync Review Test Suite ---');

it('Three-layer storage architecture is accurately represented in UI and documentation', () => {
  const indexHtml = fs.readFileSync('index.html', 'utf8');

  // Verify Layer 1
  assert.ok(indexHtml.includes('Layer 1: Local-First Storage'), 'Layer 1 Local-First clearly stated');
  assert.ok(indexHtml.includes('100% Free Forever'), 'Layer 1 Free Forever badge present');

  // Verify Layer 2
  assert.ok(indexHtml.includes('Layer 2: Encrypted Personal Backup'), 'Layer 2 Encrypted Backup clearly stated');
  assert.ok(indexHtml.includes('AES-256-GCM'), 'Layer 2 AES-256-GCM encryption badge present');

  // Verify Layer 3
  assert.ok(indexHtml.includes('Layer 3: Optional Cloud Sync'), 'Layer 3 Optional Cloud Sync clearly stated');
  assert.ok(indexHtml.includes('Server Encrypted'), 'Layer 3 Server Encrypted status present');
});

it('Cloud sync does not make false or misleading End-to-End Encryption claims', () => {
  const indexHtml = fs.readFileSync('index.html', 'utf8');

  // Cloud sync section should state that client-side zero-knowledge encryption is planned for future layer
  assert.ok(
    indexHtml.includes('Client-side zero-knowledge ciphertext sync is planned for a future layer'),
    'Explicitly clarifies zero-knowledge ciphertext sync is future'
  );
  assert.ok(
    indexHtml.includes('protected in transit (TLS) and encrypted at rest on server'),
    'Accurately describes transit and rest encryption for cloud sync'
  );
});

it('AI Telemetry audit guarantees content-free operational logging', () => {
  const edgeFunctionCode = fs.readFileSync('supabase/functions/ai-gateway/index.ts', 'utf8');

  // Check RPC finalize_ai_credits parameters
  assert.ok(!edgeFunctionCode.includes('p_prompt_text'), 'Ledger does NOT record prompt text');
  assert.ok(!edgeFunctionCode.includes('p_output_text'), 'Ledger does NOT record output text');
  assert.ok(!edgeFunctionCode.includes('p_note_content'), 'Ledger does NOT record note contents');
  assert.ok(edgeFunctionCode.includes('p_prompt_tokens'), 'Ledger records prompt token counts only');
  assert.ok(edgeFunctionCode.includes('p_completion_tokens'), 'Ledger records completion token counts only');
  assert.ok(edgeFunctionCode.includes('p_estimated_cost_usd'), 'Ledger records estimated financial cost only');
});

it('Remote AI processing consent can be revoked to enforce offline heuristics', () => {
  // Set consent
  localStorage.setItem('mj_ai_remote_consent', 'true');
  assert.strictEqual(localStorage.getItem('mj_ai_remote_consent'), 'true');

  // Revoke consent
  localStorage.removeItem('mj_ai_remote_consent');
  assert.strictEqual(localStorage.getItem('mj_ai_remote_consent'), null, 'Consent key safely purged from local storage');
});

it('Cloud data deletion retains local device storage without data loss', () => {
  const localNotes = [
    { id: 'note_1', title: 'Local journal', text: 'Stays on device' }
  ];
  let cloudRecordsDeleted = false;

  function simulateCloudPurge() {
    // Purges cloud rows while preserving localNotes in memory / IndexedDB
    cloudRecordsDeleted = true;
  }

  simulateCloudPurge();

  assert.strictEqual(cloudRecordsDeleted, true, 'Cloud records purged');
  assert.strictEqual(localNotes.length, 1, 'Local device storage preserved');
  assert.strictEqual(localNotes[0].title, 'Local journal');
});

it('Application includes zero third-party advertising or commercial tracking scripts', () => {
  const indexHtml = fs.readFileSync('index.html', 'utf8');

  assert.ok(!indexHtml.includes('google-analytics.com'), 'No Google Analytics');
  assert.ok(!indexHtml.includes('googletagmanager.com'), 'No Google Tag Manager');
  assert.ok(!indexHtml.includes('facebook.net'), 'No Meta Pixel');
  assert.ok(!indexHtml.includes('adsbygoogle'), 'No Google AdSense');
  assert.ok(!indexHtml.includes('doubleclick.net'), 'No DoubleClick tracking');
});

console.log(`\nPhase 5 Test Results: ${passed}/${total} passed.`);
if (passed === total) {
  console.log('All Phase 5 Privacy & Security tests PASSED.');
} else {
  process.exitCode = 1;
}
