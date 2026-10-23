/* ============================================
 * Theme Management Module - My Journey
 * Supports Light, Dark, and System Default
 * ============================================ */
window.Theme = (function() {
  let currentMode = 'system';
  let systemMediaQuery = null;

  function init() {
    const saved = localStorage.getItem('mj_theme');
    currentMode = saved || 'system';
    
    setupSystemMediaListener();
    applyCurrentMode();
  }

  function setupSystemMediaListener() {
    if (window.matchMedia) {
      systemMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => {
        if (currentMode === 'system') {
          applyCurrentMode();
        }
      };
      if (systemMediaQuery.addEventListener) {
        systemMediaQuery.addEventListener('change', listener);
      } else if (systemMediaQuery.addListener) {
        systemMediaQuery.addListener(listener);
      }
    }
  }

  function resolveEffectiveTheme(mode) {
    if (mode === 'system') {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      return prefersDark ? 'dark' : 'light';
    }
    return mode === 'dark' ? 'dark' : 'light';
  }

  function applyCurrentMode() {
    const effective = resolveEffectiveTheme(currentMode);
    document.documentElement.dataset.theme = effective;
    document.body.dataset.theme = effective;

    // Refresh accent system for the active theme (Night / Day)
    if (window.Settings && window.Settings.applySettings) {
      window.Settings.applySettings();
    }

    // Update settings cards if they are in DOM
    document.querySelectorAll('.theme-choice-card').forEach(card => {
      card.classList.toggle('active', card.dataset.themeChoice === currentMode);
    });

    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
    }
  }

  function setMode(mode) {
    currentMode = mode;
    localStorage.setItem('mj_theme', mode);
    applyCurrentMode();
  }

  function preview(mode) {
    const effective = resolveEffectiveTheme(mode);
    document.documentElement.dataset.theme = effective;
    document.body.dataset.theme = effective;

    if (window.Settings && window.Settings.applySettings) {
      window.Settings.applySettings();
    }

    document.querySelectorAll('.theme-choice-card').forEach(card => {
      card.classList.toggle('active', card.dataset.themeChoice === mode);
    });

    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
    }
  }

  function toggle() {
    const currentEffective = resolveEffectiveTheme(currentMode);
    const next = currentEffective === 'dark' ? 'light' : 'dark';
    setMode(next);
  }

  function get() {
    return resolveEffectiveTheme(currentMode);
  }

  function getMode() {
    return currentMode;
  }

  return {
    init,
    setMode,
    preview,
    toggle,
    get,
    getMode
  };
})();
