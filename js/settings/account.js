/* ============================================
 * Settings Module - Account & Cloud Sync
 * ============================================ */
window.SettingsAccount = (function() {
  function t(key, params) { return window.I18n ? window.I18n.t(key, params) : (key || ''); }

  function updateSyncStatusDisplay() {
    const user = window.Auth && window.Auth.getUser ? window.Auth.getUser() : null;
    const accountName = document.getElementById('sync-account-name');
    const accountEmail = document.getElementById('sync-account-email');
    const statusBadge = document.getElementById('sync-status-badge');
    const lastTime = document.getElementById('sync-last-time');
    const signedInControls = document.getElementById('sync-signed-in-controls');
    const signedOutControls = document.getElementById('sync-signed-out-controls');

    if (user) {
      if (accountName) accountName.textContent = user.user_metadata?.display_name || user.email?.split('@')[0] || 'User';
      if (accountEmail) accountEmail.textContent = user.email || '';
      if (statusBadge) {
        statusBadge.textContent = 'Active (Cloud Sync)';
        statusBadge.style.background = 'rgba(16, 185, 129, 0.12)';
        statusBadge.style.color = '#10B981';
      }
      if (signedInControls) signedInControls.style.display = 'block';
      if (signedOutControls) signedOutControls.style.display = 'none';
    } else {
      if (accountName) accountName.textContent = 'Guest / Offline';
      if (accountEmail) accountEmail.textContent = 'Local device only';
      if (statusBadge) {
        statusBadge.textContent = 'Offline Only';
        statusBadge.style.background = 'rgba(0, 0, 0, 0.06)';
        statusBadge.style.color = 'var(--text-secondary)';
      }
      if (signedInControls) signedInControls.style.display = 'none';
      if (signedOutControls) signedOutControls.style.display = 'block';
    }

    if (lastTime) {
      const syncTime = localStorage.getItem('mj_last_sync_time');
      if (syncTime) {
        try {
          const d = new Date(syncTime);
          lastTime.textContent = 'Last synced: ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' (' + d.toLocaleDateString() + ')';
        } catch (e) {
          lastTime.textContent = 'Last synced: ' + syncTime;
        }
      } else {
        lastTime.textContent = user ? 'Last synced: Never' : 'Local storage active';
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
        window.App.showToast('Saved on this device. Open Settings, then Sync, to back up across devices.', 'info');
      }
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      if (window.App && window.App.showToast) {
        window.App.showToast('You are currently offline. Changes are saved locally.', 'info');
      }
      return;
    }

    try {
      if (syncBtn) syncBtn.disabled = true;
      if (syncIcon) syncIcon.classList.add('rotating');
      if (syncText) syncText.textContent = t('settings.sync_syncing');

      if (window.Auth && window.Auth.syncBidirectional) {
        await window.Auth.syncBidirectional();
      }

      updateSyncStatusDisplay();
      if (window.App && window.App.showToast) {
        window.App.showToast('Cloud sync completed successfully', 'success');
      }
    } catch (err) {
      console.error('Manual sync failed:', err);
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

    const settingsSignIn = document.getElementById('settings-sign-in');
    if (settingsSignIn) {
      settingsSignIn.addEventListener('click', () => {
        if (window.Auth) window.Auth.openSignIn();
      });
    }

    const settingsSignOut = document.getElementById('settings-sign-out');
    if (settingsSignOut) {
      settingsSignOut.addEventListener('click', () => {
        if (window.Auth) window.Auth.signOut();
      });
    }

    const deleteCloudDataBtn = document.getElementById('delete-cloud-data-btn');
    if (deleteCloudDataBtn) {
      deleteCloudDataBtn.addEventListener('click', () => {
        if (window.Auth) window.Auth.deleteCloudAccountAndData();
      });
    }

    window.addEventListener('myjourney:sync-status', updateSyncStatusDisplay);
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
