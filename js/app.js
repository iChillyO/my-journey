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

    navigate('dashboard');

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
        const currentItem = id && window.MJStorage ? window.MJStorage.getItem('mj_braindump', id) : null;
        const isChecklist = currentItem && currentItem.type === 'checklist';
        const title = modal.querySelector('#view-braindump-title') ? modal.querySelector('#view-braindump-title').value.trim() : '';
        const folderEl = modal.querySelector('#view-braindump-folder');
        const folder = folderEl ? folderEl.value : '';

        if (isChecklist) {
          if (window.BrainDump && typeof window.BrainDump.saveModalChecklist === 'function') {
            const saved = window.BrainDump.saveModalChecklist(id, title, folder);
            if (saved) {
              showToast('Note updated!', 'success');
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
        
        if (id && plainText) {
          window.MJStorage.updateItem('mj_braindump', id, { title, text, folder });
          showToast('Note updated!', 'success');
          closeModal('modal-view-braindump');
          
          if (window.BrainDump) window.BrainDump.render();
          if (window.Dashboard) window.Dashboard.render();
        } else if (!plainText) {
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

  function navigate(section) {
    // Hide all sections
    const sections = document.querySelectorAll('.section');
    sections.forEach(s => s.classList.remove('active'));

    // Update nav active state
    const navItems = document.querySelectorAll('.sidebar-nav .nav-item');
    navItems.forEach(n => {
      n.classList.remove('active');
      n.removeAttribute('aria-current');
    });

    const targetSection = document.getElementById(`section-${section}`);
    if (targetSection) targetSection.classList.add('active');

    const targetNav = document.querySelector(`.sidebar-nav .nav-item[data-section="${section}"]`);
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
    if (titleMap[section]) {
      document.title = `My Journey - ${titleMap[section]}`;
    }

    renderSection(section);

    if (section === 'braindump' && window.BrainDump && window.BrainDump.openForm) {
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

  return {
    init,
    navigate,
    refreshActive,
    showToast,
    openModal,
    closeModal,
    confirmDelete,
    getActiveSection
  };
})();
