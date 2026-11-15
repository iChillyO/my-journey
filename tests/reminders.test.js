const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function setupTestEnv() {
  const localStorageData = {};
  const mockLocalStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(localStorageData, k) ? localStorageData[k] : null),
    setItem: (k, v) => { localStorageData[k] = String(v); },
    removeItem: (k) => { delete localStorageData[k]; },
    clear: () => { Object.keys(localStorageData).forEach(k => delete localStorageData[k]); }
  };

  const documentListeners = {};
  const elements = {};

  function getOrCreateElement(id) {
    if (!elements[id]) {
      elements[id] = {
        id,
        textContent: '',
        style: {},
        classList: {
          contains: () => false,
          add: () => {},
          remove: () => {}
        },
        querySelector: () => null,
        addEventListener: () => {}
      };
    }
    return elements[id];
  }

  const collections = {
    mj_tasks: [],
    mj_goals: [],
    mj_habits: []
  };

  const toasts = [];
  const playedSounds = [];

  const sandbox = {
    console,
    Date,
    Set,
    JSON,
    String,
    Boolean,
    Object,
    Array,
    setTimeout,
    clearTimeout,
    setInterval: (fn, ms) => {
      const id = setInterval(fn, ms);
      if (id && typeof id.unref === 'function') id.unref();
      return id;
    },
    clearInterval: (id) => clearInterval(id),
    localStorage: mockLocalStorage,
    document: {
      hidden: false,
      addEventListener: (event, handler) => {
        if (!documentListeners[event]) documentListeners[event] = [];
        documentListeners[event].push(handler);
      },
      getElementById: (id) => getOrCreateElement(id),
      querySelector: () => null
    },
    navigator: {
      serviceWorker: {
        ready: Promise.resolve({
          showNotification: async () => {}
        }),
        addEventListener: () => {}
      }
    },
    window: {
      localStorage: mockLocalStorage,
      Storage: {
        getData: (k) => collections[k] || [],
        getItem: (k, id) => (collections[k] || []).find(item => item.id === id) || null,
        updateItem: (k, id, updates) => {
          const list = collections[k] || [];
          const idx = list.findIndex(item => item.id === id);
          if (idx !== -1) {
            Object.assign(list[idx], updates);
            return list[idx];
          }
          return null;
        }
      },
      App: {
        showToast: (msg, type) => {
          toasts.push({ msg, type });
        },
        navigate: () => {}
      },
      Settings: {
        getNotificationSettings: () => ({
          enabled: true,
          dailyReminder: true,
          dailyReminderTime: '00:00',
          dueReminders: true,
          streakReminders: true,
          sound: 'chime'
        }),
        playNotificationSound: () => {
          playedSounds.push('chime');
        }
      },
      I18n: {
        t: (k) => k
      },
      escapeHTML: (str) => str
    }
  };

  sandbox.window.document = sandbox.document;
  sandbox.window.navigator = sandbox.navigator;

  const remindersCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'reminders.js'), 'utf8');
  vm.createContext(sandbox);
  vm.runInContext(remindersCode, sandbox);

  return {
    sandbox,
    Reminders: sandbox.window.Reminders,
    collections,
    toasts,
    playedSounds,
    localStorageData,
    documentListeners,
    elements,
    triggerVisibilityChange: (hidden) => {
      sandbox.document.hidden = hidden;
      const handlers = documentListeners['visibilitychange'] || [];
      handlers.forEach(h => h());
    }
  };
}

function getLocalTodayStr() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

test('Reminders module exports expected public methods', () => {
  const env = setupTestEnv();
  const api = env.Reminders;
  assert.strictEqual(typeof api.init, 'function');
  assert.strictEqual(typeof api.sendNotification, 'function');
  assert.strictEqual(typeof api.checkAllReminders, 'function');
  assert.strictEqual(typeof api.getTodayAlertsSummary, 'function');
  assert.strictEqual(typeof api.updateRemindersBadge, 'function');
  assert.strictEqual(typeof api.getTodayStr, 'function');
  assert.strictEqual(typeof api.isTomorrow, 'function');
});

test('getTodayStr and isTomorrow use local date getters zero-padded', () => {
  const env = setupTestEnv();
  const expectedToday = getLocalTodayStr();
  assert.strictEqual(env.Reminders.getTodayStr(), expectedToday);

  // Near midnight test: 23:59:59
  const lateNight = new Date(2026, 10, 15, 23, 59, 59);
  assert.strictEqual(env.Reminders.getTodayStr(lateNight), '2026-11-15');

  // Near midnight test: 00:00:01
  const earlyMorning = new Date(2026, 10, 16, 0, 0, 1);
  assert.strictEqual(env.Reminders.getTodayStr(earlyMorning), '2026-11-16');

  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const y = tomorrowDate.getFullYear();
  const m = String(tomorrowDate.getMonth() + 1).padStart(2, '0');
  const d = String(tomorrowDate.getDate()).padStart(2, '0');
  const expectedTomorrow = `${y}-${m}-${d}`;

  assert.strictEqual(env.Reminders.isTomorrow(expectedTomorrow), true);
  assert.strictEqual(env.Reminders.isTomorrow(expectedToday), false);
  assert.strictEqual(env.Reminders.isTomorrow(''), false);
  assert.strictEqual(env.Reminders.isTomorrow(null), false);
});

test('checkTaskReminders sends toast and marks tag as notified for overdue tasks', async () => {
  const env = setupTestEnv();
  const today = getLocalTodayStr();
  env.collections.mj_tasks = [
    { id: 'task-1', title: 'Submit assignment', dueDate: '2020-01-01', status: 'todo' }
  ];

  env.Reminders.checkAllReminders();
  await new Promise(r => setTimeout(r, 10));

  assert.strictEqual(env.toasts.length, 1);
  assert.ok(env.toasts[0].msg.includes('Submit assignment'));

  // A second check should be prevented by deduplication
  env.toasts.length = 0;
  env.Reminders.checkAllReminders();
  await new Promise(r => setTimeout(r, 10));

  assert.strictEqual(env.toasts.length, 0, 'Must not re-notify already notified tasks');
});

test('tab visibilitychange updates badges but NEVER pops up toast reminders', async () => {
  const env = setupTestEnv();
  const today = getLocalTodayStr();

  // Set up pending task
  env.collections.mj_tasks = [
    { id: 'task-overdue-tab', title: 'Pending task', dueDate: '2020-01-01', status: 'todo' }
  ];

  // Initialize reminders (which executes the initial check)
  env.Reminders.init();
  await new Promise(r => setTimeout(r, 10));

  // Clear initial toasts
  env.toasts.length = 0;
  env.playedSounds.length = 0;

  // Simulate user switching away from tab and returning back
  env.triggerVisibilityChange(true); // tab hidden
  assert.strictEqual(env.toasts.length, 0);

  env.triggerVisibilityChange(false); // tab visible again
  await new Promise(r => setTimeout(r, 10));

  assert.strictEqual(env.toasts.length, 0, 'Returning to tab must not trigger any toast alerts');
  assert.strictEqual(env.playedSounds.length, 0, 'Returning to tab must not play notification sounds');

  // Verify badges are updated
  const badge = env.elements['reminders-badge-count'];
  assert.strictEqual(badge.textContent, '1', 'Badge count should be updated');
  assert.strictEqual(badge.style.display, 'inline-block');
});

test('init is idempotent: multiple calls do not add duplicate visibilitychange listeners', () => {
  const env = setupTestEnv();
  env.Reminders.init();
  const countAfterFirstInit = (env.documentListeners['visibilitychange'] || []).length;

  env.Reminders.init();
  env.Reminders.init();
  const countAfterMultipleInits = (env.documentListeners['visibilitychange'] || []).length;

  assert.strictEqual(countAfterFirstInit, 1, 'First init adds one visibilitychange listener');
  assert.strictEqual(countAfterMultipleInits, 1, 'Multiple inits must not add duplicate listeners');
});

test('completed habits in h.entries are not falsely treated as uncompleted reminders', async () => {
  const env = setupTestEnv();
  const today = getLocalTodayStr();

  env.collections.mj_habits = [
    {
      id: 'habit-1',
      name: 'Drink Water',
      entries: { [today]: true }
    }
  ];

  const summary = env.Reminders.getTodayAlertsSummary();
  assert.strictEqual(summary.pendingHabits.length, 0, 'Habit completed today in entries must not be pending');

  env.Reminders.checkAllReminders();
  await new Promise(r => setTimeout(r, 10));

  assert.strictEqual(env.toasts.length, 0, 'No daily habit reminder should fire for completed habits');
});

test('zero emojis exist in reminders.js', () => {
  const code = fs.readFileSync(path.join(__dirname, '..', 'js', 'reminders.js'), 'utf8');
  const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
  const match = code.match(emojiRegex);
  assert.strictEqual(match, null, 'js/reminders.js must contain zero emojis');
});
