/* ============================================
 * Settings Module - My Journey
 * Handles Appearance, Notes, AI, Notifications, Privacy & Security
 * ============================================ */
window.Settings = (function() {
  function t(key, params) { return window.I18n ? window.I18n.t(key, params) : (key || ''); }
  const UI_SETTINGS_KEY = 'mj_ui_settings';
  const NOTE_SETTINGS_KEY = 'mj_note_settings';
  const NOTIFICATION_SETTINGS_KEY = 'mj_notification_settings';
  const SECURITY_SETTINGS_KEY = 'mj_security_settings';
  const ACCESSIBILITY_SETTINGS_KEY = 'mj_accessibility_settings';

  const ACCENT_PRESETS = {
    default: {
      light: {
        primary: '#2A59FF',
        hover: '#1F4AE6',
        active: '#183DC9',
        solid: '#2A59FF',
        solidHover: '#1F4AE6',
        solidActive: '#183DC9',
        subtle: 'rgba(42, 89, 255, 0.06)',
        subtleBorder: 'rgba(42, 89, 255, 0.22)',
        glow: 'rgba(42, 89, 255, 0.25)',
        contrast: '#FFFFFF'
      },
      dark: {
        primary: '#6B8AFF',
        hover: '#829DFF',
        active: '#5B7FFF',
        solid: '#3D63F0',
        solidHover: '#3456D6',
        solidActive: '#2F4CC4',
        subtle: 'rgba(107, 138, 255, 0.16)',
        subtleBorder: 'rgba(107, 138, 255, 0.28)',
        glow: 'rgba(107, 138, 255, 0.3)',
        contrast: '#FFFFFF'
      }
    },
    terracotta: {
      light: {
        primary: '#E07A5F',
        hover: '#D0694E',
        active: '#BF593E',
        subtle: 'rgba(224, 122, 95, 0.12)',
        subtleBorder: 'rgba(224, 122, 95, 0.25)',
        glow: 'rgba(224, 122, 95, 0.25)',
        contrast: '#FFFFFF'
      },
      dark: {
        primary: '#F28E75',
        hover: '#FA9E87',
        active: '#E07A5F',
        subtle: 'rgba(242, 142, 117, 0.18)',
        subtleBorder: 'rgba(242, 142, 117, 0.32)',
        glow: 'rgba(242, 142, 117, 0.35)',
        contrast: '#FFFFFF'
      }
    },
    emerald: {
      light: {
        primary: '#10B981',
        hover: '#059669',
        active: '#047857',
        subtle: 'rgba(16, 185, 129, 0.12)',
        subtleBorder: 'rgba(16, 185, 129, 0.25)',
        glow: 'rgba(16, 185, 129, 0.25)',
        contrast: '#FFFFFF'
      },
      dark: {
        primary: '#34D399',
        hover: '#4ADE80',
        active: '#10B981',
        subtle: 'rgba(52, 211, 153, 0.18)',
        subtleBorder: 'rgba(52, 211, 153, 0.32)',
        glow: 'rgba(52, 211, 153, 0.35)',
        contrast: '#FFFFFF'
      }
    },
    ocean: {
      light: {
        primary: '#0284C7',
        hover: '#0369A1',
        active: '#075985',
        subtle: 'rgba(2, 132, 199, 0.12)',
        subtleBorder: 'rgba(2, 132, 199, 0.25)',
        glow: 'rgba(2, 132, 199, 0.25)',
        contrast: '#FFFFFF'
      },
      dark: {
        primary: '#38BDF8',
        hover: '#60A5FA',
        active: '#0284C7',
        subtle: 'rgba(56, 189, 248, 0.18)',
        subtleBorder: 'rgba(56, 189, 248, 0.32)',
        glow: 'rgba(56, 189, 248, 0.35)',
        contrast: '#FFFFFF'
      }
    },
    violet: {
      light: {
        primary: '#8B5CF6',
        hover: '#7C3AED',
        active: '#6D28D9',
        subtle: 'rgba(139, 92, 246, 0.12)',
        subtleBorder: 'rgba(139, 92, 246, 0.25)',
        glow: 'rgba(139, 92, 246, 0.25)',
        contrast: '#FFFFFF'
      },
      dark: {
        primary: '#A78BFA',
        hover: '#C4B5FD',
        active: '#8B5CF6',
        subtle: 'rgba(167, 139, 250, 0.18)',
        subtleBorder: 'rgba(167, 139, 250, 0.32)',
        glow: 'rgba(167, 139, 250, 0.35)',
        contrast: '#FFFFFF'
      }
    },
    rose: {
      light: {
        primary: '#F43F5E',
        hover: '#E11D48',
        active: '#BE123C',
        subtle: 'rgba(244, 63, 94, 0.12)',
        subtleBorder: 'rgba(244, 63, 94, 0.25)',
        glow: 'rgba(244, 63, 94, 0.25)',
        contrast: '#FFFFFF'
      },
      dark: {
        primary: '#FB7185',
        hover: '#FDA4AF',
        active: '#F43F5E',
        subtle: 'rgba(251, 113, 133, 0.18)',
        subtleBorder: 'rgba(251, 113, 133, 0.32)',
        glow: 'rgba(251, 113, 133, 0.35)',
        contrast: '#FFFFFF'
      }
    },
    amber: {
      light: {
        primary: '#D97706',
        hover: '#B45309',
        active: '#92400E',
        subtle: 'rgba(217, 119, 6, 0.12)',
        subtleBorder: 'rgba(217, 119, 6, 0.25)',
        glow: 'rgba(217, 119, 6, 0.25)',
        contrast: '#FFFFFF'
      },
      dark: {
        primary: '#FBBF24',
        hover: '#FCD34D',
        active: '#F59E0B',
        subtle: 'rgba(251, 191, 36, 0.18)',
        subtleBorder: 'rgba(251, 191, 36, 0.32)',
        glow: 'rgba(251, 191, 36, 0.35)',
        contrast: '#FFFFFF'
      }
    }
  };

  let uiSettings = {
    fontFamily: "'Inter', sans-serif",
    fontSize: "16px",
    accentColor: "default",
    density: "comfortable"
  };

  let noteSettings = {
    defaultView: "grid",
    defaultSort: "created_desc",
    defaultColor: "#FFF9C4",
    showPreview: true,
    showTimestamps: true,
    confirmDelete: true
  };

  let notificationSettings = {
    enabled: false,
    dailyReminder: true,
    dailyReminderTime: "20:00",
    dueReminders: true,
    streakReminders: true,
    startOfWeek: "monday",
    weeklyDigest: true,
    sound: "chime"
  };

  let securitySettings = {
    pinEnabled: false,
    hashedPin: '',
    privacyBlur: false,
    autoLock: 'never'
  };

  let accessibilitySettings = {
    textDirection: 'ltr',
    autoDirectionDetection: true,
    highContrast: false,
    reduceMotion: false
  };

  let inactivityTimer = null;
  let savedSnapshot = null;
  let hasUnsavedChanges = false;
  let draftThemeMode = null;

  function init() {
    loadSettings();
    applySettings();
    initSecurity();
    setupEventListeners();
    captureSettingsSnapshot();
  }

  function loadSettings() {
    try {
      const savedUI = localStorage.getItem(UI_SETTINGS_KEY);
      if (savedUI) uiSettings = { ...uiSettings, ...JSON.parse(savedUI) };

      const savedNotes = localStorage.getItem(NOTE_SETTINGS_KEY);
      if (savedNotes) noteSettings = { ...noteSettings, ...JSON.parse(savedNotes) };

      const savedNotifs = localStorage.getItem(NOTIFICATION_SETTINGS_KEY);
      if (savedNotifs) notificationSettings = { ...notificationSettings, ...JSON.parse(savedNotifs) };

      const savedSecurity = localStorage.getItem(SECURITY_SETTINGS_KEY);
      if (savedSecurity) securitySettings = { ...securitySettings, ...JSON.parse(savedSecurity) };

      const savedAccess = localStorage.getItem(ACCESSIBILITY_SETTINGS_KEY);
      if (savedAccess) accessibilitySettings = { ...accessibilitySettings, ...JSON.parse(savedAccess) };
      if (window.I18n && window.I18n.getDirection) {
        accessibilitySettings.textDirection = window.I18n.getDirection();
      } else {
        const loc = localStorage.getItem('mj_locale') || localStorage.getItem('mj_language');
        if (loc === 'ar') accessibilitySettings.textDirection = 'rtl';
      }
    } catch (e) {
      console.error('Failed to load settings', e);
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(UI_SETTINGS_KEY, JSON.stringify(uiSettings));
      localStorage.setItem(NOTE_SETTINGS_KEY, JSON.stringify(noteSettings));
      localStorage.setItem(NOTIFICATION_SETTINGS_KEY, JSON.stringify(notificationSettings));
      localStorage.setItem(SECURITY_SETTINGS_KEY, JSON.stringify(securitySettings));
      localStorage.setItem(ACCESSIBILITY_SETTINGS_KEY, JSON.stringify(accessibilitySettings));
    } catch (e) {
      console.error('Failed to save settings', e);
    }
  }

  function applySettings() {
    // 1. Font Family & Size
    document.documentElement.style.setProperty('--font-body', uiSettings.fontFamily);
    document.documentElement.style.setProperty('--base-font-size', uiSettings.fontSize);

    // 2. Accent Color (Dynamically adapts to Night & Day themes)
    const isDark = (document.body.dataset.theme === 'dark' || document.documentElement.dataset.theme === 'dark');
    const presetKey = uiSettings.accentColor || 'default';
    const targets = [document.documentElement, document.body];

    if (presetKey !== 'default' && ACCENT_PRESETS[presetKey]) {
      const preset = ACCENT_PRESETS[presetKey];
      const accent = isDark ? (preset.dark || preset.light || preset) : (preset.light || preset);
      targets.forEach(el => {
        if (!el) return;
        el.style.setProperty('--accent-primary', accent.primary);
        el.style.setProperty('--accent-hover', accent.hover);
        el.style.setProperty('--accent-active', accent.active);
        el.style.setProperty('--accent-solid', accent.solid || accent.primary);
        el.style.setProperty('--accent-solid-hover', accent.solidHover || accent.hover);
        el.style.setProperty('--accent-solid-active', accent.solidActive || accent.active);
        el.style.setProperty('--accent-subtle', accent.subtle);
        el.style.setProperty('--accent-subtle-border', accent.subtleBorder);
        el.style.setProperty('--accent-glow', accent.glow);
        el.style.setProperty('--accent-contrast', accent.contrast);
      });
    } else {
      targets.forEach(el => {
        if (!el) return;
        el.style.removeProperty('--accent-primary');
        el.style.removeProperty('--accent-hover');
        el.style.removeProperty('--accent-active');
        el.style.removeProperty('--accent-solid');
        el.style.removeProperty('--accent-solid-hover');
        el.style.removeProperty('--accent-solid-active');
        el.style.removeProperty('--accent-subtle');
        el.style.removeProperty('--accent-subtle-border');
        el.style.removeProperty('--accent-glow');
        el.style.removeProperty('--accent-contrast');
      });
    }

    // 3. Layout Density
    document.body.dataset.density = uiSettings.density || 'comfortable';

    // 4. Accessibility - Direction
    const activeDir = (window.I18n && window.I18n.getDirection)
      ? window.I18n.getDirection()
      : (accessibilitySettings.textDirection === 'rtl' ? 'rtl' : 'ltr');
    document.documentElement.setAttribute('dir', activeDir);
    if (document.body) {
      document.body.setAttribute('dir', activeDir);
      if (document.body.classList) {
        document.body.classList.toggle('rtl-layout', activeDir === 'rtl');
      }
    }
    if (document.documentElement.classList) {
      document.documentElement.classList.toggle('rtl-layout', activeDir === 'rtl');
    }
    accessibilitySettings.textDirection = activeDir;

    // 5. Accessibility - High Contrast
    if (accessibilitySettings.highContrast) {
      document.body.setAttribute('data-contrast', 'high');
    } else {
      document.body.removeAttribute('data-contrast');
    }

    // 6. Accessibility - Reduce Motion
    if (accessibilitySettings.reduceMotion) {
      document.body.setAttribute('data-reduced-motion', 'true');
    } else {
      document.body.removeAttribute('data-reduced-motion');
    }

    // 7. Auto Direction Detection
    if (accessibilitySettings.autoDirectionDetection) {
      document.querySelectorAll('input[type="text"], input[type="search"], textarea, .ql-editor').forEach(el => {
        el.setAttribute('dir', 'auto');
      });
    }
  }

  // ---- Security & Screen Privacy Lock ----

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

  let lockoutInterval = null;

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

  function lockApp() {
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
          desc.textContent = 'Enter your 4-digit privacy PIN to access your workspace.';
          desc.style.color = 'var(--text-secondary)';
        }
      }

      if (window.lucide && window.lucide.createIcons) {
        window.lucide.createIcons({ root: lockScreen });
      }
    }
  }

  async function attemptUnlock(enteredPin) {
    if (!securitySettings.hashedPin) {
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
    if (hashed === securitySettings.hashedPin) {
      localStorage.removeItem('mj_pin_failed_attempts');
      localStorage.removeItem('mj_pin_lockout_until');
      const lockScreen = document.getElementById('app-lock-screen');
      if (lockScreen) lockScreen.style.display = 'none';
      resetInactivityTimer();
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

  function resetInactivityTimer() {
    if (inactivityTimer) clearTimeout(inactivityTimer);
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
    // Window focus / blur listeners for privacy blur and blur auto-lock
    window.addEventListener('blur', () => {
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

  function updateNotificationBadge() {
    const badge = document.getElementById('notification-permission-badge');
    const btnText = document.getElementById('btn-notification-perm-text');
    if (!badge) return;

    if (!('Notification' in window)) {
      badge.textContent = t('settings.notif_unsupported');
      badge.style.background = 'rgba(239, 68, 68, 0.1)';
      badge.style.color = '#EF4444';
      if (btnText) btnText.textContent = t('settings.notif_unavailable');
      return;
    }

    const perm = Notification.permission;
    if (perm === 'granted') {
      badge.textContent = t('settings.notif_active');
      badge.style.background = 'rgba(16, 185, 129, 0.12)';
      badge.style.color = '#10B981';
      if (btnText) btnText.textContent = t('settings.notif_enabled');
    } else if (perm === 'denied') {
      badge.textContent = t('settings.notif_blocked');
      badge.style.background = 'rgba(239, 68, 68, 0.1)';
      badge.style.color = '#EF4444';
      if (btnText) btnText.textContent = t('settings.notif_blocked_browser');
    } else {
      badge.textContent = t('settings.notif_not_enabled');
      badge.style.background = 'rgba(0, 0, 0, 0.06)';
      badge.style.color = 'var(--text-secondary)';
      if (btnText) btnText.textContent = t('settings.notif_enable_btn');
    }
  }

  function playNotificationSound(soundType) {
    const sType = soundType || notificationSettings.sound;
    if (sType === 'mute') return;

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (sType === 'gentle') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      } else {
        // Soft chime
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587.33, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
        osc.start();
        osc.stop(ctx.currentTime + 0.4);
      }
    } catch (e) {
      console.warn('Audio playback not permitted yet', e);
    }
  }

  function syncControlsWithState() {
    // 1. Appearance
    const fontSelect = document.getElementById('ui-font-family');
    if (fontSelect) fontSelect.value = uiSettings.fontFamily;

    const sizeSelect = document.getElementById('ui-font-size');
    if (sizeSelect) sizeSelect.value = uiSettings.fontSize;

    const langSelect = document.getElementById('setting-language');
    if (langSelect && window.I18n) langSelect.value = window.I18n.getLocale();

    if (window.Theme && window.Theme.getMode) {
      const currentThemeMode = window.Theme.getMode();
      document.querySelectorAll('.theme-choice-card').forEach(card => {
        card.classList.toggle('active', card.dataset.themeChoice === currentThemeMode);
      });
    }

    document.querySelectorAll('.accent-swatch-btn[data-accent]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.accent === (uiSettings.accentColor || 'default'));
    });

    document.querySelectorAll('.density-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.density === (uiSettings.density || 'comfortable'));
    });

    // 2. Notes
    const noteViewSelect = document.getElementById('notes-default-view');
    if (noteViewSelect) noteViewSelect.value = noteSettings.defaultView || 'grid';

    document.querySelectorAll('.view-choice-card').forEach(card => {
      card.classList.toggle('active', card.dataset.viewChoice === (noteSettings.defaultView || 'grid'));
    });

    const noteSortSelect = document.getElementById('notes-default-sort');
    if (noteSortSelect) noteSortSelect.value = noteSettings.defaultSort || 'created_desc';

    document.querySelectorAll('#notes-default-color-swatches .accent-swatch-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.color === (noteSettings.defaultColor || '#FFF9C4'));
    });

    const previewToggle = document.getElementById('notes-show-preview');
    if (previewToggle) previewToggle.checked = noteSettings.showPreview !== false;

    const timestampToggle = document.getElementById('notes-show-timestamps');
    if (timestampToggle) timestampToggle.checked = noteSettings.showTimestamps !== false;

    const deleteToggle = document.getElementById('notes-confirm-delete');
    if (deleteToggle) deleteToggle.checked = noteSettings.confirmDelete !== false;

    // 3. Notifications
    const startOfWeekSelect = document.getElementById('notif-start-of-week');
    if (startOfWeekSelect) startOfWeekSelect.value = notificationSettings.startOfWeek || 'monday';

    const soundSelect = document.getElementById('notif-sound-select');
    if (soundSelect) soundSelect.value = notificationSettings.sound || 'chime';

    const dailyTimeInput = document.getElementById('notif-daily-time');
    if (dailyTimeInput) dailyTimeInput.value = notificationSettings.dailyReminderTime || '20:00';

    const dailyToggle = document.getElementById('notif-daily-toggle');
    if (dailyToggle) dailyToggle.checked = notificationSettings.dailyReminder !== false;

    const dueToggle = document.getElementById('notif-due-toggle');
    if (dueToggle) dueToggle.checked = notificationSettings.dueReminders !== false;

    const streakToggle = document.getElementById('notif-streak-toggle');
    if (streakToggle) streakToggle.checked = notificationSettings.streakReminders !== false;

    const weeklyToggle = document.getElementById('notif-weekly-digest');
    if (weeklyToggle) weeklyToggle.checked = notificationSettings.weeklyDigest !== false;

    updateNotificationBadge();

    // 4. Privacy & Security
    const pinToggle = document.getElementById('security-pin-toggle');
    if (pinToggle) pinToggle.checked = securitySettings.pinEnabled === true;

    const pinConfigArea = document.getElementById('security-pin-config');
    if (pinConfigArea) pinConfigArea.style.display = securitySettings.pinEnabled ? 'block' : 'none';

    const pinStatusText = document.getElementById('security-pin-status-text');
    if (pinStatusText) {
      pinStatusText.textContent = securitySettings.hashedPin ? 'PIN is configured. Enter 4 digits to change.' : 'Enter 4-digit code to protect workspace.';
    }

    const blurToggle = document.getElementById('security-privacy-blur');
    if (blurToggle) blurToggle.checked = securitySettings.privacyBlur === true;

    const autolockSelect = document.getElementById('security-autolock-select');
    if (autolockSelect) autolockSelect.value = securitySettings.autoLock || 'never';

    // 5. Accessibility & Writing
    const dirSelect = document.getElementById('access-direction-select');
    if (dirSelect) dirSelect.value = accessibilitySettings.textDirection || 'ltr';

    const autoDirToggle = document.getElementById('access-auto-detect-dir');
    if (autoDirToggle) autoDirToggle.checked = accessibilitySettings.autoDirectionDetection !== false;

    const contrastToggle = document.getElementById('access-high-contrast');
    if (contrastToggle) contrastToggle.checked = accessibilitySettings.highContrast === true;

    const reduceMotionToggle = document.getElementById('access-reduce-motion');
    if (reduceMotionToggle) reduceMotionToggle.checked = accessibilitySettings.reduceMotion === true;

    // Only render icons if any unconverted [data-lucide] exist inside settings modal
    const modalSettings = document.getElementById('modal-settings');
    if (modalSettings && modalSettings.querySelector('[data-lucide]') && window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons({ root: modalSettings });
    }
  }

  let currentActiveTab = 'appearance';
  let cachedNavItems = null;
  let cachedPanes = null;
  let cachedContentEl = null;

  function switchTab(tabId) {
    if (!tabId) return;

    if (!cachedNavItems || !cachedNavItems.length) {
      cachedNavItems = Array.from(document.querySelectorAll('.settings-nav-item'));
    }
    if (!cachedPanes || !cachedPanes.length) {
      cachedPanes = Array.from(document.querySelectorAll('.settings-pane'));
    }
    if (!cachedContentEl) {
      cachedContentEl = document.querySelector('.settings-content');
    }

    for (let i = 0; i < cachedNavItems.length; i++) {
      const item = cachedNavItems[i];
      item.classList.toggle('active', item.dataset.settingsTab === tabId);
    }

    let activePane = null;
    for (let i = 0; i < cachedPanes.length; i++) {
      const pane = cachedPanes[i];
      const isMatch = pane.id === `settings-pane-${tabId}`;
      pane.classList.toggle('active', isMatch);
      if (isMatch) activePane = pane;
    }

    currentActiveTab = tabId;

    if (cachedContentEl) {
      cachedContentEl.scrollTop = 0;
    }

    if (tabId === 'backup' || tabId === 'sync') {
      updateSyncStatusDisplay();
      if (window.Auth && window.Auth.updateAccountChrome) window.Auth.updateAccountChrome();
      if (tabId === 'backup') {
        requestAnimationFrame(() => {
          updateStorageDisplay();
        });
      }
    }

    if (tabId === 'plan' || tabId === 'ai') {
      updatePlanDisplay();
    }

    if (activePane && activePane.querySelector('[data-lucide]') && window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons({ root: activePane });
    }
  }

  function captureSettingsSnapshot() {
    savedSnapshot = {
      ui: JSON.parse(JSON.stringify(uiSettings)),
      note: JSON.parse(JSON.stringify(noteSettings)),
      notification: JSON.parse(JSON.stringify(notificationSettings)),
      security: JSON.parse(JSON.stringify(securitySettings)),
      accessibility: JSON.parse(JSON.stringify(accessibilitySettings)),
      theme: window.Theme && window.Theme.getMode ? window.Theme.getMode() : 'system'
    };
    draftThemeMode = savedSnapshot.theme;
    hasUnsavedChanges = false;
    updateSaveStatusUI();
  }

  function markSettingsDirty() {
    hasUnsavedChanges = true;
    updateSaveStatusUI();
  }

  function updateSaveStatusUI() {
    const indicator = document.getElementById('settings-status-indicator');
    const text = document.getElementById('settings-status-text');
    const saveBtn = document.getElementById('save-settings-btn');
    const saveText = document.getElementById('save-settings-text');
    const saveIcon = document.getElementById('save-settings-icon');

    if (!indicator || !text) return;

    if (hasUnsavedChanges) {
      indicator.style.background = 'var(--accent-primary, #2A59FF)';
      indicator.style.boxShadow = '0 0 6px var(--accent-glow, rgba(42, 89, 255, 0.4))';
      text.textContent = t('settings.unsaved_changes');
      text.style.color = 'var(--text-primary)';
      if (saveBtn) {
        saveBtn.classList.add('has-unsaved');
      }
    } else {
      indicator.style.background = 'var(--text-tertiary, #9CA3AF)';
      indicator.style.boxShadow = 'none';
      text.textContent = t('settings.all_saved');
      text.style.color = 'var(--text-secondary)';
      if (saveBtn) {
        saveBtn.classList.remove('has-unsaved');
      }
    }

    if (saveText) {
      saveText.textContent = t('settings.save_changes');
    }
    if (saveIcon) {
      saveIcon.style.display = 'none';
    }
  }

  function readControlsIntoState() {
    const fontSelect = document.getElementById('ui-font-family');
    if (fontSelect) uiSettings.fontFamily = fontSelect.value;

    const sizeSelect = document.getElementById('ui-font-size');
    if (sizeSelect) uiSettings.fontSize = sizeSelect.value;

    const hiddenNoteView = document.getElementById('notes-default-view');
    if (hiddenNoteView) noteSettings.defaultView = hiddenNoteView.value;

    const noteSortSelect = document.getElementById('notes-default-sort');
    if (noteSortSelect) noteSettings.defaultSort = noteSortSelect.value;

    const previewToggle = document.getElementById('notes-show-preview');
    if (previewToggle) noteSettings.showPreview = previewToggle.checked;

    const timestampToggle = document.getElementById('notes-show-timestamps');
    if (timestampToggle) noteSettings.showTimestamps = timestampToggle.checked;

    const deleteToggle = document.getElementById('notes-confirm-delete');
    if (deleteToggle) noteSettings.confirmDelete = deleteToggle.checked;

    const startOfWeekSelect = document.getElementById('notif-start-of-week');
    if (startOfWeekSelect) notificationSettings.startOfWeek = startOfWeekSelect.value;

    const soundSelect = document.getElementById('notif-sound-select');
    if (soundSelect) notificationSettings.sound = soundSelect.value;

    const dailyTimeInput = document.getElementById('notif-daily-time');
    if (dailyTimeInput) notificationSettings.dailyReminderTime = dailyTimeInput.value;

    const dailyToggle = document.getElementById('notif-daily-toggle');
    if (dailyToggle) notificationSettings.dailyReminder = dailyToggle.checked;

    const dueToggle = document.getElementById('notif-due-toggle');
    if (dueToggle) notificationSettings.dueReminders = dueToggle.checked;

    const streakToggle = document.getElementById('notif-streak-toggle');
    if (streakToggle) notificationSettings.streakReminders = streakToggle.checked;

    const weeklyToggle = document.getElementById('notif-weekly-digest');
    if (weeklyToggle) notificationSettings.weeklyDigest = weeklyToggle.checked;

    const privacyBlurToggle = document.getElementById('security-privacy-blur');
    if (privacyBlurToggle) securitySettings.privacyBlur = privacyBlurToggle.checked;

    const autolockSelect = document.getElementById('security-autolock-select');
    if (autolockSelect) securitySettings.autoLock = autolockSelect.value;

    const accessDirSelect = document.getElementById('access-direction-select');
    if (accessDirSelect) accessibilitySettings.textDirection = accessDirSelect.value;

    const accessAutoDir = document.getElementById('access-auto-detect-dir');
    if (accessAutoDir) accessibilitySettings.autoDirectionDetection = accessAutoDir.checked;

    const accessContrast = document.getElementById('access-high-contrast');
    if (accessContrast) accessibilitySettings.highContrast = accessContrast.checked;

    const accessMotion = document.getElementById('access-reduce-motion');
    if (accessMotion) accessibilitySettings.reduceMotion = accessMotion.checked;
  }

  function confirmAndSaveSettings() {
    readControlsIntoState();
    saveSettings();

    if (draftThemeMode && window.Theme && window.Theme.setMode) {
      window.Theme.setMode(draftThemeMode);
    }

    applySettings();
    resetInactivityTimer();

    savedSnapshot = {
      ui: JSON.parse(JSON.stringify(uiSettings)),
      note: JSON.parse(JSON.stringify(noteSettings)),
      notification: JSON.parse(JSON.stringify(notificationSettings)),
      security: JSON.parse(JSON.stringify(securitySettings)),
      accessibility: JSON.parse(JSON.stringify(accessibilitySettings)),
      theme: window.Theme && window.Theme.getMode ? window.Theme.getMode() : 'system'
    };
    hasUnsavedChanges = false;

    if (window.BrainDump && window.BrainDump.render) {
      const bdSection = document.getElementById('section-braindump');
      if (bdSection && bdSection.classList.contains('active')) {
        window.BrainDump.render();
      }
    }

    if (window.Calendar && window.Calendar.render) {
      const calSection = document.getElementById('section-calendar');
      if (calSection && calSection.classList.contains('active')) {
        window.Calendar.render();
      }
    }

    const indicator = document.getElementById('settings-status-indicator');
    const text = document.getElementById('settings-status-text');
    const saveBtn = document.getElementById('save-settings-btn');
    const saveText = document.getElementById('save-settings-text');
    const saveIcon = document.getElementById('save-settings-icon');

    if (indicator) {
      indicator.style.background = '#10B981';
      indicator.style.boxShadow = '0 0 6px rgba(16, 185, 129, 0.4)';
    }
    if (text) {
      text.textContent = 'Changes saved';
      text.style.color = '#10B981';
    }
    if (saveText) {
      saveText.textContent = t('settings.saved_status');
    }
    if (saveIcon) {
      saveIcon.style.display = 'inline-block';
    }
    if (saveBtn) {
      saveBtn.classList.remove('has-unsaved');
      saveBtn.classList.add('btn-saved');
    }
    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
    }

    if (window.App && window.App.showToast) {
      window.App.showToast('Settings saved successfully', 'success');
    }

    setTimeout(() => {
      if (window.App && window.App.closeModal) {
        window.App.closeModal('modal-settings');
      }
      if (saveBtn) {
        saveBtn.classList.remove('btn-saved');
      }
      updateSaveStatusUI();
    }, 450);
  }

  function cancelSettings() {
    if (hasUnsavedChanges && savedSnapshot) {
      uiSettings = JSON.parse(JSON.stringify(savedSnapshot.ui));
      noteSettings = JSON.parse(JSON.stringify(savedSnapshot.note));
      notificationSettings = JSON.parse(JSON.stringify(savedSnapshot.notification));
      securitySettings = JSON.parse(JSON.stringify(savedSnapshot.security));
      accessibilitySettings = JSON.parse(JSON.stringify(savedSnapshot.accessibility));
      draftThemeMode = savedSnapshot.theme;

      if (window.Theme && window.Theme.setMode) {
        window.Theme.setMode(savedSnapshot.theme);
      }

      applySettings();
      syncControlsWithState();
      hasUnsavedChanges = false;
      updateSaveStatusUI();

      if (window.App && window.App.showToast) {
        window.App.showToast('Changes discarded', 'info');
      }
    }

    if (window.App && window.App.closeModal) {
      window.App.closeModal('modal-settings');
    }
  }

  function onModalClosed() {
    if (hasUnsavedChanges && savedSnapshot) {
      uiSettings = JSON.parse(JSON.stringify(savedSnapshot.ui));
      noteSettings = JSON.parse(JSON.stringify(savedSnapshot.note));
      notificationSettings = JSON.parse(JSON.stringify(savedSnapshot.notification));
      securitySettings = JSON.parse(JSON.stringify(savedSnapshot.security));
      accessibilitySettings = JSON.parse(JSON.stringify(savedSnapshot.accessibility));
      draftThemeMode = savedSnapshot.theme;

      if (window.Theme && window.Theme.setMode) {
        window.Theme.setMode(savedSnapshot.theme);
      }

      applySettings();
      syncControlsWithState();
      hasUnsavedChanges = false;
      updateSaveStatusUI();

      if (window.App && window.App.showToast) {
        window.App.showToast('Unsaved changes discarded', 'info');
      }
    }
  }

  function setupEventListeners() {
    // 1. Tab Navigation
    document.querySelectorAll('.settings-nav-item').forEach(item => {
      item.addEventListener('click', () => {
        const tab = item.dataset.settingsTab;
        if (tab) switchTab(tab);
      });
    });

    // 2. Theme Choice Cards
    document.querySelectorAll('.theme-choice-card').forEach(card => {
      card.addEventListener('click', () => {
        const choice = card.dataset.themeChoice;
        if (choice) {
          draftThemeMode = choice;
          if (window.Theme && window.Theme.preview) {
            window.Theme.preview(choice);
          } else if (window.Theme && window.Theme.setMode) {
            window.Theme.setMode(choice);
          }
          document.querySelectorAll('.theme-choice-card').forEach(c => c.classList.remove('active'));
          card.classList.add('active');
          markSettingsDirty();
        }
      });
    });

    // 3. Accent Swatches
    document.querySelectorAll('.accent-swatch-btn[data-accent]').forEach(btn => {
      btn.addEventListener('click', () => {
        const accent = btn.dataset.accent || 'default';
        uiSettings.accentColor = accent;
        applySettings();
        document.querySelectorAll('.accent-swatch-btn[data-accent]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        markSettingsDirty();
      });
    });

    // 4. Density Segmented Control
    document.querySelectorAll('.density-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const density = btn.dataset.density || 'comfortable';
        uiSettings.density = density;
        applySettings();
        document.querySelectorAll('.density-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        markSettingsDirty();
      });
    });

    // 5. Typography selects (live preview)
    const fontSelect = document.getElementById('ui-font-family');
    if (fontSelect) {
      fontSelect.addEventListener('change', (e) => {
        uiSettings.fontFamily = e.target.value;
        applySettings();
        markSettingsDirty();
      });
    }

    const sizeSelect = document.getElementById('ui-font-size');
    if (sizeSelect) {
      sizeSelect.addEventListener('change', (e) => {
        uiSettings.fontSize = e.target.value;
        applySettings();
        markSettingsDirty();
      });
    }

    const langSelect = document.getElementById('setting-language');
    if (langSelect) {
      langSelect.addEventListener('change', (e) => {
        const nextLang = e.target.value;
        if (window.I18n) window.I18n.setLocale(nextLang);
        accessibilitySettings.textDirection = (nextLang === 'ar') ? 'rtl' : 'ltr';
        const accessDirSelect = document.getElementById('access-direction-select');
        if (accessDirSelect) accessDirSelect.value = accessibilitySettings.textDirection;
        saveSettings();
        applySettings();
        populateSettingsForm();
      });
    }
    window.addEventListener('myjourney:locale-changed', (e) => {
      const loc = e.detail && e.detail.locale;
      const dir = (e.detail && e.detail.dir) || (loc === 'ar' ? 'rtl' : 'ltr');
      if (langSelect && loc) langSelect.value = loc;
      accessibilitySettings.textDirection = dir;
      const accessDirSelect = document.getElementById('access-direction-select');
      if (accessDirSelect) accessDirSelect.value = dir;
    });

    // 6. Notes Color Swatches
    document.querySelectorAll('#notes-default-color-swatches .accent-swatch-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const color = btn.dataset.color || '#FFF9C4';
        noteSettings.defaultColor = color;
        document.querySelectorAll('#notes-default-color-swatches .accent-swatch-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        markSettingsDirty();
      });
    });

    // Live Note Settings Listeners
    document.querySelectorAll('.view-choice-card').forEach(card => {
      card.addEventListener('click', () => {
        const choice = card.dataset.viewChoice;
        if (choice) {
          noteSettings.defaultView = choice;
          const hiddenInput = document.getElementById('notes-default-view');
          if (hiddenInput) hiddenInput.value = choice;
          document.querySelectorAll('.view-choice-card').forEach(c => c.classList.remove('active'));
          card.classList.add('active');
          markSettingsDirty();
        }
      });
    });

    const noteViewSelect = document.getElementById('notes-default-view');
    if (noteViewSelect) {
      noteViewSelect.addEventListener('change', (e) => {
        noteSettings.defaultView = e.target.value;
        markSettingsDirty();
      });
    }

    const noteSortSelect = document.getElementById('notes-default-sort');
    if (noteSortSelect) {
      noteSortSelect.addEventListener('change', (e) => {
        noteSettings.defaultSort = e.target.value;
        markSettingsDirty();
      });
    }

    const previewToggle = document.getElementById('notes-show-preview');
    if (previewToggle) {
      previewToggle.addEventListener('change', (e) => {
        noteSettings.showPreview = e.target.checked;
        markSettingsDirty();
      });
    }

    const timestampToggle = document.getElementById('notes-show-timestamps');
    if (timestampToggle) {
      timestampToggle.addEventListener('change', (e) => {
        noteSettings.showTimestamps = e.target.checked;
        markSettingsDirty();
      });
    }

    const deleteToggle = document.getElementById('notes-confirm-delete');
    if (deleteToggle) {
      deleteToggle.addEventListener('change', (e) => {
        noteSettings.confirmDelete = e.target.checked;
        markSettingsDirty();
      });
    }

    // 7. Notification Listeners
    const startOfWeekSelect = document.getElementById('notif-start-of-week');
    if (startOfWeekSelect) {
      startOfWeekSelect.addEventListener('change', (e) => {
        notificationSettings.startOfWeek = e.target.value;
        markSettingsDirty();
      });
    }

    const soundSelect = document.getElementById('notif-sound-select');
    if (soundSelect) {
      soundSelect.addEventListener('change', (e) => {
        notificationSettings.sound = e.target.value;
        markSettingsDirty();
      });
    }

    const testSoundBtn = document.getElementById('btn-test-sound');
    if (testSoundBtn) {
      testSoundBtn.addEventListener('click', () => {
        playNotificationSound();
      });
    }

    const permBtn = document.getElementById('btn-request-notification-perm');
    if (permBtn) {
      permBtn.addEventListener('click', async () => {
        if (!('Notification' in window)) {
          if (window.App && window.App.showToast) window.App.showToast('Notifications are not supported in this browser.', 'warning');
          return;
        }
        try {
          const res = await Notification.requestPermission();
          updateNotificationBadge();
          if (res === 'granted') {
            notificationSettings.enabled = true;
            markSettingsDirty();
            playNotificationSound('chime');
            if (window.App && window.App.showToast) window.App.showToast('Desktop notifications enabled.', 'success');
          } else {
            if (window.App && window.App.showToast) window.App.showToast('Notification permission was not granted.', 'info');
          }
        } catch (err) {
          console.warn('Notification permission error', err);
        }
      });
    }

    const dailyTimeInput = document.getElementById('notif-daily-time');
    if (dailyTimeInput) {
      dailyTimeInput.addEventListener('change', (e) => {
        notificationSettings.dailyReminderTime = e.target.value;
        markSettingsDirty();
      });
    }

    const dailyToggle = document.getElementById('notif-daily-toggle');
    if (dailyToggle) {
      dailyToggle.addEventListener('change', (e) => {
        notificationSettings.dailyReminder = e.target.checked;
        markSettingsDirty();
      });
    }

    const dueToggle = document.getElementById('notif-due-toggle');
    if (dueToggle) {
      dueToggle.addEventListener('change', (e) => {
        notificationSettings.dueReminders = e.target.checked;
        markSettingsDirty();
      });
    }

    const streakToggle = document.getElementById('notif-streak-toggle');
    if (streakToggle) {
      streakToggle.addEventListener('change', (e) => {
        notificationSettings.streakReminders = e.target.checked;
        markSettingsDirty();
      });
    }

    const weeklyToggle = document.getElementById('notif-weekly-digest');
    if (weeklyToggle) {
      weeklyToggle.addEventListener('change', (e) => {
        notificationSettings.weeklyDigest = e.target.checked;
        markSettingsDirty();
      });
    }

    // 8. Privacy & Security Listeners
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
          if (window.App && window.App.showToast) window.App.showToast('PIN must be exactly 4 numeric digits.', 'warning');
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
        if (statusText) statusText.textContent = 'PIN saved securely. Enter 4 digits to change.';
        if (window.App && window.App.showToast) window.App.showToast('Passcode saved successfully.', 'success');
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
            window.App.showToast('Local search and query cache purged.', 'success');
          }
        } catch (err) {
          console.warn('Cache purge error', err);
        }
      });
    }

    const revokeAiConsentBtn = document.getElementById('btn-revoke-ai-consent');
    if (revokeAiConsentBtn) {
      revokeAiConsentBtn.addEventListener('click', () => {
        localStorage.removeItem('mj_ai_remote_consent');
        if (window.AIProvider) {
          const s = window.AIProvider.getSettings();
          s.allowRemote = false;
        }
        if (window.App && window.App.showToast) {
          window.App.showToast('Remote AI processing consent revoked. Local heuristic mode active.', 'info');
        }
      });
    }

    // 9. Settings Modal Open button
    const settingsBtn = document.getElementById('settings-btn');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        syncControlsWithState();
        captureSettingsSnapshot();
        updatePlanDisplay();
        if (window.Entitlements && window.Entitlements.refresh) {
          window.Entitlements.refresh();
        }
        if (window.App && window.App.openModal) {
          window.App.openModal('modal-settings');
        }
      });
    }

    window.addEventListener('myjourney:entitlements-changed', () => {
      updatePlanDisplay();
    });

    // 10. Save Settings button
    const saveBtn = document.getElementById('save-settings-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', confirmAndSaveSettings);
    }

    // 11. Cancel Settings button
    const cancelBtn = document.getElementById('cancel-settings-btn');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', cancelSettings);
    }

    // 17. Data & Backup Action Listeners
    const syncNowBtn = document.getElementById('btn-sync-now');
    if (syncNowBtn) {
      syncNowBtn.addEventListener('click', triggerSyncNow);
    }

    const settingsSyncNow = document.getElementById('settings-sync-now');
    if (settingsSyncNow) {
      settingsSyncNow.addEventListener('click', triggerSyncNow);
    }

    const settingsSignIn = document.getElementById('settings-open-sign-in');
    if (settingsSignIn) {
      settingsSignIn.addEventListener('click', () => {
        if (window.Auth && window.Auth.openSignIn) window.Auth.openSignIn();
      });
    }

    const settingsSignOut = document.getElementById('settings-sign-out');
    if (settingsSignOut) {
      settingsSignOut.addEventListener('click', () => {
        if (window.Auth && window.Auth.signOut) window.Auth.signOut();
      });
    }

    const deleteCloudDataBtn = document.getElementById('btn-delete-cloud-data');
    if (deleteCloudDataBtn) {
      deleteCloudDataBtn.addEventListener('click', () => {
        const confirmed = window.confirm(
          'Delete Cloud Data:\n\nAre you sure you want to delete all synced notes, habits, goals, and tasks stored in Supabase?\n\nYour local data on this device will NOT be deleted.'
        );
        if (confirmed && window.Auth && window.Auth.deleteCloudAccountAndData) {
          window.Auth.deleteCloudAccountAndData();
        }
      });
    }

    const exportEncryptedBtn = document.getElementById('btn-export-encrypted');
    if (exportEncryptedBtn) {
      exportEncryptedBtn.addEventListener('click', () => {
        if (window.Backup && window.Backup.openExportEncryptedModal) {
          window.Backup.openExportEncryptedModal();
        }
      });
    }

    const reqPersistBtn = document.getElementById('btn-request-persistence');
    if (reqPersistBtn) {
      reqPersistBtn.addEventListener('click', async () => {
        if (window.Storage && window.Storage.requestPersistence) {
          const granted = await window.Storage.requestPersistence();
          updateStorageDisplay();
          if (window.App && window.App.showToast) {
            if (granted) {
              window.App.showToast('Persistent storage granted by browser', 'success');
            } else {
              window.App.showToast('Browser maintained default storage policy', 'info');
            }
          }
        }
      });
    }

    const exportJsonBtn = document.getElementById('export-btn');
    if (exportJsonBtn) {
      exportJsonBtn.addEventListener('click', () => {
        if (window.Backup) window.Backup.exportJSON();
        else localStorage.setItem('mj_last_export', new Date().toISOString());
      });
    }

    const exportVaultBtn = document.getElementById('btn-export-vault-zip');
    if (exportVaultBtn) {
      exportVaultBtn.addEventListener('click', () => {
        if (window.Backup) window.Backup.exportMarkdownVaultZip();
      });
    }

    const exportMdBtn = document.getElementById('btn-export-markdown');
    if (exportMdBtn) {
      exportMdBtn.addEventListener('click', () => {
        if (window.Backup) window.Backup.exportUnifiedMarkdown();
        else exportNotesToMarkdown();
      });
    }

    const exportTasksCsvBtn = document.getElementById('btn-export-tasks-csv');
    if (exportTasksCsvBtn) {
      exportTasksCsvBtn.addEventListener('click', () => {
        if (window.Backup) window.Backup.exportTasksCSV();
      });
    }

    const exportGoalsCsvBtn = document.getElementById('btn-export-goals-csv');
    if (exportGoalsCsvBtn) {
      exportGoalsCsvBtn.addEventListener('click', () => {
        if (window.Backup) window.Backup.exportGoalsCSV();
      });
    }

    const exportHabitsCsvBtn = document.getElementById('btn-export-habits-csv');
    if (exportHabitsCsvBtn) {
      exportHabitsCsvBtn.addEventListener('click', () => {
        if (window.Backup) window.Backup.exportHabitsCSV();
      });
    }

    const exportJournalCsvBtn = document.getElementById('btn-export-journal-csv');
    if (exportJournalCsvBtn) {
      exportJournalCsvBtn.addEventListener('click', () => {
        if (window.Backup) window.Backup.exportJournalCSV();
      });
    }

    const exportAllCsvZipBtn = document.getElementById('btn-export-all-csv-zip');
    if (exportAllCsvZipBtn) {
      exportAllCsvZipBtn.addEventListener('click', () => {
        if (window.Backup) window.Backup.exportAllCSVZip();
      });
    }

    const clearAppCacheBtn = document.getElementById('btn-clear-app-cache');
    if (clearAppCacheBtn) {
      clearAppCacheBtn.addEventListener('click', clearAppCache);
    }

    const wipeWorkspaceBtn = document.getElementById('btn-wipe-workspace');
    if (wipeWorkspaceBtn) {
      wipeWorkspaceBtn.addEventListener('click', resetWorkspace);
    }

    // 18. Accessibility & Writing Controls
    const accessDirSelect = document.getElementById('access-direction-select');
    if (accessDirSelect) {
      accessDirSelect.addEventListener('change', () => {
        accessibilitySettings.textDirection = accessDirSelect.value;
        applySettings();
        markSettingsDirty();
      });
    }

    const accessAutoDir = document.getElementById('access-auto-detect-dir');
    if (accessAutoDir) {
      accessAutoDir.addEventListener('change', () => {
        accessibilitySettings.autoDirectionDetection = accessAutoDir.checked;
        applySettings();
        markSettingsDirty();
      });
    }

    const accessContrast = document.getElementById('access-high-contrast');
    if (accessContrast) {
      accessContrast.addEventListener('change', () => {
        accessibilitySettings.highContrast = accessContrast.checked;
        applySettings();
        markSettingsDirty();
      });
    }

    const accessMotion = document.getElementById('access-reduce-motion');
    if (accessMotion) {
      accessMotion.addEventListener('change', () => {
        accessibilitySettings.reduceMotion = accessMotion.checked;
        applySettings();
        markSettingsDirty();
      });
    }

    // 19. Global Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      // Ctrl + , (or Cmd + ,) -> Toggle Settings Modal
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        const settingsModal = document.getElementById('modal-settings');
        if (settingsModal) {
          const isOpen = settingsModal.classList.contains('active');
          if (isOpen) {
            if (window.App && window.App.closeModal) window.App.closeModal('modal-settings');
          } else {
            syncControlsWithState();
            captureSettingsSnapshot();
            if (window.App && window.App.openModal) window.App.openModal('modal-settings');
          }
        }
      }

      // Alt + 1..7 -> Direct section navigation
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key >= '1' && e.key <= '7') {
        const sections = ['dashboard', 'braindump', 'goals', 'tasks', 'calendar', 'progress', 'journal'];
        const targetIndex = parseInt(e.key, 10) - 1;
        const targetSection = sections[targetIndex];
        if (targetSection && window.App && window.App.navigate) {
          e.preventDefault();
          const settingsModal = document.getElementById('modal-settings');
          if (settingsModal && settingsModal.classList.contains('active')) {
            if (window.App && window.App.closeModal) window.App.closeModal(settingsModal);
          }
          window.App.navigate(targetSection);
        }
      }
    });

    // 20. About & Support Actions
    const checkUpdatesBtn = document.getElementById('btn-check-updates');
    if (checkUpdatesBtn) {
      checkUpdatesBtn.addEventListener('click', checkForUpdates);
    }

    setupFeedbackHandlers();
  }

  // ============================================
  // 6. Data & Backup Functions
  // ============================================

  function decodeHtmlEntities(str) {
    if (!str) return '';
    return str
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ');
  }

  function htmlToMarkdown(html) {
    if (!html) return '';
    let md = html
      .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n')
      .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n')
      .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n')
      .replace(/<blockquote[^>]*>(.*?)<\/blockquote>/gi, '> $1\n\n')
      .replace(/<pre[^>]*><code[^>]*>(.*?)<\/code><\/pre>/gis, '```\n$1\n```\n\n')
      .replace(/<code[^>]*>(.*?)<\/code>/gi, '`$1`')
      .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
      .replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**')
      .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
      .replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*')
      .replace(/<u[^>]*>(.*?)<\/u>/gi, '_$1_')
      .replace(/<s[^>]*>(.*?)<\/s>/gi, '~~$1~~')
      .replace(/<strike[^>]*>(.*?)<\/strike>/gi, '~~$1~~')
      .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
      .replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n')
      .replace(/<br\s*[\/]?>/gi, '\n')
      .replace(/<[^>]+>/g, '');

    md = decodeHtmlEntities(md);
    return md.replace(/\n{3,}/g, '\n\n').trim();
  }

  function exportNotesToMarkdown() {
    const thoughts = (window.Storage && window.Storage.getData('mj_braindump')) || [];
    const journals = (window.Storage && window.Storage.getData('mj_journal')) || [];
    const goals = (window.Storage && window.Storage.getData('mj_goals')) || [];
    const tasks = (window.Storage && window.Storage.getData('mj_tasks')) || [];

    const dateStr = new Date().toISOString().split('T')[0];
    let md = `# My Journey Workspace Export\n\n`;
    md += `*Exported on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}*\n\n`;
    md += `---\n\n`;

    // Notes
    md += `## Brain Dump & Notes (${thoughts.length})\n\n`;
    if (thoughts.length === 0) {
      md += `*No notes found in workspace.*\n\n`;
    } else {
      thoughts.forEach((item, idx) => {
        const title = item.title ? item.title.trim() : `Note ${idx + 1}`;
        const created = item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '';
        const folder = item.folder ? `Folder: ${item.folder}` : '';
        const tags = (item.tags && item.tags.length > 0) ? `Tags: ${item.tags.map(t => '#' + t).join(' ')}` : '';
        const meta = [created, folder, tags].filter(Boolean).join(' | ');

        md += `### ${title}\n`;
        if (meta) md += `*${meta}*\n\n`;
        md += `${htmlToMarkdown(item.text || '')}\n\n`;
        md += `---\n\n`;
      });
    }

    // Journal
    md += `## Journal Entries (${journals.length})\n\n`;
    if (journals.length === 0) {
      md += `*No journal entries found in workspace.*\n\n`;
    } else {
      journals.forEach(entry => {
        const title = entry.title ? entry.title.trim() : 'Journal Entry';
        const date = entry.date || (entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : '');
        const mood = entry.mood ? `Mood: ${entry.mood}` : '';
        const tags = (entry.tags && entry.tags.length > 0) ? `Tags: ${entry.tags.map(t => '#' + t).join(' ')}` : '';
        const meta = [date, mood, tags].filter(Boolean).join(' | ');

        md += `### ${date} - ${title}\n`;
        if (meta) md += `*${meta}*\n\n`;
        md += `${entry.content || ''}\n\n`;
        md += `---\n\n`;
      });
    }

    // Goals
    md += `## Goals (${goals.length})\n\n`;
    if (goals.length === 0) {
      md += `*No goals recorded.*\n\n`;
    } else {
      goals.forEach(goal => {
        md += `### ${goal.title || 'Untitled Goal'} [Status: ${goal.status || 'active'}]\n`;
        if (goal.description) md += `${goal.description}\n\n`;
        if (goal.deadline) md += `*Deadline: ${goal.deadline}*\n\n`;
        if (goal.milestones && goal.milestones.length > 0) {
          md += `Milestones:\n`;
          goal.milestones.forEach(m => {
            md += `- [${m.completed ? 'x' : ' '}] ${m.text}\n`;
          });
          md += `\n`;
        }
        md += `---\n\n`;
      });
    }

    // Tasks
    md += `## Tasks (${tasks.length})\n\n`;
    if (tasks.length === 0) {
      md += `*No tasks recorded.*\n\n`;
    } else {
      tasks.forEach(t => {
        const check = t.status === 'done' ? 'x' : ' ';
        const priority = t.priority ? ` [Priority: ${t.priority}]` : '';
        const due = t.dueDate ? ` (Due: ${t.dueDate})` : '';
        md += `- [${check}] ${t.title}${priority}${due}\n`;
        if (t.description) md += `  ${t.description}\n`;
      });
      md += `\n`;
    }

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-journey-notes-${dateStr}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    localStorage.setItem('mj_last_export', new Date().toISOString());
    if (window.App && window.App.showToast) {
      window.App.showToast('Markdown notes exported successfully', 'success');
    }
  }

  function exportNotesToTxt() {
    const thoughts = (window.Storage && window.Storage.getData('mj_braindump')) || [];
    const journals = (window.Storage && window.Storage.getData('mj_journal')) || [];
    const tasks = (window.Storage && window.Storage.getData('mj_tasks')) || [];

    const dateStr = new Date().toISOString().split('T')[0];
    let txt = `MY JOURNEY - WORKSPACE ARCHIVE\n`;
    txt += `Exported: ${new Date().toLocaleString()}\n`;
    txt += `============================================================\n\n`;

    txt += `1. BRAIN DUMP & NOTES (${thoughts.length})\n`;
    txt += `------------------------------------------------------------\n\n`;
    thoughts.forEach((item, idx) => {
      txt += `[${idx + 1}] ${item.title || 'Untitled Note'}\n`;
      if (item.createdAt) txt += `Date: ${new Date(item.createdAt).toLocaleString()}\n`;
      if (item.folder) txt += `Folder: ${item.folder}\n`;
      if (item.tags && item.tags.length > 0) txt += `Tags: ${item.tags.join(', ')}\n`;
      txt += `\n${htmlToMarkdown(item.text || '')}\n\n`;
      txt += `--------------------\n\n`;
    });

    txt += `\n2. JOURNAL ENTRIES (${journals.length})\n`;
    txt += `------------------------------------------------------------\n\n`;
    journals.forEach((entry, idx) => {
      txt += `[${idx + 1}] ${entry.date || 'No Date'} - ${entry.title || 'Untitled'}\n`;
      if (entry.mood) txt += `Mood: ${entry.mood}\n`;
      if (entry.tags && entry.tags.length > 0) txt += `Tags: ${entry.tags.join(', ')}\n`;
      txt += `\n${entry.content || ''}\n\n`;
      txt += `--------------------\n\n`;
    });

    txt += `\n3. TASKS\n`;
    txt += `------------------------------------------------------------\n\n`;
    tasks.forEach(t => {
      txt += `[${t.status === 'done' ? 'X' : ' '}] ${t.title}${t.dueDate ? ' (Due: ' + t.dueDate + ')' : ''}\n`;
    });

    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-journey-archive-${dateStr}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    localStorage.setItem('mj_last_export', new Date().toISOString());
    if (window.App && window.App.showToast) {
      window.App.showToast('Plain text archive exported successfully', 'success');
    }
  }

  async function updateStorageDisplay() {
    const textEl = document.getElementById('storage-usage-text');
    const barEl = document.getElementById('storage-usage-bar');
    const notesEl = document.getElementById('storage-notes-count');
    const journalEl = document.getElementById('storage-journal-count');
    const tasksEl = document.getElementById('storage-tasks-count');
    const otherEl = document.getElementById('storage-other-count');
    const engineBadge = document.getElementById('storage-engine-badge');
    const persistBadge = document.getElementById('storage-persisted-badge');
    const reqPersistBtn = document.getElementById('btn-request-persistence');

    if (!textEl) return;

    // 1. Engine & Persistence Badges
    if (engineBadge) {
      const isIDB = ('indexedDB' in window);
      engineBadge.textContent = isIDB ? t('settings.storage_engine_idb') : t('settings.storage_engine_local');
    }

    if (window.Storage && window.Storage.isPersisted) {
      try {
        const persisted = await window.Storage.isPersisted();
        if (persistBadge) {
          if (persisted) {
            persistBadge.textContent = t('settings.storage_persist_active');
            persistBadge.style.background = 'rgba(16, 185, 129, 0.15)';
            persistBadge.style.color = 'var(--accent-success, #10B981)';
          } else {
            persistBadge.textContent = t('settings.storage_persist_standard');
            persistBadge.style.background = 'rgba(245, 158, 11, 0.15)';
            persistBadge.style.color = 'var(--priority-medium, #f59e0b)';
          }
        }
        if (reqPersistBtn) {
          reqPersistBtn.style.display = persisted ? 'none' : 'inline-flex';
        }
      } catch (err) {
        if (persistBadge) persistBadge.textContent = t('settings.storage_persist_standard');
      }
    }

    // 2. Storage Calculation
    let totalBytes = 0;
    let notesBytes = 0;
    let journalBytes = 0;
    let tasksBytes = 0;
    let otherBytes = 0;

    let notesCount = 0;
    let journalCount = 0;
    let tasksCount = 0;
    let goalsCount = 0;

    const parseCount = (val) => {
      if (!val) return 0;
      try {
        const parsed = JSON.parse(val);
        return Array.isArray(parsed) ? parsed.length : 0;
      } catch (e) {
        return 0;
      }
    };

    const keys = Object.keys(localStorage);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const val = localStorage.getItem(key) || '';
      const size = (key.length + val.length) * 2;
      totalBytes += size;

      if (key === 'mj_braindump' || key === 'mj_folders') {
        notesBytes += size;
        if (key === 'mj_braindump') notesCount = parseCount(val);
      } else if (key === 'mj_journal') {
        journalBytes += size;
        journalCount = parseCount(val);
      } else if (key === 'mj_goals' || key === 'mj_tasks' || key === 'mj_events' || key === 'mj_habits') {
        tasksBytes += size;
        if (key === 'mj_tasks') tasksCount = parseCount(val);
        if (key === 'mj_goals') goalsCount = parseCount(val);
      } else {
        otherBytes += size;
      }
    }

    const formatSize = (bytes) => {
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
      return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    };

    // 3. Check for navigator.storage estimate
    let actualQuota = 0;
    let actualUsage = totalBytes;

    if (navigator.storage && navigator.storage.estimate) {
      try {
        const est = await navigator.storage.estimate();
        if (est.quota) actualQuota = est.quota;
        if (est.usage) actualUsage = est.usage;
      } catch (e) {}
    }

    if (actualQuota > 0) {
      const pct = Math.min(100, Math.max(0.1, ((actualUsage / actualQuota) * 100))).toFixed(1);
      textEl.textContent = `${formatSize(actualUsage)} of ${formatSize(actualQuota)} available (${pct}%)`;
      if (barEl) barEl.style.width = `${Math.max(1, pct)}%`;
    } else {
      const maxStorage = 5 * 1024 * 1024;
      const percent = Math.min(100, Math.max(1, ((totalBytes / maxStorage) * 100))).toFixed(1);
      textEl.textContent = `${formatSize(totalBytes)} of ~5 MB (${percent}%)`;
      if (barEl) barEl.style.width = `${percent}%`;
    }

    if (notesEl) {
      notesEl.textContent = `${formatSize(notesBytes)} (${notesCount} items)`;
    }
    if (journalEl) {
      journalEl.textContent = `${formatSize(journalBytes)} (${journalCount} entries)`;
    }
    if (tasksEl) {
      tasksEl.textContent = `${formatSize(tasksBytes)} (${tasksCount + goalsCount} items)`;
    }
    if (otherEl) {
      otherEl.textContent = `${formatSize(otherBytes)}`;
    }
  }

  function updateSyncStatusDisplay() {
    const badge = document.getElementById('sync-status-badge');
    const userInfo = document.getElementById('sync-user-info');
    const lastTime = document.getElementById('sync-last-time');

    if (!badge) return;

    const user = window.Auth && window.Auth.getUser ? window.Auth.getUser() : null;
    const lastSync = localStorage.getItem('mj_last_sync');

    if (user && user.email) {
      badge.textContent = t('settings.sync_connected');
      badge.style.background = 'rgba(16, 185, 129, 0.15)';
      badge.style.color = 'var(--accent-success)';
      if (userInfo) userInfo.textContent = `Synced with Supabase account (${user.email})`;
    } else {
      badge.textContent = t('settings.sync_local_only');
      badge.style.background = 'rgba(107, 114, 128, 0.15)';
      badge.style.color = 'var(--text-secondary)';
      if (userInfo) userInfo.textContent = 'Local workspace mode. Connect to Supabase to enable multi-device sync.';
    }

    if (lastTime) {
      if (lastSync) {
        try {
          const d = new Date(lastSync);
          lastTime.textContent = `Last synced: ${d.toLocaleDateString()} at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        } catch (e) {
          lastTime.textContent = 'Last synced: Recently';
        }
      } else {
        lastTime.textContent = user ? 'Last synced: Never' : 'Local storage active';
      }
    }
  }

  function updatePlanDisplay() {
    if (!window.Entitlements) return;

    const credits = window.Entitlements.getCredits();
    const isPlus = window.Entitlements.isPlus();
    const resetDateStr = window.Entitlements.formatResetDate(credits.periodEnd);

    // 1. Plan & Credits Pane Elements
    const badge = document.getElementById('plan-status-badge');
    const title = document.getElementById('plan-status-title');
    const desc = document.getElementById('plan-status-desc');
    const creditsCount = document.getElementById('plan-credits-count');
    const creditsBar = document.getElementById('plan-credits-bar');
    const resetDate = document.getElementById('plan-reset-date');
    const upgradeBox = document.getElementById('plan-upgrade-box');

    if (badge) {
      badge.textContent = isPlus ? t('settings.plan_plus_badge') : t('settings.plan_free_badge');
      badge.style.background = isPlus ? 'rgba(139, 92, 246, 0.15)' : 'rgba(91, 127, 255, 0.15)';
      badge.style.color = isPlus ? '#8B5CF6' : 'var(--accent-primary)';
    }

    if (title) {
      title.textContent = isPlus ? t('settings.plan_plus_name') : t('settings.plan_free_name');
    }

    if (desc) {
      desc.textContent = isPlus
        ? 'Active Plus subscription with 100 monthly AI credits and advanced capabilities.'
        : 'All core notes, habits, goals, local backups, and exports are free forever. Includes 5 AI credits each calendar month.';
    }

    if (creditsCount) {
      creditsCount.textContent = t('settings.plan_credits_available', { available: credits.available, allocated: credits.allocated });
    }

    if (creditsBar) {
      const pct = credits.allocated > 0 ? Math.round((credits.available / credits.allocated) * 100) : 0;
      creditsBar.style.width = `${Math.min(100, Math.max(0, pct))}%`;
      creditsBar.style.background = credits.available <= 1 ? 'var(--accent-warning, #926200)' : 'var(--accent-primary, #2A59FF)';
    }

    if (resetDate) {
      resetDate.textContent = t('settings.plan_credits_reset_auto', { date: resetDateStr });
    }

    if (upgradeBox) {
      upgradeBox.style.display = isPlus ? 'none' : 'block';
    }

    // 2. AI & Writing Pane Quota Banner
    const aiQuotaCount = document.getElementById('ai-settings-quota-count');
    const aiQuotaBar = document.getElementById('ai-settings-quota-bar');
    const aiQuotaReset = document.getElementById('ai-settings-quota-reset');
    const aiPlanBadge = document.getElementById('ai-settings-plan-badge');

    if (aiPlanBadge) {
      aiPlanBadge.textContent = isPlus ? t('settings.ai_plan_plus') : t('settings.ai_plan_free');
      aiPlanBadge.style.background = isPlus ? 'rgba(139, 92, 246, 0.15)' : 'rgba(91, 127, 255, 0.15)';
      aiPlanBadge.style.color = isPlus ? '#8B5CF6' : 'var(--accent-primary)';
    }

    if (aiQuotaCount) {
      aiQuotaCount.textContent = t('settings.ai_credits_count', { available: credits.available, allocated: credits.allocated });
    }
    if (aiQuotaBar) {
      const pct = credits.allocated > 0 ? Math.round((credits.available / credits.allocated) * 100) : 0;
      aiQuotaBar.style.width = `${Math.min(100, Math.max(0, pct))}%`;
      aiQuotaBar.style.background = credits.available <= 1 ? 'var(--accent-warning, #926200)' : 'var(--accent-primary, #2A59FF)';
    }
    if (aiQuotaReset) {
      aiQuotaReset.textContent = t('settings.ai_credits_reset_short', { date: resetDateStr });
    }
  }

  async function triggerSyncNow() {
    const user = window.Auth && window.Auth.getUser ? window.Auth.getUser() : null;
    const syncBtn = document.getElementById('btn-sync-now');
    const syncIcon = document.getElementById('sync-btn-icon');
    const syncText = document.getElementById('sync-btn-text');

    if (!user) {
      if (window.App && window.App.showToast) {
        window.App.showToast('Saved on this device. Open Settings, then Sync, to back up across devices.', 'info');
      }
      return;
    }

    if (syncBtn) syncBtn.disabled = true;
    if (syncIcon) syncIcon.classList.add('rotating');
    if (syncText) syncText.textContent = t('settings.sync_syncing');

    try {
      if (window.Auth && window.Auth.syncBidirectional) {
        await window.Auth.syncBidirectional();
      } else {
        if (window.Auth && window.Auth.uploadToCloud) {
          await window.Auth.uploadToCloud();
        }
        if (window.Auth && window.Auth.syncFromCloud) {
          await window.Auth.syncFromCloud();
        }
      }
      localStorage.setItem('mj_last_sync', new Date().toISOString());
      updateSyncStatusDisplay();
      updateStorageDisplay();
      if (window.App && window.App.showToast) {
        window.App.showToast('Cloud sync completed successfully', 'success');
      }
    } catch (err) {
      console.error('Cloud sync error:', err);
      if (window.App && window.App.showToast) {
        window.App.showToast('Sync failed: ' + (err.message || 'Network error'), 'error');
      }
    } finally {
      if (syncBtn) syncBtn.disabled = false;
      if (syncIcon) syncIcon.classList.remove('rotating');
      if (syncText) syncText.textContent = t('settings.sync_sync_now');
    }
  }

  async function clearAppCache() {
    try {
      localStorage.removeItem('mj_search_cache');
      localStorage.removeItem('mj_ai_cache');

      if ('caches' in window) {
        const keys = await caches.keys();
        for (const key of keys) {
          await caches.delete(key);
        }
      }

      updateStorageDisplay();
      if (window.App && window.App.showToast) {
        window.App.showToast('Temporary cache purged successfully', 'success');
      }
    } catch (err) {
      console.error('Clear cache error:', err);
      if (window.App && window.App.showToast) {
        window.App.showToast('Failed to clear cache', 'error');
      }
    }
  }

  function resetWorkspace() {
    const confirmed = window.confirm(
      'WARNING: This will permanently delete all your notes, thoughts, journal entries, goals, and habits stored in this browser.\n\nAre you sure you want to completely reset your workspace?'
    );

    if (!confirmed) return;

    const doubleConfirm = window.prompt(
      'To confirm irreversible deletion, type RESET in capital letters below:'
    );

    if (doubleConfirm !== 'RESET') {
      if (window.App && window.App.showToast) {
        window.App.showToast('Reset cancelled', 'info');
      }
      return;
    }

    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('mj_') || key.startsWith('app_pin_'))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));

    if (window.App && window.App.showToast) {
      window.App.showToast('Workspace reset. Reloading app...', 'info');
    }

    setTimeout(() => {
      window.location.reload();
    }, 1200);
  }

  // ============================================
  // 8. About & Support Functions
  // ============================================

  function getDiagnosticsInfo() {
    const ua = navigator.userAgent || 'Unknown';
    const screenRes = `${window.screen.width}x${window.screen.height}`;
    const theme = document.body.dataset.theme || 'light';
    const lang = navigator.language || 'en';
    const density = document.body.dataset.density || 'comfortable';
    const contrast = document.body.dataset.contrast || 'normal';
    const dir = document.documentElement.getAttribute('dir') || 'ltr';
    let storageKeys = 0;
    try { storageKeys = localStorage.length; } catch (e) {}

    return [
      `My Journey v2.4.0 (Build 2026.10)`,
      `Screen: ${screenRes}`,
      `Theme: ${theme} | Density: ${density} | Contrast: ${contrast} | Direction: ${dir}`,
      `Language: ${lang} | Storage Keys: ${storageKeys}`,
      `User Agent: ${ua}`
    ].join('\n');
  }

  async function checkForUpdates() {
    const icon = document.getElementById('check-updates-icon');
    const text = document.getElementById('check-updates-text');
    const btn = document.getElementById('btn-check-updates');

    if (btn) btn.disabled = true;
    if (icon) icon.classList.add('rotating');
    if (text) text.textContent = 'Checking...';

    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
          if (reg.waiting) {
            if (window.App && window.App.showToast) {
              window.App.showToast('New update is available. Reloading...', 'info');
            }
            setTimeout(() => window.location.reload(), 1500);
            return;
          }
        }
      }
      await new Promise(r => setTimeout(r, 600));
      if (window.App && window.App.showToast) {
        window.App.showToast('You are running the latest version of My Journey', 'success');
      }
    } catch (err) {
      console.error('Update check error:', err);
      if (window.App && window.App.showToast) {
        window.App.showToast('Could not check for updates', 'info');
      }
    } finally {
      if (btn) btn.disabled = false;
      if (icon) icon.classList.remove('rotating');
      if (text) text.textContent = 'Check for Updates';
    }
  }

  function setupFeedbackHandlers() {
    const openFeedbackBtn = document.getElementById('btn-open-feedback-modal');
    const feedbackModal = document.getElementById('modal-feedback');
    const diagnosticsEl = document.getElementById('feedback-diagnostics-text');
    const copyDiagBtn = document.getElementById('btn-copy-diagnostics');
    const submitFeedbackBtn = document.getElementById('btn-submit-feedback');
    const feedbackMsg = document.getElementById('feedback-message');
    const feedbackType = document.getElementById('feedback-type');

    if (openFeedbackBtn && feedbackModal) {
      openFeedbackBtn.addEventListener('click', () => {
        if (diagnosticsEl) {
          diagnosticsEl.textContent = getDiagnosticsInfo();
        }
        if (window.App && window.App.openModal) {
          window.App.openModal(feedbackModal);
        }
      });
    }

    if (copyDiagBtn && diagnosticsEl) {
      copyDiagBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(diagnosticsEl.textContent);
          if (window.App && window.App.showToast) {
            window.App.showToast('System diagnostics copied to clipboard', 'success');
          }
        } catch (e) {
          if (window.App && window.App.showToast) {
            window.App.showToast('Failed to copy info', 'error');
          }
        }
      });
    }

    if (submitFeedbackBtn && feedbackModal) {
      submitFeedbackBtn.addEventListener('click', () => {
        const msg = feedbackMsg ? feedbackMsg.value.trim() : '';
        const cat = feedbackType ? feedbackType.value : 'General Feedback';
        if (!msg) {
          if (window.App && window.App.showToast) {
            window.App.showToast('Please enter a feedback message', 'info');
          }
          return;
        }

        const diagnostics = getDiagnosticsInfo();
        const subject = encodeURIComponent(`[My Journey ${cat}] User Feedback`);
        const body = encodeURIComponent(`${msg}\n\n--- System Diagnostics ---\n${diagnostics}`);
        const mailtoUrl = `mailto:support@myjourney.app?subject=${subject}&body=${body}`;

        window.open(mailtoUrl, '_blank');

        if (window.App && window.App.showToast) {
          window.App.showToast('Thank you for your feedback', 'success');
          window.App.closeModal(feedbackModal);
        }
        if (feedbackMsg) feedbackMsg.value = '';
      });
    }
  }

  function getSettings() {
    return { ...uiSettings };
  }

  function getNoteSetting(key) {
    return noteSettings[key];
  }

  function getNoteSettings() {
    return { ...noteSettings };
  }

  function setNoteSetting(key, val) {
    noteSettings[key] = val;
    saveSettings();
    if (key === 'defaultView') {
      document.querySelectorAll('.view-choice-card').forEach(c => {
        c.classList.toggle('active', c.dataset.viewChoice === val);
      });
      const hiddenInput = document.getElementById('notes-default-view');
      if (hiddenInput) hiddenInput.value = val;
    }
  }

  function getNotificationSetting(key) {
    return notificationSettings[key];
  }

  function getNotificationSettings() {
    return { ...notificationSettings };
  }

  function getSecuritySetting(key) {
    return securitySettings[key];
  }

  function getSecuritySettings() {
    return { ...securitySettings };
  }

  function getAccessibilitySetting(key) {
    return accessibilitySettings[key];
  }

  function getAccessibilitySettings() {
    return { ...accessibilitySettings };
  }

  function setAccessibilitySetting(key, val) {
    accessibilitySettings[key] = val;
    saveSettings();
    applySettings();
  }

  return {
    init,
    getSettings,
    getNoteSetting,
    getNoteSettings,
    setNoteSetting,
    getNotificationSetting,
    getNotificationSettings,
    getSecuritySetting,
    getSecuritySettings,
    getAccessibilitySetting,
    getAccessibilitySettings,
    setAccessibilitySetting,
    playNotificationSound,
    lockApp,
    switchTab,
    syncControlsWithState,
    updateStorageDisplay,
    updateSyncStatusDisplay,
    updatePlanDisplay,
    exportNotesToMarkdown,
    exportNotesToTxt,
    captureSettingsSnapshot,
    confirmAndSaveSettings,
    cancelSettings,
    onModalClosed
  };
})();
