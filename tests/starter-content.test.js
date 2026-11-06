const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

// Helper to create an isolated browser-like environment for StarterContent tests
function createEnvironment() {
  const store = {};
  const localStorageMock = {
    getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
    removeItem(k) { delete store[k]; },
    clear() { Object.keys(store).forEach(k => delete store[k]); }
  };

  const collections = {
    mj_braindump: [],
    mj_goals: [],
    mj_tasks: [],
    mj_habits: [],
    mj_journal: [],
    mj_events: [],
    mj_folders: []
  };

  let idCounter = 1;
  const storageMock = {
    getData(key) {
      return (collections[key] || []).slice();
    },
    setData(key, list) {
      collections[key] = (list || []).slice();
      localStorageMock.setItem(key, JSON.stringify(collections[key]));
      return collections[key];
    },
    addItem(key, item) {
      const list = collections[key] || (collections[key] = []);
      const newItem = {
        ...item,
        id: item.id || ('id-' + idCounter++),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      list.push(newItem);
      this.setData(key, list);
      return newItem;
    },
    deleteItem(key, id) {
      const list = collections[key] || [];
      collections[key] = list.filter(item => item && item.id !== id);
      this.setData(key, collections[key]);
    },
    generateId() {
      return 'gen-' + idCounter++;
    }
  };

  const windowMock = {
    localStorage: localStorageMock,
    Storage: storageMock,
    I18n: null
  };

  return { store, localStorageMock, collections, storageMock, windowMock };
}

test('seeds once on empty store and creates all required starter items', () => {
  const env = createEnvironment();
  global.window = env.windowMock;
  global.localStorage = env.localStorageMock;

  // Load i18n
  delete require.cache[require.resolve('../js/i18n.js')];
  const I18n = require('../js/i18n.js');
  global.window.I18n = I18n;

  // Load starter content
  delete require.cache[require.resolve('../js/starter-content.js')];
  const StarterContent = require('../js/starter-content.js');

  assert.strictEqual(StarterContent.isSeeded(), false);

  const seeded = StarterContent.init();
  assert.strictEqual(seeded, true, 'init() must return true on fresh empty store');
  assert.strictEqual(StarterContent.isSeeded(), true);
  assert.strictEqual(env.localStorageMock.getItem('starterSeeded'), 'true');

  // Verify notes (Brain Dump)
  const notes = env.storageMock.getData('mj_braindump');
  assert.strictEqual(notes.length, 3, 'Must seed 3 starter notes');
  assert.ok(notes.every(n => n.isStarter === true), 'Every starter note must have isStarter: true');
  assert.strictEqual(notes[0].title, 'Welcome to My Journey');
  assert.strictEqual(notes[1].title, 'How to use Brain Dump');
  assert.strictEqual(notes[2].title, 'Tips: folders, search and shortcuts');

  // Verify goal with 3 milestones (one done, two not done)
  const goals = env.storageMock.getData('mj_goals');
  assert.strictEqual(goals.length, 1, 'Must seed 1 goal');
  assert.strictEqual(goals[0].isStarter, true);
  assert.strictEqual(goals[0].title, 'Build a daily habit');
  assert.strictEqual(goals[0].milestones.length, 3, 'Goal must have 3 milestones');
  assert.strictEqual(goals[0].milestones[0].completed, true, 'First milestone must be done');
  assert.strictEqual(goals[0].milestones[1].completed, false, 'Second milestone must not be done');
  assert.strictEqual(goals[0].milestones[2].completed, false, 'Third milestone must not be done');

  // Verify tasks (4 tasks, one completed)
  const tasks = env.storageMock.getData('mj_tasks');
  assert.strictEqual(tasks.length, 4, 'Must seed 4 starter tasks');
  assert.ok(tasks.every(t => t.isStarter === true), 'Every starter task must have isStarter: true');
  const doneTasks = tasks.filter(t => t.status === 'done');
  const todoTasks = tasks.filter(t => t.status === 'todo');
  assert.strictEqual(doneTasks.length, 1, 'Exactly one task must be completed');
  assert.strictEqual(todoTasks.length, 3, 'Three tasks must be todo');
  assert.strictEqual(doneTasks[0].title, 'Mark this one done');

  // Verify habits (2 habits)
  const habits = env.storageMock.getData('mj_habits');
  assert.strictEqual(habits.length, 2, 'Must seed 2 habits');
  assert.ok(habits.every(h => h.isStarter === true), 'Every starter habit must have isStarter: true');
  assert.strictEqual(habits[0].name, 'Drink water');
  assert.strictEqual(habits[1].name, 'Read 10 minutes');

  // Verify journal (1 entry)
  const journal = env.storageMock.getData('mj_journal');
  assert.strictEqual(journal.length, 1, 'Must seed 1 journal entry');
  assert.strictEqual(journal[0].isStarter, true);
  assert.strictEqual(journal[0].title, 'My first entry');

  // Verify calendar event tomorrow
  const events = env.storageMock.getData('mj_events');
  assert.strictEqual(events.length, 1, 'Must seed 1 event');
  assert.strictEqual(events[0].isStarter, true);
  assert.strictEqual(events[0].title, 'Plan my week');
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  assert.strictEqual(events[0].date, tomorrow.toISOString().split('T')[0]);

  // Verify banner state
  assert.strictEqual(StarterContent.hasStarterItems(), true);
  assert.strictEqual(StarterContent.shouldShowBanner(), true);
});

test('does not seed when data exists in any collection', () => {
  const env = createEnvironment();
  // Existing user task
  env.collections.mj_tasks = [{ id: 'user-task-1', title: 'Existing Task', isStarter: false }];
  global.window = env.windowMock;
  global.localStorage = env.localStorageMock;

  delete require.cache[require.resolve('../js/starter-content.js')];
  const StarterContent = require('../js/starter-content.js');

  const seeded = StarterContent.init();
  assert.strictEqual(seeded, false, 'init() must return false when collections already contain data');
  assert.strictEqual(StarterContent.isSeeded(), true, 'Must mark starterSeeded so it never seeds later');
  assert.strictEqual(env.storageMock.getData('mj_tasks').length, 1, 'Existing data must not be overwritten');
  assert.strictEqual(env.storageMock.getData('mj_braindump').length, 0, 'No starter notes inserted');
  assert.strictEqual(env.storageMock.getData('mj_goals').length, 0, 'No starter goals inserted');
});

test('does not reseed after flag set even if collections are empty', () => {
  const env = createEnvironment();
  env.localStorageMock.setItem('starterSeeded', 'true');
  global.window = env.windowMock;
  global.localStorage = env.localStorageMock;

  delete require.cache[require.resolve('../js/starter-content.js')];
  const StarterContent = require('../js/starter-content.js');

  const seeded = StarterContent.init();
  assert.strictEqual(seeded, false, 'Must not seed if starterSeeded flag is already set');
  assert.strictEqual(env.storageMock.getData('mj_braindump').length, 0);
  assert.strictEqual(env.storageMock.getData('mj_goals').length, 0);
  assert.strictEqual(env.storageMock.getData('mj_tasks').length, 0);
});

test('"Remove samples" deletes only isStarter items', () => {
  const env = createEnvironment();
  global.window = env.windowMock;
  global.localStorage = env.localStorageMock;

  delete require.cache[require.resolve('../js/i18n.js')];
  global.window.I18n = require('../js/i18n.js');

  delete require.cache[require.resolve('../js/starter-content.js')];
  const StarterContent = require('../js/starter-content.js');

  StarterContent.init();

  // Add real user items across collections
  env.storageMock.addItem('mj_braindump', { title: 'User Note 1', isStarter: false });
  env.storageMock.addItem('mj_tasks', { title: 'User Task 1', status: 'todo', isStarter: false });
  env.storageMock.addItem('mj_goals', { title: 'User Goal 1', milestones: [], isStarter: false });

  assert.strictEqual(env.storageMock.getData('mj_braindump').length, 4);
  assert.strictEqual(env.storageMock.getData('mj_tasks').length, 5);
  assert.strictEqual(env.storageMock.getData('mj_goals').length, 2);

  // Remove samples
  const removed = StarterContent.removeStarterContent();
  assert.ok(removed > 0, 'Should remove starter items');

  // Assert user items remain
  const remainingNotes = env.storageMock.getData('mj_braindump');
  assert.strictEqual(remainingNotes.length, 1);
  assert.strictEqual(remainingNotes[0].title, 'User Note 1');
  assert.strictEqual(remainingNotes[0].isStarter, false);

  const remainingTasks = env.storageMock.getData('mj_tasks');
  assert.strictEqual(remainingTasks.length, 1);
  assert.strictEqual(remainingTasks[0].title, 'User Task 1');

  const remainingGoals = env.storageMock.getData('mj_goals');
  assert.strictEqual(remainingGoals.length, 1);
  assert.strictEqual(remainingGoals[0].title, 'User Goal 1');

  // Assert collections with only starter items are now empty
  assert.strictEqual(env.storageMock.getData('mj_habits').length, 0);
  assert.strictEqual(env.storageMock.getData('mj_journal').length, 0);
  assert.strictEqual(env.storageMock.getData('mj_events').length, 0);

  // Assert banner is hidden
  assert.strictEqual(StarterContent.hasStarterItems(), false);
  assert.strictEqual(StarterContent.shouldShowBanner(), false);
});

test('EN and AR keys exist for all starter items and contain zero emojis', () => {
  const enPath = path.join(root, 'locales', 'en.json');
  const arPath = path.join(root, 'locales', 'ar.json');
  const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));
  const ar = JSON.parse(fs.readFileSync(arPath, 'utf8'));

  const starterKeys = [
    'starter.banner_title',
    'starter.banner_desc',
    'starter.remove_samples_btn',
    'starter.samples_removed',
    'starter.note_welcome_title',
    'starter.note_welcome_body',
    'starter.note_braindump_title',
    'starter.note_braindump_body',
    'starter.note_tips_title',
    'starter.note_tips_body',
    'starter.goal_title',
    'starter.goal_desc',
    'starter.goal_category',
    'starter.goal_pitfalls',
    'starter.goal_milestone_1',
    'starter.goal_milestone_2',
    'starter.goal_milestone_3',
    'starter.task_1_title',
    'starter.task_1_desc',
    'starter.task_2_title',
    'starter.task_2_desc',
    'starter.task_3_title',
    'starter.task_3_desc',
    'starter.task_4_title',
    'starter.task_4_desc',
    'starter.habit_water_name',
    'starter.habit_read_name',
    'starter.journal_title',
    'starter.journal_content',
    'starter.event_title',
    'starter.event_notes'
  ];

  const emojiRegex = /[\u{1F300}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

  starterKeys.forEach(k => {
    assert.ok(typeof en[k] === 'string' && en[k].length > 0, 'EN must have key: ' + k);
    assert.ok(typeof ar[k] === 'string' && ar[k].length > 0, 'AR must have key: ' + k);
    assert.ok(!emojiRegex.test(en[k]), 'EN key must have zero emojis: ' + k);
    assert.ok(!emojiRegex.test(ar[k]), 'AR key must have zero emojis: ' + k);
  });
});

test('index.html loads starter-content.js and sw.js precaches it with bumped CACHE_NAME', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

  assert.ok(html.includes('<script src="js/starter-content.js"></script>'), 'index.html must include script tag');
  assert.ok(sw.includes("'./js/starter-content.js'"), 'sw.js ASSETS must include ./js/starter-content.js');
  assert.ok(sw.includes("const CACHE_NAME = 'my-journey-v56';"), 'sw.js CACHE_NAME must be my-journey-v56');
});
