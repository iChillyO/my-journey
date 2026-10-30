Object.defineProperty(globalThis, 'navigator', {
  value: { onLine: true },
  configurable: true,
  writable: true
});

/**
 * Test suite for Privacy Bug Fix: Ask-First BYOK Fallback Confirmation.
 * Validates:
 * 1. Fallback without confirm does not call BYOK.
 * 2. Cancel blocks fallback to BYOK and shows calm toast.
 * 3. Confirm allows fallback to BYOK.
 * 4. Unsigned-in path in cloud mode prompts before BYOK.
 * 5. Primary BYOK mode proceeds without prompting.
 * 6. DOM modal defaults focus to Cancel and Escape cancels.
 * 7. Translation parity in EN and AR with zero emojis.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

function setupTestEnvironment() {
  const store = {};
  const toasts = [];

  const listeners = {};
  const docListeners = {};

  const documentMock = {
    getElementById(id) {
      if (!this._elements[id]) {
        const el = {
          id,
          textContent: '',
          innerHTML: '',
          classList: {
            _set: new Set(),
            add(c) { this._set.add(c); },
            remove(c) { this._set.delete(c); },
            contains(c) { return this._set.has(c); }
          },
          setAttribute(k, v) { this[k] = String(v); },
          getAttribute(k) { return this[k] || null; },
          addEventListener(type, fn) {
            if (!listeners[id]) listeners[id] = {};
            if (!listeners[id][type]) listeners[id][type] = [];
            listeners[id][type].push(fn);
          },
          removeEventListener(type, fn) {
            if (listeners[id] && listeners[id][type]) {
              listeners[id][type] = listeners[id][type].filter(f => f !== fn);
            }
          },
          click() {
            if (listeners[id] && listeners[id].click) {
              listeners[id].click.forEach(fn => fn({ target: el, preventDefault() {} }));
            }
          },
          focus() {
            documentMock.activeElement = el;
          }
        };
        this._elements[id] = el;
      }
      return this._elements[id];
    },
    createElement(tag) {
      return this.getElementById('mock-' + Math.random().toString(36).slice(2));
    },
    addEventListener(type, fn) {
      if (!docListeners[type]) docListeners[type] = [];
      docListeners[type].push(fn);
    },
    removeEventListener(type, fn) {
      if (docListeners[type]) {
        docListeners[type] = docListeners[type].filter(f => f !== fn);
      }
    },
    dispatchEvent(event) {
      if (docListeners[event.type]) {
        docListeners[event.type].forEach(fn => fn(event));
      }
    },
    _elements: {},
    activeElement: null,
    body: {
      appendChild() {}
    }
  };

  const windowMock = {
    addEventListener: () => {},
    dispatchEvent: () => {},
    confirm: () => true,
    localStorage: {
      getItem(k) { return store[k] || null; },
      setItem(k, v) { store[k] = String(v); },
      removeItem(k) { delete store[k]; },
      clear() { Object.keys(store).forEach(k => delete store[k]); }
    },
    navigator: { onLine: true },
    App: {
      showToast(msg, type) {
        toasts.push({ msg, type });
      }
    },
    SupabaseClient: {
      client: {
        auth: {
          getSession: async () => ({ data: { session: null } })
        }
      }
    }
  };

  return { windowMock, documentMock, toasts, store };
}

test('i18n keys for BYOK confirm exist in EN and AR with zero emojis and exact copy', () => {
  const en = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', 'en.json'), 'utf8'));
  const ar = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', 'ar.json'), 'utf8'));

  const requiredKeys = [
    'ai.byok_confirm_title',
    'ai.byok_confirm_body',
    'ai.byok_confirm_use_key',
    'ai.byok_confirm_cancel',
    'ai.cloud_unavailable_toast'
  ];

  for (const k of requiredKeys) {
    assert.ok(en[k], `en.json must contain ${k}`);
    assert.ok(ar[k], `ar.json must contain ${k}`);
  }

  // Verify English copy
  assert.strictEqual(en['ai.byok_confirm_title'], 'Use your own AI key?');
  assert.strictEqual(en['ai.byok_confirm_body'], "Cloud AI isn't available. Your note would be sent to your provider with the key saved on this device. Nothing is sent to our servers.");
  assert.strictEqual(en['ai.byok_confirm_use_key'], 'Use my key');
  assert.strictEqual(en['ai.byok_confirm_cancel'], 'Cancel');

  // Verify Arabic copy
  assert.strictEqual(ar['ai.byok_confirm_title'], 'استخدام مفتاحك الخاص؟');
  assert.strictEqual(ar['ai.byok_confirm_body'], 'خدمة الذكاء الاصطناعي السحابية غير متاحة. ستُرسل ملاحظتك إلى مزوّدك باستخدام المفتاح المحفوظ على هذا الجهاز. لا يُرسل شيء إلى خوادمنا.');
  assert.strictEqual(ar['ai.byok_confirm_use_key'], 'استخدم مفتاحي');
  assert.strictEqual(ar['ai.byok_confirm_cancel'], 'إلغاء');

  // Verify zero emojis
  const emojiRegex = /[\u{1F300}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
  for (const k of requiredKeys) {
    assert.ok(!emojiRegex.test(en[k]), `en[${k}] must not contain emojis`);
    assert.ok(!emojiRegex.test(ar[k]), `ar[${k}] must not contain emojis`);
  }
});

test('index.html contains accessible BYOK fallback confirmation modal', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

  assert.ok(html.includes('id="modal-ai-byok-fallback"'), 'Must have modal-ai-byok-fallback');
  assert.ok(html.includes('id="ai-byok-fallback-title"'), 'Must have title element');
  assert.ok(html.includes('id="ai-byok-fallback-desc"'), 'Must have desc element');
  assert.ok(html.includes('id="ai-byok-fallback-cancel-btn"'), 'Must have cancel button');
  assert.ok(html.includes('id="ai-byok-fallback-confirm-btn"'), 'Must have confirm button');
  assert.ok(html.includes('data-i18n="ai.byok_confirm_title"'), 'Must have i18n title attribute');
  assert.ok(html.includes('data-i18n="ai.byok_confirm_body"'), 'Must have i18n body attribute');
  assert.ok(html.includes('data-i18n="ai.byok_confirm_use_key"'), 'Must have i18n confirm button attribute');
  assert.ok(html.includes('data-i18n="ai.byok_confirm_cancel"'), 'Must have i18n cancel button attribute');
});

test('fallback without confirm does not call BYOK', async () => {
  const { windowMock, documentMock } = setupTestEnvironment();
  global.window = windowMock;
  global.document = documentMock;
  global.localStorage = windowMock.localStorage;
  global.navigator = windowMock.navigator;

  let byokNetworkCalls = 0;
  global.fetch = async (url, opts) => {
    if (url.includes('api.openai.com') || url.includes('api.groq.com') || url.includes('api.anthropic.com')) {
      byokNetworkCalls++;
      return {
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'Corrected text' } }] })
      };
    }
    // Simulate cloud gateway failure
    throw new Error('AI Gateway failure');
  };

  // Configure settings: cloud mode with BYOK key
  windowMock.localStorage.setItem('mj_ai_settings', JSON.stringify({
    mode: 'cloud',
    provider: 'openai',
    apiKey: 'sk-test-secret-key-123',
    allowRemote: true
  }));
  windowMock.localStorage.setItem('mj_ai_remote_consent', 'true');

  delete require.cache[require.resolve('../js/ai-provider.js')];
  require('../js/ai-provider.js');
  const AIProvider = windowMock.AIProvider;

  // Confirm handler that stays pending (does not resolve yet)
  let resolveConfirm;
  const pendingConfirmPromise = new Promise((resolve) => {
    resolveConfirm = resolve;
  });
  AIProvider.setConfirmHandler(() => pendingConfirmPromise);

  const requestPromise = AIProvider.dispatchRequest('grammar', 'My sensitive private note');

  // Give microtasks time to run
  await new Promise(r => setTimeout(r, 20));

  // Assert BYOK has NOT been called while confirm is pending
  assert.strictEqual(byokNetworkCalls, 0, 'BYOK must NOT be called before user confirms');

  // Cancel to clean up
  resolveConfirm(false);
  await assert.rejects(requestPromise, (err) => err.cancelled === true);
  assert.strictEqual(byokNetworkCalls, 0, 'BYOK must remain uncalled when cancelled');
});

test('cancel blocks fallback to BYOK and shows calm toast', async () => {
  const { windowMock, documentMock, toasts } = setupTestEnvironment();
  global.window = windowMock;
  global.document = documentMock;
  global.localStorage = windowMock.localStorage;
  global.navigator = windowMock.navigator;

  let byokNetworkCalls = 0;
  global.fetch = async (url) => {
    if (url.includes('openai') || url.includes('groq') || url.includes('anthropic')) {
      byokNetworkCalls++;
      return { ok: true, json: async () => ({ choices: [{ message: { content: 'OK' } }] }) };
    }
    throw new Error('AI Gateway network error');
  };

  windowMock.localStorage.setItem('mj_ai_settings', JSON.stringify({
    mode: 'cloud',
    provider: 'openai',
    apiKey: 'sk-test-secret-key-123',
    allowRemote: true
  }));
  windowMock.localStorage.setItem('mj_ai_remote_consent', 'true');

  delete require.cache[require.resolve('../js/ai-provider.js')];
  require('../js/ai-provider.js');
  const AIProvider = windowMock.AIProvider;

  // User explicitly cancels
  AIProvider.setConfirmHandler(() => false);

  await assert.rejects(async () => {
    await AIProvider.dispatchRequest('grammar', 'Private thoughts');
  }, (err) => {
    assert.strictEqual(err.cancelled, true);
    return true;
  });

  assert.strictEqual(byokNetworkCalls, 0, 'BYOK provider must not be called when user cancels');
  assert.ok(toasts.length >= 1, 'At least one toast must be displayed');
  const calmToast = toasts.find(t => t.type === 'info' && t.msg.includes('Cloud AI is unavailable'));
  assert.ok(calmToast, 'Calm info toast indicating Cloud AI is unavailable must be shown');
});

test('confirm allows fallback to BYOK with key and user note text', async () => {
  const { windowMock, documentMock, toasts } = setupTestEnvironment();
  global.window = windowMock;
  global.document = documentMock;
  global.localStorage = windowMock.localStorage;
  global.navigator = windowMock.navigator;

  let capturedUrl = null;
  let capturedHeaders = null;
  let capturedBody = null;

  global.fetch = async (url, opts) => {
    if (url.includes('openai') || url.includes('groq') || url.includes('anthropic')) {
      capturedUrl = url;
      capturedHeaders = opts.headers;
      capturedBody = JSON.parse(opts.body);
      return {
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'Corrected private thoughts' } }]
        })
      };
    }
    // Cloud gateway returns error
    throw new Error('AI Gateway 503 Service Unavailable');
  };

  windowMock.localStorage.setItem('mj_ai_settings', JSON.stringify({
    mode: 'cloud',
    provider: 'openai',
    apiKey: 'sk-test-user-custom-key',
    allowRemote: true
  }));
  windowMock.localStorage.setItem('mj_ai_remote_consent', 'true');

  delete require.cache[require.resolve('../js/ai-provider.js')];
  require('../js/ai-provider.js');
  const AIProvider = windowMock.AIProvider;

  // User confirms
  AIProvider.setConfirmHandler(() => true);

  const result = await AIProvider.dispatchRequest('grammar', 'Private thoughts with typoo');

  assert.strictEqual(result, 'Corrected private thoughts');
  assert.ok(capturedUrl.includes('api.openai.com'));
  assert.strictEqual(capturedHeaders['Authorization'], 'Bearer sk-test-user-custom-key');
  assert.strictEqual(capturedBody.messages[1].content, 'Private thoughts with typoo');
});

test('unsigned-in cloud mode prompts before BYOK fallback', async () => {
  const { windowMock, documentMock, toasts } = setupTestEnvironment();
  global.window = windowMock;
  global.document = documentMock;
  global.localStorage = windowMock.localStorage;
  global.navigator = windowMock.navigator;

  // User is NOT signed in
  windowMock.SupabaseClient.client.auth.getSession = async () => ({ data: { session: null } });

  let byokCalls = 0;
  global.fetch = async (url) => {
    if (url.includes('openai')) {
      byokCalls++;
      return { ok: true, json: async () => ({ choices: [{ message: { content: 'Refined prose' } }] }) };
    }
    throw new Error('Should not reach cloud gateway');
  };

  windowMock.localStorage.setItem('mj_ai_settings', JSON.stringify({
    mode: 'cloud',
    provider: 'openai',
    apiKey: 'sk-test-secret-key-123',
    allowRemote: true
  }));
  windowMock.localStorage.setItem('mj_ai_remote_consent', 'true');

  delete require.cache[require.resolve('../js/ai-provider.js')];
  require('../js/ai-provider.js');
  const AIProvider = windowMock.AIProvider;

  // 1. Cancel blocks
  AIProvider.setConfirmHandler(() => false);
  await assert.rejects(async () => {
    await AIProvider.dispatchRequest('refine', 'Draft note');
  }, (err) => err.cancelled === true);
  assert.strictEqual(byokCalls, 0);

  // 2. Confirm allows
  AIProvider.setConfirmHandler(() => true);
  const res = await AIProvider.dispatchRequest('refine', 'Draft note');
  assert.strictEqual(res, 'Refined prose');
  assert.strictEqual(byokCalls, 1);
});

test('primary BYOK mode proceeds directly without confirm prompt', async () => {
  const { windowMock, documentMock } = setupTestEnvironment();
  global.window = windowMock;
  global.document = documentMock;
  global.localStorage = windowMock.localStorage;
  global.navigator = windowMock.navigator;

  let confirmPromptCalled = false;
  let byokCalls = 0;

  global.fetch = async (url) => {
    if (url.includes('openai')) {
      byokCalls++;
      return { ok: true, json: async () => ({ choices: [{ message: { content: 'Primary BYOK result' } }] }) };
    }
    throw new Error('Not reached');
  };

  windowMock.localStorage.setItem('mj_ai_settings', JSON.stringify({
    mode: 'byok',
    provider: 'openai',
    apiKey: 'sk-primary-key',
    allowRemote: true
  }));
  windowMock.localStorage.setItem('mj_ai_remote_consent', 'true');

  delete require.cache[require.resolve('../js/ai-provider.js')];
  require('../js/ai-provider.js');
  const AIProvider = windowMock.AIProvider;

  AIProvider.setConfirmHandler(() => {
    confirmPromptCalled = true;
    return true;
  });

  const res = await AIProvider.dispatchRequest('summarize', 'Long text');
  assert.strictEqual(res, 'Primary BYOK result');
  assert.strictEqual(byokCalls, 1);
  assert.strictEqual(confirmPromptCalled, false, 'Primary BYOK mode must not trigger fallback confirm prompt');
});

test('DOM modal defaults focus to Cancel button and Escape cancels', async () => {
  const { windowMock, documentMock } = setupTestEnvironment();
  global.window = windowMock;
  global.document = documentMock;
  global.localStorage = windowMock.localStorage;
  global.navigator = windowMock.navigator;

  delete require.cache[require.resolve('../js/ai-provider.js')];
  require('../js/ai-provider.js');
  const AIProvider = windowMock.AIProvider;

  // Clear any custom handler to exercise the DOM modal
  AIProvider.setConfirmHandler(null);

  // Test 1: Escape key cancels
  const promptPromise1 = AIProvider.promptBYOKConfirm();
  const cancelBtn = documentMock.getElementById('ai-byok-fallback-cancel-btn');
  const modal = documentMock.getElementById('modal-ai-byok-fallback');

  assert.strictEqual(documentMock.activeElement, cancelBtn, 'Cancel button must receive initial focus');
  assert.ok(modal.classList.contains('active'), 'Modal must become active');

  // Simulate Escape key
  documentMock.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault() {} });
  const result1 = await promptPromise1;
  assert.strictEqual(result1, false, 'Escape key must resolve to false (cancel)');
  assert.strictEqual(modal.classList.contains('active'), false, 'Modal must close on cancel');

  // Test 2: Cancel button click cancels
  const promptPromise2 = AIProvider.promptBYOKConfirm();
  assert.ok(modal.classList.contains('active'));
  cancelBtn.click();
  const result2 = await promptPromise2;
  assert.strictEqual(result2, false, 'Clicking Cancel button must resolve to false');

  // Test 3: Confirm button click confirms
  const promptPromise3 = AIProvider.promptBYOKConfirm();
  const confirmBtn = documentMock.getElementById('ai-byok-fallback-confirm-btn');
  assert.ok(modal.classList.contains('active'));
  confirmBtn.click();
  const result3 = await promptPromise3;
  assert.strictEqual(result3, true, 'Clicking Confirm button must resolve to true');
});
