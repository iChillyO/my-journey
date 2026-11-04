const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execSync } = require('child_process');

const root = path.join(__dirname, '..');

const SECTION_FILES = [
  'account.js',
  'appearance.js',
  'ai.js',
  'billing.js',
  'backup.js',
  'notifications.js',
  'security.js',
  'accessibility.js',
  'about.js'
];

const REQUIRED_SETTINGS_API = [
  'init',
  'getSettings',
  'getNoteSetting',
  'getNoteSettings',
  'setNoteSetting',
  'getNotificationSetting',
  'getNotificationSettings',
  'getSecuritySetting',
  'getSecuritySettings',
  'getAccessibilitySetting',
  'getAccessibilitySettings',
  'setAccessibilitySetting',
  'playNotificationSound',
  'lockApp',
  'switchTab',
  'syncControlsWithState',
  'updateStorageDisplay',
  'updateSyncStatusDisplay',
  'updatePlanDisplay',
  'exportNotesToMarkdown',
  'exportNotesToTxt',
  'captureSettingsSnapshot',
  'confirmAndSaveSettings',
  'cancelSettings',
  'onModalClosed'
];

test('every settings section file exists in js/settings/', () => {
  for (const file of SECTION_FILES) {
    const fullPath = path.join(root, 'js', 'settings', file);
    assert.ok(fs.existsSync(fullPath), 'Missing section file: ' + file);
    const stat = fs.statSync(fullPath);
    assert.ok(stat.size > 0, 'Section file must not be empty: ' + file);
  }
});

test('every settings section file is listed in sw.js ASSETS', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(sw.includes("const CACHE_NAME = 'my-journey-v55';"), 'sw.js CACHE_NAME must be my-journey-v55');
  for (const file of SECTION_FILES) {
    const expected = `./js/settings/${file}`;
    assert.ok(sw.includes(`'${expected}'`), 'sw.js ASSETS must include ' + expected);
  }
});

test('every settings section script is loaded in index.html in order after settings.js', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const baseScript = '<script src="js/settings.js"></script>';
  const basePos = html.indexOf(baseScript);
  assert.ok(basePos > -1, 'index.html must include settings.js');

  let lastPos = basePos;
  for (const file of SECTION_FILES) {
    const scriptTag = `<script src="js/settings/${file}"></script>`;
    const pos = html.indexOf(scriptTag);
    assert.ok(pos > -1, 'index.html missing script tag for: ' + file);
    assert.ok(pos > lastPos, `script tag for ${file} must appear in order after previous script`);
    lastPos = pos;
  }
});

test('js/settings.js core exposes all 25 public API methods', () => {
  const settingsCode = fs.readFileSync(path.join(root, 'js', 'settings.js'), 'utf8');
  for (const apiName of REQUIRED_SETTINGS_API) {
    assert.ok(
      settingsCode.includes(apiName),
      'js/settings.js must define public API method: ' + apiName
    );
  }
});

test('executing settings scripts in browser-like sandbox defines window.Settings with full API', () => {
  const mockLocalStorage = {
    _data: {},
    getItem(k) { return this._data[k] || null; },
    setItem(k, v) { this._data[k] = String(v); },
    removeItem(k) { delete this._data[k]; },
    clear() { this._data = {}; }
  };

  const mockDocument = {
    documentElement: {
      style: {
        setProperty() {},
        removeProperty() {}
      },
      setAttribute() {},
      getAttribute() { return 'ltr'; },
      classList: { toggle() {} }
    },
    body: {
      style: {
        setProperty() {},
        removeProperty() {}
      },
      setAttribute() {},
      removeAttribute() {},
      dataset: { theme: 'light', density: 'comfortable' },
      classList: { toggle() {}, contains() { return false; }, add() {}, remove() {} }
    },
    querySelectorAll() { return []; },
    getElementById() { return null; },
    addEventListener() {}
  };

  const context = {
    window: {},
    document: mockDocument,
    localStorage: mockLocalStorage,
    console: { log() {}, warn() {}, error() {} },
    setTimeout() {},
    clearTimeout() {},
    setInterval() {},
    clearInterval() {},
    requestAnimationFrame() {}
  };
  context.window = context;

  vm.createContext(context);

  // 1. Run js/settings.js first
  const coreCode = fs.readFileSync(path.join(root, 'js', 'settings.js'), 'utf8');
  vm.runInContext(coreCode, context);

  assert.ok(context.window.Settings, 'window.Settings must be defined after running settings.js');

  // Verify all 25 public API methods are present on window.Settings
  for (const apiName of REQUIRED_SETTINGS_API) {
    assert.equal(
      typeof context.window.Settings[apiName],
      'function',
      'Settings API method must be a function: ' + apiName
    );
  }

  // 2. Run all section files in order
  for (const file of SECTION_FILES) {
    const sectionCode = fs.readFileSync(path.join(root, 'js', 'settings', file), 'utf8');
    vm.runInContext(sectionCode, context);
  }

  // Verify section globals are defined
  const expectedGlobals = [
    'SettingsAccount',
    'SettingsAppearance',
    'SettingsAI',
    'SettingsBilling',
    'SettingsBackup',
    'SettingsNotifications',
    'SettingsSecurity',
    'SettingsAccessibility',
    'SettingsAbout'
  ];

  for (const globalName of expectedGlobals) {
    assert.ok(
      context.window[globalName],
      'Global section module must be defined: ' + globalName
    );
  }
});

test('every element ID used in js/settings.js and js/settings/*.js exists in index.html, and all main IDs are preserved', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const idMatches = [...html.matchAll(/id=["']([^"']+)["']/g)].map(m => m[1]);
  const htmlIds = new Set(idMatches);

  function extractIds(code) {
    const ids = new Set();
    const getEl = [...code.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map(m => m[1]);
    const qs = [...code.matchAll(/querySelector\(['"]#([^'"\s,.>\[]+)['"]\)/g)].map(m => m[1]);
    const qsa = [...code.matchAll(/querySelectorAll\(['"]#([^'"\s,.>\[]+)/g)].map(m => m[1]);
    [...getEl, ...qs, ...qsa].forEach(id => ids.add(id));
    return ids;
  }

  // (a) Every getElementById / querySelector ID used in js/settings.js and js/settings/*.js exists in index.html
  const allSettingsFiles = ['js/settings.js', ...SECTION_FILES.map(f => `js/settings/${f}`)];
  const allNewIds = new Set();

  for (const relPath of allSettingsFiles) {
    const code = fs.readFileSync(path.join(root, relPath), 'utf8');
    const fileIds = extractIds(code);
    for (const id of fileIds) {
      allNewIds.add(id);
      assert.ok(
        htmlIds.has(id),
        `ID "${id}" used in ${relPath} must exist in index.html`
      );
    }
  }

  // (b) Every ID that main's original settings.js used is still used somewhere in the new files
  const mainSettingsCode = execSync('git show origin/main:js/settings.js', { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  const mainIds = extractIds(mainSettingsCode);

  for (const mainId of mainIds) {
    assert.ok(
      allNewIds.has(mainId),
      `Original ID "${mainId}" from main settings.js must still be used in new settings files`
    );
  }
});
