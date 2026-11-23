/* ============================================
 * Mobile Navigation & Native Layout Controller
 * Provides bottom tab bar, floating add button,
 * keyboard layout-shift protection, and list collapsible groups.
 * ============================================ */

window.MobileNav = (function() {
  'use strict';

  let initialized = false;

  function isMobile() {
    return typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth <= 768;
  }

  function getActiveSection() {
    if (window.App && typeof window.App.getActiveSection === 'function') {
      return window.App.getActiveSection();
    }
    const activeSectionEl = document.querySelector('.section.active');
    if (activeSectionEl && activeSectionEl.id) {
      return activeSectionEl.id.replace('section-', '');
    }
    const activeNav = document.querySelector('.nav-item.active');
    if (activeNav && activeNav.dataset.section) {
      return activeNav.dataset.section;
    }
    return 'dashboard';
  }

  function updateActiveTab(section) {
    const currentSection = section || getActiveSection();
    const tabItems = document.querySelectorAll('.mobile-tab-bar .tab-item');
    if (!tabItems || tabItems.length === 0) return;

    let matched = false;
    tabItems.forEach(tab => {
      const target = tab.dataset.section;
      if (target && target === currentSection) {
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');
        matched = true;
      } else {
        tab.classList.remove('active');
        tab.setAttribute('aria-selected', 'false');
      }
    });

    // If active section is outside the primary 4 tabs (e.g. calendar, progress, journal, settings),
    // highlight the "More" tab so the user knows they are in a secondary section.
    const moreTab = document.getElementById('mobile-tab-more');
    if (moreTab) {
      if (!matched && currentSection !== 'dashboard') {
        moreTab.classList.add('active');
        moreTab.setAttribute('aria-selected', 'true');
      } else {
        moreTab.classList.remove('active');
        moreTab.setAttribute('aria-selected', 'false');
      }
    }

    updateFab(currentSection);
  }

  function updateFab(section) {
    const fab = document.getElementById('mobile-fab');
    if (!fab) return;

    const currentSection = section || getActiveSection();
    const hiddenSections = ['settings', 'search'];

    if (hiddenSections.includes(currentSection)) {
      fab.classList.add('hidden');
    } else {
      fab.classList.remove('hidden');
    }
  }

  let outsideClickListener = null;
  let escapeKeyListener = null;

  function isCreateMenuOpen() {
    const menu = document.getElementById('mobile-create-menu');
    return !!(menu && (menu.classList.contains('active') || menu.style.display !== 'none'));
  }

  function openCreateMenu(mode = 'all') {
    const menu = document.getElementById('mobile-create-menu');
    const fab = document.getElementById('mobile-fab');
    if (!menu) return;

    // Filter items based on mode: on 'notes' mode, only show note & list
    const items = menu.querySelectorAll('.create-menu-item');
    items.forEach(item => {
      const action = item.dataset.action;
      if (mode === 'notes') {
        if (action === 'task' || action === 'goal') {
          item.style.display = 'none';
        } else {
          item.style.display = 'flex';
        }
      } else {
        item.style.display = 'flex';
      }
    });

    menu.style.display = 'flex';
    void menu.offsetWidth;
    menu.classList.add('active');
    if (fab) {
      fab.setAttribute('aria-expanded', 'true');
    }

    if (window.App && typeof window.App.pushUiState === 'function') {
      window.App.pushUiState('create-menu');
    }

    // Move focus into first visible menuitem
    const firstVisible = Array.from(items).find(it => it.style.display !== 'none');
    if (firstVisible) {
      setTimeout(() => firstVisible.focus(), 60);
    }

    // Outside tap closes
    if (outsideClickListener) {
      document.removeEventListener('click', outsideClickListener);
    }
    outsideClickListener = (e) => {
      if (!menu.contains(e.target) && !fab?.contains(e.target)) {
        closeCreateMenu();
      }
    };
    setTimeout(() => {
      document.addEventListener('click', outsideClickListener);
    }, 10);

    // Escape key closes
    if (escapeKeyListener) {
      document.removeEventListener('keydown', escapeKeyListener);
    }
    escapeKeyListener = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeCreateMenu();
        if (fab) fab.focus();
      }
    };
    document.addEventListener('keydown', escapeKeyListener);
  }

  function closeCreateMenu() {
    const menu = document.getElementById('mobile-create-menu');
    const fab = document.getElementById('mobile-fab');
    if (!menu) return;

    menu.classList.remove('active');
    menu.style.display = 'none';
    if (fab) {
      fab.setAttribute('aria-expanded', 'false');
      if (document.activeElement && menu.contains(document.activeElement)) {
        fab.focus();
      }
    }

    if (outsideClickListener) {
      document.removeEventListener('click', outsideClickListener);
      outsideClickListener = null;
    }
    if (escapeKeyListener) {
      document.removeEventListener('keydown', escapeKeyListener);
      escapeKeyListener = null;
    }
  }

  function setupCreateMenu() {
    const menu = document.getElementById('mobile-create-menu');
    if (!menu) return;

    menu.addEventListener('click', (e) => {
      const item = e.target.closest('.create-menu-item');
      if (!item) return;

      const action = item.dataset.action;
      closeCreateMenu();

      if (action === 'note') {
        if (window.BrainDump && typeof window.BrainDump.openNewThoughtModal === 'function') {
          window.BrainDump.openNewThoughtModal('note');
        }
      } else if (action === 'list') {
        if (window.BrainDump && typeof window.BrainDump.openNewThoughtModal === 'function') {
          window.BrainDump.openNewThoughtModal('checklist');
        }
      } else if (action === 'task') {
        if (window.App && typeof window.App.navigate === 'function') {
          window.App.navigate('tasks');
        }
        updateActiveTab('tasks');
        const btn = document.getElementById('add-task-btn');
        if (btn) btn.click();
      } else if (action === 'goal') {
        if (window.App && typeof window.App.navigate === 'function') {
          window.App.navigate('goals');
        }
        updateActiveTab('goals');
        const btn = document.getElementById('add-goal-btn');
        if (btn) btn.click();
      }
    });
  }

  function handleFabClick() {
    const currentSection = getActiveSection();

    if (isCreateMenuOpen()) {
      closeCreateMenu();
      return;
    }

    switch (currentSection) {
      case 'tasks': {
        const btn = document.getElementById('add-task-btn');
        if (btn) btn.click();
        break;
      }
      case 'goals': {
        const btn = document.getElementById('add-goal-btn');
        if (btn) btn.click();
        break;
      }
      case 'braindump': {
        openCreateMenu('notes');
        break;
      }
      case 'journal': {
        const titleInput = document.getElementById('journal-title');
        if (titleInput) {
          titleInput.focus();
          titleInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        break;
      }
      case 'calendar': {
        const titleInput = document.getElementById('ev-title');
        if (titleInput) {
          titleInput.focus();
          titleInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        break;
      }
      case 'dashboard':
      default: {
        openCreateMenu('all');
        break;
      }
    }
  }

  function setupTabBar() {
    const tabBar = document.getElementById('mobile-tab-bar');
    if (!tabBar) return;

    tabBar.addEventListener('click', (e) => {
      const tab = e.target.closest('.tab-item');
      if (!tab) return;

      e.preventDefault();

      if (tab.id === 'mobile-tab-more' || tab.dataset.action === 'more') {
        const sidebar = document.getElementById('sidebar');
        const backdrop = document.getElementById('sidebar-backdrop');
        if (sidebar) sidebar.classList.add('mobile-open');
        if (backdrop) backdrop.classList.add('active');
        return;
      }

      const section = tab.dataset.section;
      if (section && window.App && typeof window.App.navigate === 'function') {
        window.App.navigate(section);
        updateActiveTab(section);
      }
    });

    const fab = document.getElementById('mobile-fab');
    if (fab) {
      fab.addEventListener('click', (e) => {
        e.preventDefault();
        handleFabClick();
      });
    }
  }

  // Prevent layout shift when mobile virtual keyboard opens
  function setupKeyboardHandling() {
    const tabBar = document.getElementById('mobile-tab-bar');
    const fab = document.getElementById('mobile-fab');

    function isTextInput(el) {
      if (!el) return false;
      if (el.tagName === 'TEXTAREA' || el.isContentEditable) return true;
      if (el.tagName === 'INPUT') {
        const type = (el.type || 'text').toLowerCase();
        return !['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'image', 'color', 'range'].includes(type);
      }
      return false;
    }

    function isInputFocused() {
      const active = typeof document !== 'undefined' ? document.activeElement : null;
      return isTextInput(active);
    }

    function onFocusIn(e) {
      if (!isMobile()) return;
      const target = e.target;
      if (isTextInput(target)) {
        if (tabBar) tabBar.classList.add('keyboard-open');
        if (fab) fab.classList.add('hidden');
        const askFab = document.getElementById('ask-notes-fab');
        if (askFab) askFab.classList.add('hidden');
      }
    }

    function onFocusOut() {
      if (!isMobile()) return;
      if (tabBar) tabBar.classList.remove('keyboard-open');
      if (fab) {
        const currentSection = getActiveSection();
        if (currentSection !== 'settings' && currentSection !== 'search') {
          fab.classList.remove('hidden');
        }
      }
      const askFab = document.getElementById('ask-notes-fab');
      if (askFab) askFab.classList.remove('hidden');
    }

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);

    if (typeof window !== 'undefined' && window.visualViewport) {
      let initialHeight = window.visualViewport.height;

      function resetBaseline() {
        if (!isInputFocused()) {
          initialHeight = window.visualViewport.height;
          if (tabBar) tabBar.classList.remove('keyboard-open');
          if (fab) {
            const currentSection = getActiveSection();
            if (currentSection !== 'settings' && currentSection !== 'search') {
              fab.classList.remove('hidden');
            }
          }
          const askFab = document.getElementById('ask-notes-fab');
          if (askFab) askFab.classList.remove('hidden');
        }
      }

      window.addEventListener('orientationchange', () => {
        setTimeout(resetBaseline, 100);
      });

      window.visualViewport.addEventListener('resize', () => {
        if (!isMobile()) return;
        if (!isInputFocused()) {
          resetBaseline();
          return;
        }

        const currentHeight = window.visualViewport.height;
        // Viewport shrunk significantly indicates keyboard is visible
        if (initialHeight - currentHeight > 150) {
          if (tabBar) tabBar.classList.add('keyboard-open');
          if (fab) fab.classList.add('hidden');
          const askFab = document.getElementById('ask-notes-fab');
          if (askFab) askFab.classList.add('hidden');
        } else if (currentHeight >= initialHeight - 50) {
          if (tabBar) tabBar.classList.remove('keyboard-open');
          if (fab) {
            const currentSection = getActiveSection();
            if (currentSection !== 'settings' && currentSection !== 'search') {
              fab.classList.remove('hidden');
            }
          }
          const askFab = document.getElementById('ask-notes-fab');
          if (askFab) askFab.classList.remove('hidden');
        }
      });
    }
  }

  // Wire up collapsible group toggle interactions for tasks, goals, notes
  function setupCollapsibleGroups() {
    document.addEventListener('click', (e) => {
      const toggle = e.target.closest('.mobile-group-header');
      if (!toggle) return;

      e.preventDefault();
      const isCollapsed = toggle.classList.toggle('collapsed');
      toggle.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');

      const targetId = toggle.dataset.target;
      let itemsContainer = null;
      if (targetId) {
        itemsContainer = document.getElementById(targetId);
      }
      if (!itemsContainer) {
        itemsContainer = toggle.nextElementSibling;
      }
      if (itemsContainer && itemsContainer.classList.contains('mobile-group-items')) {
        itemsContainer.classList.toggle('collapsed');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const toggle = e.target.closest('.mobile-group-header');
        if (toggle && e.target === toggle) {
          e.preventDefault();
          toggle.click();
        }
      }
    });
  }

  let lastWasMobile = isMobile();

  function setupBreakpointListener() {
    function checkBreakpoint() {
      const currentMobile = isMobile();
      if (currentMobile !== lastWasMobile) {
        lastWasMobile = currentMobile;
        if (window.Dashboard && typeof window.Dashboard.render === 'function') {
          window.Dashboard.render();
        }
        if (window.Tasks && typeof window.Tasks.render === 'function') {
          window.Tasks.render();
        }
        if (window.Goals && typeof window.Goals.render === 'function') {
          window.Goals.render();
        }
        updateActiveTab();
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', checkBreakpoint);
      if (window.matchMedia) {
        const mql = window.matchMedia('(max-width: 768px)');
        if (typeof mql.addEventListener === 'function') {
          mql.addEventListener('change', checkBreakpoint);
        } else if (typeof mql.addListener === 'function') {
          mql.addListener(checkBreakpoint);
        }
      }
    }
  }

  function init() {
    if (initialized) return;
    initialized = true;
    setupTabBar();
    setupCreateMenu();
    setupKeyboardHandling();
    setupCollapsibleGroups();
    setupBreakpointListener();
    updateActiveTab();
  }

  const api = {
    init,
    isMobile,
    getActiveSection,
    updateActiveTab,
    updateFab,
    handleFabClick,
    isCreateMenuOpen,
    openCreateMenu,
    closeCreateMenu,
    _resetForTesting: function() {
      initialized = false;
      closeCreateMenu();
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }

  return api;
})();
