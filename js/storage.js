/* ============================================
 * Storage Module — My Journey
 * localStorage CRUD + Supabase cloud sync + Security Sanitizers
 * ============================================ */

/* Global Sanitization & Escaping Helpers */
window.escapeHTML = function(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

window.sanitizeHTML = function(html) {
  if (!html) return '';
  if (window.DOMPurify && typeof window.DOMPurify.sanitize === 'function') {
    return window.DOMPurify.sanitize(html, {
      ALLOWED_TAGS: [
        'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li',
        'blockquote', 'code', 'pre', 'span', 'a', 'hr'
      ],
      ALLOWED_ATTR: ['href', 'target', 'rel', 'class', 'style', 'dir']
    });
  }
  // Safe offline / fallback sanitizer
  const template = document.createElement('template');
  template.innerHTML = html;
  const dangerous = template.content.querySelectorAll('script, iframe, object, embed, form, input, button, link, meta, style, base');
  dangerous.forEach(el => el.remove());
  const all = template.content.querySelectorAll('*');
  all.forEach(el => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (name.startsWith('on') || val.startsWith('javascript:') || val.startsWith('data:text/html')) {
        el.removeAttribute(attr.name);
      }
    }
  });
  return template.innerHTML;
};

window.Storage = (function() {
  const KEYS = ['mj_braindump', 'mj_goals', 'mj_tasks', 'mj_events', 'mj_journal', 'mj_habits', 'mj_folders'];
  const DELETED_KEY = 'mj_deleted_ids';

  function recordTombstone(key, id) {
    try {
      const tombstones = JSON.parse(localStorage.getItem(DELETED_KEY) || '{}');
      if (!tombstones[key]) tombstones[key] = {};
      tombstones[key][id] = Date.now();
      localStorage.setItem(DELETED_KEY, JSON.stringify(tombstones));
    } catch (e) {
      console.warn('Could not record tombstone', e);
    }
  }

  function getTombstones(key) {
    try {
      const tombstones = JSON.parse(localStorage.getItem(DELETED_KEY) || '{}');
      return key ? (tombstones[key] || {}) : tombstones;
    } catch (e) {
      return {};
    }
  }

  function clearTombstone(key, id) {
    try {
      const tombstones = JSON.parse(localStorage.getItem(DELETED_KEY) || '{}');
      if (tombstones[key] && tombstones[key][id]) {
        delete tombstones[key][id];
        localStorage.setItem(DELETED_KEY, JSON.stringify(tombstones));
      }
    } catch (e) {}
  }

  function generateId() {
    return Date.now().toString() + Math.random().toString(36).substr(2, 9);
  }

  function getData(key) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error(`Error reading ${key} from localStorage:`, e);
      return [];
    }
  }

  function setData(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      // Sync to cloud
      if (window.Auth && window.Auth.getUser()) {
        window.Auth.syncSetData(key, data);
      }
    } catch (e) {
      console.error(`Error writing ${key} to localStorage:`, e);
    }
  }

  function getItem(key, id) {
    const data = getData(key);
    return data.find(item => item.id === id) || null;
  }

  function addItem(key, item) {
    const data = getData(key);
    const newItem = {
      ...item,
      id: generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    data.push(newItem);
    localStorage.setItem(key, JSON.stringify(data));
    // Sync to cloud
    if (window.Auth && window.Auth.getUser()) {
      window.Auth.syncAdd(key, newItem);
    }
    return newItem;
  }

  function updateItem(key, id, updates) {
    const data = getData(key);
    const index = data.findIndex(item => item.id === id);
    if (index === -1) return null;

    const updatedItem = {
      ...data[index],
      ...updates,
      updatedAt: new Date().toISOString()
    };
    data[index] = updatedItem;
    localStorage.setItem(key, JSON.stringify(data));
    // Sync to cloud
    if (window.Auth && window.Auth.getUser()) {
      window.Auth.syncUpdate(key, id, updatedItem);
    }
    return updatedItem;
  }

  function deleteItem(key, id) {
    recordTombstone(key, id);
    const data = getData(key);
    const filteredData = data.filter(item => item.id !== id);
    localStorage.setItem(key, JSON.stringify(filteredData));
    // Sync to cloud
    if (window.Auth && window.Auth.getUser()) {
      window.Auth.syncDelete(key, id);
    }
  }

  function getAllItems() {
    return {
      braindump: getData('mj_braindump'),
      goals: getData('mj_goals'),
      tasks: getData('mj_tasks'),
      events: getData('mj_events'),
      journal: getData('mj_journal'),
      habits: getData('mj_habits')
    };
  }

  function exportAll() {
    const data = {};
    KEYS.forEach(key => {
      data[key] = getData(key);
    });

    const exportData = {
      version: 2,
      appName: 'My Journey',
      exportedAt: new Date().toISOString(),
      stats: {
        braindump: (data.mj_braindump || []).length,
        journal: (data.mj_journal || []).length,
        goals: (data.mj_goals || []).length,
        tasks: (data.mj_tasks || []).length,
        events: (data.mj_events || []).length,
        habits: (data.mj_habits || []).length,
        folders: (data.mj_folders || []).length
      },
      data: data,
      settings: {}
    };

    // Flatten keys for backward compatibility
    KEYS.forEach(key => {
      exportData[key] = data[key];
    });

    const settingKeys = ['mj_theme', 'mj_ui_settings', 'mj_note_settings', 'mj_notification_settings', 'mj_accessibility_settings'];
    settingKeys.forEach(sKey => {
      const val = localStorage.getItem(sKey);
      if (val !== null) {
        exportData.settings[sKey] = val;
        exportData[sKey] = val;
      }
    });

    return JSON.stringify(exportData, null, 2);
  }

  function importAll(jsonStr, options = { mode: 'overwrite' }) {
    try {
      const parsed = JSON.parse(jsonStr);
      const data = parsed.data || parsed;
      const settings = parsed.settings || {};
      const mode = (options && options.mode) || 'overwrite';
      let isValid = false;

      KEYS.forEach(key => {
        const incoming = data[key];
        if (incoming !== undefined && Array.isArray(incoming)) {
          if (mode === 'merge') {
            const existing = getData(key);
            const existingMap = new Map();
            existing.forEach((item, idx) => {
              if (item && item.id) existingMap.set(item.id, idx);
            });

            incoming.forEach(inItem => {
              if (!inItem || !inItem.id) return;
              if (existingMap.has(inItem.id)) {
                const exIdx = existingMap.get(inItem.id);
                const exItem = existing[exIdx];
                const inTime = inItem.updatedAt || inItem.createdAt || 0;
                const exTime = exItem.updatedAt || exItem.createdAt || 0;
                if (inTime >= exTime) {
                  existing[exIdx] = inItem;
                }
              } else {
                existing.push(inItem);
              }
            });

            localStorage.setItem(key, JSON.stringify(existing));
            if (window.Auth && window.Auth.getUser()) {
              window.Auth.syncSetData(key, existing);
            }
          } else {
            localStorage.setItem(key, JSON.stringify(incoming));
            if (window.Auth && window.Auth.getUser()) {
              window.Auth.syncSetData(key, incoming);
            }
          }
          isValid = true;
        }
      });

      const settingKeys = ['mj_theme', 'mj_ui_settings', 'mj_note_settings', 'mj_notification_settings', 'mj_accessibility_settings'];
      settingKeys.forEach(sKey => {
        const sVal = settings[sKey] !== undefined ? settings[sKey] : parsed[sKey];
        if (sVal !== undefined && sVal !== null) {
          localStorage.setItem(sKey, typeof sVal === 'object' ? JSON.stringify(sVal) : String(sVal));
        }
      });

      return isValid;
    } catch (e) {
      console.error("Error importing data:", e);
      return false;
    }
  }

  return {
    getData,
    setData,
    addItem,
    updateItem,
    deleteItem,
    getItem,
    generateId,
    exportAll,
    importAll,
    getAllItems,
    recordTombstone,
    getTombstones,
    clearTombstone
  };
})();
