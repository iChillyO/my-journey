/* ============================================
 * Settings Module - Privacy & Security
 * ============================================ */
window.SettingsSecurity = (function() {
  let inactivityTimer = null;
  let lockoutInterval = null;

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
        desc.textContent = `Too many failed attempts. Try again in ${remaining}s...`;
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
          desc.textContent = 'Enter your 4-digit privacy PIN to access your workspace.';
          desc.style.color = 'var(--text-secondary)';
        }
      } else {
        updateDesc();
      }
    }, 1000);
  }

  function lockApp(settings) {
    const sec = settings || (window.Settings && window.Settings.getSecuritySettings ? window.Settings.getSecuritySettings() : {});
    if (!sec.pinEnabled || !sec.hashedPin) return;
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
          desc.textContent = 'Enter your 4-digit privacy PIN to access your workspace.';
          desc.style.color = 'var(--text-secondary)';
        }
      }

      if (window.lucide && window.lucide.createIcons) {
        window.lucide.createIcons({ root: lockScreen });
      }
    }
  }

  async function attemptUnlock(enteredPin, settings) {
    const sec = settings || (window.Settings && window.Settings.getSecuritySettings ? window.Settings.getSecuritySettings() : {});
    if (!sec.hashedPin) {
      const lockScreen = document.getElementById('app-lock-screen');
      if (lockScreen) lockScreen.style.display = 'none';
      return;
    }

    const remainingLockout = checkLockoutStatus();
    if (remainingLockout > 0) {
      if (window.App && window.App.showToast) {
        window.App.showToast(`Too many failed attempts. Locked for ${remainingLockout} seconds.`, 'error');
      }
      return;
    }

    const hashed = await hashPin(enteredPin);
    if (hashed === sec.hashedPin) {
      localStorage.removeItem('mj_pin_failed_attempts');
      localStorage.removeItem('mj_pin_lockout_until');
      const lockScreen = document.getElementById('app-lock-screen');
      if (lockScreen) lockScreen.style.display = 'none';
      resetInactivityTimer(sec);
      if (window.App && window.App.showToast) {
        window.App.showToast('Workspace unlocked.', 'success');
      }
    } else {
      let failedAttempts = parseInt(localStorage.getItem('mj_pin_failed_attempts') || '0', 10) + 1;
      localStorage.setItem('mj_pin_failed_attempts', failedAttempts.toString());

      if (failedAttempts >= 5) {
        const penaltySeconds = Math.min(900, 30 * Math.pow(2, failedAttempts - 5)); // 30s, 60s, 120s... max 15m
        localStorage.setItem('mj_pin_lockout_until', (Date.now() + penaltySeconds * 1000).toString());
        if (window.App && window.App.showToast) {
          window.App.showToast(`Too many failed attempts. Locked for ${penaltySeconds} seconds.`, 'error');
        }
        startLockoutCountdown(penaltySeconds);
      } else {
        const attemptsLeft = 5 - failedAttempts;
        if (window.App && window.App.showToast) {
          window.App.showToast(`Incorrect PIN. ${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} remaining.`, 'error');
        }
      }

      const input = document.getElementById('unlock-pin-input');
      if (input && !input.disabled) {
        input.value = '';
        input.focus();
      }
    }
  }

  function resetInactivityTimer(settings) {
    if (inactivityTimer) clearTimeout(inactivityTimer);
    const sec = settings || (window.Settings && window.Settings.getSecuritySettings ? window.Settings.getSecuritySettings() : {});
    if (!sec.pinEnabled || !sec.hashedPin || sec.autoLock === 'never' || sec.autoLock === 'blur') {
      return;
    }

    const minutes = parseInt(sec.autoLock, 10);
    if (isNaN(minutes) || minutes <= 0) return;

    inactivityTimer = setTimeout(() => {
      lockApp(sec);
    }, minutes * 60 * 1000);
  }

  function initSecurity(securitySettings) {
    const getSec = () => securitySettings || (window.Settings && window.Settings.getSecuritySettings ? window.Settings.getSecuritySettings() : {});

    // Window focus / blur listeners for privacy blur and blur auto-lock
    window.addEventListener('blur', () => {
      const sec = getSec();
      if (sec.privacyBlur) {
        document.body.classList.add('privacy-blurred');
      }
      if (sec.pinEnabled && sec.hashedPin && sec.autoLock === 'blur') {
        lockApp(sec);
      }
    });

    window.addEventListener('focus', () => {
      document.body.classList.remove('privacy-blurred');
    });

    // Inactivity activity tracking
    ['mousemove', 'keydown', 'click', 'touchstart'].forEach(evt => {
      window.addEventListener(evt, () => resetInactivityTimer(getSec()), { passive: true });
    });

    resetInactivityTimer(getSec());

    // Hook unlock screen button
    const unlockBtn = document.getElementById('btn-unlock-app');
    const unlockInput = document.getElementById('unlock-pin-input');

    if (unlockBtn && unlockInput) {
      unlockBtn.addEventListener('click', () => {
        attemptUnlock(unlockInput.value.trim(), getSec());
      });
      unlockInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          attemptUnlock(unlockInput.value.trim(), getSec());
        }
      });
    }
  }

  function syncControls(securitySettings) {
    if (!securitySettings) return;

    const pinToggle = document.getElementById('security-pin-toggle');
    const pinConfigArea = document.getElementById('security-pin-config');
    const pinStatusText = document.getElementById('security-pin-status-text');

    if (pinToggle) {
      pinToggle.checked = !!securitySettings.pinEnabled;
      if (pinConfigArea) {
        pinConfigArea.style.display = securitySettings.pinEnabled ? 'block' : 'none';
      }
      if (pinStatusText) {
        pinStatusText.textContent = securitySettings.hashedPin
          ? 'PIN saved securely. Enter 4 digits to change.'
          : 'No PIN set yet. Enter 4 digits below.';
      }
    }

    const privacyBlurToggle = document.getElementById('security-privacy-blur');
    if (privacyBlurToggle) privacyBlurToggle.checked = securitySettings.privacyBlur !== false;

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

  function setupEventListeners(callbacks) {
    const cb = callbacks || {};
    const markSettingsDirty = cb.markSettingsDirty || (() => {});
    const getSecuritySettings = cb.getSecuritySettings || (() => ({}));
    const saveSettings = cb.saveSettings || (() => {});

    // 8. Privacy & Security Listeners
    const pinToggle = document.getElementById('security-pin-toggle');
    const pinConfigArea = document.getElementById('security-pin-config');
    if (pinToggle) {
      pinToggle.addEventListener('change', (e) => {
        const sec = getSecuritySettings();
        sec.pinEnabled = e.target.checked;
        if (pinConfigArea) pinConfigArea.style.display = e.target.checked ? 'block' : 'none';
        if (!e.target.checked) {
          sec.hashedPin = '';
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
          if (window.App && window.App.showToast) window.App.showToast('PIN must be exactly 4 numeric digits.', 'warning');
          return;
        }
        const sec = getSecuritySettings();
        sec.hashedPin = await hashPin(pin);
        sec.pinEnabled = true;
        saveSettings();
        pinInput.value = '';
        const statusText = document.getElementById('security-pin-status-text');
        if (statusText) statusText.textContent = 'PIN saved securely. Enter 4 digits to change.';
        if (window.App && window.App.showToast) window.App.showToast('Passcode saved successfully.', 'success');
      });
    }

    const privacyBlurToggle = document.getElementById('security-privacy-blur');
    if (privacyBlurToggle) {
      privacyBlurToggle.addEventListener('change', (e) => {
        const sec = getSecuritySettings();
        sec.privacyBlur = e.target.checked;
        markSettingsDirty();
      });
    }

    const autolockSelect = document.getElementById('security-autolock-select');
    if (autolockSelect) {
      autolockSelect.addEventListener('change', (e) => {
        const sec = getSecuritySettings();
        sec.autoLock = e.target.value;
        markSettingsDirty();
        resetInactivityTimer(sec);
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
            window.App.showToast('Local search and query cache purged.', 'success');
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
