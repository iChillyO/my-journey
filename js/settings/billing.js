/* ============================================
 * Settings Module - Plan & Credits / Billing
 * ============================================ */

window.SettingsBilling = (function() {
  function t(key, params) { return window.I18n ? window.I18n.t(key, params) : (key || ''); }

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

    if (window.Referrals && typeof window.Referrals.updateSettingsUI === 'function') {
      window.Referrals.updateSettingsUI();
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

  function setupEventListeners() {
    window.addEventListener('myjourney:entitlements-changed', () => {
      updatePlanDisplay();
    });
  }

  const module = {
    updatePlanDisplay,
    setupEventListeners
  };

  if (window.Settings) {
    window.Settings.billing = module;
    window.Settings.updatePlanDisplay = updatePlanDisplay;
  }

  return module;
})();
