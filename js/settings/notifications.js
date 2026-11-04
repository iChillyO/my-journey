/* ============================================
 * Settings Module - Notifications
 * ============================================ */
window.SettingsNotifications = (function() {
  function t(key, params) { return window.I18n ? window.I18n.t(key, params) : (key || ''); }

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

  function playNotificationSound(soundType, fallbackSound) {
    const sType = soundType || fallbackSound || 'chime';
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

  function syncControls(notificationSettings) {
    if (!notificationSettings) return;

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
  }

  function readControls(notificationSettings) {
    if (!notificationSettings) return;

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
  }

  function setupEventListeners(callbacks) {
    const cb = callbacks || {};
    const markSettingsDirty = cb.markSettingsDirty || (() => {});
    const getNotificationSettings = cb.getNotificationSettings || (() => ({}));

    const startOfWeekSelect = document.getElementById('notif-start-of-week');
    if (startOfWeekSelect) {
      startOfWeekSelect.addEventListener('change', (e) => {
        const notif = getNotificationSettings();
        notif.startOfWeek = e.target.value;
        markSettingsDirty();
      });
    }

    const soundSelect = document.getElementById('notif-sound-select');
    if (soundSelect) {
      soundSelect.addEventListener('change', (e) => {
        const notif = getNotificationSettings();
        notif.sound = e.target.value;
        markSettingsDirty();
      });
    }

    const testSoundBtn = document.getElementById('btn-test-sound');
    if (testSoundBtn) {
      testSoundBtn.addEventListener('click', () => {
        const notif = getNotificationSettings();
        playNotificationSound(notif.sound);
      });
    }

    const permBtn = document.getElementById('btn-request-notif-perm');
    if (permBtn) {
      permBtn.addEventListener('click', async () => {
        if (!('Notification' in window)) {
          if (window.App && window.App.showToast) window.App.showToast('Notifications are not supported in this browser.', 'warning');
          return;
        }

        try {
          const perm = await Notification.requestPermission();
          updateNotificationBadge();
          if (perm === 'granted') {
            const notif = getNotificationSettings();
            notif.enabled = true;
            if (window.App && window.App.showToast) window.App.showToast('Desktop notifications enabled.', 'success');
          } else {
            if (window.App && window.App.showToast) window.App.showToast('Notification permission was not granted.', 'info');
          }
        } catch (e) {
          console.error('Permission request failed', e);
        }
      });
    }

    const dailyTimeInput = document.getElementById('notif-daily-time');
    if (dailyTimeInput) {
      dailyTimeInput.addEventListener('change', (e) => {
        const notif = getNotificationSettings();
        notif.dailyReminderTime = e.target.value;
        markSettingsDirty();
      });
    }

    const dailyToggle = document.getElementById('notif-daily-toggle');
    if (dailyToggle) {
      dailyToggle.addEventListener('change', (e) => {
        const notif = getNotificationSettings();
        notif.dailyReminder = e.target.checked;
        markSettingsDirty();
      });
    }

    const dueToggle = document.getElementById('notif-due-toggle');
    if (dueToggle) {
      dueToggle.addEventListener('change', (e) => {
        const notif = getNotificationSettings();
        notif.dueReminders = e.target.checked;
        markSettingsDirty();
      });
    }

    const streakToggle = document.getElementById('notif-streak-toggle');
    if (streakToggle) {
      streakToggle.addEventListener('change', (e) => {
        const notif = getNotificationSettings();
        notif.streakReminders = e.target.checked;
        markSettingsDirty();
      });
    }

    const weeklyToggle = document.getElementById('notif-weekly-digest');
    if (weeklyToggle) {
      weeklyToggle.addEventListener('change', (e) => {
        const notif = getNotificationSettings();
        notif.weeklyDigest = e.target.checked;
        markSettingsDirty();
      });
    }
  }

  const module = {
    updateNotificationBadge,
    playNotificationSound,
    syncControls,
    readControls,
    setupEventListeners
  };

  if (window.Settings) {
    window.Settings.notifications = module;
    window.Settings.playNotificationSound = playNotificationSound;
  }

  return module;
})();
