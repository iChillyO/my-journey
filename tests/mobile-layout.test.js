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
  assert.equal(cacheNameMatch[1], 'my-journey-v56', 'sw.js CACHE_NAME must be bumped to my-journey-v56');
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
