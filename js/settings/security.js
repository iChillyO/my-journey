/* ============================================
 * Settings Module - Privacy & Security
 * ============================================ */

window.SettingsSecurity = (function() {
  function t(key, fallback, params) {
    let actualFallback = typeof fallback === 'string' ? fallback : undefined;
    let actualParams = typeof fallback === 'object' && fallback !== null ? fallback : params;
    if (typeof window !== 'undefined' && window.I18n && typeof window.I18n.t === 'function') {
      const val = window.I18n.t(key, actualParams);
      if (val && val !== key) return val;
    }
    if (typeof actualFallback === 'string') {
      if (actualParams && typeof actualParams === 'object') {
        return actualFallback.replace(/\{(\w+)\}/g, (m, k) => (k in actualParams ? actualParams[k] : m));
      }
      return actualFallback;
    }
    return key || '';
  }

  let inactivityTimer = null;
  let lockoutInterval = null;

  function getSecuritySettings() {
    if (window.Settings && typeof window.Settings.getSecuritySettings === 'function') {
      const live = window.Settings.getSecuritySettings();
      if (live) return live;
    }
    return {
      pinEnabled: false,
      hashedPin: '',
      privacyBlur: false,
      autoLock: 'never'
    };
  }

  function getDeviceSalt() {
    let salt = localStorage.getItem('mj_pin_device_salt');
    if (!salt) {
      salt = 'mj_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 10);
      localStorage.setItem('mj_pin_device_salt', salt);
    }
    return salt;
  }

  async function hashPin(pin) {
    if (!pin) return '';
    const salt = getDeviceSalt();
    try {
      if (window.crypto && window.crypto.subtle) {
        const enc = new TextEncoder();
        const data = enc.encode(salt + "_" + pin);
        const hashBuf = await window.crypto.subtle.digest('SHA-256', data);
        return Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) {
      console.warn('Subtle crypto fallback', e);
    }
    // Fallback simple hash
    let hash = 0;
    const str = salt + "_" + pin;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return 'fallback_' + Math.abs(hash).toString(16);
  }

  function checkLockoutStatus() {
    const lockoutUntil = parseInt(localStorage.getItem('mj_pin_lockout_until') || '0', 10);
    const now = Date.now();
    if (lockoutUntil > now) {
      return Math.ceil((lockoutUntil - now) / 1000);
    }
    return 0;
  }

  function startLockoutCountdown(seconds) {
    const input = document.getElementById('unlock-pin-input');
    const submitBtn = document.getElementById('btn-unlock-app');
    const desc = document.getElementById('lock-screen-desc');

    if (input) input.disabled = true;
    if (submitBtn) submitBtn.disabled = true;

    if (lockoutInterval) clearInterval(lockoutInterval);

    let remaining = seconds;
    const updateDesc = () => {
      if (desc) {
        desc.textContent = t('lock.attempts_exceeded', 'Too many failed attempts. Try again in {seconds}s...', { seconds: remaining });
        desc.style.color = '#ef4444';
      }
    };
    updateDesc();

    lockoutInterval = setInterval(() => {
      remaining--;
      if (remaining <= 0) {
        clearInterval(lockoutInterval);
        lockoutInterval = null;
        if (input) {
          input.disabled = false;
          input.focus();
        }
        if (submitBtn) submitBtn.disabled = false;
        if (desc) {
          desc.textContent = t('lock.enter_pin_desc', 'Enter your 4-digit privacy PIN to access your workspace.');
          desc.style.color = 'var(--text-secondary)';
        }
      } else {
        updateDesc();
      }
    }, 1000);
  }

  function lockApp() {
    const securitySettings = getSecuritySettings();
    if (!securitySettings.pinEnabled || !securitySettings.hashedPin) return;
    const lockScreen = document.getElementById('app-lock-screen');
    if (lockScreen) {
      lockScreen.style.display = 'flex';
      const input = document.getElementById('unlock-pin-input');
      const submitBtn = document.getElementById('btn-unlock-app');
      const desc = document.getElementById('lock-screen-desc');

      const remainingLockout = checkLockoutStatus();
      if (remainingLockout > 0) {
        startLockoutCountdown(remainingLockout);
      } else {
        if (input) {
          input.disabled = false;
          input.value = '';
          setTimeout(() => input.focus(), 100);
        }
        if (submitBtn) submitBtn.disabled = false;
        if (desc) {
          desc.textContent = t('lock.enter_pin_desc', 'Enter your 4-digit privacy PIN to access your workspace.');
          desc.style.color = 'var(--text-secondary)';
        }
      }

      if (window.lucide && window.lucide.createIcons) {
        window.lucide.createIcons({ root: lockScreen });
      }
    }
  }

  async function attemptUnlock(enteredPin) {
    const securitySettings = getSecuritySettings();
    if (!securitySettings.hashedPin) {
      const lockScreen = document.getElementById('app-lock-screen');
      if (lockScreen) lockScreen.style.display = 'none';
      return;
    }

    const remainingLockout = checkLockoutStatus();
    if (remainingLockout > 0) {
      if (window.App && window.App.showToast) {
        window.App.showToast(t('lock.locked_seconds', 'Too many failed attempts. Locked for {seconds} seconds.', { seconds: remainingLockout }), 'error');
      }
      return;
    }

    const hashed = await hashPin(enteredPin);
    if (hashed === securitySettings.hashedPin) {
      localStorage.removeItem('mj_pin_failed_attempts');
      localStorage.removeItem('mj_pin_lockout_until');
      const lockScreen = document.getElementById('app-lock-screen');
      if (lockScreen) lockScreen.style.display = 'none';
      resetInactivityTimer();
      if (window.App && window.App.showToast) {
        window.App.showToast(t('lock.unlocked', 'Workspace unlocked.'), 'success');
      }
    } else {
      let failedAttempts = parseInt(localStorage.getItem('mj_pin_failed_attempts') || '0', 10) + 1;
      localStorage.setItem('mj_pin_failed_attempts', failedAttempts.toString());

      if (failedAttempts >= 5) {
        const penaltySeconds = Math.min(900, 30 * Math.pow(2, failedAttempts - 5)); // 30s, 60s, 120s... max 15m
        localStorage.setItem('mj_pin_lockout_until', (Date.now() + penaltySeconds * 1000).toString());
        if (window.App && window.App.showToast) {
          window.App.showToast(t('lock.locked_seconds', 'Too many failed attempts. Locked for {seconds} seconds.', { seconds: penaltySeconds }), 'error');
        }
        startLockoutCountdown(penaltySeconds);
      } else {
        const attemptsLeft = 5 - failedAttempts;
        if (window.App && window.App.showToast) {
          window.App.showToast(t('lock.incorrect_pin', 'Incorrect PIN. {attempts} attempt(s) remaining.', { attempts: attemptsLeft }), 'error');
        }
      }

      const input = document.getElementById('unlock-pin-input');
      if (input && !input.disabled) {
        input.value = '';
        input.focus();
      }
    }
  }

  function resetInactivityTimer() {
    if (inactivityTimer) clearTimeout(inactivityTimer);
    const securitySettings = getSecuritySettings();
    if (!securitySettings.pinEnabled || !securitySettings.hashedPin || securitySettings.autoLock === 'never' || securitySettings.autoLock === 'blur') {
      return;
    }

    const minutes = parseInt(securitySettings.autoLock, 10);
    if (isNaN(minutes) || minutes <= 0) return;

    inactivityTimer = setTimeout(() => {
      lockApp();
    }, minutes * 60 * 1000);
  }

  function initSecurity() {
    window.addEventListener('blur', () => {
      const securitySettings = getSecuritySettings();
      if (securitySettings.privacyBlur) {
        document.body.classList.add('privacy-blurred');
      }
      if (securitySettings.pinEnabled && securitySettings.hashedPin && securitySettings.autoLock === 'blur') {
        lockApp();
      }
    });

    window.addEventListener('focus', () => {
      document.body.classList.remove('privacy-blurred');
    });

    // Inactivity activity tracking
    ['mousemove', 'keydown', 'click', 'touchstart'].forEach(evt => {
      window.addEventListener(evt, resetInactivityTimer, { passive: true });
    });

    resetInactivityTimer();

    // Hook unlock screen button
    const unlockBtn = document.getElementById('btn-unlock-app');
    const unlockInput = document.getElementById('unlock-pin-input');

    if (unlockBtn && unlockInput) {
      unlockBtn.addEventListener('click', () => {
        attemptUnlock(unlockInput.value.trim());
      });
      unlockInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          attemptUnlock(unlockInput.value.trim());
        }
      });
    }
  }

  function syncControls(securitySettings) {
    if (!securitySettings) return;

    const pinToggle = document.getElementById('security-pin-toggle');
    if (pinToggle) pinToggle.checked = securitySettings.pinEnabled === true;

    const pinConfigArea = document.getElementById('security-pin-config');
    if (pinConfigArea) pinConfigArea.style.display = securitySettings.pinEnabled ? 'block' : 'none';

    const pinStatusText = document.getElementById('security-pin-status-text');
    if (pinStatusText) {
      pinStatusText.textContent = securitySettings.hashedPin ? t('settings.pin_configured', 'PIN is configured. Enter 4 digits to change.') : t('settings.pin_empty_hint', 'Enter 4-digit code to protect workspace.');
    }

    const blurToggle = document.getElementById('security-privacy-blur');
    if (blurToggle) blurToggle.checked = securitySettings.privacyBlur === true;

    const autolockSelect = document.getElementById('security-autolock-select');
    if (autolockSelect) autolockSelect.value = securitySettings.autoLock || 'never';

  }

  function readControls(securitySettings) {
    if (!securitySettings) return;

    const privacyBlurToggle = document.getElementById('security-privacy-blur');
    if (privacyBlurToggle) securitySettings.privacyBlur = privacyBlurToggle.checked;

    const autolockSelect = document.getElementById('security-autolock-select');
    if (autolockSelect) securitySettings.autoLock = autolockSelect.value;

  }

  function setupEventListeners(options) {
    const opts = options || {};
    const markSettingsDirty = opts.markSettingsDirty || function() {};
    const saveSettings = opts.saveSettings || function() {};
    const getSecuritySettingsFn = opts.getSecuritySettings || getSecuritySettings;
    const securitySettings = getSecuritySettingsFn();
    const savedSnapshot = (window.Settings && window.Settings.captureSettingsSnapshot) ? {} : {};

    const pinToggle = document.getElementById('security-pin-toggle');
    const pinConfigArea = document.getElementById('security-pin-config');
    if (pinToggle) {
      pinToggle.addEventListener('change', (e) => {
        securitySettings.pinEnabled = e.target.checked;
        if (pinConfigArea) pinConfigArea.style.display = e.target.checked ? 'block' : 'none';
        if (!e.target.checked) {
          securitySettings.hashedPin = '';
        }
        markSettingsDirty();
      });
    }

    const savePinBtn = document.getElementById('btn-save-pin');
    const pinInput = document.getElementById('security-pin-input');
    if (savePinBtn && pinInput) {
      savePinBtn.addEventListener('click', async () => {
        const pin = pinInput.value.trim();
        if (pin.length !== 4 || isNaN(pin)) {
          if (window.App && window.App.showToast) window.App.showToast(t('settings.pin_invalid', 'PIN must be exactly 4 numeric digits.'), 'warning');
          return;
        }
        securitySettings.hashedPin = await hashPin(pin);
        securitySettings.pinEnabled = true;
        saveSettings();
        if (savedSnapshot && savedSnapshot.security) {
          savedSnapshot.security.hashedPin = securitySettings.hashedPin;
          savedSnapshot.security.pinEnabled = true;
        }
        pinInput.value = '';
        const statusText = document.getElementById('security-pin-status-text');
        if (statusText) statusText.textContent = t('settings.pin_saved', 'PIN saved securely. Enter 4 digits to change.');
        if (window.App && window.App.showToast) window.App.showToast(t('settings.passcode_saved', 'Passcode saved successfully.'), 'success');
      });
    }

    const privacyBlurToggle = document.getElementById('security-privacy-blur');
    if (privacyBlurToggle) {
      privacyBlurToggle.addEventListener('change', (e) => {
        securitySettings.privacyBlur = e.target.checked;
        markSettingsDirty();
      });
    }

    const autolockSelect = document.getElementById('security-autolock-select');
    if (autolockSelect) {
      autolockSelect.addEventListener('change', (e) => {
        securitySettings.autoLock = e.target.value;
        markSettingsDirty();
        resetInactivityTimer();
      });
    }


    const clearCacheBtn = document.getElementById('btn-clear-search-cache');
    if (clearCacheBtn) {
      clearCacheBtn.addEventListener('click', () => {
        try {
          localStorage.removeItem('mj_search_history');
          localStorage.removeItem('mj_ai_embeddings');
          localStorage.removeItem('mj_cached_results');
          if (window.AISearch && window.AISearch.updateEmbeddings) {
            window.AISearch.updateEmbeddings();
          }
          if (window.App && window.App.showToast) {
            window.App.showToast(t('settings.cache_purged', 'Local search and query cache purged.'), 'success');
          }
        } catch (err) {
          console.warn('Cache purge error', err);
        }
      });
    }
  }

  const module = {
    getDeviceSalt,
    hashPin,
    checkLockoutStatus,
    startLockoutCountdown,
    lockApp,
    attemptUnlock,
    resetInactivityTimer,
    initSecurity,
    syncControls,
    readControls,
    setupEventListeners
  };

  if (window.Settings) {
    window.Settings.security = module;
    window.Settings.lockApp = lockApp;
  }

  return module;
})();
