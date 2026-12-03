const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function loadSecurity(settings) {
  const lockScreen = { style: { display: "none" } };
  const els = { "app-lock-screen": lockScreen };
  const store = {};
  const win = {
    Settings: { getSecuritySettings: () => ({ ...settings }) },
    addEventListener() {},
    crypto: undefined,
  };
  const sandbox = {
    window: win,
    document: {
      getElementById: (id) => els[id] || null,
      body: { classList: { add() {}, remove() {} } },
    },
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
    setTimeout, clearTimeout, setInterval, clearInterval, console, TextEncoder,
    parseInt, Date, Math, isNaN,
  };
  vm.createContext(sandbox);
  const src = fs.readFileSync(path.join(__dirname, "..", "js", "settings", "security.js"), "utf8");
  vm.runInContext(src, sandbox);
  return { sec: win.SettingsSecurity, lockScreen };
}

test("lockApp shows the lock screen when a PIN is enabled and configured", () => {
  const { sec, lockScreen } = loadSecurity({ pinEnabled: true, hashedPin: "abc", privacyBlur: false, autoLock: "never" });
  sec.lockApp();
  assert.equal(lockScreen.style.display, "flex");
});

test("lockApp does nothing when PIN is disabled", () => {
  const { sec, lockScreen } = loadSecurity({ pinEnabled: false, hashedPin: "", privacyBlur: false, autoLock: "never" });
  sec.lockApp();
  assert.equal(lockScreen.style.display, "none");
});


test("settings.js reads and locks at launch, security.js uses the public getter", () => {
  const settingsSrc = fs.readFileSync(path.join(__dirname, "..", "js", "settings.js"), "utf8");
  const secSrc = fs.readFileSync(path.join(__dirname, "..", "js", "settings", "security.js"), "utf8");
  assert.ok(!/_securitySettings/.test(secSrc), "security.js must not read the never-exported _securitySettings");
  assert.match(secSrc, /Settings\.getSecuritySettings/);
  assert.match(settingsSrc, /captureSettingsSnapshot\(\);\s*\n\s*\/\/ Lock at launch[^\n]*\n\s*lockApp\(\);/);
});
