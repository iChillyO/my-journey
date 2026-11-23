if (typeof window === 'undefined') {
  global.window = global;
}
if (typeof document === 'undefined') {
  global.document = {
    addEventListener: () => {},
    removeEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null
  };
}

window.App = (function() {
  let confirmCallback = null;

  async function init() {
    // Theme.init() is called by Auth before App.init(), so skip it here
    if (window.StarterContent && typeof window.StarterContent.init === 'function') {
      try {
        await window.StarterContent.init();
      } catch (e) {}
    }
    if (window.MobileNav && typeof window.MobileNav.init === 'function') {
      window.MobileNav.init();
    }
    // Initialize all section modules if they exist
    if (window.Dashboard) window.Dashboard.init();
    if (window.BrainDump) window.BrainDump.init();
    if (window.Goals) window.Goals.init();
    if (window.Tasks) window.Tasks.init();
    if (window.Calendar) window.Calendar.init();
    if (window.Progress) window.Progress.init();
    if (window.Journal) window.Journal.init();

    window.Search.init();
    if (window.AIProvider) window.AIProvider.initUI();

    setupSidebarNav();
    setupExportImport();
    setupModals();
    setupBackButtonListener();
    if (window.Backup) window.Backup.init();
    if (window.Reminders) window.Reminders.init();
    if (window.Referrals && typeof window.Referrals.init === 'function') {
      window.Referrals.init();
    }

    // Auto-fix any corrupted literal '\n' in stored journal entries
    try {
      const journals = window.MJStorage.getData('mj_journal');
      let updated = false;
      journals.forEach(j => {
        if (j.content && j.content.includes('\\n')) {
          j.content = j.content.replace(/\\n/g, '\n');
          updated = true;
        }
      });
      if (updated) {
        window.MJStorage.setData('mj_journal', journals);
      }
    } catch (e) {
      console.warn('Journal migration error:', e);
    }

    navigate('dashboard', { isInitial: true });

    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
    }

    if (window.Reminders) {
      window.Reminders.updateRemindersBadge();
    }
  }

  function setupSidebarNav() {
    const sidebarNav = document.getElementById('sidebar-nav');
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    
    const closeMobileMenu = () => {
      if (sidebar) sidebar.classList.remove('mobile-open');
      if (backdrop) backdrop.classList.remove('active');
    };

    if (sidebarNav) {
      sidebarNav.addEventListener('click', (e) => {
        const navItem = e.target.closest('.nav-item');
        if (navItem && navItem.dataset.section) {
          e.preventDefault();
          navigate(navItem.dataset.section);
          closeMobileMenu(); // Close menu after navigating on mobile
        }
      });
    }

    const sidebarToggle = document.getElementById('sidebar-toggle');
    if (sidebarToggle) {
      sidebarToggle.addEventListener('click', () => {
        if (sidebar) sidebar.classList.toggle('collapsed');
      });
    }

    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    if (mobileMenuBtn) {
      mobileMenuBtn.addEventListener('click', () => {
        if (sidebar) sidebar.classList.add('mobile-open');
        if (backdrop) backdrop.classList.add('active');
        pushUiState('sidebar');
      });
    }

    if (backdrop) {
      backdrop.addEventListener('click', closeMobileMenu);
    }
    
    // Wire up mobile search button too
    const mobileSearchBtn = document.getElementById('mobile-search-btn');
    if (mobileSearchBtn) {
      mobileSearchBtn.addEventListener('click', () => {
        if (window.Search && window.Search.open) window.Search.open();
      });
    }
  }

  function setupExportImport() {
    const importBtn = document.getElementById('import-btn');
    const importFile = document.getElementById('import-file');
    if (importBtn && importFile) {
      importBtn.addEventListener('click', () => {
        importFile.click();
      });

      importFile.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (window.Backup) {
          window.Backup.handleFileSelected(file);
        } else {
          const reader = new FileReader();
          reader.onload = (event) => {
            const success = window.MJStorage.importAll(event.target.result);
            if (success) {
              showToast('Data imported successfully', 'success');
              const activeNav = document.querySelector('.nav-item.active');
              if (activeNav && activeNav.dataset.section) {
                navigate(activeNav.dataset.section);
              } else {
                window.location.reload();
              }
            } else {
              showToast('Failed to import data', 'error');
            }
          };
          reader.readAsText(file);
        }
        importFile.value = '';
      });
    }
  }

  function getFocusableElements(root) {
    const selector = [
      'a[href]',
      'button:not([disabled])',
      'textarea:not([disabled])',
      'input:not([disabled]):not([type="hidden"])',
      'select:not([disabled])',
      '[tabindex]:not([tabindex="-1"])'
    ].join(', ');
    return Array.from(root.querySelectorAll(selector)).filter((el) => {
      if (el.disabled || el.getAttribute('aria-hidden') === 'true' || el.tabIndex < 0) return false;
      let node = el;
      while (node && node !== document.body) {
        const style = window.getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        node = node.parentElement;
      }
      return true;
    });
  }

  function topActiveModal() {
    const activeModals = Array.from(document.querySelectorAll('.modal-overlay.active'));
    if (activeModals.length === 0) return null;
    return activeModals.sort((a, b) => {
      const za = parseInt(window.getComputedStyle(a).zIndex, 10) || 0;
      const zb = parseInt(window.getComputedStyle(b).zIndex, 10) || 0;
      return za - zb;
    })[activeModals.length - 1];
  }

  function trapModalFocus(e) {
    const topModal = topActiveModal();
    if (!topModal) return;

    const focusable = getFocusableElements(topModal);
    if (focusable.length === 0) {
      e.preventDefault();
      if (!topModal.hasAttribute('tabindex')) {
        topModal.setAttribute('tabindex', '-1');
      }
      topModal.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const current = document.activeElement;
    const outside = !topModal.contains(current);
    if (e.shiftKey) {
      if (current === first || outside) {
        e.preventDefault();
        last.focus();
      }
    } else if (current === last || outside) {
      e.preventDefault();
      first.focus();
    }
  }

  function trapReviewFocus(e) {
    return trapModalFocus(e);
  }

  function setupModals() {
    // Escape discards the top dialog. Tab stays inside top active modal.
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        trapModalFocus(e);
        return;
      }
      if (e.key === 'Escape') {
        const topModal = topActiveModal();
        if (topModal) {
          const topId = topModal.id || topModal;
          if (topId === 'modal-settings' && window.Settings && typeof window.Settings.hasUnsavedChanges === 'function' && window.Settings.hasUnsavedChanges()) {
            openModal('modal-settings-unsaved');
            return;
          }
          closeModal(topId);
        }
      }
    });

    // Close modal when clicking overlay background or close buttons
    document.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal-overlay')) {
        if (e.target.id === 'modal-settings' && window.Settings && typeof window.Settings.hasUnsavedChanges === 'function' && window.Settings.hasUnsavedChanges()) {
          openModal('modal-settings-unsaved');
          return;
        }
        closeModal(e.target);
      }
      
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) {
        const targetModalId = closeBtn.dataset.closeModal;
        if (targetModalId === 'modal-settings' && window.Settings && typeof window.Settings.hasUnsavedChanges === 'function' && window.Settings.hasUnsavedChanges()) {
          openModal('modal-settings-unsaved');
          return;
        }
        closeModal(targetModalId);
      }

      if (e.target.closest('#modal-export-md-braindump')) {
        const modal = document.getElementById('modal-view-braindump');
        const id = modal ? modal.dataset.id : null;
        if (id && window.Backup) {
          window.Backup.exportSingleNoteMarkdown(id);
        }
        return;
      }

      if (e.target.closest('#modal-share-braindump')) {
        const modal = document.getElementById('modal-view-braindump');
        const id = modal.dataset.id;
        const item = window.MJStorage.getItem('mj_braindump', id);
        const title = modal.querySelector('#view-braindump-title') ? modal.querySelector('#view-braindump-title').value.trim() : '';
        const editor = modal.querySelector('#view-braindump-editor');
        const text = window.modalQuillInstance ? window.modalQuillInstance.root.innerHTML : (editor ? editor.innerHTML : (item ? item.text : ''));
        const dateEl = modal.querySelector('#view-braindump-date');
        const date = dateEl ? dateEl.textContent : '';
        if (window.Share) {
          window.Share.openCardModal({
            title: title || (item ? item.title : ''),
            text: text,
            date: date,
            theme: 'yellow'
          });
        }
        return;
      }

      if (e.target.closest('#modal-save-braindump')) {
        const modal = document.getElementById('modal-view-braindump');
        const id = modal.dataset.id;
        const isNew = modal.dataset.isNew === 'true' || !id;
        const currentItem = id && window.MJStorage ? window.MJStorage.getItem('mj_braindump', id) : null;
        const isChecklist = (modal.dataset.type === 'checklist') || (currentItem && currentItem.type === 'checklist');
        const title = modal.querySelector('#view-braindump-title') ? modal.querySelector('#view-braindump-title').value.trim() : '';
        const folderEl = modal.querySelector('#view-braindump-folder');
        const folder = folderEl ? folderEl.value : '';

        if (isChecklist) {
          if (window.BrainDump && typeof window.BrainDump.saveModalChecklist === 'function') {
            const saved = window.BrainDump.saveModalChecklist(id, title, folder);
            if (saved) {
              showToast(isNew ? 'Thought saved!' : 'Note updated!', 'success');
              closeModal('modal-view-braindump');
              if (window.BrainDump) window.BrainDump.render();
              if (window.Dashboard) window.Dashboard.render();
            }
          }
          return;
        }

        const editor = modal.querySelector('#view-braindump-editor');
        const text = window.modalQuillInstance ? window.modalQuillInstance.root.innerHTML : (editor ? editor.innerHTML : '');
        const plainText = window.modalQuillInstance ? window.modalQuillInstance.getText().trim() : (editor ? editor.innerText.trim() : '');
        
        if (isNew && (plainText || title)) {
          window.MJStorage.addItem('mj_braindump', {
            title: title || '',
            text: text,
            folder: folder || '',
            type: 'note',
            color: '#FFF9C4',
            pinned: false,
            archived: false,
            tags: []
          });
          showToast('Thought saved!', 'success');
          closeModal('modal-view-braindump');
          if (window.BrainDump) window.BrainDump.render();
          if (window.Dashboard) window.Dashboard.render();
        } else if (id && plainText) {
          window.MJStorage.updateItem('mj_braindump', id, { title, text, folder });
          showToast('Note updated!', 'success');
          closeModal('modal-view-braindump');
          
          if (window.BrainDump) window.BrainDump.render();
          if (window.Dashboard) window.Dashboard.render();
        } else if (!plainText && !title) {
          showToast('Note cannot be empty', 'error');
        }
        return;
      }

      if (e.target.closest('.folder-chip')) {
        const chip = e.target.closest('.folder-chip');
        const input = document.getElementById('folder-name-input');
        if (input && chip.dataset.name) {
          input.value = chip.dataset.name;
          input.focus();
        }
        return;
      }

      if (e.target.closest('#save-folder-btn')) {
        const input = document.getElementById('folder-name-input');
        const oldName = document.getElementById('folder-old-name').value;
        const name = input ? input.value.trim() : '';
        if (!name) {
          showToast('Please enter a folder name', 'error');
          return;
        }
        try {
          if (oldName) {
            window.Folders.renameFolder(oldName, name);
            showToast(`Folder renamed to "${name}"`, 'success');
          } else {
            window.Folders.addFolder(name);
            showToast(`Folder "${name}" created!`, 'success');
          }
          closeModal('modal-folder-form');
          if (window.BrainDump) window.BrainDump.render();
        } catch (err) {
          showToast(err.message, 'error');
        }
        return;
      }

      // Close custom dropdowns if clicking outside
      if (!e.target.closest('.custom-folder-dropdown')) {
        document.querySelectorAll('.custom-folder-menu.open').forEach(menu => {
          menu.classList.remove('open');
        });
      }
    });

    const confirmBtn = document.getElementById('confirm-delete-btn');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        if (confirmCallback) {
          confirmCallback();
          confirmCallback = null;
        }
        closeModal('modal-confirm');
      });
    }
  }

  function sectionModule(section) {
    const sectionModules = {
      'dashboard': window.Dashboard,
      'braindump': window.BrainDump,
      'goals': window.Goals,
      'tasks': window.Tasks,
      'calendar': window.Calendar,
      'progress': window.Progress,
      'journal': window.Journal
    };
    return sectionModules[section] || null;
  }

  function renderSection(section) {
    const module = sectionModule(section);
    if (module && typeof module.render === 'function') {
      module.render();
    }
  }

  function refreshActive() {
    if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return;
    const activeSection = document.querySelector('.section.active');
    if (!activeSection || !activeSection.id) return;
    const section = String(activeSection.id).replace(/^section-/, '');
    renderSection(section);
  }

  let sectionStack = ['dashboard'];
  let openModalsStack = [];
  let backListenerAttached = false;

  function pushUiState(type, data = {}) {
    if (typeof window !== 'undefined' && window.history && typeof window.history.pushState === 'function') {
      try {
        window.history.pushState({ type, ...data }, '');
      } catch (e) {}
    }
  }

  function handleBack(options = {}) {
    // 1. Close create menu if open
    if (window.MobileNav && typeof window.MobileNav.isCreateMenuOpen === 'function' && window.MobileNav.isCreateMenuOpen()) {
      window.MobileNav.closeCreateMenu();
      return { handled: true, action: 'close_create_menu' };
    }
    const createMenuEl = typeof document !== 'undefined' ? document.getElementById('mobile-create-menu') : null;
    if (createMenuEl && (createMenuEl.classList.contains('active') || createMenuEl.style.display !== 'none')) {
      if (window.MobileNav && typeof window.MobileNav.closeCreateMenu === 'function') {
        window.MobileNav.closeCreateMenu();
      } else {
        createMenuEl.classList.remove('active');
        createMenuEl.style.display = 'none';
      }
      return { handled: true, action: 'close_create_menu' };
    }

    // 2. Close top open modal via App.closeModal
    let topModal = null;
    if (openModalsStack.length > 0) {
      topModal = openModalsStack[openModalsStack.length - 1];
    } else if (typeof document !== 'undefined') {
      const activeModals = document.querySelectorAll('.modal-overlay.active');
      if (activeModals.length > 0) {
        topModal = activeModals[activeModals.length - 1].id;
      }
    }
    if (topModal) {
      closeModal(topModal);
      return { handled: true, action: 'close_modal', modalId: topModal };
    }

    // 3. Close #search-overlay
    const searchOverlay = typeof document !== 'undefined' ? document.getElementById('search-overlay') : null;
    if (searchOverlay && searchOverlay.classList.contains('active')) {
      if (window.Search && typeof window.Search.close === 'function') {
        window.Search.close();
      } else {
        searchOverlay.classList.remove('active');
      }
      return { handled: true, action: 'close_search' };
    }

    // 4. Close mobile sidebar
    const sidebar = typeof document !== 'undefined' ? document.getElementById('sidebar') : null;
    if (sidebar && sidebar.classList.contains('mobile-open')) {
      sidebar.classList.remove('mobile-open');
      const backdrop = document.getElementById('sidebar-backdrop');
      if (backdrop) backdrop.classList.remove('active');
      return { handled: true, action: 'close_sidebar' };
    }

    // 5. Go to previous section
    if (sectionStack.length > 1) {
      sectionStack.pop();
      const prevSection = sectionStack[sectionStack.length - 1];
      navigate(prevSection, { fromBack: true });
      return { handled: true, action: 'navigate_section', section: prevSection };
    }
    const currentSection = getActiveSection();
    if (currentSection !== 'dashboard') {
      sectionStack = ['dashboard'];
      navigate('dashboard', { fromBack: true });
      return { handled: true, action: 'navigate_section', section: 'dashboard' };
    }

    // 6. At root (dashboard, no overlays): exit on native Android, let browser leave on web
    const CapApp = (typeof window !== 'undefined' && window.Capacitor?.Plugins?.App);
    if (CapApp && typeof CapApp.exitApp === 'function') {
      try {
        CapApp.exitApp();
      } catch (e) {}
      return { handled: true, action: 'exit', native: true };
    }
    return { handled: false, action: 'exit', native: false };
  }

  function setupBackButtonListener() {
    if (backListenerAttached || typeof window === 'undefined') return;
    backListenerAttached = true;

    window.addEventListener('popstate', () => {
      handleBack({ fromPopstate: true });
    });

    const CapApp = window.Capacitor?.Plugins?.App;
    if (CapApp && typeof CapApp.addListener === 'function') {
      try {
        CapApp.addListener('backButton', () => {
          handleBack({ fromCapacitor: true });
        });
      } catch (e) {}
    }
  }

  function createBackStackHandler(env = {}) {
    return function handler() {
      if (typeof env.isCreateMenuOpen === 'function' && env.isCreateMenuOpen()) {
        if (typeof env.closeCreateMenu === 'function') env.closeCreateMenu();
        return { handled: true, action: 'close_create_menu' };
      }
      if (Array.isArray(env.openModals) && env.openModals.length > 0) {
        const top = env.openModals.pop();
        if (typeof env.closeModal === 'function') env.closeModal(top);
        return { handled: true, action: 'close_modal', modalId: top };
      }
      if (env.isSearchOpen === true || (typeof env.isSearchOpen === 'function' && env.isSearchOpen())) {
        if (typeof env.closeSearch === 'function') env.closeSearch();
        return { handled: true, action: 'close_search' };
      }
      if (env.isSidebarOpen === true || (typeof env.isSidebarOpen === 'function' && env.isSidebarOpen())) {
        if (typeof env.closeSidebar === 'function') env.closeSidebar();
        return { handled: true, action: 'close_sidebar' };
      }
      if (Array.isArray(env.sectionStack) && env.sectionStack.length > 1) {
        env.sectionStack.pop();
        const prev = env.sectionStack[env.sectionStack.length - 1];
        if (typeof env.navigate === 'function') env.navigate(prev);
        return { handled: true, action: 'navigate_section', section: prev };
      }
      if (typeof env.exitApp === 'function') {
        env.exitApp();
        return { handled: true, action: 'exit', native: true };
      }
      return { handled: false, action: 'exit', native: false };
    };
  }

  function navigate(section, options = {}) {
    const fromBack = options && options.fromBack === true;
    const isInitial = options && options.isInitial === true;
    const currentSection = getActiveSection();

    // Prevent duplicate navigation and duplicate history push
    if (!isInitial && currentSection === section) {
      return;
    }

    // Hide all sections
    const sections = typeof document !== 'undefined' ? document.querySelectorAll('.section') : [];
    sections.forEach(s => s.classList.remove('active'));

    // Update nav active state
    const navItems = typeof document !== 'undefined' ? document.querySelectorAll('.sidebar-nav .nav-item') : [];
    navItems.forEach(n => {
      n.classList.remove('active');
      n.removeAttribute('aria-current');
    });

    const targetSection = typeof document !== 'undefined' ? document.getElementById(`section-${section}`) : null;
    if (targetSection) targetSection.classList.add('active');

    const targetNav = typeof document !== 'undefined' ? document.querySelector(`.sidebar-nav .nav-item[data-section="${section}"]`) : null;
    if (targetNav) {
      targetNav.classList.add('active');
      targetNav.setAttribute('aria-current', 'page');
    }

    const titleMap = {
      'dashboard': 'Dashboard',
      'braindump': 'Brain Dump',
      'goals': 'Goals',
      'tasks': 'Tasks',
      'calendar': 'Calendar',
      'progress': 'Progress',
      'journal': 'Journal'
    };
    if (titleMap[section] && typeof document !== 'undefined') {
      document.title = `My Journey - ${titleMap[section]}`;
    }

    // Manage section back stack
    if (isInitial) {
      sectionStack = ['dashboard'];
      if (typeof window !== 'undefined' && window.history && typeof window.history.replaceState === 'function') {
        try {
          window.history.replaceState({ type: 'section', section: 'dashboard' }, '', '#dashboard');
        } catch (e) {}
      }
    } else if (!fromBack) {
      if (sectionStack[sectionStack.length - 1] !== section) {
        sectionStack.push(section);
        if (typeof window !== 'undefined' && window.history && typeof window.history.pushState === 'function') {
          try {
            window.history.pushState({ type: 'section', section: section }, '', '#' + section);
          } catch (e) {}
        }
      }
    }

    renderSection(section);

    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
    if (!isMobile && section === 'braindump' && window.BrainDump && window.BrainDump.openForm) {
      window.BrainDump.openForm();
    }

    if (window.MobileNav && typeof window.MobileNav.updateActiveTab === 'function') {
      window.MobileNav.updateActiveTab(section);
    }

    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
    }
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;

    container.appendChild(toast);

    // Trigger reflow to enable transition
    void toast.offsetWidth;
    toast.classList.add('show');

    setTimeout(() => {
      toast.classList.remove('show');
      toast.addEventListener('transitionend', () => {
        if (toast.parentNode === container) {
          container.removeChild(toast);
        }
      });
    }, 3000);
  }

  const focusStack = [];

  function openModal(modalId) {
    const modal = typeof modalId === 'string' ? document.getElementById(modalId) : modalId;
    if (!modal || modal.classList.contains('active')) return;

    const active = document.activeElement;
    focusStack.push(active && active !== document.body && active !== document.documentElement ? active : null);
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    const id = typeof modalId === 'string' ? modalId : (modal ? modal.id : '');
    if (id) {
      if (!openModalsStack.includes(id)) {
        openModalsStack.push(id);
      }
      pushUiState('modal', { id });
    }
    if (id === 'modal-settings' && window.Referrals && typeof window.Referrals.onSettingsOpened === 'function') {
      window.Referrals.onSettingsOpened();
    }
    if (window.I18n && typeof window.I18n.translateDOM === 'function') { window.I18n.translateDOM(modal); }

    const preferred = modal.querySelector('[data-initial-focus]');
    const focusable = (preferred && !preferred.disabled) ? preferred : getFocusableElements(modal)[0];
    if (focusable) {
      setTimeout(() => {
        if (modal.classList.contains('active')) focusable.focus();
      }, 60);
    }
  }

  function closeModal(modalId) {
    const modal = typeof modalId === 'string' ? document.getElementById(modalId) : modalId;
    if (!modal || !modal.classList.contains('active')) return;

    modal.classList.remove('active');
    const id = typeof modalId === 'string' ? modalId : (modal.id || '');
    if (id) {
      openModalsStack = openModalsStack.filter(m => m !== id);
    }
    if (id === 'modal-confirm') {
      confirmCallback = null; // Reset on close/cancel
    }
    if (id === 'modal-ai-writing-preview' && window.AIAssistant && window.AIAssistant.discardReview) {
      window.AIAssistant.discardReview();
    }
    if (id === 'modal-settings' && window.Settings && window.Settings.onModalClosed) {
      window.Settings.onModalClosed();
    }
    const returnTo = focusStack.pop();
    if (returnTo && document.contains(returnTo) && typeof returnTo.focus === 'function') {
      returnTo.focus();
    }
    modal.setAttribute('aria-hidden', 'true');
  }

  function getActiveSection() {
    const activeSection = document.querySelector('.section.active');
    return activeSection && activeSection.id ? activeSection.id.replace('section-', '') : 'dashboard';
  }

  function confirmDelete(callback) {
    confirmCallback = callback;
    openModal('modal-confirm');
  }

  const AppApi = {
    init,
    navigate,
    refreshActive,
    showToast,
    openModal,
    closeModal,
    confirmDelete,
    getActiveSection,
    handleBack,
    getBackStack: () => ({ sectionStack: [...sectionStack], openModalsStack: [...openModalsStack] }),
    resetBackStack: (sections = ['dashboard'], modals = []) => {
      sectionStack = Array.isArray(sections) ? [...sections] : ['dashboard'];
      openModalsStack = Array.isArray(modals) ? [...modals] : [];
    },
    pushUiState,
    createBackStackHandler
  };

  return AppApi;
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = window.App;
}
