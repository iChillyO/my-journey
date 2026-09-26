/* ============================================
 * Settings Module - My Journey
 * Handles UI preferences like Font Size and Typography
 * ============================================ */
window.Settings = (function() {
  const UI_SETTINGS_KEY = 'mj_ui_settings';
  
  let uiSettings = {
    fontFamily: "'Inter', sans-serif",
    fontSize: "16px"
  };

  function init() {
    loadSettings();
    applySettings();

    // The modal open/close logic is handled inside AIProvider, 
    // so we'll just hook into the save button.
    const saveBtn = document.getElementById('save-settings-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        uiSettings.fontFamily = document.getElementById('ui-font-family').value;
        uiSettings.fontSize = document.getElementById('ui-font-size').value;
        saveSettings();
        applySettings();
      });
    }

    // Populate modal inputs when it opens
    const settingsBtn = document.getElementById('settings-btn');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        document.getElementById('ui-font-family').value = uiSettings.fontFamily;
        document.getElementById('ui-font-size').value = uiSettings.fontSize;
      });
    }
  }

  function loadSettings() {
    try {
      const saved = localStorage.getItem(UI_SETTINGS_KEY);
      if (saved) {
        uiSettings = { ...uiSettings, ...JSON.parse(saved) };
      }
    } catch (e) {
      console.error('Failed to load UI settings', e);
    }
  }

  function saveSettings() {
    localStorage.setItem(UI_SETTINGS_KEY, JSON.stringify(uiSettings));
  }

  function applySettings() {
    document.documentElement.style.setProperty('--font-body', uiSettings.fontFamily);
    document.documentElement.style.setProperty('--base-font-size', uiSettings.fontSize);
  }

  return { init };
})();
