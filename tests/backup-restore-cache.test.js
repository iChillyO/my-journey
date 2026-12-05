/**
 * Test suite for JSON backup restore and safety snapshot undo.
 * Verifies that restoreFromJSON and restoreSafetySnapshot write collection
 * keys via Storage.setData so that in-memory cache, IndexedDB, and localStorage
 * mirror stay consistent and do not revert on reload.
 */

const { test } = require('node:test');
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

function createFakeIndexedDB() {
  const databases = new Map();

  function makeDb(record) {
    return {
      objectStoreNames: {
        contains(name) {
          return record.stores.has(name);
        }
      },
      createObjectStore(name) {
        record.stores.set(name, new Map());
        return {};
      },
      transaction(storeNames) {
        const names = Array.isArray(storeNames) ? storeNames : [storeNames];
        return {
          objectStore(name) {
            if (!names.includes(name) || !record.stores.has(name)) {
              throw new Error('Missing object store ' + name);
            }
            const map = record.stores.get(name);
            return {
              put(item) {
                const key = Object.prototype.hasOwnProperty.call(item, 'key') ? item.key : item.id;
                map.set(key, JSON.parse(JSON.stringify(item)));
                const req = {};
                queueMicrotask(() => {
                  if (typeof req.onsuccess === 'function') req.onsuccess();
                });
                return req;
              },
              get(key) {
                const req = {};
                queueMicrotask(() => {
                  req.result = map.has(key) ? map.get(key) : undefined;
                  if (typeof req.onsuccess === 'function') req.onsuccess();
                });
                return req;
              },
              getAll() {
                const req = {};
                queueMicrotask(() => {
                  req.result = Array.from(map.values());
                  if (typeof req.onsuccess === 'function') req.onsuccess();
                });
                return req;
              },
              delete(key) {
                map.delete(key);
                const req = {};
                queueMicrotask(() => {
                  if (typeof req.onsuccess === 'function') req.onsuccess();
                });
                return req;
              },
              clear() {
                map.clear();
                const req = {};
                queueMicrotask(() => {
                  if (typeof req.onsuccess === 'function') req.onsuccess();
                });
                return req;
              }
            };
          }
        };
      }
    };
  }

  return {
    api: {
      open(name, version) {
        let record = databases.get(name);
        if (!record) {
          record = { version: 0, stores: new Map() };
          databases.set(name, record);
        }
        const req = {
          result: null,
          error: null,
          onsuccess: null,
          onerror: null,
          onupgradeneeded: null
        };
        queueMicrotask(() => {
          try {
            req.result = makeDb(record);
            if (record.version < version && typeof req.onupgradeneeded === 'function') {
              req.onupgradeneeded({ target: req });
            }
            record.version = version;
            if (typeof req.onsuccess === 'function') req.onsuccess({ target: req });
          } catch (err) {
            req.error = err;
            if (typeof req.onerror === 'function') req.onerror({ target: req });
          }
        });
        return req;
      }
    },
    read(dbName, storeName, key) {
      const record = databases.get(dbName);
      if (!record || !record.stores.has(storeName)) return null;
      return record.stores.get(storeName).get(key) || null;
    }
  };
}

function setupTestEnvironment() {
  const localStorage = createLocalStorage();
  const idb = createFakeIndexedDB();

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
  global.window = {
    localStorage,
    navigator: navigatorMock,
    document: documentMock,
    indexedDB: idb.api,
    addEventListener() {},
    dispatchEvent() {},
    confirm() { return true; },
    App: {
      showToast() {},
      navigate() {}
    },
    Settings: {
      loadSettings() {},
      applySettings() {},
      updateStorageDisplay() {}
    }
  };

  if (typeof global.CustomEvent !== 'function') {
    global.CustomEvent = class CustomEvent extends Event {
      constructor(type, params = {}) {
        super(type);
        this.detail = params.detail || null;
      }
    };
  }

  delete require.cache[require.resolve('../js/storage.js')];
  delete require.cache[require.resolve('../js/backup.js')];

  require('../js/storage.js');
  require('../js/backup.js');

  return { localStorage, idb, Storage: global.window.MJStorage, Backup: global.window.Backup };
}

test('restoreFromJSON and restoreSafetySnapshot source no longer do raw localStorage.setItem for KEYS', () => {
  const backupSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'backup.js'), 'utf8');

  // Find restoreSafetySnapshot function body
  const snapFnStart = backupSrc.indexOf('function restoreSafetySnapshot()');
  assert.ok(snapFnStart !== -1, 'restoreSafetySnapshot function must exist');
  const snapFnEnd = backupSrc.indexOf('function inspectFile(', snapFnStart);
  assert.ok(snapFnEnd > snapFnStart);
  const snapFnBody = backupSrc.slice(snapFnStart, snapFnEnd);

  // Assert it does not call localStorage.setItem(key, ...)
  assert.equal(
    snapFnBody.includes('localStorage.setItem(key,'),
    false,
    'restoreSafetySnapshot must not write KEYS collections with raw localStorage.setItem'
  );
  assert.ok(
    snapFnBody.includes('MJStorage.setData(key,'),
    'restoreSafetySnapshot must write KEYS collections via MJStorage.setData'
  );

  // Find restoreFromJSON function body
  const restoreFnStart = backupSrc.indexOf('function restoreFromJSON(');
  assert.ok(restoreFnStart !== -1, 'restoreFromJSON function must exist');
  const restoreFnEnd = backupSrc.indexOf('function importMarkdown(', restoreFnStart);
  assert.ok(restoreFnEnd > restoreFnStart);
  const restoreFnBody = backupSrc.slice(restoreFnStart, restoreFnEnd);

  // Assert it does not call localStorage.setItem(key, ...)
  assert.equal(
    restoreFnBody.includes('localStorage.setItem(key,'),
    false,
    'restoreFromJSON must not write KEYS collections with raw localStorage.setItem'
  );
  assert.ok(
    restoreFnBody.includes('MJStorage.setData(key,'),
    'restoreFromJSON must write KEYS collections via MJStorage.setData'
  );
});

test('after restoreFromJSON overwrite, Storage.getData(key) equals the restored list immediately', async () => {
  const { Storage, Backup, idb, localStorage } = setupTestEnvironment();
  await Storage.ready();

  const preImportItem = {
    id: 'note-pre-1',
    title: 'Pre-existing Note',
    content: 'Initial text before restore',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  };
  Storage.setData('mj_braindump', [preImportItem]);

  // Verify initial state
  const initialData = Storage.getData('mj_braindump');
  assert.equal(initialData.length, 1);
  assert.equal(initialData[0].id, 'note-pre-1');

  // Restored data
  const restoredItem = {
    id: 'note-restored-1',
    title: 'Restored Note',
    content: 'Imported from backup archive',
    createdAt: '2026-02-01T00:00:00.000Z',
    updatedAt: '2026-02-01T00:00:00.000Z'
  };

  const backupPayload = {
    version: '2.0.0',
    data: {
      mj_braindump: [restoredItem]
    }
  };

  // Perform overwrite restore
  const result = Backup.restoreFromJSON(backupPayload, 'overwrite', false);
  assert.equal(result.success, true);
  assert.equal(result.count, 1);

  // Storage.getData must immediately reflect the restored item, not the stale cache
  const afterData = Storage.getData('mj_braindump');
  assert.equal(afterData.length, 1);
  assert.equal(afterData[0].id, 'note-restored-1');
  assert.equal(afterData[0].title, 'Restored Note');

  // localStorage mirror must also be updated
  const lsData = JSON.parse(localStorage.getItem('mj_braindump'));
  assert.equal(lsData.length, 1);
  assert.equal(lsData[0].id, 'note-restored-1');

  // IndexedDB must also be updated
  await new Promise(r => setTimeout(r, 10));
  const idbRecord = idb.read('MyJourneyDB', 'collections', 'mj_braindump');
  assert.ok(idbRecord && Array.isArray(idbRecord.data));
  assert.equal(idbRecord.data[0].id, 'note-restored-1');
});

test('simulate IDB wins on init: stale cache bug vs fixed Storage.setData path', async () => {
  const { Storage, Backup, idb, localStorage } = setupTestEnvironment();
  await Storage.ready();

  const originalTask = {
    id: 'task-orig-1',
    title: 'Original Task in IndexedDB',
    status: 'todo',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  };
  Storage.setData('mj_tasks', [originalTask]);
  await new Promise(r => setTimeout(r, 10));

  // Verify IDB has original task
  const idbBefore = idb.read('MyJourneyDB', 'collections', 'mj_tasks');
  assert.equal(idbBefore.data[0].id, 'task-orig-1');

  const incomingTask = {
    id: 'task-imported-1',
    title: 'Imported Task from File',
    status: 'done',
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z'
  };

  // Perform restore with fixed path
  Backup.restoreFromJSON({ data: { mj_tasks: [incomingTask] } }, 'overwrite', false);

  // In-memory cache is updated immediately
  const tasksNow = Storage.getData('mj_tasks');
  assert.equal(tasksNow.length, 1);
  assert.equal(tasksNow[0].id, 'task-imported-1');

  // Wait for IDB async write
  await new Promise(r => setTimeout(r, 10));

  // IndexedDB has the restored task
  const idbAfter = idb.read('MyJourneyDB', 'collections', 'mj_tasks');
  assert.equal(idbAfter.data.length, 1);
  assert.equal(idbAfter.data[0].id, 'task-imported-1');

  // Simulate page reload / Storage.init():
  // Re-initializing Storage from IndexedDB must rehydrate the restored task, not revert to original
  await Storage.init();
  const tasksAfterInit = Storage.getData('mj_tasks');
  assert.equal(tasksAfterInit.length, 1);
  assert.equal(tasksAfterInit[0].id, 'task-imported-1');
});

test('undo path: restoreSafetySnapshot updates Storage.getData back to snapshot lists', async () => {
  const { Storage, Backup, idb } = setupTestEnvironment();
  await Storage.ready();

  const initialGoal = {
    id: 'goal-snap-1',
    title: 'Initial Safety Goal',
    category: 'Personal',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  };
  Storage.setData('mj_goals', [initialGoal]);

  // Create safety snapshot before import
  const snapCreated = Backup.createSafetySnapshot();
  assert.equal(snapCreated, true);

  // Now overwrite with new data
  const newGoal = {
    id: 'goal-new-2',
    title: 'Overwritten Goal',
    category: 'Career',
    createdAt: '2026-02-01T00:00:00.000Z',
    updatedAt: '2026-02-01T00:00:00.000Z'
  };
  Backup.restoreFromJSON({ data: { mj_goals: [newGoal] } }, 'overwrite', false);

  // Verify state is overwritten
  assert.equal(Storage.getData('mj_goals')[0].id, 'goal-new-2');

  // Trigger Undo via restoreSafetySnapshot
  const undoResult = Backup.restoreSafetySnapshot();
  assert.equal(undoResult, true);

  // Storage.getData must revert to initial snapshot state
  const revertedGoals = Storage.getData('mj_goals');
  assert.equal(revertedGoals.length, 1);
  assert.equal(revertedGoals[0].id, 'goal-snap-1');
  assert.equal(revertedGoals[0].title, 'Initial Safety Goal');

  // IndexedDB must also reflect reverted state
  await new Promise(r => setTimeout(r, 10));
  const idbReverted = idb.read('MyJourneyDB', 'collections', 'mj_goals');
  assert.equal(idbReverted.data[0].id, 'goal-snap-1');
});

test('Storage.importAll delegates to Backup.restoreFromJSON and updates Storage cache', async () => {
  const { Storage, idb } = setupTestEnvironment();
  await Storage.ready();

  const journalEntry = {
    id: 'journal-import-1',
    title: 'Imported Journal Entry',
    date: '2026-04-01',
    content: 'Reflective thoughts',
    createdAt: '2026-04-01T00:00:00.000Z',
    updatedAt: '2026-04-01T00:00:00.000Z'
  };

  const jsonStr = JSON.stringify({
    data: {
      mj_journal: [journalEntry]
    }
  });

  Storage.importAll(jsonStr, { mode: 'overwrite' });

  // Storage cache must have the entry
  const journalData = Storage.getData('mj_journal');
  assert.equal(journalData.length, 1);
  assert.equal(journalData[0].id, 'journal-import-1');

  // IndexedDB must have the entry
  await new Promise(r => setTimeout(r, 10));
  const idbRecord = idb.read('MyJourneyDB', 'collections', 'mj_journal');
  assert.equal(idbRecord.data[0].id, 'journal-import-1');
});


test('overwrite restore fully replaces local data: missing collections in backup are cleared', async () => {
  const { Storage, Backup, idb, localStorage } = setupTestEnvironment();
  await Storage.ready();

  const preBraindump = {
    id: 'note-pre-1',
    title: 'Pre-existing Note',
    createdAt: '2026-01-01T00:00:00.000Z'
  };
  const preTask = {
    id: 'task-pre-1',
    title: 'Pre-existing Task',
    status: 'todo',
    createdAt: '2026-01-01T00:00:00.000Z'
  };
  const preGoal = {
    id: 'goal-pre-1',
    title: 'Pre-existing Goal',
    createdAt: '2026-01-01T00:00:00.000Z'
  };

  Storage.setData('mj_braindump', [preBraindump]);
  Storage.setData('mj_tasks', [preTask]);
  Storage.setData('mj_goals', [preGoal]);
  await new Promise(r => setTimeout(r, 10));

  assert.equal(Storage.getData('mj_braindump').length, 1);
  assert.equal(Storage.getData('mj_tasks').length, 1);
  assert.equal(Storage.getData('mj_goals').length, 1);

  const incomingBraindump = {
    id: 'note-new-1',
    title: 'Restored Note',
    createdAt: '2026-05-01T00:00:00.000Z'
  };

  // Backup payload contains ONLY mj_braindump; mj_tasks and mj_goals are absent
  const backupPayload = {
    version: '2.0.0',
    data: {
      mj_braindump: [incomingBraindump]
    }
  };

  const beforeRestore = Date.now();
  const res = Backup.restoreFromJSON(backupPayload, 'overwrite', false);
  assert.equal(res.success, true);
  assert.equal(res.count, 1);

  const checkRestoredNote = (list) => {
    assert.equal(list.length, 1);
    assert.equal(list[0].id, incomingBraindump.id);
    assert.equal(list[0].title, incomingBraindump.title);
    assert.equal(list[0].createdAt, incomingBraindump.createdAt);
    assert.ok(Date.parse(list[0].updatedAt) >= beforeRestore, 'restored item updatedAt must be stamped to current time');
  };

  // In-memory cache must reflect full replacement: braindump is incoming, missing collections become []
  checkRestoredNote(Storage.getData('mj_braindump'));
  assert.deepEqual(Storage.getData('mj_tasks'), []);
  assert.deepEqual(Storage.getData('mj_goals'), []);

  // localStorage mirror must also be cleared for missing collections
  checkRestoredNote(JSON.parse(localStorage.getItem('mj_braindump')));
  assert.deepEqual(JSON.parse(localStorage.getItem('mj_tasks')), []);
  assert.deepEqual(JSON.parse(localStorage.getItem('mj_goals')), []);

  // IndexedDB records must be updated
  await new Promise(r => setTimeout(r, 10));
  const idbTasks = idb.read('MyJourneyDB', 'collections', 'mj_tasks');
  assert.deepEqual(idbTasks.data, []);
  const idbGoals = idb.read('MyJourneyDB', 'collections', 'mj_goals');
  assert.deepEqual(idbGoals.data, []);

  // Simulate reload / Storage.init(): rehydration from IDB must still keep missing collections cleared
  await Storage.init();
  assert.deepEqual(Storage.getData('mj_tasks'), []);
  assert.deepEqual(Storage.getData('mj_goals'), []);
  checkRestoredNote(Storage.getData('mj_braindump'));
});

test('merge restore preserves existing data when collections are missing in backup', async () => {
  const { Storage, Backup } = setupTestEnvironment();
  await Storage.ready();

  const existingTask = {
    id: 'task-keep-1',
    title: 'Keep this task',
    status: 'todo',
    createdAt: '2026-01-01T00:00:00.000Z'
  };
  Storage.setData('mj_tasks', [existingTask]);
  await new Promise(r => setTimeout(r, 10));

  const incomingNote = {
    id: 'note-merge-1',
    title: 'New note from merge',
    createdAt: '2026-06-01T00:00:00.000Z'
  };

  // Backup missing mj_tasks
  const backupPayload = {
    version: '2.0.0',
    data: {
      mj_braindump: [incomingNote]
    }
  };

  const beforeMerge = Date.now();
  const res = Backup.restoreFromJSON(backupPayload, 'merge', false);
  assert.equal(res.success, true);

  // mj_tasks must NOT be cleared by merge
  assert.deepEqual(Storage.getData('mj_tasks'), [existingTask]);
  // mj_braindump has incoming note with createdAt intact and updatedAt stamped
  const mergedBraindump = Storage.getData('mj_braindump');
  assert.equal(mergedBraindump.length, 1);
  assert.equal(mergedBraindump[0].id, incomingNote.id);
  assert.equal(mergedBraindump[0].title, incomingNote.title);
  assert.equal(mergedBraindump[0].createdAt, incomingNote.createdAt);
  assert.ok(Date.parse(mergedBraindump[0].updatedAt) >= beforeMerge);
});

test('overwrite restore creates safety snapshot that can undo full replacement including cleared collections', async () => {
  const { Storage, Backup } = setupTestEnvironment();
  await Storage.ready();

  const originalBraindump = {
    id: 'note-undo-orig',
    title: 'Original Braindump',
    createdAt: '2026-01-01T00:00:00.000Z'
  };
  const originalTask = {
    id: 'task-undo-orig',
    title: 'Original Task',
    status: 'todo',
    createdAt: '2026-01-01T00:00:00.000Z'
  };
  Storage.setData('mj_braindump', [originalBraindump]);
  Storage.setData('mj_tasks', [originalTask]);

  // Overwrite restore with default saveSnapshot = true
  const incomingNote = {
    id: 'note-undo-incoming',
    title: 'Overwritten Braindump',
    createdAt: '2026-07-01T00:00:00.000Z'
  };
  Backup.restoreFromJSON({ data: { mj_braindump: [incomingNote] } }, 'overwrite', true);

  // Verify overwritten state: tasks cleared, braindump replaced
  assert.deepEqual(Storage.getData('mj_tasks'), []);
  const overwrittenNotes = Storage.getData('mj_braindump');
  assert.equal(overwrittenNotes.length, 1);
  assert.equal(overwrittenNotes[0].id, incomingNote.id);
  assert.equal(overwrittenNotes[0].createdAt, incomingNote.createdAt);

  // Undo via restoreSafetySnapshot
  const beforeUndo = Date.now();
  const undoResult = Backup.restoreSafetySnapshot();
  assert.equal(undoResult, true);

  // Both braindump and tasks must be restored to original state with updatedAt stamped
  const revertedTasks = Storage.getData('mj_tasks');
  assert.equal(revertedTasks.length, 1);
  assert.equal(revertedTasks[0].id, originalTask.id);
  assert.equal(revertedTasks[0].createdAt, originalTask.createdAt);
  assert.ok(Date.parse(revertedTasks[0].updatedAt) >= beforeUndo);

  const revertedNotes = Storage.getData('mj_braindump');
  assert.equal(revertedNotes.length, 1);
  assert.equal(revertedNotes[0].id, originalBraindump.id);
  assert.equal(revertedNotes[0].createdAt, originalBraindump.createdAt);
  assert.ok(Date.parse(revertedNotes[0].updatedAt) >= beforeUndo);
});

test('Storage.restoreSnapshot stamps updatedAt while preserving createdAt', async () => {
  const { Storage } = setupTestEnvironment();
  await Storage.ready();

  Storage.setData('mj_tasks', [{
    id: 'snap-task-1',
    title: 'Snapshot Task',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z'
  }]);
  const snap = await Storage.saveSnapshot('Older snapshot');
  Storage.setData('mj_tasks', []);

  const beforeRestore = Date.now();
  const ok = await Storage.restoreSnapshot(snap.id);
  assert.equal(ok, true);

  const restored = Storage.getData('mj_tasks');
  assert.equal(restored.length, 1);
  assert.equal(restored[0].id, 'snap-task-1');
  assert.equal(restored[0].createdAt, '2026-01-01T00:00:00.000Z');
  assert.ok(Date.parse(restored[0].updatedAt) >= beforeRestore);
});
