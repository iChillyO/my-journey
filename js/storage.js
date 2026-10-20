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
    const exportData = {};
    KEYS.forEach(key => {
      exportData[key] = getData(key);
    });
    exportData['mj_theme'] = localStorage.getItem('mj_theme') || 'light';
    return JSON.stringify(exportData, null, 2);
  }

  function importAll(jsonStr) {
    try {
      const data = JSON.parse(jsonStr);
      let isValid = false;
      KEYS.forEach(key => {
        if (data[key] !== undefined && Array.isArray(data[key])) {
          localStorage.setItem(key, JSON.stringify(data[key]));
          // Sync each imported section to cloud
          if (window.Auth && window.Auth.getUser()) {
            window.Auth.syncSetData(key, data[key]);
          }
          isValid = true;
        }
      });
      if (data['mj_theme']) {
        localStorage.setItem('mj_theme', data['mj_theme']);
      }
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
