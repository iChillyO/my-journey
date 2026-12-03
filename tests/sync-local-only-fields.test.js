/** Sync keeps local-only fields (no cloud column) when the cloud copy wins. */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

function createLocalStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    }
  };
}

function setupMockEnv() {
  const localStorage = createLocalStorage();
  const documentMock = {
    title: '',
    getElementById() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    createElement() {
      return {
        className: '',
        textContent: '',
        classList: { add() {}, remove() {} },
        addEventListener() {}
      };
    }
  };
  const navigatorMock = { onLine: true };

  global.localStorage = localStorage;
  Object.defineProperty(global, 'navigator', {
    value: navigatorMock,
    configurable: true,
    writable: true
  });
  global.document = documentMock;

  const tombstonesStore = {};
  const dataStore = {};

  const storageMock = {
    getData(key) { return dataStore[key] || []; },
    setData(key, val) { dataStore[key] = val; },
    setLocalData(key, val) { dataStore[key] = val; },
    getTombstones(key) { return key ? (tombstonesStore[key] || {}) : tombstonesStore; },
    recordTombstone(key, id) {
      if (!tombstonesStore[key]) tombstonesStore[key] = {};
      tombstonesStore[key][id] = Date.now();
    },
    clearTombstone(key, id) {
      if (tombstonesStore[key] && tombstonesStore[key][id]) {
        delete tombstonesStore[key][id];
      }
    }
  };

  global.window = {
    localStorage,
    navigator: navigatorMock,
    document: documentMock,
    MJStorage: storageMock,
    App: { refreshActive() {}, showToast() {} },
    addEventListener() {},
    dispatchEvent() {},
    confirm() { return true; }
  };

  if (typeof global.CustomEvent !== 'function') {
    global.CustomEvent = class CustomEvent extends Event {
      constructor(type, params = {}) {
        super(type);
        this.detail = params.detail || null;
      }
    };
  }

  // Clear module cache to load fresh auth module
  delete require.cache[require.resolve('../js/auth.js')];
  require('../js/auth.js');

  return {
    localStorage,
    tombstonesStore,
    dataStore,
    storageMock,
    auth: global.window.Auth
  };
}

describe('Sync keeps fields the cloud schema cannot store', () => {
  test('cloud copy wins on equal timestamps but local-only fields survive', () => {
    const { auth } = setupMockEnv();
    const local = [
      { id: 'h1', name: 'Run', updatedAt: '2026-12-01T10:00:00.000Z', streak: 7, history: ['2026-11-30'], isChallenge: true, challengeDays: 30 },
      { id: 'g1', title: 'Goal', updatedAt: '2026-12-01T10:00:00.000Z', pitfalls: ['procrastination'] }
    ];
    const cloud = [
      { id: 'h1', name: 'Run (cloud)', updatedAt: '2026-12-01T10:00:00.000Z', entries: {} },
      { id: 'g1', title: 'Goal (cloud)', updatedAt: '2026-12-02T10:00:00.000Z' }
    ];
    const { merged } = auth.mergeCollections(local, cloud, {});
    const by = Object.fromEntries(merged.map(i => [i.id, i]));
    assert.equal(by.h1.name, 'Run (cloud)');
    assert.equal(by.h1.streak, 7);
    assert.deepEqual(by.h1.history, ['2026-11-30']);
    assert.equal(by.h1.isChallenge, true);
    assert.equal(by.h1.challengeDays, 30);
    assert.equal(by.g1.title, 'Goal (cloud)');
    assert.deepEqual(by.g1.pitfalls, ['procrastination']);
  });

  test('cloud values are never overwritten by stale local copies of the same field', () => {
    const { auth } = setupMockEnv();
    const { merged } = auth.mergeCollections(
      [{ id: 'a', title: 'old', updatedAt: '2026-12-01T00:00:00.000Z', color: 'red' }],
      [{ id: 'a', title: 'new', updatedAt: '2026-12-01T00:00:00.000Z', color: 'blue' }],
      {}
    );
    assert.equal(merged[0].color, 'blue');
    assert.equal(merged[0].title, 'new');
  });

  test('items only in the cloud are returned unchanged', () => {
    const { auth } = setupMockEnv();
    const cloudItem = { id: 'z', title: 'cloud only', updatedAt: '2026-12-01T00:00:00.000Z' };
    const { merged } = auth.mergeCollections([], [cloudItem], {});
    assert.deepEqual(merged, [cloudItem]);
  });
});
