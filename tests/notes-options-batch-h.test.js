/**
 * Notes options batch H:
 * 1. White dots on a dark translucent chip for the mobile grid .card-more-btn.
 * 2. Dots stay on the physical right (and the Pinned badge on the left) in RTL.
 * 3. computeCardMenuPosition keeps the menu inside the safe band between header and tab bar.
 * 4. Menu is portaled with a high z-index, closes on scroll and on render().
 * 5. sw.js CACHE_NAME bumped to my-journey-v90.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

function loadBrainDump() {
  const src = read('js/braindump.js');
  const sandbox = {
    window: { innerWidth: 412, innerHeight: 915, escapeHTML: (x) => String(x) },
    document: undefined,
    console
  };
  sandbox.window.window = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return sandbox.window.BrainDump;
}

const rect = (top, height, right, width = 44) => ({
  top, bottom: top + height, left: right - width, right, width, height
});

test('computeCardMenuPosition is exported', () => {
  const BD = loadBrainDump();
  assert.equal(typeof BD.computeCardMenuPosition, 'function');
});

test('opens downward when there is room above the bottom safe line', () => {
  const { computeCardMenuPosition: pos } = loadBrainDump();
  const r = pos({ btnRect: rect(200, 44, 400), menuWidth: 200, menuHeight: 196, viewW: 412, viewH: 915, topSafe: 100, bottomSafe: 800 });
  assert.equal(r.openUp, false);
  assert.equal(r.top, 248);
  assert.equal(r.maxHeight, null);
});

test('opens upward when below is too tight but above has room', () => {
  const { computeCardMenuPosition: pos } = loadBrainDump();
  const r = pos({ btnRect: rect(700, 44, 400), menuWidth: 200, menuHeight: 196, viewW: 412, viewH: 915, topSafe: 100, bottomSafe: 800 });
  assert.equal(r.openUp, true);
  assert.equal(r.top, 700 - 4 - 196);
});

test('clamps inside the band when neither side fits', () => {
  const { computeCardMenuPosition: pos } = loadBrainDump();
  const r = pos({ btnRect: rect(160, 44, 400), menuWidth: 200, menuHeight: 196, viewW: 412, viewH: 500, topSafe: 120, bottomSafe: 330 });
  assert.ok(r.top >= 120, 'top stays below topSafe');
  assert.ok(r.top + 196 <= 330 || r.maxHeight, 'bottom stays above bottomSafe');
  if (!r.maxHeight) assert.ok(r.top + 196 <= 330);
});

test('uses maxHeight when the menu is taller than the band', () => {
  const { computeCardMenuPosition: pos } = loadBrainDump();
  const r = pos({ btnRect: rect(200, 44, 400), menuWidth: 200, menuHeight: 196, viewW: 412, viewH: 400, topSafe: 100, bottomSafe: 250 });
  assert.equal(r.maxHeight, 150);
  assert.equal(r.top, 100);
});

test('never lands in the tab bar band even if raw innerHeight has room', () => {
  const { computeCardMenuPosition: pos } = loadBrainDump();
  const viewH = 915;
  const bottomSafe = viewH - 56 - 34;
  const r = pos({ btnRect: rect(760, 44, 400), menuWidth: 200, menuHeight: 196, viewW: 412, viewH, topSafe: 112, bottomSafe });
  assert.ok(r.top + 196 <= bottomSafe, 'menu bottom above tab bar');
  assert.ok(r.top >= 112);
});

test('horizontal clamp keeps the menu inside the side margin', () => {
  const { computeCardMenuPosition: pos } = loadBrainDump();
  const edge = pos({ btnRect: rect(200, 44, 412), menuWidth: 200, menuHeight: 196, viewW: 412, viewH: 915, topSafe: 100, bottomSafe: 800 });
  assert.equal(edge.left, 412 - 8 - 200);
  const leftEdge = pos({ btnRect: rect(200, 44, 60, 44), menuWidth: 200, menuHeight: 196, viewW: 412, viewH: 915, topSafe: 100, bottomSafe: 800 });
  assert.equal(leftEdge.left, 8);
});

test('menu aligns to the button right edge (no rtl branch)', () => {
  const { computeCardMenuPosition: pos } = loadBrainDump();
  const r = pos({ btnRect: rect(200, 44, 380), menuWidth: 200, menuHeight: 196, viewW: 412, viewH: 915, topSafe: 100, bottomSafe: 800, rtl: true });
  assert.equal(r.left + 200, 380);
  assert.ok(!/rtl\s*\?\s*btnRect\.left/.test(read('js/braindump.js')));
});

test('RTL: dots use physical right and gutter is on the right', () => {
  const css = read('css/mobile.css');
  assert.match(css, /\.braindump-card-actions\s*\{[^}]*right:\s*0;[^}]*left:\s*auto/m);
  assert.ok(!/\.braindump-card-actions\s*\{[^}]*inset-inline-end:\s*0/m.test(css));
  assert.match(css, /\.braindump-card-top\s*\{\s*direction:\s*ltr;/m);
  assert.match(css, /braindump-card > div:last-child\s*\{\s*padding-right:\s*48px/m);
});

test('chip: dark translucent circle behind white !important icon', () => {
  const css = read('css/mobile.css');
  assert.match(css, /\.card-more-btn\s*\{[^}]*color:\s*#ffffff\s*!important/m);
  const chip = css.match(/\.card-more-btn::before\s*\{([^}]*)\}/m);
  assert.ok(chip, 'chip rule exists');
  assert.match(chip[1], /background:\s*rgba\(0,\s*0,\s*0,\s*0\.5\)/);
  assert.match(chip[1], /border-radius:\s*50%/);
  assert.match(css, /\.card-more-btn:focus-visible\s*\{[^}]*outline:\s*2px solid/m);
  assert.match(css, /\.card-more-btn i\s*\{[^}]*color:\s*#ffffff\s*!important/m);
  assert.ok(!/\.braindump-card:not\(\.braindump-list-item\)\s*\{[^}]*--text-primary:\s*#fff/m.test(read('css/variables.css')));
});

test('menu is portaled above the tab bar, FAB and header', () => {
  const js = read('js/braindump.js');
  assert.match(js, /document\.body\.appendChild\(menu\)/);
  assert.match(js, /menu\.style\.zIndex = '120'/);
  assert.match(js, /card\.style\.animation = 'none'/);
  assert.match(js, /document\.addEventListener\('scroll', cardMenuScrollClose, true\)/);
  assert.match(js, /closeCardMenu\(\{ restoreFocus: false \}\);\s*container\.innerHTML = html;/);
});

test('sw.js cache name is bumped', () => {
  assert.match(read('sw.js'), /CACHE_NAME = 'my-journey-v90'/);
});

test('no emoji in changed files', () => {
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const f of ['js/braindump.js', 'css/mobile.css', 'tests/notes-options-batch-h.test.js']) {
    assert.ok(!emoji.test(read(f)), f + ' has an emoji');
  }
});
