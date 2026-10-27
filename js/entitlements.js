/* ============================================
 * Entitlements Module — My Journey
 * Manages user plans (Free vs Plus), AI credits,
 * monthly quota resets, and feature gating.
 *
 * Core Principle: Core notes, habits, goals, local backup,
 * and data export are 100% free forever without payment.
 * UI is NEVER the authority: server verifies all operations.
 * ============================================ */

window.Entitlements = (function() {
  const STORAGE_KEY = 'mj_user_entitlement';

  const PLANS = {
    FREE: 'free',
    PLUS: 'plus'
  };

  const DEFAULT_QUOTAS = {
    free: 5,
    plus: 100
  };

  const OPERATION_COSTS = {
    grammar: 1,
    refine: 1,
    summarize: 1,
    expand: 1,
    organize_dump: 2,
    goal_plan: 2,
    insights: 1
  };

  // Default state for unauthenticated or local-only user
  let state = {
    plan: PLANS.FREE,
    status: 'active',
    isPlus: false,
    allocatedCredits: 5,
    usedCredits: 0,
    reservedCredits: 0,
    availableCredits: 5,
    periodStart: getUTCMonthStart().toISOString(),
    periodEnd: getUTCMonthEnd().toISOString(),
    lastFetched: 0,
    isAuthenticated: false
  };

  function getUTCMonthStart() {
    const d = new Date();
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1, 0, 0, 0, 0));
  }

  function getUTCMonthEnd() {
    const d = new Date();
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1, 0, 0, 0, 0));
  }

  function loadCachedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const cached = JSON.parse(raw);
        // Ensure period has not expired locally
        const cachedEnd = new Date(cached.periodEnd).getTime();
        if (Date.now() < cachedEnd) {
          state = { ...state, ...cached };
        } else {
          // New UTC month rolled over: reset local quota baseline
          state.usedCredits = 0;
          state.reservedCredits = 0;
          state.periodStart = getUTCMonthStart().toISOString();
          state.periodEnd = getUTCMonthEnd().toISOString();
          state.allocatedCredits = state.plan === PLANS.PLUS ? DEFAULT_QUOTAS.plus : DEFAULT_QUOTAS.free;
          state.availableCredits = state.allocatedCredits;
          saveCachedState();
        }
      } else {
        saveCachedState();
      }
    } catch (e) {
      console.warn('Failed to load cached entitlements:', e);
    }
  }

  function saveCachedState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Failed to save entitlements cache:', e);
    }
  }

  async function fetchServerEntitlements() {
    if (!window.SupabaseClient || !window.SupabaseClient.client) return state;

    const user = window.Auth ? window.Auth.getUser() : null;
    if (!user) {
      state.isAuthenticated = false;
      state.plan = PLANS.FREE;
      state.isPlus = false;
      saveCachedState();
      return state;
    }

    state.isAuthenticated = true;
    const client = window.SupabaseClient.client;

    try {
      // 1. Fetch authoritative plan entitlement
      const { data: entData, error: entErr } = await client
        .from('user_entitlements')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (!entErr && entData) {
        state.plan = entData.plan || PLANS.FREE;
        state.status = entData.status || 'active';
        state.isPlus = state.plan === PLANS.PLUS && (state.status === 'active' || state.status === 'grace_period');
      }

      // 2. Fetch current month's usage period
      const monthStart = getUTCMonthStart().toISOString();
      const { data: periodData, error: periodErr } = await client
        .from('ai_usage_periods')
        .select('*')
        .eq('user_id', user.id)
        .eq('period_start', monthStart)
        .maybeSingle();

      if (!periodErr && periodData) {
        state.allocatedCredits = periodData.allocated_credits;
        state.usedCredits = periodData.used_credits;
        state.reservedCredits = periodData.reserved_credits;
        state.periodStart = periodData.period_start;
        state.periodEnd = periodData.period_end;
        state.availableCredits = Math.max(0, state.allocatedCredits - (state.usedCredits + state.reservedCredits));
      } else {
        // Fallback default for period
        state.allocatedCredits = state.isPlus ? DEFAULT_QUOTAS.plus : DEFAULT_QUOTAS.free;
        state.availableCredits = Math.max(0, state.allocatedCredits - state.usedCredits);
      }

      state.lastFetched = Date.now();
      saveCachedState();
      dispatchEntitlementsChanged();
    } catch (err) {
      console.warn('Error fetching server entitlements:', err);
    }

    return state;
  }

  function dispatchEntitlementsChanged() {
    window.dispatchEvent(new CustomEvent('myjourney:entitlements-changed', { detail: state }));
  }

  function getPlan() {
    return state.plan;
  }

  /**
   * Read-only snapshot. Call refresh() to replace this with the server row.
   * Callers must not treat the snapshot as permission to grant a plan.
   */
  function getState() {
    return { ...state };
  }

  function isPlus() {
    return state.isPlus;
  }

  function getCredits() {
    const available = Math.max(0, state.allocatedCredits - (state.usedCredits + state.reservedCredits));
    return {
      plan: state.plan,
      isPlus: state.isPlus,
      allocated: state.allocatedCredits,
      used: state.usedCredits,
      reserved: state.reservedCredits,
      available: available,
      periodStart: state.periodStart,
      periodEnd: state.periodEnd
    };
  }

  function getOperationCost(op) {
    return OPERATION_COSTS[op] || 1;
  }

  function canAfford(op) {
    const cost = getOperationCost(op);
    const available = Math.max(0, state.allocatedCredits - (state.usedCredits + state.reservedCredits));
    return available >= cost;
  }

  function formatResetDate(isoString) {
    try {
      const d = new Date(isoString || state.periodEnd);
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC'
      });
    } catch (e) {
      return 'next calendar month';
    }
  }

  /**
   * Centralized Feature Gating Check.
   * Core productivity features return TRUE unconditionally.
   */
  function hasFeature(featureKey) {
    switch (featureKey) {
      // Core product: Always free forever
      case 'notes':
      case 'braindump':
      case 'habits':
      case 'goals':
      case 'tasks':
      case 'journal':
      case 'calendar':
      case 'local_backup':
      case 'export_data':
      case 'local_ai':
      case 'privacy_controls':
        return true;

      // AI Writing Assistant: available to all within quota
      case 'ai_writing_assistant':
        return canAfford('grammar');

      // AI capabilities (quota based, higher limits for Plus)
      case 'ai_organize_dump':
        return canAfford('organize_dump');

      case 'ai_goal_planner':
        return canAfford('goal_plan');

      case 'ai_insights':
        return canAfford('insights');

      // Plus-exclusive benefits
      case 'advanced_themes':
      case 'formatted_reports':
      case 'unlimited_byok':
        return state.isPlus;

      default:
        return false;
    }
  }

  function explainQuotaStatus(op) {
    const cost = getOperationCost(op);
    const credits = getCredits();
    const resetDateStr = formatResetDate(credits.periodEnd);

    if (credits.available >= cost) {
      return {
        allowed: true,
        cost: cost,
        available: credits.available,
        message: `${cost} credit will be used (${credits.available - cost} remaining).`
      };
    }

    return {
      allowed: false,
      cost: cost,
      available: credits.available,
      resetDate: resetDateStr,
      message: `You have reached your monthly AI credit limit (${credits.used}/${credits.allocated} used). Credits reset on ${resetDateStr} (UTC). Your notes, goals, and local features remain completely accessible.`
    };
  }

  function init() {
    loadCachedState();

    // Listen for auth state changes
    window.addEventListener('myjourney:auth-changed', () => {
      fetchServerEntitlements();
    });

    // Auto-refresh when coming online
    window.addEventListener('online', () => {
      fetchServerEntitlements();
    });
  }

  return {
    init,
    PLANS,
    OPERATION_COSTS,
    DEFAULT_QUOTAS,
    getPlan,
    isPlus,
    getCredits,
    getOperationCost,
    canAfford,
    hasFeature,
    formatResetDate,
    explainQuotaStatus,
    getState,
    refresh: fetchServerEntitlements
  };
})();
