const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function readRel(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function extractBraceBlock(css, openBraceIndex) {
  let depth = 0;
  for (let i = openBraceIndex; i < css.length; i++) {
    const ch = css[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return { text: css.slice(openBraceIndex, i + 1), end: i + 1 };
    }
  }
  return { text: '', end: css.length };
}

function reducedMotionBlocks(css) {
  const re = /@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)\s*\{/g;
  let match;
  let media = '';
  let mediaEnd = 0;
  while ((match = re.exec(css))) {
    const open = match.index + match[0].length - 1;
    const block = extractBraceBlock(css, open);
    if (block.text.includes('.section.active') && block.text.includes('#main-content')) {
      media = block.text;
      mediaEnd = block.end;
      break;
    }
  }
  const after = css.slice(mediaEnd);
  const faqAt = after.indexOf('/* FAQ');
  const attr = faqAt === -1 ? after : after.slice(0, faqAt);
  return { media, attr };
}

function blockHasSelector(block, selector) {
  if (block.includes(selector)) return true;
  if (block.includes('[data-reduced-motion="true"] ' + selector)) return true;
  if (selector.startsWith('[dir="rtl"] ')) {
    const rest = selector.slice('[dir="rtl"] '.length);
    if (block.includes('[dir="rtl"] [data-reduced-motion="true"] ' + rest)) return true;
  }
  return false;
}

const NEW_MOTION_SELECTORS = [
  '#main-content[data-nav-dir="forward"] .section.active',
  '#main-content[data-nav-dir="back"] .section.active',
  '[dir="rtl"] #main-content[data-nav-dir="forward"] .section.active',
  '[dir="rtl"] #main-content[data-nav-dir="back"] .section.active',
  '.mobile-create-menu.active .create-menu-item',
  '#modal-today-reminders .modal-content',
  '#modal-today-reminders.active .modal-content',
  '#modal-today-reminders.active #today-reminders-body > div > div:last-child > div'
];

function classList(initial) {
  const set = new Set(initial);
  return {
    add(...names) { names.forEach((name) => { if (name) set.add(name); }); },
    remove(...names) { names.forEach((name) => set.delete(name)); },
    contains(name) { return set.has(name); }
  };
}

function makeEl(id, classNames) {
  const attrs = {};
  const el = {
    id,
    attrs,
    classList: classList(classNames),
    setAttribute(name, value) { attrs[name] = String(value); },
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null; },
    removeAttribute(name) { delete attrs[name]; }
  };
  return el;
}

function loadApp(opts) {
  const hash = (opts && typeof opts.hash === "string") ? opts.hash : "";
  const sectionNames = ['dashboard', 'braindump', 'tasks', 'goals', 'calendar', 'progress', 'journal'];
  const sections = sectionNames.map((name) => makeEl('section-' + name, name === 'dashboard' ? ['section', 'active'] : ['section']));
  const navItems = sectionNames.map((name) => {
    const el = makeEl('', ['nav-item']);
    el.setAttribute('data-section', name);
    return el;
  });
  const main = makeEl('main-content', ['main-content']);
  const byId = { 'main-content': main };
  sections.forEach((el) => { byId[el.id] = el; });

  const document = {
    title: '',
    getElementById(id) { return byId[id] || null; },
    querySelector(sel) {
      if (sel === '.section.active') return sections.find((el) => el.classList.contains('active')) || null;
      const navMatch = sel.match(/^\.sidebar-nav \.nav-item\[data-section="([^"]+)"\]$/);
      if (navMatch) return navItems.find((el) => el.getAttribute('data-section') === navMatch[1]) || null;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '.section') return sections;
      if (sel === '.sidebar-nav .nav-item') return navItems;
      return [];
    }
  };

  const windowStub = {
    document,
    history: {
      pushState() {},
      replaceState() {},
      back() {}
    },
    innerWidth: 1280,
    location: { hash }
  };
  windowStub.window = windowStub;

  const sandbox = {
    window: windowStub,
    document,
    console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
    setTimeout,
    clearTimeout,
    Promise,
    Map,
    Set,
    Date,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Error
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readRel('js/app.js'), sandbox, { filename: path.join(ROOT, 'js/app.js') });
  return { App: windowStub.App, main, sections, document };
}

function loadTheme(options) {
  const store = new Map();
  const meta = {
    content: '#2A59FF',
    setAttribute(name, value) {
      if (name === 'content') this.content = String(value);
    },
    getAttribute(name) {
      return name === 'content' ? this.content : null;
    }
  };
  const document = {
    documentElement: { dataset: {} },
    body: { dataset: {} },
    querySelector(sel) {
      if (sel === 'meta[name="theme-color"]') return meta;
      return null;
    },
    querySelectorAll() { return []; }
  };
  const styles = [];
  let setStyleImpl = (arg) => {
    styles.push(arg);
    return Promise.resolve();
  };
  if (options && typeof options.setStyle === 'function') setStyleImpl = options.setStyle;
  const native = !options || options.native !== false;
  const capacitor = {
    isNativePlatform: () => native,
    Plugins: {
      SystemBars: {
        setStyle: setStyleImpl
      }
    }
  };
  if (options && options.omitBars) delete capacitor.Plugins.SystemBars;

  const sandbox = {
    document,
    localStorage: {
      getItem(key) { return store.has(key) ? store.get(key) : null; },
      setItem(key, value) { store.set(key, String(value)); }
    },
    console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
    Capacitor: capacitor,
    getComputedStyle() {
      return {
        getPropertyValue(name) {
          if (name !== '--bg-secondary') return '';
          return document.documentElement.dataset.theme === 'dark' ? '#141414' : '#FFFFFF';
        }
      };
    },
    Promise,
    Error
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readRel('js/theme.js'), sandbox, { filename: path.join(ROOT, 'js/theme.js') });
  return { Theme: sandbox.Theme, styles, meta, document, capacitor };
}

test('getNavDirection: forward, back, fromBack, isInitial, and unknown sections', () => {
  const { App } = loadApp();
  assert.equal(typeof App.getNavDirection, 'function');
  assert.equal(App.getNavDirection('dashboard', 'tasks'), 'forward');
  assert.equal(App.getNavDirection('goals', 'braindump'), 'back');
  assert.equal(App.getNavDirection('dashboard', 'tasks', { fromBack: true }), 'back');
  assert.equal(App.getNavDirection('tasks', 'goals', { fromHistory: true }), 'forward');
  assert.equal(App.getNavDirection('goals', 'dashboard', { fromHistory: true }), 'back');
  assert.equal(App.getNavDirection('journal', 'dashboard', { isInitial: true }), 'none');
  assert.equal(App.getNavDirection('tasks', 'goals', { isInitial: true, fromBack: true }), 'none');
  assert.equal(App.getNavDirection('dashboard', 'not-a-section'), 'forward');
  assert.equal(App.getNavDirection('missing', 'tasks'), 'forward');
  assert.equal(App.getNavDirection('nope', 'also-missing', { fromBack: true }), 'back');
});

test('navigate sets data-nav-dir on #main-content', () => {
  const { App, main, sections } = loadApp();
  assert.equal(main.getAttribute('data-nav-dir'), null);

  App.navigate('tasks');
  assert.equal(main.getAttribute('data-nav-dir'), 'forward');
  assert.equal(sections.find((el) => el.classList.contains('active')).id, 'section-tasks');

  App.navigate('braindump');
  assert.equal(main.getAttribute('data-nav-dir'), 'back');
  assert.equal(sections.find((el) => el.classList.contains('active')).id, 'section-braindump');

  App.navigate('goals', { fromBack: true });
  assert.equal(main.getAttribute('data-nav-dir'), 'back');

  App.navigate('journal', { isInitial: true });
  assert.equal(main.getAttribute('data-nav-dir'), 'none');

  App.navigate('calendar', { fromHistory: true });
  assert.equal(main.getAttribute('data-nav-dir'), 'back');
});

test('css/base.css removes the tap highlight globally', () => {
  const base = readRel('css/base.css');
  assert.match(base, /html\s*\{[^}]*-webkit-tap-highlight-color:\s*transparent/s);
  assert.match(base, /\*,\s*\*::before,\s*\*::after\s*\{[^}]*-webkit-tap-highlight-color:\s*transparent/s);
});

test('directional slides, create-menu stagger, and reminder sheet are in both reduced-motion blocks', () => {
  const components = readRel('css/components.css');
  const sections = readRel('css/sections.css');
  const mobile = readRel('css/mobile.css');
  const layout = readRel('css/layout.css');
  const { media, attr } = reducedMotionBlocks(components);

  assert.ok(media.length > 0, 'prefers-reduced-motion block that covers sections must exist');
  assert.match(attr, /\[data-reduced-motion="true"\]/);

  for (const selector of NEW_MOTION_SELECTORS) {
    const inSource = sections.includes(selector) || mobile.includes(selector) || components.includes(selector) || layout.includes(selector);
    assert.equal(inSource, true, 'missing motion rule for ' + selector);
    assert.equal(blockHasSelector(media, selector), true, 'prefers-reduced-motion block missing ' + selector);
    assert.equal(blockHasSelector(attr, selector), true, 'data-reduced-motion block missing ' + selector);
  }

  assert.match(sections, /@keyframes sectionSlideForward/);
  assert.match(sections, /@keyframes sectionSlideBack/);
  assert.match(sections, /translateX\(16px\)/);
  assert.match(sections, /translateX\(-16px\)/);
  assert.equal(sections.includes('sectionFadeIn'), false);
  assert.equal(layout.includes('sectionFadeIn'), false);
  assert.match(layout, /\.section\.active\s*\{[^}]*display:\s*block/s);
  assert.match(mobile, /\.mobile-create-menu\.active \.create-menu-item:nth-child\(2\)\s*\{[^}]*transition-delay:\s*30ms/s);
  assert.match(mobile, /#modal-today-reminders \.modal-content\s*\{[^}]*translateY\(-16px\)[^}]*opacity:\s*0/s);
  assert.match(mobile, /#modal-today-reminders\.active \.modal-content\s*\{[^}]*opacity:\s*1/s);
  assert.match(components, /@keyframes reminderRowIn/);
  assert.match(layout, /\.braindump-card:active[\s\S]*color-mix\(in srgb, var\(--text-primary\) 6%, transparent\)/);
  assert.match(mobile, /\.mobile-tab-bar\s*\{[^}]*env\(safe-area-inset-bottom/s);
  assert.match(mobile, /\.note-sheet-footer\s*\{[^}]*env\(safe-area-inset-bottom/s);
});

test('Theme.setMode syncs native system bar style and ignores the web', async () => {
  const native = loadTheme({ native: true });
  native.Theme.setMode('light');
  native.Theme.setMode('dark');
  assert.deepEqual(native.styles.map((item) => item.style), ['LIGHT', 'DARK']);
  assert.equal(native.meta.content, '#141414');
  assert.equal(native.document.documentElement.dataset.theme, 'dark');

  native.Theme.setMode('light');
  assert.equal(native.meta.content, '#FFFFFF');

  const previewStyles = [];
  const preview = loadTheme({
    native: true,
    setStyle(arg) {
      previewStyles.push(arg);
      return Promise.resolve();
    }
  });
  preview.Theme.preview('dark');
  assert.deepEqual(previewStyles.map((item) => item.style), ['DARK']);
  assert.equal(preview.Theme.getMode(), 'system');

  const webCalls = [];
  const web = loadTheme({
    native: false,
    setStyle(arg) {
      webCalls.push(arg);
      return Promise.resolve();
    }
  });
  web.Theme.setMode('light');
  web.Theme.setMode('dark');
  assert.equal(webCalls.length, 0);

  const rejected = loadTheme({
    native: true,
    setStyle() {
      return Promise.reject(new Error('system bars unavailable'));
    }
  });
  assert.doesNotThrow(() => rejected.Theme.setMode('light'));
  await Promise.resolve();

  const throwing = loadTheme({
    native: true,
    setStyle() {
      throw new Error('plugin missing');
    }
  });
  assert.doesNotThrow(() => throwing.Theme.setMode('dark'));

  const missing = loadTheme({ native: true, omitBars: true });
  assert.doesNotThrow(() => missing.Theme.setMode('light'));
});

test('sw.js CACHE_NAME is my-journey-v113 and cache regexes accept three digits', () => {
  const sw = readRel('sw.js');
  const match = sw.match(/const\s+CACHE_NAME\s*=\s*'my-journey-v(\d+)'/);
  assert.ok(match, 'sw.js must define CACHE_NAME');
  assert.equal(match[1], "113");
  assert.equal(match[0].includes('my-journey-v113'), true);

  const twoDigitClass = 'v9' + '[0-9]';
  const twoDigitQuantifier = /my-journey-v\\d\{2\}/;
  const files = fs.readdirSync(path.join(ROOT, 'tests')).filter((name) => name.endsWith('.test.js'));
  for (const name of files) {
    const src = fs.readFileSync(path.join(ROOT, 'tests', name), 'utf8');
    assert.equal(src.includes(twoDigitClass), false, name + ' uses a two-digit v9x cache pattern');
    assert.equal(twoDigitQuantifier.test(src), false, name + ' uses a two-digit cache quantifier');
  }
});

test('getInitialSection reads the URL hash so refresh and direct links restore the section', () => {
  const { App } = loadApp({ hash: '#tasks' });
  assert.equal(typeof App.getInitialSection, 'function');
  assert.equal(App.getInitialSection(), 'tasks');

  const { App: AppBrain } = loadApp({ hash: '#braindump' });
  assert.equal(AppBrain.getInitialSection(), 'braindump');

  const { App: AppJournal } = loadApp({ hash: '#journal' });
  assert.equal(AppJournal.getInitialSection(), 'journal');
});

test('getInitialSection falls back to dashboard for empty, unknown or non-section hashes', () => {
  const { App: AppEmpty } = loadApp({ hash: '' });
  assert.equal(AppEmpty.getInitialSection(), 'dashboard');

  const { App: AppUnknown } = loadApp({ hash: '#not-a-section' });
  assert.equal(AppUnknown.getInitialSection(), 'dashboard');

  const { App: AppAuth } = loadApp({ hash: '#auth-step-login' });
  assert.equal(AppAuth.getInitialSection(), 'dashboard');
});

test('boot navigation lands on the hashed section and marks it active', () => {
  const { App, sections } = loadApp({ hash: '#goals' });
  App.navigate(App.getInitialSection(), { isInitial: true });
  assert.equal(sections.find((el) => el.classList.contains('active')).id, 'section-goals');
});
