/* ============================================
 * Settings Module - Account & Cloud Sync
 * ============================================ */

window.SettingsAccount = (function() {
  function t(key, params) { return window.I18n ? window.I18n.t(key, params) : (key || ''); }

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
          const timeText = d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          lastTime.textContent = t('settings.sync_last_synced', { time: timeText });
        } catch (e) {
          lastTime.textContent = t('settings.sync_last_recently');
        }
      } else {
        lastTime.textContent = user ? t('settings.sync_last_never') : t('settings.sync_local_active');
      }
    }
  }

  async function triggerSyncNow() {
    const user = window.Auth && window.Auth.getUser ? window.Auth.getUser() : null;
    const syncBtn = document.getElementById('btn-sync-now');
    const syncIcon = document.getElementById('sync-btn-icon');
    const syncText = document.getElementById('sync-btn-text');

    if (!user) {
      if (window.App && window.App.showToast) {
        window.App.showToast(t('sync.saved_on_device_toast'), 'info');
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

  function setupEventListeners() {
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
  }

  const module = {
    updateSyncStatusDisplay,
    triggerSyncNow,
    setupEventListeners
  };

  if (window.Settings) {
    window.Settings.account = module;
    window.Settings.updateSyncStatusDisplay = updateSyncStatusDisplay;
  }

  return module;
})();
