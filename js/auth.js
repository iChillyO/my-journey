/* ============================================
 * Auth Module — My Journey
 * Handles login, signup, logout, session management
 * ============================================ */
window.Auth = (function() {
  let currentUser = null;
  let appInitialized = false;

  // ---- Key Mapping (camelCase JS <-> snake_case DB) ----
  const CAMEL_TO_SNAKE = { createdAt: 'created_at', updatedAt: 'updated_at', dueDate: 'due_date', userId: 'user_id' };
  const SNAKE_TO_CAMEL = { created_at: 'createdAt', updated_at: 'updatedAt', due_date: 'dueDate', user_id: 'userId' };

  // Explicit allowed column definitions per table in Supabase schema
  const TABLE_COLUMNS = {
    braindump: new Set(['id', 'user_id', 'created_at', 'updated_at', 'title', 'text', 'color', 'pinned', 'archived', 'tags']),
    goals: new Set(['id', 'user_id', 'created_at', 'updated_at', 'title', 'description', 'tags', 'status', 'category', 'deadline', 'milestones']),
    tasks: new Set(['id', 'user_id', 'created_at', 'updated_at', 'title', 'description', 'tags', 'due_date', 'status', 'priority', 'category']),
    events: new Set(['id', 'user_id', 'created_at', 'title', 'notes', 'color', 'date', 'type']),
    journal: new Set(['id', 'user_id', 'created_at', 'updated_at', 'title', 'content', 'tags', 'date', 'mood']),
    habits: new Set(['id', 'user_id', 'created_at', 'color', 'name', 'entries'])
  };

  function toDbFormat(tableOrItem, itemOrTable) {
    let table = null;
    let item = null;
    if (typeof tableOrItem === 'string') {
      table = tableOrItem;
      item = itemOrTable;
    } else {
      item = tableOrItem;
      table = itemOrTable;
    }
    if (!item || typeof item !== 'object') return {};

    const snakeObj = {};
    for (const [key, val] of Object.entries(item)) {
      snakeObj[CAMEL_TO_SNAKE[key] || key] = val;
    }

    // Special field fallbacks
    if (table === 'braindump' && snakeObj.text === undefined && snakeObj.content !== undefined) {
      snakeObj.text = snakeObj.content;
    }
    if (table === 'journal' && snakeObj.content === undefined && snakeObj.text !== undefined) {
      snakeObj.content = snakeObj.text;
    }

    const allowed = table && TABLE_COLUMNS[table];
    if (allowed) {
      const result = {};
      for (const [key, val] of Object.entries(snakeObj)) {
        if (allowed.has(key)) {
          result[key] = val;
        }
      }
      return result;
    }
    return snakeObj;
  }

  function fromDbFormat(row) {
    const result = {};
    for (const [key, val] of Object.entries(row)) {
      result[SNAKE_TO_CAMEL[key] || key] = val;
    }
    if (!result.updatedAt && result.createdAt) {
      result.updatedAt = result.createdAt;
    }
    return result;
  }

  // ---- Table Mapping ----
  const KEY_TO_TABLE = {
    mj_braindump: 'braindump',
    mj_goals: 'goals',
    mj_tasks: 'tasks',
    mj_events: 'events',
    mj_journal: 'journal',
    mj_habits: 'habits'
  };

  function notifyAuthChanged() {
    window.dispatchEvent(new CustomEvent('myjourney:auth-changed'));
  }

  // ---- Initialization ----
  async function init() {
    setupAuthListeners();
    setupNetworkSyncListeners();

    try {
      const { data: { session } } = await window.SupabaseClient.client.auth.getSession();
      if (session) {
        currentUser = session.user;
        notifyAuthChanged();
        await onAuthenticated();
      } else {
        currentUser = null;
        notifyAuthChanged();
        showAuthScreen();
      }
    } catch {
      console.error('Auth init error');
      currentUser = null;
      notifyAuthChanged();
      showAuthScreen();
    }
  }

  let onboardData = { name: '', focus: '' };

  function setupAuthListeners() {
    const authScreen = document.getElementById('auth-screen');
    if (!authScreen) return;

    authScreen.addEventListener('click', function(e) {
      if (e.target.closest('#show-signup')) {
        e.preventDefault();
        showStep('auth-step-1');
      }
      if (e.target.closest('.back-to-login') || e.target.closest('#show-login')) {
        e.preventDefault();
        showStep('auth-step-login');
      }
      if (e.target.closest('#auth-submit')) {
        e.preventDefault();
        handleAuthSubmit('login');
      }
      
      // Onboarding Step 1 -> 2
      if (e.target.closest('#onboard-next-1')) {
        const name = document.getElementById('onboard-name').value.trim();
        if (name) {
          onboardData.name = name;
          document.getElementById('display-name').textContent = name;
          showStep('auth-step-2');
        } else {
          document.getElementById('onboard-name').focus();
        }
      }

      // Onboarding Step 2 Select Focus
      if (e.target.closest('.focus-btn')) {
        const btn = e.target.closest('.focus-btn');
        document.querySelectorAll('.focus-btn').forEach(b => {
          b.style.borderColor = 'var(--border)';
          b.style.background = 'var(--bg-tertiary)';
        });
        btn.style.borderColor = 'var(--accent-primary)';
        btn.style.background = 'var(--accent-primary)';
        btn.style.color = '#fff';
        onboardData.focus = btn.dataset.focus;
        
        const nextBtn = document.getElementById('onboard-next-2');
        nextBtn.disabled = false;
        nextBtn.style.opacity = '1';
      }

      // Onboarding Step 2 -> 3
      if (e.target.closest('#onboard-next-2')) {
        showStep('auth-step-3');
      }

      // Onboarding Step 3 Submit
      if (e.target.closest('#onboard-submit')) {
        handleAuthSubmit('signup');
      }
    });

    // Enter key submits
    authScreen.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        if (document.getElementById('auth-step-login').style.display !== 'none') {
          e.preventDefault();
          handleAuthSubmit('login');
        } else if (document.getElementById('auth-step-1').style.display !== 'none') {
          e.preventDefault();
          document.getElementById('onboard-next-1').click();
        } else if (document.getElementById('auth-step-3').style.display !== 'none') {
          e.preventDefault();
          handleAuthSubmit('signup');
        }
      }
    });

    // Logout button
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function() {
        signOut();
      });
    }
  }

  function showStep(stepId) {
    const steps = ['auth-step-login', 'auth-step-1', 'auth-step-2', 'auth-step-3'];
    const card = document.getElementById('auth-card');
    
    // Quick fade out active step
    steps.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      if (id !== stepId && el.style.display !== 'none') {
        el.style.opacity = '0';
        el.style.transform = 'translateX(-10px)';
        setTimeout(() => {
          el.style.display = 'none';
        }, 200);
      }
    });

    // Fade in new step
    setTimeout(() => {
      const activeEl = document.getElementById(stepId);
      if (activeEl) {
        activeEl.style.display = 'block';
        // Force reflow
        void activeEl.offsetWidth;
        activeEl.style.opacity = '1';
        activeEl.style.transform = 'translateX(0)';
      }
    }, 200);
  }

  async function handleAuthSubmit(mode) {
    let email, password, submitBtn, errorEl;
    
    if (mode === 'signup') {
      email = document.getElementById('onboard-email').value.trim();
      password = document.getElementById('onboard-password').value;
      submitBtn = document.getElementById('onboard-submit');
      errorEl = document.getElementById('onboard-error');
    } else {
      email = document.getElementById('auth-email').value.trim();
      password = document.getElementById('auth-password').value;
      submitBtn = document.getElementById('auth-submit');
      errorEl = document.getElementById('auth-error');
    }

    if (!email || !password) {
      errorEl.textContent = 'Please enter email and password.';
      return;
    }
    if (password.length < 6) {
      errorEl.textContent = 'Password must be at least 6 characters.';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = mode === 'signup' ? 'Creating account...' : 'Logging in...';
    errorEl.textContent = '';

    try {
      let result;
      if (mode === 'signup') {
        result = await window.SupabaseClient.client.auth.signUp({ 
          email, 
          password,
          options: {
            data: { name: onboardData.name, focus: onboardData.focus }
          }
        });
      } else {
        result = await window.SupabaseClient.client.auth.signInWithPassword({ email, password });
      }

      if (result.error) {
        errorEl.textContent = result.error.message;
        submitBtn.disabled = false;
        submitBtn.textContent = mode === 'signup' ? 'Create Account' : 'Log In';
        return;
      }

      if (mode === 'signup' && result.data.user && !result.data.session) {
        // Email confirmation required
        errorEl.style.color = 'var(--accent-success)';
        errorEl.textContent = 'Check your email to confirm your account, then log in!';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Account';
        
        // Show login after 3 seconds
        setTimeout(() => {
          showStep('auth-step-login');
        }, 3000);
        return;
      }

      currentUser = result.data.user;
      notifyAuthChanged();
      await onAuthenticated();

    } catch (err) {
      errorEl.textContent = 'Something went wrong. Please try again.';
      submitBtn.disabled = false;
      submitBtn.textContent = mode === 'signup' ? 'Sign Up' : 'Log In';
    }
  }

  async function signOut() {
    await window.SupabaseClient.client.auth.signOut();
    currentUser = null;
    appInitialized = false;
    notifyAuthChanged();
    // Clear local data
    ['mj_braindump', 'mj_goals', 'mj_tasks', 'mj_events', 'mj_journal', 'mj_habits'].forEach(key => {
      localStorage.removeItem(key);
    });
    showAuthScreen();
  }

  // ---- Show/Hide Screens ----
  async function onAuthenticated() {
    showApp();
    await syncFromCloud();

    if (!appInitialized) {
      window.App.init();
      appInitialized = true;
    } else {
      // Re-render current section
      const activeNav = document.querySelector('.nav-item.active');
      if (activeNav && activeNav.dataset.section) {
        window.App.navigate(activeNav.dataset.section);
      }
    }
  }

  function showApp() {
    const authScreen = document.getElementById('auth-screen');
    const sidebar = document.getElementById('sidebar');
    const mainContent = document.getElementById('main-content');

    if (authScreen) authScreen.style.display = 'none';
    if (sidebar) sidebar.style.display = 'flex';
    if (mainContent) mainContent.style.display = 'block';

    // Update user display
    const userEmail = document.getElementById('user-email');
    if (userEmail && currentUser) {
      userEmail.textContent = currentUser.email;
    }
  }

  function showAuthScreen() {
    const authScreen = document.getElementById('auth-screen');
    const sidebar = document.getElementById('sidebar');
    const mainContent = document.getElementById('main-content');

    if (authScreen) authScreen.style.display = 'flex';
    if (sidebar) sidebar.style.display = 'none';
    if (mainContent) mainContent.style.display = 'none';

    // Reset form
    const emailInput = document.getElementById('auth-email');
    const passInput = document.getElementById('auth-password');
    if (emailInput) emailInput.value = '';
    if (passInput) passInput.value = '';

    toggleAuthMode('login');
  }

  // ---- Offline Queue & Network State Management ----
  function getPendingOfflineQueue() {
    try {
      return JSON.parse(localStorage.getItem('mj_pending_offline_sync') || '[]');
    } catch (e) {
      return [];
    }
  }

  function queueOfflineOperation(action, localKey, id, data) {
    const queue = getPendingOfflineQueue();
    const filtered = queue.filter(op => !(op.key === localKey && op.id === id));
    filtered.push({
      action,
      key: localKey,
      id,
      data,
      timestamp: Date.now()
    });
    localStorage.setItem('mj_pending_offline_sync', JSON.stringify(filtered));
    updateSyncStatus('offline', 'Offline Mode • Saved locally');
  }

  async function processPendingOfflineQueue() {
    if (!currentUser || !navigator.onLine) return;
    const queue = getPendingOfflineQueue();
    if (queue.length === 0) return;

    const client = window.SupabaseClient.client;
    const remaining = [];

    for (const op of queue) {
      const table = KEY_TO_TABLE[op.key];
      if (!table) continue;

      try {
        if (op.action === 'add' || op.action === 'update') {
          const dbItem = toDbFormat(table, op.data);
          dbItem.user_id = currentUser.id;
          const { error } = await client.from(table).upsert(dbItem, { onConflict: 'id' });
          if (error) {
            console.error(`Offline queue sync error (${op.action} on ${table}):`, error);
            op.retryCount = (op.retryCount || 0) + 1;
            // Prune unrecoverable schema/syntax errors or operations that fail repeatedly
            if (op.retryCount < 3 && (!error.code || (!error.code.startsWith('22') && !error.code.startsWith('42') && error.code !== 'PGRST204'))) {
              remaining.push(op);
            }
          }
        } else if (op.action === 'delete') {
          const { error } = await client.from(table).delete().eq('id', op.id).eq('user_id', currentUser.id);
          if (error) {
            console.error(`Offline queue delete error (${table}):`, error);
            op.retryCount = (op.retryCount || 0) + 1;
            if (op.retryCount < 3) {
              remaining.push(op);
            }
          } else if (window.Storage?.clearTombstone) {
            window.Storage.clearTombstone(op.key, op.id);
          }
        }
      } catch (err) {
        console.error(`Offline queue replay exception:`, err);
        op.retryCount = (op.retryCount || 0) + 1;
        if (op.retryCount < 3) {
          remaining.push(op);
        }
      }
    }

    if (remaining.length > 0) {
      localStorage.setItem('mj_pending_offline_sync', JSON.stringify(remaining));
    } else {
      localStorage.removeItem('mj_pending_offline_sync');
    }
  }

  function updateSyncStatus(state, message) {
    const indicator = document.getElementById('sync-status-indicator');
    const dot = document.getElementById('sync-status-dot');
    const text = document.getElementById('sync-status-text');
    const icon = document.getElementById('sync-status-icon');
    const mainIcon = document.getElementById('sync-main-icon');

    if (!indicator || !dot || !text) return;

    dot.className = 'sync-status-dot ' + state;

    if (state === 'online') {
      text.textContent = message || 'Online • Synced';
      indicator.title = 'All notes and changes synchronized. Click to force sync now.';
      indicator.setAttribute('aria-label', 'Sync status: Online and synchronized. Click to force sync now.');
      if (mainIcon) mainIcon.style.display = 'inline-block';
      if (icon) {
        icon.style.display = 'none';
        icon.classList.remove('spin');
      }
    } else if (state === 'offline') {
      text.textContent = message || 'Offline Mode • Saved locally';
      indicator.title = 'Working offline. Your notes are saved locally on this device and will sync when reconnected.';
      indicator.setAttribute('aria-label', 'Sync status: Working offline. Notes saved locally. Click to attempt sync.');
      if (mainIcon) mainIcon.style.display = 'inline-block';
      if (icon) {
        icon.style.display = 'none';
        icon.classList.remove('spin');
      }
    } else if (state === 'syncing') {
      text.textContent = message || 'Syncing...';
      indicator.title = 'Synchronizing notes with cloud...';
      indicator.setAttribute('aria-label', 'Sync status: Synchronizing notes with cloud.');
      if (mainIcon) mainIcon.style.display = 'none';
      if (icon) {
        icon.style.display = 'inline-block';
        icon.classList.add('spin');
      }
    } else if (state === 'error') {
      text.textContent = message || 'Sync Warning • Retry';
      indicator.title = 'Sync encountered an issue. Click to retry.';
      indicator.setAttribute('aria-label', 'Sync status: Warning. Click to retry.');
      if (mainIcon) mainIcon.style.display = 'inline-block';
      if (icon) {
        icon.style.display = 'none';
        icon.classList.remove('spin');
      }
    }
  }

  function setupNetworkSyncListeners() {
    window.addEventListener('online', async () => {
      updateSyncStatus('syncing', 'Network restored • Syncing...');
      window.App?.showToast('Network restored. Synchronizing offline notes with cloud...', 'info');
      try {
        await processPendingOfflineQueue();
        await syncBidirectional();
        updateSyncStatus('online', 'Online • Synced');
        window.App?.showToast('All notes and changes synchronized with cloud.', 'success');
      } catch (e) {
        updateSyncStatus('error', 'Sync Retry Needed');
      }
    });

    window.addEventListener('offline', () => {
      updateSyncStatus('offline', 'Offline Mode • Saved locally');
      window.App?.showToast('You are offline. Notes are safely saved on this device.', 'info');
    });

    // Wire click on status indicator
    const indicator = document.getElementById('sync-status-indicator');
    if (indicator) {
      indicator.addEventListener('click', async () => {
        if (!navigator.onLine) {
          window.App?.showToast('You are currently offline. Notes are saved locally and will sync when you reconnect.', 'info');
          return;
        }
        updateSyncStatus('syncing', 'Syncing now...');
        try {
          await processPendingOfflineQueue();
          await syncBidirectional();
          updateSyncStatus('online', 'Online • Synced');
          window.App?.showToast('Sync complete.', 'success');
        } catch (err) {
          updateSyncStatus('error', 'Sync Retry Needed');
          window.App?.showToast('Sync failed: ' + (err.message || 'Network error'), 'error');
        }
      });
    }

    if (navigator.onLine) {
      updateSyncStatus('online', 'Online • Synced');
    } else {
      updateSyncStatus('offline', 'Offline Mode • Saved locally');
    }
  }

  function readLocalCollection(localKey) {
    try {
      if (window.Storage && typeof window.Storage.getData === 'function') {
        const data = window.Storage.getData(localKey);
        if (Array.isArray(data)) return data;
      }
    } catch (e) {}
    try {
      const parsed = JSON.parse(localStorage.getItem(localKey) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function applyMergedLocal(localKey, merged) {
    if (window.Storage && typeof window.Storage.setLocalData === 'function') {
      window.Storage.setLocalData(localKey, merged);
      return;
    }
    try {
      localStorage.setItem(localKey, JSON.stringify(merged));
    } catch (e) {}
  }

  function collectionChanged(beforeItems, merged) {
    try {
      return JSON.stringify(beforeItems) !== JSON.stringify(merged);
    } catch (e) {
      return true;
    }
  }

  function refreshActiveModule() {
    if (!window.App || typeof window.App.refreshActive !== 'function') return;
    try {
      window.App.refreshActive();
    } catch {
      console.error('Active module refresh failed after sync');
    }
  }

  // ---- Cloud Sync (Bidirectional with Deletion Tombstones & Last-Write-Wins) ----
  async function syncBidirectional() {
    if (!currentUser) return { success: false, error: 'User not signed in' };
    if (!navigator.onLine) {
      updateSyncStatus('offline', 'Offline Mode • Saved locally');
      return { success: false, error: 'Offline' };
    }

    updateSyncStatus('syncing', 'Syncing...');
    await processPendingOfflineQueue();

    let localChanged = false;
    const client = window.SupabaseClient.client;
    const tombstones = window.Storage.getTombstones ? window.Storage.getTombstones() : {};

    for (const [localKey, table] of Object.entries(KEY_TO_TABLE)) {
      try {
        // 1. Process pending local deletions in cloud
        const tableTombstones = tombstones[localKey] || {};
        const tombstoneIds = Object.keys(tableTombstones);
        if (tombstoneIds.length > 0) {
          const { error: delErr } = await client.from(table).delete().in('id', tombstoneIds).eq('user_id', currentUser.id);
          if (!delErr && window.Storage.clearTombstone) {
            tombstoneIds.forEach(id => window.Storage.clearTombstone(localKey, id));
          }
        }

        // 2. Fetch all cloud rows for this user
        const { data: cloudRows, error: fetchErr } = await client.from(table).select('*').eq('user_id', currentUser.id);
        if (fetchErr) {
          console.error(`Error fetching cloud data for ${table}:`, fetchErr);
          continue; // Guard: do not touch local data if network/table error
        }

        const cloudMap = new Map();
        (cloudRows || []).forEach(row => {
          const item = fromDbFormat(row);
          cloudMap.set(item.id, item);
        });

        // 3. Local items (in-memory cache is the source of truth for the next save)
        const localItems = readLocalCollection(localKey);
        const localMap = new Map();
        localItems.forEach(item => localMap.set(item.id, item));

        const merged = [];
        const toUpload = [];
        const allIds = new Set([...cloudMap.keys(), ...localMap.keys()]);

        for (const id of allIds) {
          const inCloud = cloudMap.get(id);
          const inLocal = localMap.get(id);
          const wasDeletedLocally = tableTombstones[id] !== undefined;

          if (wasDeletedLocally) {
            // Local deletion wins, delete from cloud
            await client.from(table).delete().eq('id', id).eq('user_id', currentUser.id);
            if (window.Storage.clearTombstone) window.Storage.clearTombstone(localKey, id);
            continue;
          }

          if (inLocal && !inCloud) {
            // New local item -> keep locally and upload to cloud
            merged.push(inLocal);
            toUpload.push(inLocal);
          } else if (!inLocal && inCloud) {
            // Cloud item created elsewhere -> keep locally
            merged.push(inCloud);
          } else if (inLocal && inCloud) {
            // Conflict resolution: Last-Write-Wins based on timestamps
            const localTime = new Date(inLocal.updatedAt || inLocal.createdAt || 0).getTime();
            const cloudTime = new Date(inCloud.updatedAt || inCloud.createdAt || 0).getTime();

            if (localTime >= cloudTime) {
              merged.push(inLocal);
              if (localTime > cloudTime) {
                toUpload.push(inLocal);
              }
            } else {
              merged.push(inCloud);
            }
          }
        }

        // 4. Upsert newer local items to cloud
        if (toUpload.length > 0) {
          const rows = toUpload.map(item => {
            const dbItem = toDbFormat(table, item);
            dbItem.user_id = currentUser.id;
            return dbItem;
          });
          const { error: upsertErr } = await client.from(table).upsert(rows, { onConflict: 'id' });
          if (upsertErr) {
            console.error(`Error uploading updates to ${table}:`, upsertErr);
          }
        }

        // 5. Persist merged state through Storage so cache and IndexedDB match localStorage
        if (collectionChanged(localItems, merged)) localChanged = true;
        applyMergedLocal(localKey, merged);
      } catch (err) {
        console.error(`Unexpected sync error on ${table}:`, err);
      }
    }
    if (localChanged) refreshActiveModule();
    updateSyncStatus('online', 'Online • Synced');
    return { success: true };
  }

  async function syncFromCloud() {
    return await syncBidirectional();
  }

  async function uploadToCloud() {
    return await syncBidirectional();
  }

  // ---- Cloud CRUD (called by Storage module with offline fallback) ----
  function syncAdd(localKey, item) {
    if (!currentUser) return;
    const table = KEY_TO_TABLE[localKey];
    if (!table) return;

    if (!navigator.onLine) {
      queueOfflineOperation('add', localKey, item.id, item);
      return;
    }

    const dbItem = toDbFormat(table, item);
    dbItem.user_id = currentUser.id;

    window.SupabaseClient.client.from(table).insert(dbItem).then(({ error }) => {
      if (error) {
        console.error(`Sync add error (${table}):`, error);
        queueOfflineOperation('add', localKey, item.id, item);
      }
    }).catch(err => {
      queueOfflineOperation('add', localKey, item.id, item);
    });
  }

  function syncUpdate(localKey, id, updates) {
    if (!currentUser) return;
    const table = KEY_TO_TABLE[localKey];
    if (!table) return;

    if (!navigator.onLine) {
      queueOfflineOperation('update', localKey, id, updates);
      return;
    }

    const dbUpdates = toDbFormat(table, updates);
    delete dbUpdates.user_id; // Don't update user_id
    delete dbUpdates.id;      // Don't update primary key

    window.SupabaseClient.client.from(table).update(dbUpdates).eq('id', id).then(({ error }) => {
      if (error) {
        console.error(`Sync update error (${table}):`, error);
        queueOfflineOperation('update', localKey, id, updates);
      }
    }).catch(err => {
      queueOfflineOperation('update', localKey, id, updates);
    });
  }

  function syncDelete(localKey, id) {
    if (!currentUser) return;
    const table = KEY_TO_TABLE[localKey];
    if (!table) return;

    if (!navigator.onLine) {
      queueOfflineOperation('delete', localKey, id, null);
      return;
    }

    window.SupabaseClient.client.from(table).delete().eq('id', id).eq('user_id', currentUser.id).then(({ error }) => {
      if (error) {
        console.error(`Sync delete error (${table}):`, error);
        queueOfflineOperation('delete', localKey, id, null);
      } else if (window.Storage && window.Storage.clearTombstone) {
        window.Storage.clearTombstone(localKey, id);
      }
    }).catch(err => {
      queueOfflineOperation('delete', localKey, id, null);
    });
  }

  async function syncSetData(localKey, data) {
    // Safe replace: Upsert valid data first to prevent data loss, then delete orphaned IDs
    if (!currentUser) return;
    const table = KEY_TO_TABLE[localKey];
    if (!table) return;

    try {
      const newIds = data.map(item => item.id);
      if (data.length > 0) {
        const rows = data.map(item => {
          const dbItem = toDbFormat(table, item);
          dbItem.user_id = currentUser.id;
          return dbItem;
        });
        const { error: upsertError } = await window.SupabaseClient.client.from(table).upsert(rows, { onConflict: 'id' });
        if (upsertError) {
          console.error(`Sync setData upsert error (${table}):`, upsertError);
          return;
        }
      }

      // Query current cloud IDs to delete only items that are removed
      const { data: existingRows, error: fetchError } = await window.SupabaseClient.client.from(table).select('id').eq('user_id', currentUser.id);
      if (!fetchError && existingRows) {
        const toDeleteIds = existingRows.filter(r => !newIds.includes(r.id)).map(r => r.id);
        if (toDeleteIds.length > 0) {
          await window.SupabaseClient.client.from(table).delete().in('id', toDeleteIds).eq('user_id', currentUser.id);
        }
      }
    } catch (err) {
      console.error(`Sync setData error (${table}):`, err);
    }
  }

  async function deleteCloudAccountAndData() {
    if (!currentUser || !window.SupabaseClient?.client) {
      if (window.App?.showToast) window.App.showToast('You are not signed in to a cloud account.', 'info');
      return;
    }

    try {
      const client = window.SupabaseClient.client;
      const uid = currentUser.id;

      // Delete user rows across all cloud sync tables and settings
      await Promise.allSettled([
        client.from('braindump').delete().eq('user_id', uid),
        client.from('goals').delete().eq('user_id', uid),
        client.from('tasks').delete().eq('user_id', uid),
        client.from('events').delete().eq('user_id', uid),
        client.from('journal').delete().eq('user_id', uid),
        client.from('habits').delete().eq('user_id', uid),
        client.from('user_ai_settings').delete().eq('user_id', uid)
      ]);

      // Sign out without wiping local-first device storage
      await client.auth.signOut();
      currentUser = null;
      notifyAuthChanged();

      if (window.App?.showToast) {
        window.App.showToast('Your cloud data has been deleted. Local records on this device remain safe.', 'success');
      }
      updateSyncStatus();
    } catch (err) {
      console.error('Error deleting cloud data:', err);
      if (window.App?.showToast) {
        window.App.showToast('Could not delete all cloud records. Please try again.', 'error');
      }
    }
  }

  function getUser() { return currentUser; }

  return {
    init,
    signOut,
    deleteCloudAccountAndData,
    getUser,
    syncAdd,
    syncUpdate,
    syncDelete,
    syncSetData,
    syncFromCloud,
    uploadToCloud,
    syncBidirectional,
    getPendingOfflineQueue,
    processPendingOfflineQueue,
    updateSyncStatus
  };
})();
