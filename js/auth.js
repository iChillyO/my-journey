/* ============================================
 * Auth Module — My Journey
 * Handles login, signup, logout, session management
 * ============================================ */
window.Auth = (function() {
  let currentUser = null;
  let appInitialized = false;

  // ---- Key Mapping (camelCase JS ↔ snake_case DB) ----
  const CAMEL_TO_SNAKE = { createdAt: 'created_at', updatedAt: 'updated_at', dueDate: 'due_date', userId: 'user_id' };
  const SNAKE_TO_CAMEL = { created_at: 'createdAt', updated_at: 'updatedAt', due_date: 'dueDate', user_id: 'userId' };

  function toDbFormat(item) {
    const result = {};
    for (const [key, val] of Object.entries(item)) {
      result[CAMEL_TO_SNAKE[key] || key] = val;
    }
    return result;
  }

  function fromDbFormat(row) {
    const result = {};
    for (const [key, val] of Object.entries(row)) {
      result[SNAKE_TO_CAMEL[key] || key] = val;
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

  // ---- Initialization ----
  async function init() {
    setupAuthListeners();

    try {
      const { data: { session } } = await window.SupabaseClient.client.auth.getSession();
      if (session) {
        currentUser = session.user;
        await onAuthenticated();
      } else {
        showAuthScreen();
      }
    } catch (err) {
      console.error('Auth init error:', err);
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

  // ---- Cloud Sync (Bidirectional with Deletion Tombstones & Last-Write-Wins) ----
  async function syncBidirectional() {
    if (!currentUser) return { success: false, error: 'User not signed in' };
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

        // 3. Local items
        const localItems = JSON.parse(localStorage.getItem(localKey) || '[]');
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
            const dbItem = toDbFormat(item);
            dbItem.user_id = currentUser.id;
            return dbItem;
          });
          const { error: upsertErr } = await client.from(table).upsert(rows, { onConflict: 'id' });
          if (upsertErr) {
            console.error(`Error uploading updates to ${table}:`, upsertErr);
          }
        }

        // 5. Update local storage with merged state
        localStorage.setItem(localKey, JSON.stringify(merged));
      } catch (err) {
        console.error(`Unexpected sync error on ${table}:`, err);
      }
    }
    return { success: true };
  }

  async function syncFromCloud() {
    return await syncBidirectional();
  }

  async function uploadToCloud() {
    return await syncBidirectional();
  }

  // ---- Cloud CRUD (called by Storage module) ----
  function syncAdd(localKey, item) {
    if (!currentUser) return;
    const table = KEY_TO_TABLE[localKey];
    if (!table) return;

    const dbItem = toDbFormat(item);
    dbItem.user_id = currentUser.id;

    window.SupabaseClient.client.from(table).insert(dbItem).then(({ error }) => {
      if (error) console.error(`Sync add error (${table}):`, error);
    });
  }

  function syncUpdate(localKey, id, updates) {
    if (!currentUser) return;
    const table = KEY_TO_TABLE[localKey];
    if (!table) return;

    const dbUpdates = toDbFormat(updates);
    delete dbUpdates.user_id; // Don't update user_id
    delete dbUpdates.id;      // Don't update primary key

    window.SupabaseClient.client.from(table).update(dbUpdates).eq('id', id).then(({ error }) => {
      if (error) console.error(`Sync update error (${table}):`, error);
    });
  }

  function syncDelete(localKey, id) {
    if (!currentUser) return;
    const table = KEY_TO_TABLE[localKey];
    if (!table) return;

    window.SupabaseClient.client.from(table).delete().eq('id', id).eq('user_id', currentUser.id).then(({ error }) => {
      if (error) {
        console.error(`Sync delete error (${table}):`, error);
      } else if (window.Storage && window.Storage.clearTombstone) {
        window.Storage.clearTombstone(localKey, id);
      }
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
          const dbItem = toDbFormat(item);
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

  function getUser() { return currentUser; }

  return {
    init,
    signOut,
    getUser,
    syncAdd,
    syncUpdate,
    syncDelete,
    syncSetData,
    syncFromCloud,
    uploadToCloud,
    syncBidirectional
  };
})();
