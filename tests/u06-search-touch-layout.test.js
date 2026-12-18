const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function readRel(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function createMockElement(tag, id, attrsObj) {
  const attrs = new Map();
  const classes = new Set();
  const listeners = new Map();
  const children = [];
  const el = {
    tagName: String(tag || 'div').toUpperCase(),
    id: id || '',
    parentNode: null,
    style: {},
    dataset: {},
    children,
    value: '',
    checked: false,
    title: '',
    tabIndex: 0,
    setAttribute(name, value) {
      const str = String(value);
      attrs.set(name, str);
      if (name === 'id') this.id = str;
      if (name === 'class') {
        classes.clear();
        str.split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
      }
      if (name.startsWith('data-')) {
        const camel = name.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = str;
      }
    },
    getAttribute(name) {
      return attrs.has(name) ? attrs.get(name) : null;
    },
    removeAttribute(name) {
      attrs.delete(name);
    },
    hasAttribute(name) {
      return attrs.has(name);
    },
    appendChild(child) {
      child.parentNode = this;
      children.push(child);
      return child;
    },
    contains(target) {
      if (!target) return false;
      if (target === this) return true;
      for (const ch of children) {
        if (ch.contains && ch.contains(target)) return true;
      }
      return false;
    },
    closest(selector) {
      let cur = this;
      while (cur) {
        if (matchesSimpleSelector(cur, selector)) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    querySelectorAll(selector) {
      const out = [];
      function walk(node) {
        for (const ch of node.children || []) {
          if (matchesSimpleSelector(ch, selector)) out.push(ch);
          walk(ch);
        }
      }
      walk(this);
      return out;
    },
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(evt) {
      const event = Object.assign({
        type: 'event',
        target: this,
        defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; },
        stopPropagation() { this.stopped = true; }
      }, evt || {});
      const list = listeners.get(event.type) || [];
      list.forEach((fn) => fn(event));
      if (!event.stopped && this.parentNode && this.parentNode.dispatchEvent) {
        const bubbleEvt = Object.assign({}, event, {
          preventDefault() { event.preventDefault(); },
          stopPropagation() { event.stopPropagation(); }
        });
        this.parentNode.dispatchEvent(bubbleEvt);
      }
      return event;
    },
    focus() {
      if (this._ownerDoc) this._ownerDoc.activeElement = this;
      this.dispatchEvent({ type: 'focusin' });
    },
    scrollIntoView() {},
    classList: {
      add(...items) { items.forEach((c) => classes.add(c)); },
      remove(...items) { items.forEach((c) => classes.delete(c)); },
      toggle(c, force) {
        if (force === true) { classes.add(c); return true; }
        if (force === false) { classes.delete(c); return false; }
        if (classes.has(c)) { classes.delete(c); return false; }
        classes.add(c);
        return true;
      },
      contains(c) { return classes.has(c); }
    }
  };

  Object.defineProperty(el, 'innerHTML', {
    configurable: true,
    get() { return this._innerHtml || ''; },
    set(val) { this._innerHtml = String(val == null ? '' : val); }
  });

  Object.defineProperty(el, 'textContent', {
    get() { return this._text || ''; },
    set(val) {
      this._text = String(val == null ? '' : val);
      this._innerHtml = this._text;
    }
  });

  if (attrsObj) {
    Object.entries(attrsObj).forEach(([k, v]) => el.setAttribute(k, v));
  }
  return el;
}

function matchesSimpleSelector(el, selector) {
  if (!el || !selector) return false;
  const trimmed = String(selector).trim();
  if (trimmed.startsWith('.')) {
    return el.classList && trimmed.slice(1).split('.').every(name => el.classList.contains(name));
  }
  if (trimmed.startsWith('#')) {
    return el.id === trimmed.slice(1);
  }
  return el.tagName && el.tagName.toLowerCase() === trimmed.toLowerCase();
}

function parseResultCardsFromHtml(html, doc) {
  const cards = [];
  const cardRe = /<div\s+class="search-result-item"\s+data-flat-index="(\d+)"([^>]*)>([\s\S]*?)<\/div>\s*(?=<div\s+class="search-result-item"|<\/div>\s*<\/div>)/g;
  let m;
  while ((m = cardRe.exec(html)) !== null) {
    const attrsText = m[2];
    const body = m[3];
    const card = createMockElement('div', '', { class: 'search-result-item', 'data-flat-index': m[1] });
    card._ownerDoc = doc;
    if (attrsText.includes('tabindex="0"')) card.setAttribute('tabindex', '0');
    if (attrsText.includes('role="button"')) card.setAttribute('role', 'button');
    card._html = body;
    card.textContent = body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    cards.push(card);
  }
  return cards;
}

function createSearchHarness(options = {}) {
  const I18n = require(path.join(ROOT, 'js', 'i18n.js'));
  const locale = options.locale || 'en';
  I18n.setLocale(locale, false);

  const docListeners = new Map();
  const winListeners = new Map();
  const navigationCalls = [];
  const modalOpens = [];
  const openLayers = [];
  let activeSection = 'dashboard';

  const docRoot = createMockElement('html');
  docRoot.dir = locale === 'ar' ? 'rtl' : 'ltr';
  docRoot.setAttribute('dir', docRoot.dir);

  const docBody = createMockElement('body');
  docBody.dir = docRoot.dir;
  docBody.setAttribute('dir', docRoot.dir);

  const byId = new Map();
  function reg(el) {
    el._ownerDoc = doc;
    if (el.id) byId.set(el.id, el);
    return el;
  }

  const doc = {
    documentElement: docRoot,
    body: docBody,
    activeElement: null,
    getElementById(id) { return byId.get(id) || null; },
    querySelectorAll(sel) { return docBody.querySelectorAll(sel); },
    querySelector(sel) { return docBody.querySelector(sel); },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    dispatchKeydown(keyInit) {
      const event = Object.assign({
        type: 'keydown',
        key: '',
        ctrlKey: false,
        metaKey: false,
        target: doc.activeElement || docBody,
        defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; },
        stopPropagation() { this.stopped = true; }
      }, keyInit || {});
      if (doc.activeElement && doc.activeElement.dispatchEvent) {
        doc.activeElement.dispatchEvent(event);
      }
      if (!event.stopped) {
        (docListeners.get('keydown') || []).forEach((fn) => fn(event));
      }
      return event;
    }
  };

  docBody._ownerDoc = doc;
  const mobileSearchBtn = reg(createMockElement('button', 'mobile-search-btn', { type: 'button' }));
  const searchBtn = reg(createMockElement('button', 'search-btn', { type: 'button' }));
  const overlay = reg(createMockElement('div', 'search-overlay', { class: 'search-overlay' }));
  const container = reg(createMockElement('div', '', { class: 'search-container' }));
  const searchInput = reg(createMockElement('input', 'search-input', { class: 'search-input' }));
  const searchClose = reg(createMockElement('button', 'search-close', { class: 'search-close' }));
  const pillsContainer = reg(createMockElement('div', 'search-filter-pills', { class: 'search-filter-pills', role: 'tablist' }));
  const aiToggle = reg(createMockElement('input', 'ai-search-toggle'));
  const aiStatus = reg(createMockElement('span', 'ai-search-status'));
  const searchResults = reg(createMockElement('div', 'search-results', { class: 'search-results' }));

  const filterDefs = [
    ['all', 'All'],
    ['braindump', 'Notes'],
    ['habits', 'Habits'],
    ['goals', 'Goals'],
    ['projects', 'Projects'],
    ['tasks', 'Tasks'],
    ['journal', 'Journal']
  ];
  const pills = filterDefs.map(([f, label], idx) => {
    const pill = reg(createMockElement('button', '', {
      class: idx === 0 ? 'search-filter-pill active' : 'search-filter-pill',
      'data-filter': f,
      role: 'tab',
      'aria-selected': idx === 0 ? 'true' : 'false'
    }));
    pill.textContent = label;
    pillsContainer.appendChild(pill);
    return pill;
  });

  Object.defineProperty(searchResults, 'innerHTML', {
    get() { return this._html || ''; },
    set(val) {
      this._html = String(val || '');
      this.children.length = 0;
      parseResultCardsFromHtml(this._html, doc).forEach((card) => this.appendChild(card));
    }
  });

  docBody.appendChild(mobileSearchBtn);
  docBody.appendChild(searchBtn);
  docBody.appendChild(overlay);
  overlay.appendChild(container);
  container.appendChild(searchInput);
  container.appendChild(searchClose);
  container.appendChild(pillsContainer);
  container.appendChild(aiToggle);
  container.appendChild(aiStatus);
  container.appendChild(searchResults);

  const timers = [];
  const sampleData = options.data || {
    braindump: [{ id: 'n1', title: 'Alpha Plan Note', text: '<p>plan milestone alpha</p>' }],
    habits: [{ id: 'h1', name: 'Alpha Morning Run', streak: 4 }],
    goals: [{ id: 'g1', title: 'Alpha Goal', description: 'alpha goal desc', category: 'Career' }],
    tasks: [{ id: 't1', title: 'Alpha Task', description: 'alpha task desc', priority: 'high' }],
    journal: [{ id: 'j1', title: 'Alpha Reflection', content: 'alpha journal reflection', mood: 'good' }],
    events: [{ id: 'e1', title: 'Alpha Event', notes: 'alpha schedule', date: '2026-12-18' }]
  };

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Array,
    Object,
    Set,
    Map,
    RegExp,
    parseInt,
    isNaN,
    setTimeout(fn) { timers.push(fn); return timers.length; },
    clearTimeout() {},
    document: doc,
    window: null
  };

  const win = {
    innerWidth: options.innerWidth || 320,
    I18n,
    MobileNav: {
      isMobile() { return win.innerWidth <= 768; }
    },
    MJStorage: {
      getAllItems() { return sampleData; }
    },
    App: {
      getScrollBehavior() { return 'auto'; },
      getActiveSection() { return activeSection; },
      openLayer(id, closeFn) {
        if (!openLayers.find((l) => l.id === id)) openLayers.push({ id, close: closeFn });
      },
      closeLayer(id) {
        const idx = openLayers.findIndex((l) => l.id === id);
        if (idx === -1) return false;
        const [layer] = openLayers.splice(idx, 1);
        if (layer.close) layer.close();
        return true;
      },
      getLayers() { return openLayers.slice(); },
      navigate(sec, opts) {
        activeSection = sec;
        navigationCalls.push({ sec, opts });
      }
    },
    BrainDump: {
      openThoughtModal(id) { modalOpens.push(id); }
    },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    getComputedStyle(el) {
      return { direction: docRoot.dir === 'rtl' ? 'rtl' : 'ltr' };
    }
  };
  sandbox.window = win;
  sandbox.globalThis = sandbox;
  win.document = doc;

  vm.runInNewContext(readRel('js/search.js'), sandbox, { filename: 'js/search.js' });
  win.Search.init();

  function flushTimers() {
    while (timers.length > 0) {
      const fn = timers.shift();
      fn();
    }
  }

  return {
    I18n,
    Search: win.Search,
    window: win,
    document: doc,
    overlay,
    searchBtn,
    searchInput,
    searchClose,
    mobileSearchBtn,
    pillsContainer,
    pills,
    searchResults,
    navigationCalls,
    modalOpens,
    flushTimers,
    setDir(dir) {
      docRoot.dir = dir;
      docRoot.setAttribute('dir', dir);
      docBody.dir = dir;
      docBody.setAttribute('dir', dir);
    }
  };
}

describe('U06: Search in touch layout and physical keyboard navigation', () => {
  test('HTML & CSS wrap filter pills without clipping, hide keyboard hint in touch/narrow layouts, add focus rings, and contain zero emojis', () => {
    const html = readRel('index.html');
    const compCss = readRel('css/components.css');
    const mobileCss = readRel('css/mobile.css');

    // No inline overflow-x clipping on search filter container
    assert.ok(
      /<div class="search-filter-pills" id="search-filter-pills" role="tablist" aria-label="Filter search categories" data-i18n-aria-label="search.filter_pills_aria">/.test(html),
      'index.html #search-filter-pills must rely on CSS classes instead of inline overflow-x: auto'
    );
    assert.match(html, /id="search-input"[^>]*aria-label="Search workspace" data-i18n-aria-label="search.input_aria" role="searchbox">/);
    assert.ok(html.includes('margin-inline-end: 0.75rem;'), 'Search input icon must use logical margin-inline-end');
    assert.ok(html.includes('class="search-meta-row"'), 'Semantic search & hint row must use .search-meta-row');
    assert.ok(html.includes('id="search-keyboard-hint" class="search-keyboard-hint"'), 'Keyboard hint must expose .search-keyboard-hint hook');

    // components.css: wrap pills, hide hint on touch primary pointers, and provide visible focus outlines
    const compPills = compCss.match(/\.search-filter-pills\s*\{[^}]*\}/);
    assert.ok(compPills && compPills[0].includes('flex-wrap: wrap'), 'css/components.css .search-filter-pills must wrap cleanly');
    assert.ok(
      /@media\s*\(\s*hover:\s*none\s*\),\s*\(\s*pointer:\s*coarse\s*\)\s*\{[\s\S]*?\.search-keyboard-hint\s*\{\s*display:\s*none;\s*\}/m.test(compCss),
      'css/components.css must hide .search-keyboard-hint on touch devices'
    );
    assert.ok(compCss.includes('.search-filter-pill:focus-visible'), 'Filter pills must have a visible keyboard focus ring');
    assert.ok(compCss.includes('.search-result-item:focus-visible'), 'Search result items must have a visible keyboard focus ring');

    // mobile.css: full wrapping at <= 768px (covering 320px previews), 44px hit targets, hidden hint, and min-height: 0 scrolling
    const mobPills = mobileCss.match(/\.search-filter-pills\s*\{[^}]*\}/);
    assert.ok(mobPills && mobPills[0].includes('flex-wrap: wrap !important;') && mobPills[0].includes('overflow-x: visible !important;'),
      'css/mobile.css .search-filter-pills must wrap cleanly with visible overflow on narrow screens');
    assert.match(mobPills[0], /gap: 0 !important;/);
    assert.match(mobPills[0], /padding: 4px 0;/);
    assert.doesNotMatch(mobPills[0], /padding-(inline|block)/);
    const pillBox = mobileCss.match(/\.search-filter-pill\s*\{[^}]*\}/)[0];
    for (const rule of ['min-width: 44px;', 'min-height: 44px;', 'margin: 3px;', 'flex: none;', 'max-width: calc(100% - 6px);']) {
      assert.ok(pillBox.includes(rule), rule);
    }
    assert.doesNotMatch(compCss + mobileCss, /\.search-filter-pill::?(before|after)/);
    for (const state of ['focus', 'focus-visible']) {
      const selectors = ['filter-pill', 'close', 'result-item'].map(name => '.search-' + name + ':' + state);
      assert.ok(compCss.includes(selectors.join(',\n') + ' {\n  outline: 2px solid var(--accent-primary);'));
    }
    assert.ok(
      /\.search-keyboard-hint\s*\{\s*display:\s*none\s*!important;\s*\}/m.test(mobileCss),
      'css/mobile.css must hide .search-keyboard-hint in mobile/narrow touch layout'
    );
    const mobResults = mobileCss.match(/\.search-results\s*\{[^}]*\}/);
    assert.ok(mobResults && mobResults[0].includes('min-height: 0;'), 'Mobile .search-results must keep min-height: 0 for flexible scrolling');

    // Verify zero new prefers-reduced-motion blocks and zero emojis
    const reducedCount = [compCss, mobileCss, readRel('css/layout.css'), readRel('css/sections.css'), readRel('css/variables.css')]
      .map((css) => (css.match(/prefers-reduced-motion/g) || []).length)
      .reduce((a, b) => a + b, 0);
    assert.strictEqual(reducedCount, 3, 'CSS must keep exact 3 prefers-reduced-motion blocks');

    const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    ['index.html', 'css/components.css', 'css/mobile.css', 'js/search.js', 'sw.js', 'tests/u06-search-touch-layout.test.js'].forEach((file) => {
      assert.strictEqual(emojiRegex.test(readRel(file)), false, `${file} must contain zero emojis`);
    });
  });

  test('Touch user at 320px in English and RTL can reach and select every filter, filter results, and open a result', () => {
    for (const locale of ['en', 'ar']) {
      const h = createSearchHarness({
        locale,
        innerWidth: 320,
        data: {
          braindump: [{ id: 'n1', title: locale === 'ar' ? 'خطة ألفا' : 'Alpha Note', text: 'details' }],
          habits: [{ id: 'h1', name: locale === 'ar' ? 'ألفا جري' : 'Alpha Habit', streak: 3 }],
          goals: [{ id: 'g1', title: locale === 'ar' ? 'ألفا هدف' : 'Alpha Goal', description: 'work', category: 'Project Alpha' }],
          tasks: [{ id: 't1', title: locale === 'ar' ? 'ألفا مهمة' : 'Alpha Task', description: 'urgent', priority: 'high' }],
          journal: [{ id: 'j1', title: locale === 'ar' ? 'ألفا يومية' : 'Alpha Journal', content: 'reflection', mood: 'great' }],
          events: []
        }
      });

      h.mobileSearchBtn.focus();
      h.Search.open();
      h.flushTimers();

      assert.strictEqual(h.overlay.classList.contains('active'), true);
      assert.strictEqual(h.searchInput.placeholder, locale === 'ar' ? 'بحث' : 'Search');

      h.searchInput.value = locale === 'ar' ? 'ألفا' : 'Alpha';
      h.searchInput.dispatchEvent({ type: 'input' });
      h.flushTimers();

      assert.strictEqual(h.pills.length, 7, 'All 7 filter pills must exist');
      for (const pill of h.pills) {
        pill.dispatchEvent({ type: 'click' });
        assert.strictEqual(pill.classList.contains('active'), true, `${locale}: ${pill.dataset.filter} pill must activate on tap`);
        assert.strictEqual(pill.getAttribute('aria-selected'), 'true', `${locale}: ${pill.dataset.filter} aria-selected must update`);
        h.pills.filter((other) => other !== pill).forEach((other) => {
          assert.strictEqual(other.classList.contains('active'), false);
          assert.strictEqual(other.getAttribute('aria-selected'), 'false');
        });
      }

      // Select Tasks filter and open the resulting item
      const tasksPill = h.pills.find((p) => p.dataset.filter === 'tasks');
      tasksPill.dispatchEvent({ type: 'click' });
      const cards = h.searchResults.querySelectorAll('.search-result-item');
      assert.strictEqual(cards.length, 1, `${locale}: selecting tasks filter must show only the matching task`);

      cards[0].dispatchEvent({ type: 'click' });
      assert.strictEqual(h.overlay.classList.contains('active'), false);
      assert.strictEqual(h.navigationCalls[0].sec, 'tasks');
    }
  });

  test('Physical keyboard navigation supports Ctrl+K, LTR & RTL arrow/Home/End filter navigation, Enter on filters/results, and Escape focus restore', () => {
    const h = createSearchHarness({ locale: 'en', innerWidth: 320 });

    // 1. Open via Ctrl+K shortcut even at 320px
    h.searchBtn.focus();
    const openEvt = h.document.dispatchKeydown({ key: 'k', ctrlKey: true });
    assert.strictEqual(openEvt.defaultPrevented, true);
    h.flushTimers();
    assert.strictEqual(h.overlay.classList.contains('active'), true);
    assert.strictEqual(h.document.activeElement, h.searchInput);

    h.searchInput.value = 'Alpha';
    h.searchInput.dispatchEvent({ type: 'input' });
    h.flushTimers();

    // 2. Navigate filters in LTR with ArrowRight / ArrowLeft / End / Home
    h.pills[0].focus();
    h.document.dispatchKeydown({ key: 'ArrowRight' });
    assert.strictEqual(h.document.activeElement, h.pills[1]);
    assert.strictEqual(h.pills[1].getAttribute('aria-selected'), 'true');
    assert.strictEqual(h.searchResults.querySelectorAll('.search-result-item').length, 1, 'Notes filter must render 1 note');

    h.document.dispatchKeydown({ key: 'End' });
    assert.strictEqual(h.document.activeElement, h.pills[6]);
    assert.strictEqual(h.pills[6].dataset.filter, 'journal');

    h.document.dispatchKeydown({ key: 'Home' });
    assert.strictEqual(h.document.activeElement, h.pills[0]);
    assert.strictEqual(h.pills[0].dataset.filter, 'all');

    // 3. Switch to RTL (Arabic direction) and verify ArrowLeft advances and ArrowRight moves back
    h.setDir('rtl');
    h.pills[0].focus();
    h.document.dispatchKeydown({ key: 'ArrowLeft' });
    assert.strictEqual(h.document.activeElement, h.pills[1], 'In RTL, ArrowLeft moves to next filter pill');
    h.document.dispatchKeydown({ key: 'ArrowRight' });
    assert.strictEqual(h.document.activeElement, h.pills[0], 'In RTL, ArrowRight returns to previous filter pill');
    h.setDir('ltr');

    // 4. ArrowDown from input + Enter opens highlighted result and avoids yanking focus back to #search-btn
    h.searchInput.focus();
    h.document.dispatchKeydown({ key: 'ArrowDown' });
    assert.strictEqual(h.document.activeElement, h.searchInput);
    const cards = h.searchResults.querySelectorAll('.search-result-item');
    assert.strictEqual(cards[0].classList.contains('keyboard-selected'), true);
    assert.strictEqual(cards[0].getAttribute('tabindex'), '0');
    assert.strictEqual(cards[0].getAttribute('role'), 'button');

    // Moving focus to a filter pill and pressing Enter must NOT open the stale result
    h.pills[4].focus();
    assert.equal(h.document.dispatchKeydown({ key: 'Enter' }).defaultPrevented, false);
    assert.strictEqual(cards[0].classList.contains('keyboard-selected'), false);
    assert.strictEqual(h.navigationCalls.length, 0, 'Enter on a focused filter pill must not activate a search result');

    // ArrowDown while on a filter pill moves highlight and focus to the first result card, so Enter opens it
    h.document.dispatchKeydown({ key: 'ArrowDown' });
    const filteredCards = h.searchResults.querySelectorAll('.search-result-item');
    assert.strictEqual(h.document.activeElement, filteredCards[0]);
    h.document.dispatchKeydown({ key: 'Enter' });
    assert.strictEqual(h.overlay.classList.contains('active'), false);
    assert.strictEqual(h.navigationCalls.length, 1);
    assert.notStrictEqual(h.document.activeElement, h.searchBtn, 'Opening a result must not restore focus back to search trigger button');

    // 5. Clearing input resets stale pill counts, and Escape restores focus to trigger button
    h.searchBtn.focus();
    h.Search.open();
    h.flushTimers();
    h.searchInput.value = 'Alpha';
    h.searchInput.dispatchEvent({ type: 'input' });
    h.flushTimers();
    assert.ok(h.pills[0].innerHTML.includes('pill-count'));

    h.searchInput.value = '';
    h.searchInput.dispatchEvent({ type: 'input' });
    h.flushTimers();
    assert.strictEqual(h.pills[0].textContent, 'All', 'Clearing query must clear stale counts on filter pills');
    assert.strictEqual(h.pills[0].innerHTML.includes('pill-count'), false, 'Clearing query must remove pill-count badge markup');

    h.document.dispatchKeydown({ key: 'Escape' });
    assert.strictEqual(h.overlay.classList.contains('active'), false);
    assert.strictEqual(h.document.activeElement, h.searchBtn, 'Escape must restore focus to prior trigger button');
  });

  test('Tab focus reanchors arrows and Enter opens the focused result once', () => {
    const h = createSearchHarness();
    h.Search.open();
    h.flushTimers();
    h.searchInput.value = 'Alpha';
    h.searchInput.dispatchEvent({ type: 'input' });
    h.flushTimers();
    const cards = h.searchResults.querySelectorAll('.search-result-item');
    h.document.dispatchKeydown({ key: 'ArrowDown' });
    cards[2].focus();
    assert.equal(cards[0].classList.contains('keyboard-selected'), false);
    assert.equal(cards[2].classList.contains('keyboard-selected'), true);
    h.document.dispatchKeydown({ key: 'ArrowUp' });
    assert.equal(h.document.activeElement, cards[1]);
    h.document.dispatchKeydown({ key: 'Enter' });
    assert.equal(h.navigationCalls.length, 1);
    assert.equal(h.navigationCalls[0].sec, 'progress');
  });

  test('Input arrows retain typing focus and Enter routes to the highlighted item', () => {
    const h = createSearchHarness();
    h.Search.open();
    h.flushTimers();
    h.searchInput.value = 'Alpha';
    h.searchInput.dispatchEvent({ type: 'input' });
    h.flushTimers();
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp']) {
      h.document.dispatchKeydown({ key });
      assert.equal(h.document.activeElement, h.searchInput);
    }
    assert.equal(h.document.dispatchKeydown({ key: 'Enter' }).defaultPrevented, true);
    assert.equal(h.navigationCalls.length, 1);
    assert.equal(h.navigationCalls[0].sec, 'progress');
  });

  test('Localized model startup stays visible until ready or failed', () => {
    for (const locale of ['en', 'ar']) {
      for (const end of ['ready', 'failed']) {
        const h = createSearchHarness({ locale });
        const status = h.document.getElementById('ai-search-status');
        const toggle = h.document.getElementById('ai-search-toggle');
        let report;
        h.window.AISearch = { initModel(progress, callback) { report = callback; } };
        toggle.checked = true;
        toggle.dispatchEvent({ type: 'change' });
        const started = h.I18n.t('search.ai_model_downloading');
        report(started);
        h.flushTimers();
        assert.equal(status.textContent, started);
        assert.equal(status.style.display, 'inline');
        const message = h.I18n.t('search.ai_model_' + end);
        report(message);
        assert.equal(status.textContent, message);
        h.flushTimers();
        assert.equal(status.style.display, 'none');
      }
    }
  });

  test('Service worker CACHE_NAME is bumped to my-journey-v115', () => {
    const sw = readRel('sw.js');
    assert.ok(sw.includes("const CACHE_NAME = 'my-journey-v115';"));
  });
});
