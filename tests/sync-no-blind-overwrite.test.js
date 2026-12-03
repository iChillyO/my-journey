/** syncSetData must not overwrite newer cloud edits or resurrect cloud deletes. */
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

function setup(cloudRows, opts = {}) {
  const store = new Map();
  const localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
    clear: () => store.clear()
  };
  const documentMock = {
    title: '', getElementById() { return null; }, querySelector() { return null; },
    querySelectorAll() { return []; }, addEventListener() {},
    createElement() { return { className: '', textContent: '', classList: { add() {}, remove() {} }, addEventListener() {} }; }
  };
  global.localStorage = localStorage;
  Object.defineProperty(global, 'navigator', { value: { onLine: true }, configurable: true, writable: true });
  global.document = documentMock;
  const upserted = [];
  const from = () => ({
    select() { return this; },
    eq() { return this; },
    in() { return this; },
    upsert(rows) { upserted.push(...rows); return Promise.resolve({ error: null }); },
    then(resolve) {
      return Promise.resolve(opts.selectError ? { data: null, error: { message: 'boom' } } : { data: cloudRows, error: null }).then(resolve);
    }
  });
  global.window = {
    localStorage, navigator: { onLine: true }, document: documentMock,
    MJStorage: { getData: () => [], setData() {}, setLocalData() {}, getTombstones: () => ({}) },
    App: { refreshActive() {}, showToast() {} },
    addEventListener() {}, dispatchEvent() {}, confirm() { return true; },
    SupabaseClient: { client: { from, auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@b.c' } } } }) } } }
  };
  if (typeof global.CustomEvent !== 'function') {
    global.CustomEvent = class CustomEvent extends Event { constructor(t, p = {}) { super(t); this.detail = p.detail || null; } };
  }
  delete require.cache[require.resolve('../js/auth.js')];
  require('../js/auth.js');
  return { auth: global.window.Auth, upserted };
}

describe('syncSetData last-write-wins guard', () => {
  test('stale local copy does not overwrite a newer cloud edit', async () => {
    const { auth, upserted } = setup([{ id: 'a', updated_at: '2026-12-03T10:00:00.000Z', deleted: false }]);
    await auth.init();
    await auth.syncSetData('mj_tasks', [{ id: 'a', title: 'stale', updatedAt: '2026-12-01T10:00:00.000Z' }]);
    assert.equal(upserted.length, 0);
  });

  test('deleted-on-another-device item is not resurrected by an older local copy', async () => {
    const { auth, upserted } = setup([{ id: 'a', updated_at: '2026-12-03T10:00:00.000Z', deleted: true }]);
    await auth.init();
    await auth.syncSetData('mj_braindump', [{ id: 'a', title: 'old note', updatedAt: '2026-12-01T10:00:00.000Z' }]);
    assert.equal(upserted.length, 0);
  });

  test('newer local edit and brand new items are uploaded', async () => {
    const { auth, upserted } = setup([{ id: 'a', updated_at: '2026-12-01T10:00:00.000Z', deleted: false }]);
    await auth.init();
    await auth.syncSetData('mj_tasks', [
      { id: 'a', title: 'edited', updatedAt: '2026-12-02T10:00:00.000Z' },
      { id: 'b', title: 'new', updatedAt: '2026-12-02T10:00:00.000Z' }
    ]);
    assert.deepEqual(upserted.map(r => r.id).sort(), ['a', 'b']);
    assert.ok(upserted.every(r => r.deleted === false));
  });

  test('a locally newer re-creation of a cloud-deleted item is uploaded', async () => {
    const { auth, upserted } = setup([{ id: 'a', updated_at: '2026-12-01T10:00:00.000Z', deleted: true }]);
    await auth.init();
    await auth.syncSetData('mj_tasks', [{ id: 'a', title: 'back', updatedAt: '2026-12-02T10:00:00.000Z' }]);
    assert.equal(upserted.length, 1);
  });

  test('when the cloud lookup fails nothing is uploaded blindly', async () => {
    const { auth, upserted } = setup([], { selectError: true });
    await auth.init();
    await auth.syncSetData('mj_tasks', [{ id: 'a', title: 'x', updatedAt: '2026-12-02T10:00:00.000Z' }]);
    assert.equal(upserted.length, 0);
  });
});
