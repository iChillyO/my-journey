/* ============================================
 * Storage Module — My Journey
 * localStorage CRUD + Supabase cloud sync
 * ============================================ */
window.Storage = (function() {
  const KEYS = ['mj_braindump', 'mj_goals', 'mj_tasks', 'mj_events', 'mj_journal', 'mj_habits', 'mj_folders'];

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
    getAllItems
  };
})();
