const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

test('mobile files exist on disk and are non-empty', () => {
  const cssPath = path.join(ROOT, 'css', 'mobile.css');
  const jsPath = path.join(ROOT, 'js', 'mobile-nav.js');

  assert.ok(fs.existsSync(cssPath), 'css/mobile.css must exist');
  assert.ok(fs.existsSync(jsPath), 'js/mobile-nav.js must exist');

  const cssContent = fs.readFileSync(cssPath, 'utf8').trim();
  const jsContent = fs.readFileSync(jsPath, 'utf8').trim();

  assert.ok(cssContent.length > 500, 'css/mobile.css must not be empty');
  assert.ok(jsContent.length > 500, 'js/mobile-nav.js must not be empty');
});

test('mobile files are registered in sw.js ASSETS', () => {
  const swPath = path.join(ROOT, 'sw.js');
  const sw = fs.readFileSync(swPath, 'utf8');

  assert.ok(sw.includes("'./css/mobile.css'"), 'sw.js ASSETS must list ./css/mobile.css');
  assert.ok(sw.includes("'./js/mobile-nav.js'"), 'sw.js ASSETS must list ./js/mobile-nav.js');

  // Verify CACHE_NAME bumped
  const cacheNameMatch = sw.match(/CACHE_NAME\s*=\s*['"]([^'"]+)['"]/);
  assert.ok(cacheNameMatch, 'sw.js must define CACHE_NAME');
  assert.equal(cacheNameMatch[1], 'my-journey-v78', 'sw.js CACHE_NAME must be bumped to my-journey-v78');
});

test('mobile assets and markup exist in index.html', () => {
  const htmlPath = path.join(ROOT, 'index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  // Stylesheet tag
  assert.ok(
    html.includes('<link rel="stylesheet" href="css/mobile.css">'),
    'index.html must include link to css/mobile.css'
  );

  // Script tag
  assert.ok(
    html.includes('<script src="js/mobile-nav.js"></script>'),
    'index.html must include script tag for js/mobile-nav.js'
  );

  // Tab bar markup and 5 tabs
  assert.ok(html.includes('class="mobile-tab-bar"'), 'index.html must include mobile-tab-bar');
  assert.ok(html.includes('data-section="dashboard"'), 'index.html tab bar must include dashboard tab');
  assert.ok(html.includes('data-section="braindump"'), 'index.html tab bar must include notes tab');
  assert.ok(html.includes('data-section="tasks"'), 'index.html tab bar must include tasks tab');
  assert.ok(html.includes('data-section="goals"'), 'index.html tab bar must include goals tab');
  assert.ok(html.includes('id="mobile-tab-more"'), 'index.html tab bar must include more tab');

  // Floating Action Button
  assert.ok(html.includes('class="mobile-fab"'), 'index.html must include mobile-fab');
});

test('all rules in css/mobile.css are strictly inside a max-width: 768px media query', () => {
  const cssPath = path.join(ROOT, 'css', 'mobile.css');
  const rawCss = fs.readFileSync(cssPath, 'utf8');

  // Strip comments
  const noComments = rawCss.replace(/\/\*[\s\S]*?\*\//g, '').trim();

  // File must start with @media (max-width: 768px) {
  const mediaMatch = noComments.match(/^@media\s*\(\s*max-width:\s*768px\s*\)\s*\{/);
  assert.ok(mediaMatch, 'css/mobile.css must begin with @media (max-width: 768px) {');

  // Verify that the media query spans the entire stylesheet
  let depth = 0;
  let closedAt = -1;
  for (let i = 0; i < noComments.length; i++) {
    const ch = noComments[i];
    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        closedAt = i;
        break;
      }
      assert.ok(depth > 0, `Brace closed unexpectedly below 0 at index ${i}`);
    }
  }

  assert.equal(depth, 0, 'Braces must balance to 0');
  // Everything after closedAt must be whitespace
  const remainder = noComments.slice(closedAt + 1).trim();
  assert.equal(remainder, '', 'No CSS rules may exist outside @media (max-width: 768px)');
});

test('tab labels and mobile action keys exist in EN and AR catalogs without emojis', () => {
  const enPath = path.join(ROOT, 'locales', 'en.json');
  const arPath = path.join(ROOT, 'locales', 'ar.json');

  const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));
  const ar = JSON.parse(fs.readFileSync(arPath, 'utf8'));

  const requiredKeys = [
    'nav.dashboard',
    'nav.notes',
    'nav.tasks',
    'nav.goals',
    'nav.more',
    'mobile.add_new',
    'mobile.today_overdue',
    'mobile.upcoming',
    'mobile.done',
    'mobile.active',
    'mobile.completed'
  ];

  const emojiRegex = /\p{Extended_Pictographic}/u;

  for (const key of requiredKeys) {
    assert.ok(en[key], `EN catalog must contain key: ${key}`);
    assert.ok(ar[key], `AR catalog must contain key: ${key}`);

    assert.ok(!emojiRegex.test(en[key]), `EN key ${key} must not contain emojis: "${en[key]}"`);
    assert.ok(!emojiRegex.test(ar[key]), `AR key ${key} must not contain emojis: "${ar[key]}"`);
  }
});

test('dashboard CSS rule targets .active', () => {
  const cssPath = path.join(ROOT, 'css', 'mobile.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(
    /#section-dashboard\.active\s*\{[^}]*display:\s*flex/m.test(css),
    'css/mobile.css must target #section-dashboard.active with display: flex'
  );

  assert.ok(
    !/#section-dashboard\s*\{[^}]*display:\s*flex/m.test(css),
    'css/mobile.css must not target bare #section-dashboard with display: flex'
  );
});

test('MobileNav.init twice registers handlers once', () => {
  const registeredListeners = [];
  const mockElements = new Map();

  function createMockElement(id) {
    const el = {
      id,
      listeners: {},
      dataset: {},
      classList: {
        add: () => {},
        remove: () => {},
        contains: () => false,
        toggle: () => false
      },
      setAttribute: () => {},
      getAttribute: () => null,
      addEventListener: (type) => {
        el.listeners[type] = (el.listeners[type] || 0) + 1;
        registeredListeners.push({ target: id, type });
      },
      querySelectorAll: () => []
    };
    return el;
  }

  const tabBar = createMockElement('mobile-tab-bar');
  const fab = createMockElement('mobile-fab');
  mockElements.set('mobile-tab-bar', tabBar);
  mockElements.set('mobile-fab', fab);

  const docListeners = {};
  const mockDocument = {
    addEventListener: (type) => {
      docListeners[type] = (docListeners[type] || 0) + 1;
      registeredListeners.push({ target: 'document', type });
    },
    getElementById: (id) => mockElements.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    activeElement: null
  };

  const winListeners = {};
  const mockWindow = {
    innerWidth: 390,
    addEventListener: (type) => {
      winListeners[type] = (winListeners[type] || 0) + 1;
      registeredListeners.push({ target: 'window', type });
    },
    visualViewport: {
      height: 800,
      addEventListener: (type) => {
        registeredListeners.push({ target: 'visualViewport', type });
      }
    },
    matchMedia: () => ({
      matches: true,
      addEventListener: () => {}
    })
  };

  const originalDoc = global.document;
  const originalWin = global.window;

  try {
    global.document = mockDocument;
    global.window = mockWindow;

    delete require.cache[require.resolve('../js/mobile-nav.js')];
    const MobileNav = require('../js/mobile-nav.js');
    global.window.MobileNav = MobileNav;

    MobileNav._resetForTesting();

    MobileNav.init();
    const countAfterFirstInit = registeredListeners.length;
    assert.ok(countAfterFirstInit > 0, 'First init must register listeners');

    MobileNav.init();
    const countAfterSecondInit = registeredListeners.length;
    assert.equal(
      countAfterSecondInit,
      countAfterFirstInit,
      'Second init must not register duplicate listeners (idempotent guard)'
    );
  } finally {
    global.document = originalDoc;
    global.window = originalWin;
  }
});

test('desktop render path in dashboard.js is unchanged above 768px', () => {
  const originalDoc = global.document;
  const originalWin = global.window;

  try {
    let dashboardContainer = { innerHTML: '', addEventListener: () => {} };
    global.document = {
      getElementById: (id) => {
        if (id === 'section-dashboard') return dashboardContainer;
        return null;
      },
      querySelector: () => null,
      querySelectorAll: () => []
    };
    global.window = {
      innerWidth: 1024,
      escapeHTML: (str) => String(str || ''),
      sanitizeHTML: (str) => String(str || ''),
      MJStorage: {
        getData: (key) => {
          if (key === 'mj_tasks') {
            return [
              { id: '1', title: 'Task 1', dueDate: '2026-11-10', priority: 'high', status: 'todo' }
            ];
          }
          if (key === 'mj_goals') {
            return [
              { id: 'g1', title: 'Goal 1', status: 'active', milestones: [{ id: 'm1', completed: true }, { id: 'm2', completed: false }] }
            ];
          }
          if (key === 'mj_habits') {
            return [
              { id: 'h1', name: 'Habit 1', entries: {} }
            ];
          }
          if (key === 'mj_braindump') return [];
          if (key === 'mj_journal') return [];
          return [];
        }
      },
      Auth: {
        shouldShowGettingStarted: () => false,
        shouldShowBackupCard: () => false
      },
      I18n: {
        t: (k) => k,
        formatDate: () => 'Saturday, November 7, 2026'
      },
      lucide: { createIcons: () => {} }
    };

    delete require.cache[require.resolve('../js/dashboard.js')];
    delete require.cache[require.resolve('../js/mobile-nav.js')];
    const MobileNav = require('../js/mobile-nav.js');
    global.window.MobileNav = MobileNav;
    const Dashboard = require('../js/dashboard.js');

    // Desktop: 1024px
    global.window.innerWidth = 1024;
    Dashboard.render();
    const desktopHtml = dashboardContainer.innerHTML;

    assert.ok(
      !desktopHtml.includes('dashboard-swipe-row'),
      'Desktop rendering above 768px must not contain dashboard-swipe-row'
    );
    assert.ok(
      !desktopHtml.includes('tasks-swipe-row'),
      'Desktop rendering above 768px must not contain tasks-swipe-row'
    );
    assert.ok(
      !desktopHtml.includes('goals-swipe-row'),
      'Desktop rendering above 768px must not contain goals-swipe-row'
    );
    assert.ok(
      !desktopHtml.includes('dashboard-habits-block'),
      'Desktop rendering above 768px must not contain dashboard-habits-block'
    );
    assert.ok(
      !desktopHtml.includes('dashboard-recent-thoughts-heading'),
      'Desktop rendering above 768px must not contain mobile recent thoughts heading'
    );
    assert.ok(
      desktopHtml.includes('border-bottom: 1px solid var(--border)'),
      'Desktop rendering above 768px must preserve original upcoming tasks card styling'
    );

    // Mobile: 390px
    global.window.innerWidth = 390;
    Dashboard.render();
    const mobileHtml = dashboardContainer.innerHTML;

    assert.ok(
      mobileHtml.includes('dashboard-swipe-row tasks-swipe-row'),
      'Mobile rendering at 390px must contain tasks-swipe-row'
    );
    assert.ok(
      mobileHtml.includes('dashboard-swipe-row goals-swipe-row'),
      'Mobile rendering at 390px must contain goals-swipe-row'
    );
    assert.ok(
      mobileHtml.includes('dashboard-habits-block'),
      'Mobile rendering at 390px must contain dashboard-habits-block when habits exist'
    );
    assert.ok(
      mobileHtml.includes('dashboard-recent-thoughts-heading'),
      'Mobile rendering at 390px must contain dashboard-recent-thoughts-heading'
    );
  } finally {
    global.document = originalDoc;
    global.window = originalWin;
  }
});

test('tab bar aria-labels in index.html are localized through i18n data attributes', () => {
  const htmlPath = path.join(ROOT, 'index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  assert.ok(
    html.includes('id="mobile-tab-bar" aria-label="Mobile navigation" data-i18n-aria-label="mobile.navigation"'),
    'index.html mobile-tab-bar must have data-i18n-aria-label="mobile.navigation"'
  );
  assert.ok(
    html.includes('data-section="dashboard" aria-label="Dashboard" data-i18n-aria-label="nav.dashboard"'),
    'dashboard tab item must have data-i18n-aria-label="nav.dashboard"'
  );
  assert.ok(
    html.includes('data-section="braindump" aria-label="Notes" data-i18n-aria-label="nav.notes"'),
    'notes tab item must have data-i18n-aria-label="nav.notes"'
  );
  assert.ok(
    html.includes('data-section="tasks" aria-label="Tasks" data-i18n-aria-label="nav.tasks"'),
    'tasks tab item must have data-i18n-aria-label="nav.tasks"'
  );
  assert.ok(
    html.includes('data-section="goals" aria-label="Goals" data-i18n-aria-label="nav.goals"'),
    'goals tab item must have data-i18n-aria-label="nav.goals"'
  );
  assert.ok(
    html.includes('id="mobile-tab-more" aria-label="More" data-action="more" data-i18n-aria-label="nav.more"'),
    'more tab item must have data-i18n-aria-label="nav.more"'
  );
});

test('task checkbox tap targets are at least 44px on mobile in css/mobile.css', () => {
  const cssPath = path.join(ROOT, 'css', 'mobile.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(
    /\.task-checkbox\s*\{[^}]*min-width:\s*44px/m.test(css),
    'css/mobile.css must enforce min-width: 44px on .task-checkbox'
  );
  assert.ok(
    /\.task-checkbox\s*\{[^}]*min-height:\s*44px/m.test(css),
    'css/mobile.css must enforce min-height: 44px on .task-checkbox'
  );
});

test('filter bar in css/mobile.css uses horizontal scrolling and does not stack vertically', () => {
  const cssPath = path.join(ROOT, 'css', 'mobile.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(
    /\.filter-bar\s*\{[^}]*flex-direction:\s*row\s*!important/m.test(css),
    'css/mobile.css must enforce flex-direction: row !important on .filter-bar'
  );
  assert.ok(
    /\.filter-bar\s*\{[^}]*overflow-x:\s*auto\s*!important/m.test(css),
    'css/mobile.css must enforce overflow-x: auto !important on .filter-bar'
  );
});

test('task checkbox has appearance none with custom visual pseudo elements', () => {
  const cssPath = path.join(ROOT, 'css', 'mobile.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(
    /\.task-checkbox\s*\{[^}]*appearance:\s*none\s*!important/m.test(css),
    'css/mobile.css must set appearance: none !important on .task-checkbox'
  );
  assert.ok(
    /\.task-checkbox::before\s*\{[^}]*width:\s*20px\s*!important/m.test(css),
    'css/mobile.css must style .task-checkbox::before'
  );
});

test('ask-notes-fab is stacked above mobile-fab on mobile to avoid overlap', () => {
  const cssPath = path.join(ROOT, 'css', 'mobile.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(
    /\.ask-notes-fab\s*\{[^}]*bottom:\s*calc\([^}]*80px\)\s*!important/m.test(css),
    'css/mobile.css must stack .ask-notes-fab safely above .mobile-fab'
  );
});

test('section-braindump grid renders Keep-style 2-column row-first grid on mobile and left-to-right CSS Grid on desktop', () => {
  const mobileCss = fs.readFileSync(path.join(ROOT, 'css', 'mobile.css'), 'utf8');
  const sectionsCss = fs.readFileSync(path.join(ROOT, 'css', 'sections.css'), 'utf8');

  assert.ok(
    /\.braindump-grid\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(280px,\s*1fr\)\)/m.test(sectionsCss),
    '.braindump-grid in css/sections.css must use row-first CSS Grid so wrapped cards land bottom-left instead of balancing right'
  );
  assert.ok(
    /#section-braindump\s+\.braindump-grid:not\(\.braindump-list-view\)\s*\{[^}]*display:\s*grid\s*!important;[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)\s*!important/m.test(mobileCss),
    '#section-braindump .braindump-grid:not(.braindump-list-view) must use 2-column CSS Grid on mobile'
  );
  assert.ok(
    /#section-braindump\s+\.braindump-grid:not\(\.braindump-list-view\)\s*>\s*\*\s*\{[^}]*width:\s*100%\s*!important/m.test(mobileCss),
    '#section-braindump .braindump-grid:not(.braindump-list-view) > * must have width: 100% !important'
  );
});

test('settings dialog keeps consistent size across tabs and mobile theme choices sit side by side', () => {
  const cssPath = path.join(ROOT, 'css', 'components.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(
    /\.modal-settings-dialog\s*\{[^}]*height:\s*85vh;/m.test(css),
    '.modal-settings-dialog must set explicit height so shorter tabs like Sync do not resize the dialog'
  );
  assert.ok(
    /\.settings-layout\s*\{[^}]*min-height:\s*0;/m.test(css),
    '.settings-layout must allow flex shrinking inside fixed modal height'
  );
  assert.ok(
    /@media\s*\(max-width:\s*640px\)\s*\{[\s\S]*\.theme-choice-grid\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/m.test(css),
    '@media (max-width: 640px) .theme-choice-grid must place Light, Dark, and System side by side'
  );
  assert.ok(
    /#onboard-theme-group\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/m.test(css),
    '#onboard-theme-group must place Light, Dark, and System side by side'
  );
});
