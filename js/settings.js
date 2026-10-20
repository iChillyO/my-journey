/* ============================================
 * Settings Module - My Journey
 * Handles Appearance, Notes, AI, Notifications, and General App Preferences
 * ============================================ */
window.Settings = (function() {
  const UI_SETTINGS_KEY = 'mj_ui_settings';
  const NOTE_SETTINGS_KEY = 'mj_note_settings';
  const NOTIFICATION_SETTINGS_KEY = 'mj_notification_settings';

  const ACCENT_PRESETS = {
    default: { primary: '#5B7FFF', hover: '#4A6BE0' },
    terracotta: { primary: '#E07A5F', hover: '#D0694E' },
    emerald: { primary: '#10B981', hover: '#059669' },
    ocean: { primary: '#0284C7', hover: '#0369A1' },
    violet: { primary: '#8B5CF6', hover: '#7C3AED' },
    rose: { primary: '#F43F5E', hover: '#E11D48' },
    amber: { primary: '#D97706', hover: '#B45309' }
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

  function init() {
    loadSettings();
    applySettings();
    setupEventListeners();
  }

  function loadSettings() {
    try {
      const savedUI = localStorage.getItem(UI_SETTINGS_KEY);
      if (savedUI) {
        uiSettings = { ...uiSettings, ...JSON.parse(savedUI) };
      }
      const savedNotes = localStorage.getItem(NOTE_SETTINGS_KEY);
      if (savedNotes) {
        noteSettings = { ...noteSettings, ...JSON.parse(savedNotes) };
      }
      const savedNotifs = localStorage.getItem(NOTIFICATION_SETTINGS_KEY);
      if (savedNotifs) {
        notificationSettings = { ...notificationSettings, ...JSON.parse(savedNotifs) };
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
    } catch (e) {
      console.error('Failed to save settings', e);
    }
  }

  function applySettings() {
    // 1. Font Family & Size
    document.documentElement.style.setProperty('--font-body', uiSettings.fontFamily);
    document.documentElement.style.setProperty('--base-font-size', uiSettings.fontSize);

    // 2. Accent Color
    if (uiSettings.accentColor && uiSettings.accentColor !== 'default' && ACCENT_PRESETS[uiSettings.accentColor]) {
      const accent = ACCENT_PRESETS[uiSettings.accentColor];
      document.documentElement.style.setProperty('--accent-primary', accent.primary);
      document.documentElement.style.setProperty('--accent-hover', accent.hover);
    } else {
      document.documentElement.style.removeProperty('--accent-primary');
      document.documentElement.style.removeProperty('--accent-hover');
    }

    // 3. Layout Density
    document.body.dataset.density = uiSettings.density || 'comfortable';
  }

  function updateNotificationBadge() {
    const badge = document.getElementById('notification-permission-badge');
    const btnText = document.getElementById('btn-notification-perm-text');
    if (!badge) return;

    if (!('Notification' in window)) {
      badge.textContent = 'Unsupported';
      badge.style.background = 'rgba(239, 68, 68, 0.1)';
      badge.style.color = '#EF4444';
      if (btnText) btnText.textContent = 'Unavailable';
      return;
    }

    const perm = Notification.permission;
    if (perm === 'granted') {
      badge.textContent = 'Active';
      badge.style.background = 'rgba(16, 185, 129, 0.12)';
      badge.style.color = '#10B981';
      if (btnText) btnText.textContent = 'Enabled';
    } else if (perm === 'denied') {
      badge.textContent = 'Blocked';
      badge.style.background = 'rgba(239, 68, 68, 0.1)';
      badge.style.color = '#EF4444';
      if (btnText) btnText.textContent = 'Blocked in Browser';
    } else {
      badge.textContent = 'Not Enabled';
      badge.style.background = 'rgba(0, 0, 0, 0.06)';
      badge.style.color = 'var(--text-secondary)';
      if (btnText) btnText.textContent = 'Enable';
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
        osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5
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
    // Sync font family & size
    const fontSelect = document.getElementById('ui-font-family');
    if (fontSelect) fontSelect.value = uiSettings.fontFamily;

    const sizeSelect = document.getElementById('ui-font-size');
    if (sizeSelect) sizeSelect.value = uiSettings.fontSize;

    // Sync Theme cards
    if (window.Theme && window.Theme.getMode) {
      const currentThemeMode = window.Theme.getMode();
      document.querySelectorAll('.theme-choice-card').forEach(card => {
        card.classList.toggle('active', card.dataset.themeChoice === currentThemeMode);
      });
    }

    // Sync Accent swatches
    document.querySelectorAll('.accent-swatch-btn[data-accent]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.accent === (uiSettings.accentColor || 'default'));
    });

    // Sync Density buttons
    document.querySelectorAll('.density-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.density === (uiSettings.density || 'comfortable'));
    });

    // Sync Note Settings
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

    // Sync Notification Settings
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

    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
    }
  }

  function switchTab(tabId) {
    document.querySelectorAll('.settings-nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.settingsTab === tabId);
    });

    document.querySelectorAll('.settings-pane').forEach(pane => {
      pane.classList.remove('active');
    });

    const activePane = document.getElementById(`settings-pane-${tabId}`);
    if (activePane) {
      activePane.classList.add('active');
    }

    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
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
        if (choice && window.Theme && window.Theme.setMode) {
          window.Theme.setMode(choice);
          document.querySelectorAll('.theme-choice-card').forEach(c => c.classList.remove('active'));
          card.classList.add('active');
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
      });
    });

    // 4. Density Segmented Control
    document.querySelectorAll('.density-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const density = btn.dataset.density || 'comfortable';
        uiSettings.density = density;
        applySettings();
        saveSettings();
        document.querySelectorAll('.density-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (window.BrainDump && window.BrainDump.render) {
          const bdSection = document.getElementById('section-braindump');
          if (bdSection && bdSection.classList.contains('active')) {
            window.BrainDump.render();
          }
        }
      });
    });

    // 5. Typography selects (live preview)
    const fontSelect = document.getElementById('ui-font-family');
    if (fontSelect) {
      fontSelect.addEventListener('change', (e) => {
        uiSettings.fontFamily = e.target.value;
        applySettings();
      });
    }

    const sizeSelect = document.getElementById('ui-font-size');
    if (sizeSelect) {
      sizeSelect.addEventListener('change', (e) => {
        uiSettings.fontSize = e.target.value;
        applySettings();
      });
    }

    // 6. Notes Color Swatches
    document.querySelectorAll('#notes-default-color-swatches .accent-swatch-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const color = btn.dataset.color || '#FFF9C4';
        noteSettings.defaultColor = color;
        document.querySelectorAll('#notes-default-color-swatches .accent-swatch-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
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
          saveSettings();
          document.querySelectorAll('.view-choice-card').forEach(c => c.classList.remove('active'));
          card.classList.add('active');
          if (window.BrainDump && window.BrainDump.render) {
            window.BrainDump.render();
          }
        }
      });
    });

    const noteViewSelect = document.getElementById('notes-default-view');
    if (noteViewSelect) {
      noteViewSelect.addEventListener('change', (e) => {
        noteSettings.defaultView = e.target.value;
        saveSettings();
        if (window.BrainDump && window.BrainDump.render) {
          window.BrainDump.render();
        }
      });
    }

    const noteSortSelect = document.getElementById('notes-default-sort');
    if (noteSortSelect) {
      noteSortSelect.addEventListener('change', (e) => {
        noteSettings.defaultSort = e.target.value;
        saveSettings();
        if (window.BrainDump && window.BrainDump.render) {
          window.BrainDump.render();
        }
      });
    }

    const previewToggle = document.getElementById('notes-show-preview');
    if (previewToggle) {
      previewToggle.addEventListener('change', (e) => {
        noteSettings.showPreview = e.target.checked;
        saveSettings();
        if (window.BrainDump && window.BrainDump.render) {
          window.BrainDump.render();
        }
      });
    }

    const timestampToggle = document.getElementById('notes-show-timestamps');
    if (timestampToggle) {
      timestampToggle.addEventListener('change', (e) => {
        noteSettings.showTimestamps = e.target.checked;
        saveSettings();
        if (window.BrainDump && window.BrainDump.render) {
          window.BrainDump.render();
        }
      });
    }

    const deleteToggle = document.getElementById('notes-confirm-delete');
    if (deleteToggle) {
      deleteToggle.addEventListener('change', (e) => {
        noteSettings.confirmDelete = e.target.checked;
        saveSettings();
      });
    }

    // 7. Notification Listeners
    const startOfWeekSelect = document.getElementById('notif-start-of-week');
    if (startOfWeekSelect) {
      startOfWeekSelect.addEventListener('change', (e) => {
        notificationSettings.startOfWeek = e.target.value;
        saveSettings();
        if (window.Calendar && window.Calendar.render) {
          const calSection = document.getElementById('section-calendar');
          if (calSection && calSection.classList.contains('active')) {
            window.Calendar.render();
          }
        }
      });
    }

    const soundSelect = document.getElementById('notif-sound-select');
    if (soundSelect) {
      soundSelect.addEventListener('change', (e) => {
        notificationSettings.sound = e.target.value;
        saveSettings();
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
            saveSettings();
            playNotificationSound('chime');
            if (window.App && window.App.showToast) window.App.showToast('Desktop notifications enabled!', 'success');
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
        saveSettings();
      });
    }

    const dailyToggle = document.getElementById('notif-daily-toggle');
    if (dailyToggle) {
      dailyToggle.addEventListener('change', (e) => {
        notificationSettings.dailyReminder = e.target.checked;
        saveSettings();
      });
    }

    const dueToggle = document.getElementById('notif-due-toggle');
    if (dueToggle) {
      dueToggle.addEventListener('change', (e) => {
        notificationSettings.dueReminders = e.target.checked;
        saveSettings();
      });
    }

    const streakToggle = document.getElementById('notif-streak-toggle');
    if (streakToggle) {
      streakToggle.addEventListener('change', (e) => {
        notificationSettings.streakReminders = e.target.checked;
        saveSettings();
      });
    }

    const weeklyToggle = document.getElementById('notif-weekly-digest');
    if (weeklyToggle) {
      weeklyToggle.addEventListener('change', (e) => {
        notificationSettings.weeklyDigest = e.target.checked;
        saveSettings();
      });
    }

    // 8. Settings Modal Open button
    const settingsBtn = document.getElementById('settings-btn');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        syncControlsWithState();
        if (window.App && window.App.openModal) {
          window.App.openModal('modal-settings');
        }
      });
    }

    // 9. Save Settings button
    const saveBtn = document.getElementById('save-settings-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        if (fontSelect) uiSettings.fontFamily = fontSelect.value;
        if (sizeSelect) uiSettings.fontSize = sizeSelect.value;

        const hiddenNoteView = document.getElementById('notes-default-view');
        if (hiddenNoteView) noteSettings.defaultView = hiddenNoteView.value;

        if (noteSortSelect) noteSettings.defaultSort = noteSortSelect.value;
        if (previewToggle) noteSettings.showPreview = previewToggle.checked;
        if (timestampToggle) noteSettings.showTimestamps = timestampToggle.checked;
        if (deleteToggle) noteSettings.confirmDelete = deleteToggle.checked;

        if (startOfWeekSelect) notificationSettings.startOfWeek = startOfWeekSelect.value;
        if (soundSelect) notificationSettings.sound = soundSelect.value;
        if (dailyTimeInput) notificationSettings.dailyReminderTime = dailyTimeInput.value;
        if (dailyToggle) notificationSettings.dailyReminder = dailyToggle.checked;
        if (dueToggle) notificationSettings.dueReminders = dueToggle.checked;
        if (streakToggle) notificationSettings.streakReminders = streakToggle.checked;
        if (weeklyToggle) notificationSettings.weeklyDigest = weeklyToggle.checked;

        saveSettings();
        applySettings();

        // If BrainDump is active, re-render to apply new view/sort
        if (window.BrainDump && window.BrainDump.render) {
          const bdSection = document.getElementById('section-braindump');
          if (bdSection && bdSection.classList.contains('active')) {
            window.BrainDump.render();
          }
        }

        // If Calendar is active, re-render to apply start of week
        if (window.Calendar && window.Calendar.render) {
          const calSection = document.getElementById('section-calendar');
          if (calSection && calSection.classList.contains('active')) {
            window.Calendar.render();
          }
        }

        if (window.App && window.App.showToast) {
          window.App.showToast('Settings saved successfully', 'success');
        }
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

  return {
    init,
    getSettings,
    getNoteSetting,
    getNoteSettings,
    setNoteSetting,
    getNotificationSetting,
    getNotificationSettings,
    playNotificationSound,
    switchTab,
    syncControlsWithState
  };
})();
