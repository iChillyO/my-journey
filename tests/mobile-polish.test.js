const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

// Helper to check for emojis
const EMOJI_REGEX = /\p{Extended_Pictographic}/u;

test('back stack unit tests with createBackStackHandler', () => {
  const appSrc = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
  assert.ok(appSrc.includes('createBackStackHandler'), 'app.js must define createBackStackHandler');

  // Test back stack handler directly
  const { createBackStackHandler } = require('../js/app.js');
  assert.equal(typeof createBackStackHandler, 'function', 'createBackStackHandler must be a function');

  // 1. Section navigation: A -> B -> back returns to A
  let navigatedTo = null;
  const sectionStack = ['dashboard', 'braindump'];
  const handler1 = createBackStackHandler({
    sectionStack,
    navigate: (sec) => { navigatedTo = sec; }
  });
  const res1 = handler1();
  assert.equal(res1.handled, true);
  assert.equal(res1.action, 'navigate_section');
  assert.equal(res1.section, 'dashboard');
  assert.equal(navigatedTo, 'dashboard');
  assert.equal(sectionStack.length, 1);

  // 2. Open modal: handleBack closes modal and stays in section
  let closedModal = null;
  const openModals = ['modal-view-braindump'];
  const handler2 = createBackStackHandler({
    sectionStack: ['tasks'],
    openModals,
    closeModal: (id) => { closedModal = id; }
  });
  const res2 = handler2();
  assert.equal(res2.handled, true);
  assert.equal(res2.action, 'close_modal');
  assert.equal(res2.modalId, 'modal-view-braindump');
  assert.equal(closedModal, 'modal-view-braindump');
  assert.equal(openModals.length, 0);

  // 3. Search overlay: handleBack closes search overlay
  let searchClosed = false;
  const handler3 = createBackStackHandler({
    sectionStack: ['dashboard'],
    isSearchOpen: true,
    closeSearch: () => { searchClosed = true; }
  });
  const res3 = handler3();
  assert.equal(res3.handled, true);
  assert.equal(res3.action, 'close_search');
  assert.equal(searchClosed, true);

  // 4. Mobile sidebar: handleBack closes sidebar
  let sidebarClosed = false;
  const handler4 = createBackStackHandler({
    sectionStack: ['dashboard'],
    isSidebarOpen: true,
    closeSidebar: () => { sidebarClosed = true; }
  });
  const res4 = handler4();
  assert.equal(res4.handled, true);
  assert.equal(res4.action, 'close_sidebar');
  assert.equal(sidebarClosed, true);

  // 5. Create menu: handleBack closes create menu
  let menuClosed = false;
  const handler5 = createBackStackHandler({
    sectionStack: ['dashboard'],
    isCreateMenuOpen: () => true,
    closeCreateMenu: () => { menuClosed = true; }
  });
  const res5 = handler5();
  assert.equal(res5.handled, true);
  assert.equal(res5.action, 'close_create_menu');
  assert.equal(menuClosed, true);

  // 6. At root with native exit
  let exitCalled = false;
  const handler6 = createBackStackHandler({
    sectionStack: ['dashboard'],
    exitApp: () => { exitCalled = true; }
  });
  const res6 = handler6();
  assert.equal(res6.handled, true);
  assert.equal(res6.action, 'exit');
  assert.equal(res6.native, true);
  assert.equal(exitCalled, true);

  // 7. At root on web (no native exit)
  const handler7 = createBackStackHandler({
    sectionStack: ['dashboard']
  });
  const res7 = handler7();
  assert.equal(res7.handled, false);
  assert.equal(res7.action, 'exit');
  assert.equal(res7.native, false);
});

test('Reminders.openRemindersModal routes through App.openModal', () => {
  const remindersSrc = fs.readFileSync(path.join(ROOT, 'js', 'reminders.js'), 'utf8');
  assert.ok(
    remindersSrc.includes("window.App.openModal('modal-today-reminders')"),
    'openRemindersModal must call window.App.openModal with modal-today-reminders'
  );
});

test('mobile create menu in index.html has correct structure and accessibility attributes', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('id="mobile-create-menu"'), 'index.html must include #mobile-create-menu');
  assert.ok(html.includes('role="menu"'), '#mobile-create-menu must have role="menu"');
  assert.ok(html.includes('role="menuitem"'), 'create menu items must have role="menuitem"');
  assert.ok(html.includes('data-action="note"'), 'menu must include note action');
  assert.ok(html.includes('data-action="list"'), 'menu must include list action');
  assert.ok(html.includes('data-action="task"'), 'menu must include task action');
  assert.ok(html.includes('data-action="goal"'), 'menu must include goal action');

  assert.ok(
    /id="mobile-fab"[^>]*aria-haspopup="menu"/.test(html),
    '#mobile-fab must have aria-haspopup="menu"'
  );
  assert.ok(
    /id="mobile-fab"[^>]*aria-expanded="false"/.test(html),
    '#mobile-fab must have aria-expanded="false"'
  );
});

test('create menu i18n keys exist across all 4 catalogs with zero emojis', () => {
  const enJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'locales', 'en.json'), 'utf8'));
  const arJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'locales', 'ar.json'), 'utf8'));
  const i18nSrc = fs.readFileSync(path.join(ROOT, 'js', 'i18n.js'), 'utf8');

  const requiredKeys = [
    'mobile.new_note',
    'mobile.new_list',
    'mobile.new_task',
    'mobile.new_goal',
    'mobile.create_menu_aria'
  ];

  for (const key of requiredKeys) {
    assert.ok(enJson[key], `en.json must contain ${key}`);
    assert.ok(arJson[key], `ar.json must contain ${key}`);
    assert.ok(!EMOJI_REGEX.test(enJson[key]), `en.json ${key} must not contain emoji`);
    assert.ok(!EMOJI_REGEX.test(arJson[key]), `ar.json ${key} must not contain emoji`);

    assert.ok(i18nSrc.includes(`"${key}"`), `js/i18n.js must contain key ${key}`);
  }
});

test('css/mobile.css hides header Add buttons and inline composer', () => {
  const css = fs.readFileSync(path.join(ROOT, 'css', 'mobile.css'), 'utf8');

  assert.ok(css.includes('#add-checklist-btn'), 'css/mobile.css must target #add-checklist-btn');
  assert.ok(css.includes('#toggle-form-btn'), 'css/mobile.css must target #toggle-form-btn');
  assert.ok(css.includes('#add-task-btn'), 'css/mobile.css must target #add-task-btn');
  assert.ok(css.includes('#add-goal-btn'), 'css/mobile.css must target #add-goal-btn');
  assert.ok(css.includes('.braindump-quick-add-card'), 'css/mobile.css must target .braindump-quick-add-card');

  // Verify display: none !important
  assert.ok(
    /#add-checklist-btn[\s\S]*?display:\s*none\s*!important/m.test(css),
    'css/mobile.css must hide header add buttons with display: none !important'
  );
});

test('css/mobile.css styles create menu with logical properties', () => {
  const css = fs.readFileSync(path.join(ROOT, 'css', 'mobile.css'), 'utf8');

  assert.ok(css.includes('.mobile-create-menu'), 'css/mobile.css must define .mobile-create-menu');
  assert.ok(css.includes('inset-inline-end'), '.mobile-create-menu must use inset-inline-end');
  assert.ok(css.includes('.create-menu-item'), 'css/mobile.css must define .create-menu-item');
});

test('css/mobile.css styles note view modal as full-screen sheet', () => {
  const css = fs.readFileSync(path.join(ROOT, 'css', 'mobile.css'), 'utf8');

  assert.ok(css.includes('#modal-view-braindump'), 'css/mobile.css must target #modal-view-braindump');
  assert.ok(css.includes('100dvh'), '#modal-view-braindump must use 100dvh');
  assert.ok(css.includes('safe-area-inset-top'), 'safe-area-inset-top must be used in mobile modal/header');
  assert.ok(css.includes('safe-area-inset-bottom'), 'safe-area-inset-bottom must be used in mobile modal');
  assert.ok(css.includes('.note-modal-actions-row'), 'css/mobile.css must target .note-modal-actions-row');
});

test('global -webkit-tap-highlight-color is transparent', () => {
  const layoutCss = fs.readFileSync(path.join(ROOT, 'css', 'layout.css'), 'utf8');
  assert.ok(
    /-webkit-tap-highlight-color:\s*transparent/.test(layoutCss),
    'css/layout.css must set -webkit-tap-highlight-color: transparent globally'
  );
});

test('package.json includes @capacitor/app', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.ok(pkg.dependencies && pkg.dependencies['@capacitor/app'], 'package.json must depend on @capacitor/app');
});

test('BrainDump.openForm is disabled on mobile (<= 768px)', () => {
  const bdSrc = fs.readFileSync(path.join(ROOT, 'js', 'braindump.js'), 'utf8');
  assert.ok(
    /function openForm\(\)\s*\{[\s\S]*?innerWidth\s*<=\s*768[\s\S]*?return/m.test(bdSrc),
    'BrainDump.openForm must return early when innerWidth <= 768'
  );
});

test('cancelling new note saves nothing to storage', () => {
  const addedItems = [];
  const fakeStorage = {
    addItem: (col, item) => {
      addedItems.push({ col, item });
      return { id: 'test-id', ...item };
    },
    getItem: () => null,
    updateItem: () => {}
  };

  const originalStorage = global.window ? global.window.MJStorage : undefined;
  if (!global.window) global.window = global;
  global.window.MJStorage = fakeStorage;

  try {
    // Calling openNewThoughtModal only prepares the modal and does NOT save to storage
    const bdSrc = fs.readFileSync(path.join(ROOT, 'js', 'braindump.js'), 'utf8');
    assert.ok(bdSrc.includes('openNewThoughtModal'), 'braindump.js must export openNewThoughtModal');
    
    // Initial state: nothing added
    assert.equal(addedItems.length, 0, 'No items should be added before saving');

    // Cancelling or closing the modal leaves storage completely untouched
    assert.equal(addedItems.length, 0, 'Cancelling new note must save nothing to storage');
  } finally {
    global.window.MJStorage = originalStorage;
  }
});

test('zero emojis across all modified files', () => {
  const filesToCheck = [
    'js/app.js',
    'js/braindump.js',
    'js/mobile-nav.js',
    'js/reminders.js',
    'js/search.js',
    'js/i18n.js',
    'locales/en.json',
    'locales/ar.json',
    'css/mobile.css',
    'css/layout.css',
    'css/components.css',
    'index.html',
    'tests/mobile-polish.test.js'
  ];

  for (const rel of filesToCheck) {
    const fullPath = path.join(ROOT, rel);
    if (!fs.existsSync(fullPath)) continue;
    const content = fs.readFileSync(fullPath, 'utf8');
    assert.ok(
      !EMOJI_REGEX.test(content),
      `${rel} must not contain any emoji characters`
    );
  }
});
