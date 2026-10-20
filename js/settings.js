/* ============================================
 * Settings Module - My Journey
 * Handles Appearance, Notes, AI, and General App Preferences
 * ============================================ */
window.Settings = (function() {
  const UI_SETTINGS_KEY = 'mj_ui_settings';
  const NOTE_SETTINGS_KEY = 'mj_note_settings';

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
    } catch (e) {
      console.error('Failed to load settings', e);
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(UI_SETTINGS_KEY, JSON.stringify(uiSettings));
      localStorage.setItem(NOTE_SETTINGS_KEY, JSON.stringify(noteSettings));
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

    // 7. Settings Modal Open button
    const settingsBtn = document.getElementById('settings-btn');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        syncControlsWithState();
        if (window.App && window.App.openModal) {
          window.App.openModal('modal-settings');
        }
      });
    }

    // 8. Save Settings button
    const saveBtn = document.getElementById('save-settings-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        if (fontSelect) uiSettings.fontFamily = fontSelect.value;
        if (sizeSelect) uiSettings.fontSize = sizeSelect.value;

        const noteViewSelect = document.getElementById('notes-default-view');
        if (noteViewSelect) noteSettings.defaultView = noteViewSelect.value;

        const noteSortSelect = document.getElementById('notes-default-sort');
        if (noteSortSelect) noteSettings.defaultSort = noteSortSelect.value;

        const previewToggle = document.getElementById('notes-show-preview');
        if (previewToggle) noteSettings.showPreview = previewToggle.checked;

        const timestampToggle = document.getElementById('notes-show-timestamps');
        if (timestampToggle) noteSettings.showTimestamps = timestampToggle.checked;

        const deleteToggle = document.getElementById('notes-confirm-delete');
        if (deleteToggle) noteSettings.confirmDelete = deleteToggle.checked;

        saveSettings();
        applySettings();

        // If BrainDump is active, re-render to apply new view/sort
        if (window.BrainDump && window.BrainDump.render) {
          const bdSection = document.getElementById('section-braindump');
          if (bdSection && bdSection.classList.contains('active')) {
            window.BrainDump.render();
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

  return {
    init,
    getSettings,
    getNoteSetting,
    getNoteSettings,
    setNoteSetting,
    switchTab,
    syncControlsWithState
  };
})();
