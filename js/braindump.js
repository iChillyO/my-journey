window.BrainDump = (function() {
  const container = typeof document !== 'undefined' ? document.getElementById('section-braindump') : null;
  function t(key, fallback, params) {
    let actualFallback = typeof fallback === 'string' ? fallback : undefined;
    let actualParams = typeof fallback === 'object' && fallback !== null ? fallback : params;
    if (typeof window !== 'undefined' && window.I18n && typeof window.I18n.t === 'function') {
      const val = window.I18n.t(key, actualParams);
      if (val && val !== key) return val;
    }
    if (typeof actualFallback === 'string') {
      if (actualParams && typeof actualParams === 'object') {
        return actualFallback.replace(/\{(\w+)\}/g, (m, k) => (k in actualParams ? actualParams[k] : m));
      }
      return actualFallback;
    }
    return key;
  }
  let currentFilter = 'all'; // all, pinned, archived, bin
  let currentFolder = 'all'; // all, or folder name
  let selectedColor = '#FFF9C4';
  let isFormVisible = false;
  let composerType = 'note'; // 'note' or 'checklist'
  let draftChecklistItems = [];
  let quillInstance = null;
  let openKeepMenu = null; // 'color' | 'ai' | null
  let desktopListenersAttached = false;
  let isInternalUpdate = false;

  function sampleBadgeHtml(item) {
    if (window.StarterContent && typeof window.StarterContent.getSampleBadgeHtml === 'function') {
      return window.StarterContent.getSampleBadgeHtml(item);
    }
    if (!item || (item.isStarter !== true && item.is_starter !== true)) return '';
    return '<span class="tag starter-badge" data-starter-badge="true">' + window.escapeHTML(t('starter.sample_badge', 'Sample')) + '</span>';
  }

  function switchFromBinToAll() {
    if (currentFilter === 'bin') {
      currentFilter = 'all';
    }
  }

  function setFilter(nextFilter) {
    const allowed = ['all', 'pinned', 'archived', 'bin'];
    const normalized = allowed.includes(nextFilter) ? nextFilter : 'all';
    currentFilter = normalized;
    render();
  }
  let lifecycleListenersAttached = false;
  let suppressBarFocusExpand = false;
  let isCommittingDesktop = false;
  let pointerStartedInsideKeep = false;

  const colors = ['#FFF9C4', '#B3E5FC', '#C8E6C9', '#F8BBD0', '#E1BEE7', '#FFE0B2'];

  const DEFAULT_FOLDER_KEYS = {
    ideas: 'folders.sug_ideas',
    work: 'folders.sug_work',
    personal: 'folders.sug_personal',
    journal: 'folders.sug_journal',
    projects: 'folders.sug_projects',
    general: 'braindump.general_folder'
  };

  function translateFolderName(name) {
    if (!name) return '';
    const key = DEFAULT_FOLDER_KEYS[String(name).trim().toLowerCase()];
    return key ? t(key, name) : name;
  }

  function generateItemId() {
    if (typeof window !== 'undefined' && window.MJStorage && typeof window.MJStorage.generateId === 'function') {
      return window.MJStorage.generateId();
    }
    return 'item_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 9);
  }

  function itemsToPlainText(items) {
    if (!Array.isArray(items)) return '';
    return items.map(it => `${it.completed ? '[x]' : '[ ]'} ${it.text || ''}`).join('\n');
  }

  function plainTextToItems(text) {
    if (!text) return [];
    let raw = String(text);
    raw = raw.replace(/<\/(p|div|li|h[1-6]|blockquote|tr)>/gi, '\n');
    raw = raw.replace(/<br\s*\/?>/gi, '\n');
    raw = raw.replace(/<[^>]*>?/gm, ' ');
    raw = raw.replace(/&nbsp;/gi, ' ')
             .replace(/&amp;/gi, '&')
             .replace(/&lt;/gi, '<')
             .replace(/&gt;/gi, '>')
             .replace(/&quot;/gi, '"')
             .replace(/&#39;|&apos;/gi, "'");
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const incomplete = [];
    const completed = [];
    for (let line of lines) {
      if (incomplete.length + completed.length >= 200) break;
      let isCompleted = false;
      let itemText = line;
      const checkMatch = line.match(/^(?:[-*]\s*)?\[([ xX])\]\s*(.*)$/);
      if (checkMatch) {
        isCompleted = checkMatch[1].toLowerCase() === 'x';
        itemText = checkMatch[2];
      }
      itemText = itemText.trim().slice(0, 500);
      const item = {
        id: generateItemId(),
        text: itemText,
        completed: isCompleted
      };
      if (isCompleted) {
        completed.push(item);
      } else {
        incomplete.push(item);
      }
    }
    return [...incomplete, ...completed];
  }

  function reorderOnToggle(items, itemId) {
    if (!Array.isArray(items)) return [];
    const idx = items.findIndex(it => it.id === itemId);
    if (idx === -1) return items;
    const item = { ...items[idx], completed: !items[idx].completed };
    const remaining = items.filter(it => it.id !== itemId);
    if (item.completed) {
      return [...remaining, item];
    } else {
      const firstCompletedIdx = remaining.findIndex(it => it.completed);
      if (firstCompletedIdx === -1) {
        return [...remaining, item];
      }
      return [
        ...remaining.slice(0, firstCompletedIdx),
        item,
        ...remaining.slice(firstCompletedIdx)
      ];
    }
  }

  function formatProgress(items) {
    const list = Array.isArray(items) ? items : [];
    const done = list.filter(i => i.completed).length;
    const total = list.length;
    return t('braindump.checklist_progress', '{done}/{total}', { done, total });
  }

  // Single source for Quill toolbar names so they can be translated (Arabic later).
  const QUILL_TOOLBAR_LABELS = {
    bold: 'Bold',
    italic: 'Italic',
    underline: 'Underline',
    strike: 'Strikethrough',
    background: 'Background color',
    bullet: 'Bullet list',
    clean: 'Clear formatting',
    aiAssist: 'AI assist, improve selection',
    voiceDictate: 'Voice dictation'
  };

  function labelQuillToolbar(toolbar) {
    if (!toolbar) return;
    const isAr = window.I18n && window.I18n.getLocale() === 'ar';
    const labels = (isAr && window.I18n) ? {
      bold: window.I18n.t('quill.bold'),
      italic: window.I18n.t('quill.italic'),
      underline: window.I18n.t('quill.underline'),
      strike: window.I18n.t('quill.strike'),
      background: window.I18n.t('quill.background'),
      bullet: window.I18n.t('quill.bullet'),
      clean: window.I18n.t('quill.clean'),
      aiAssist: window.I18n.t('quill.ai_assist'),
      voiceDictate: window.I18n.t('quill.voice_dictate')
    } : QUILL_TOOLBAR_LABELS;
    const named = [
      ['.ql-bold', labels.bold],
      ['.ql-italic', labels.italic],
      ['.ql-underline', labels.underline],
      ['.ql-strike', labels.strike],
      ['.ql-list[value="bullet"], .ql-list[data-value="bullet"]', labels.bullet],
      ['.ql-clean', labels.clean],
      ['.ql-ai-assist', labels.aiAssist],
      ['.ql-voice-dictate', labels.voiceDictate]
    ];
    named.forEach(([selector, label]) => {
      toolbar.querySelectorAll(selector).forEach((el) => {
        el.setAttribute('aria-label', label);
        el.setAttribute('title', label);
      });
    });
    toolbar.querySelectorAll('.ql-background > .ql-picker-label').forEach((el) => {
      el.setAttribute('aria-label', labels.background);
      el.setAttribute('title', labels.background);
    });
    toolbar.querySelectorAll('svg').forEach((svg) => {
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
    });
  }

  let modalNewChecklistItems = [];
  let lastAddedNoteId = null;
  let isPopulatingModal = false;
  let tickedSectionCollapsed = false;
  let checklistWriteTimer = null;
  let modalGlobalListenersAttached = false;
  let openedModalSnapshot = null;

  function getDefaultNoteColor() {
    if (typeof window !== 'undefined' && window.Settings && typeof window.Settings.getNoteSetting === 'function') {
      return window.Settings.getNoteSetting('defaultColor') || '#FFF9C4';
    }
    return '#FFF9C4';
  }

  function isActionsSheetOpen() {
    if (typeof document === 'undefined') return false;
    const sheet = document.getElementById('note-actions-sheet');
    return !!(sheet && ((sheet.classList && sheet.classList.contains('open')) || (sheet.style && sheet.style.display && sheet.style.display !== 'none')));
  }

  function setActionsSheetOpen(open) {
    if (typeof document === 'undefined') return;
    if (open) setAiToolbarOpen(false);
    const sheet = document.getElementById('note-actions-sheet');
    const btn = document.getElementById('note-more-actions-btn');
    if (sheet) {
      if (sheet.style) sheet.style.display = open ? 'flex' : 'none';
      if (sheet.classList) sheet.classList.toggle('open', !!open);
    }
    if (btn && typeof btn.setAttribute === 'function') {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
  }

  function isAiToolbarOpen() {
    if (typeof document === 'undefined') return false;
    const toolbar = document.getElementById('view-braindump-ai-toolbar');
    if (!toolbar) return false;
    if (toolbar.classList && typeof toolbar.classList.contains === 'function') {
      return toolbar.classList.contains('open');
    }
    return !!(toolbar.style && toolbar.style.display && toolbar.style.display !== 'none');
  }

  function setAiToolbarOpen(open) {
    if (typeof document === 'undefined') return;
    const toolbar = document.getElementById('view-braindump-ai-toolbar');
    const toggleBtn = document.getElementById('note-ai-toggle-btn');
    const modal = document.getElementById('modal-view-braindump');
    const isChecklist = !!(modal && modal.dataset && modal.dataset.type === 'checklist');
    const shouldOpen = !!open && !isChecklist;
    if (toolbar) {
      if ('hidden' in toolbar) toolbar.hidden = !shouldOpen;
      if (toolbar.style) toolbar.style.display = shouldOpen ? 'flex' : 'none';
      if (toolbar.classList && typeof toolbar.classList.toggle === 'function') {
        toolbar.classList.toggle('open', shouldOpen);
      }
    }
    if (toggleBtn && typeof toggleBtn.setAttribute === 'function') {
      toggleBtn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
    }
  }

  function syncAiControlForType(isChecklist) {
    if (typeof document === 'undefined') return;
    const toggleBtn = document.getElementById('note-ai-toggle-btn');
    if (toggleBtn) {
      if ('hidden' in toggleBtn) toggleBtn.hidden = !!isChecklist;
      if (toggleBtn.style) toggleBtn.style.display = isChecklist ? 'none' : '';
    }
    // Keep AI actions collapsed under the secondary trigger on open and type switches.
    setAiToolbarOpen(false);
  }

  function syncNoteSaveStatus(modal, state) {
    if (typeof document === 'undefined') return;
    const statusEl = document.getElementById('note-save-status');
    const discardBtn = document.getElementById('modal-discard-braindump');
    const targetModal = modal || document.getElementById('modal-view-braindump');
    const isDirty = state === 'dirty' || (!state && !!(targetModal && targetModal.dataset && targetModal.dataset.dirty === 'true'));
    if (statusEl) {
      if (state === 'saved') {
        statusEl.textContent = t('braindump.saved', 'Saved');
        if (statusEl.dataset) statusEl.dataset.state = 'saved';
      } else if (isDirty) {
        statusEl.textContent = t('braindump.unsaved_back_saves', 'Changes save on Back');
        if (statusEl.dataset) statusEl.dataset.state = 'dirty';
      } else {
        statusEl.textContent = '';
        if (statusEl.dataset) statusEl.dataset.state = 'clean';
      }
    }
    if (discardBtn) {
      const isNew = !targetModal || !targetModal.dataset || targetModal.dataset.isNew === 'true' || !targetModal.dataset.id;
      const canDiscard = isDirty || isNew;
      if ('hidden' in discardBtn) discardBtn.hidden = !canDiscard;
      if (discardBtn.style) discardBtn.style.display = canDiscard ? '' : 'none';
    }
  }

  function markModalDirty(modal) {
    if (!modal || !modal.dataset) return;
    modal.dataset.dirty = 'true';
    syncNoteSaveStatus(modal, 'dirty');
  }

  function syncEditorWritingPrompt(modal) {
    const prompt = t('braindump.start_writing', 'Start writing...');
    const targetModal = modal || (typeof document !== 'undefined' ? document.getElementById('modal-view-braindump') : null);
    if (window.modalQuillInstance && window.modalQuillInstance.root) {
      const root = window.modalQuillInstance.root;
      if (typeof root.setAttribute === 'function') {
        root.setAttribute('data-placeholder', prompt);
      } else if (root.dataset) {
        root.dataset.placeholder = prompt;
      }
    }
    if (typeof document !== 'undefined') {
      const editorEl = (targetModal && typeof targetModal.querySelector === 'function')
        ? targetModal.querySelector('#view-braindump-editor')
        : document.getElementById('view-braindump-editor');
      const qlEditor = (editorEl && typeof editorEl.querySelector === 'function')
        ? editorEl.querySelector('.ql-editor')
        : null;
      if (qlEditor) {
        if (typeof qlEditor.setAttribute === 'function') {
          qlEditor.setAttribute('data-placeholder', prompt);
        } else if (qlEditor.dataset) {
          qlEditor.dataset.placeholder = prompt;
        }
      }
      if (editorEl && typeof editorEl.setAttribute === 'function' && !qlEditor) {
        editorEl.setAttribute('data-placeholder', prompt);
      }
    }
  }

  function captureModalSnapshot(item, isNew) {
    cancelChecklistWriteTimer();
    openedModalSnapshot = {
      isNew, id: item && item.id,
      expected: editorRevision(item), undo: {}
    };
  }

  function editorRevision(item) {
    if (!item || item.binnedAt || item.deletedAt || item.trashedAt || item.deleted || item.trashed) return null;
    return JSON.stringify([item.id, item.createdAt, item.updatedAt, item.type, item.items, item.text, item.keepAsNote]);
  }

  // Checklist writes and conversions are live. Never adopt a foreign revision.
  function writeEditorFields(id, patch, permanent = false) {
    const session = openedModalSnapshot;
    const current = window.MJStorage.getItem('mj_braindump', id);
    if (!current) return false;
    if (!session) return !!window.MJStorage.updateItem('mj_braindump', id, patch);
    if (session.id !== id || !session.expected || session.expected !== editorRevision(current)) return false;
    if (!permanent) {
      for (const key of Object.keys(patch)) {
        if (!(key in session.undo)) {
          const value = current[key];
          session.undo[key] = value === undefined ? undefined : JSON.parse(JSON.stringify(value));
        }
      }
    }
    const saved = window.MJStorage.updateItem('mj_braindump', id, patch);
    session.expected = editorRevision(saved);
    return !!saved;
  }

  function requestDiscard(modal) {
    const dialog = document.getElementById('modal-note-discard');
    if (!modal.classList.contains('active') || !dialog || dialog.classList.contains('active')) return;
    if (modal.dataset.dirty !== 'true') {
      window.App.closeModal(modal.id);
      return;
    }
    setActionsSheetOpen(false);
    setAiToolbarOpen(false);
    const trigger = document.getElementById('note-more-actions-btn');
    if (trigger) trigger.focus();
    const session = openedModalSnapshot;
    const ready = Date.now() + 400;
    document.getElementById('confirm-note-discard').onclick = event => {
      if (!dialog.classList.contains('active') || (event.detail && Date.now() < ready)) return;
      window.App.closeModal(dialog.id);
      if (session && session === openedModalSnapshot && modal.classList.contains('active')) discardCurrentModal();
    };
    window.App.openModal(dialog.id);
  }

  function discardCurrentModal() {
    cancelChecklistWriteTimer();
    setActionsSheetOpen(false);
    setAiToolbarOpen(false);
    const modal = typeof document !== 'undefined' ? document.getElementById('modal-view-braindump') : null;
    if (!modal) return false;

    const snap = openedModalSnapshot;
    const isNew = snap ? !!snap.isNew : (!modal.dataset || modal.dataset.isNew === 'true' || !modal.dataset.id);
    const currentId = modal.dataset ? (modal.dataset.id || '') : '';

    let discarded = isNew && !currentId;

    if (isNew) {
      const titleInput = typeof modal.querySelector === 'function' ? modal.querySelector('#view-braindump-title') : null;
      if (titleInput) titleInput.value = '';
      isPopulatingModal = true;
      try {
        if (window.modalQuillInstance) {
          if (typeof window.modalQuillInstance.setText === 'function') {
            window.modalQuillInstance.setText('', 'silent');
          } else if (window.modalQuillInstance.root) {
            window.modalQuillInstance.root.innerHTML = '';
          }
          if (typeof window.modalQuillInstance.update === 'function') {
            window.modalQuillInstance.update('silent');
          }
          if (window.modalQuillInstance.history && typeof window.modalQuillInstance.history.clear === 'function') {
            window.modalQuillInstance.history.clear();
          }
        } else if (typeof document !== 'undefined') {
          const editor = document.getElementById('view-braindump-editor');
          if (editor) editor.innerHTML = '';
        }
      } finally {
        isPopulatingModal = false;
      }
      modalNewChecklistItems = [];
      if (modal.dataset) {
        modal.dataset.id = '';
        modal.dataset.isNew = 'true';
        modal.dataset.dirty = '';
        modal.dataset.type = 'note';
      }
    } else {
      modal.dataset.dirty = '';
      const revision = editorRevision(currentId && window.MJStorage.getItem('mj_braindump', currentId));
      if (snap && snap.id === currentId && snap.expected && revision === snap.expected) {
        discarded = !Object.keys(snap.undo).length ||
          !!window.MJStorage.updateItem('mj_braindump', currentId, snap.undo);
      }
    }

    syncNoteSaveStatus(modal, 'clean');
    if (container) render();
    if (typeof window !== 'undefined' && window.Dashboard && typeof window.Dashboard.render === 'function') {
      window.Dashboard.render();
    }
    if (typeof window !== 'undefined' && window.App && typeof window.App.closeModal === 'function') {
      window.App.closeModal('modal-view-braindump');
    } else if (modal.classList) {
      modal.classList.remove('active');
    }
    if (typeof window !== 'undefined' && window.App && typeof window.App.showToast === 'function') {
      let message = t('braindump.changes_discarded', 'Changes discarded');
      if (!discarded) {
        message = currentId && editorRevision(window.MJStorage.getItem('mj_braindump', currentId))
          ? t('braindump.saved_version_kept', 'Saved version kept')
          : t('braindump.note_unavailable', 'Note no longer available');
      }
      window.App.showToast(message, 'info');
    }
    return true;
  }

  const CARD_MENU_LAYER = 'note-card-menu';
  let cardMenuDocClick = null;
  let cardMenuDocKey = null;
  let cardMenuSkipRestoreFocus = false;
  let cardMenuScrollClose = null;
  let cardMenuViewportClose = null;
  let containerClickHandler = null;

  function cardIdFromTarget(target) {
    if (!target || typeof target.closest !== 'function') return '';
    const card = target.closest('.braindump-card');
    if (card && card.dataset) return card.dataset.id;
    const menu = target.closest('.card-actions-menu');
    return menu && menu.dataset ? (menu.dataset.cardId || '') : '';
  }

  function findOpenCardMenu() {
    if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return null;
    return document.querySelector('.card-actions-menu:not([hidden])');
  }

  function resetCardMenuPosition(menu) {
    if (!menu || !menu.style) return;
    menu.style.position = '';
    menu.style.top = '';
    menu.style.left = '';
    menu.style.right = '';
    menu.style.bottom = '';
    menu.style.zIndex = '';
    menu.style.maxHeight = '';
    menu.style.overflowY = '';
  }

  function restoreCardMenuHome(menu) {
    if (!menu || !menu._mjHome) return;
    const home = menu._mjHome;
    delete menu._mjHome;
    if (menu.removeAttribute) menu.removeAttribute('dir');
    if (home.parent && typeof home.parent.insertBefore === 'function') {
      const ref = home.next && home.next.parentNode === home.parent ? home.next : null;
      home.parent.insertBefore(menu, ref);
    } else if (menu.parentNode && typeof menu.parentNode.removeChild === 'function') {
      menu.parentNode.removeChild(menu);
    }
  }

  function restoreCardAnimation(card) {
    if (!card || !Object.prototype.hasOwnProperty.call(card, '_mjAnim')) return;
    if (card.style) {
      card.style.animation = card._mjAnim.animation;
      card.style.transform = card._mjAnim.transform;
    }
    delete card._mjAnim;
  }

  function restoreCardMenuTransitionNames() {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    document.querySelectorAll('.braindump-card').forEach((card) => {
      if (!card || !Object.prototype.hasOwnProperty.call(card, '_mjVt')) return;
      if (card.style) card.style.viewTransitionName = card._mjVt;
      delete card._mjVt;
    });
  }

  function closeCardMenuDOM(options) {
    if (typeof document === 'undefined') return;
    const skipRestoreFocus = cardMenuSkipRestoreFocus || !!(options && options.restoreFocus === false);
    cardMenuSkipRestoreFocus = false;
    const menu = findOpenCardMenu();
    const btn = menu && menu._mjBtn
      ? menu._mjBtn
      : (menu && menu.parentElement && typeof menu.parentElement.querySelector === 'function'
        ? menu.parentElement.querySelector('.card-more-btn')
        : null);
    const restoreFocus = !skipRestoreFocus && !!(btn && menu && typeof menu.contains === 'function' && document.activeElement && menu.contains(document.activeElement));
    if (typeof document.querySelectorAll === 'function') {
      document.querySelectorAll('.card-actions-menu').forEach((el) => {
        el.hidden = true;
        if (el.classList) el.classList.remove('open-up');
        resetCardMenuPosition(el);
        restoreCardMenuHome(el);
        delete el._mjBtn;
      });
      document.querySelectorAll('.braindump-card').forEach(restoreCardAnimation);
      document.querySelectorAll('.card-more-btn').forEach((el) => {
        if (el.setAttribute) el.setAttribute('aria-expanded', 'false');
      });
    }
    restoreCardMenuTransitionNames();
    if (cardMenuScrollClose) {
      document.removeEventListener('scroll', cardMenuScrollClose, true);
      cardMenuScrollClose = null;
    }
    if (cardMenuViewportClose) {
      const vv = typeof window !== 'undefined' ? window.visualViewport : null;
      if (vv && typeof vv.removeEventListener === 'function') {
        vv.removeEventListener('scroll', cardMenuViewportClose);
        vv.removeEventListener('resize', cardMenuViewportClose);
      }
      cardMenuViewportClose = null;
    }
    if (cardMenuDocClick) {
      document.removeEventListener('click', cardMenuDocClick);
      cardMenuDocClick = null;
    }
    if (cardMenuDocKey) {
      document.removeEventListener('keydown', cardMenuDocKey, true);
      cardMenuDocKey = null;
    }
    if (restoreFocus && typeof btn.focus === 'function') btn.focus();
  }

  function closeCardMenu(options) {
    if (options && options.restoreFocus === false) {
      cardMenuSkipRestoreFocus = true;
    }
    try {
      if (typeof window !== 'undefined' && window.App && typeof window.App.closeLayer === 'function') {
        const closed = window.App.closeLayer(CARD_MENU_LAYER, options || {});
        if (!closed) closeCardMenuDOM(options);
        return;
      }
      closeCardMenuDOM(options);
    } finally {
      cardMenuSkipRestoreFocus = false;
    }
  }

  const CARD_MENU_GAP = 4;
  const CARD_MENU_SIDE_MARGIN = 8;

  // Pure placement math. The menu stays right-aligned to the button in both
  // text directions because the dots live on the physical right.
  function computeCardMenuPosition(opts) {
    const o = opts || {};
    const btnRect = o.btnRect || { top: 0, bottom: 0, left: 0, right: 0 };
    const width = o.menuWidth || 200;
    const height = o.menuHeight || 196;
    const viewW = o.viewW || 0;
    const viewH = o.viewH || 0;
    const side = typeof o.sideMargin === 'number' ? o.sideMargin : CARD_MENU_SIDE_MARGIN;
    const topSafe = typeof o.topSafe === 'number' ? o.topSafe : side;
    const bottomSafe = typeof o.bottomSafe === 'number' ? o.bottomSafe : (viewH - side);
    const belowTop = btnRect.bottom + CARD_MENU_GAP;
    const spaceBelow = bottomSafe - belowTop;
    const spaceAbove = (btnRect.top - CARD_MENU_GAP) - topSafe;
    const band = Math.max(0, bottomSafe - topSafe);
    let top;
    let openUp = false;
    let maxHeight = null;
    if (height <= spaceBelow) {
      top = belowTop;
    } else if (height <= spaceAbove) {
      openUp = true;
      top = btnRect.top - CARD_MENU_GAP - height;
    } else {
      const effective = Math.min(height, band);
      openUp = spaceAbove > spaceBelow;
      const preferred = openUp ? (btnRect.top - CARD_MENU_GAP - effective) : belowTop;
      top = Math.min(Math.max(preferred, topSafe), bottomSafe - effective);
      if (height > band) maxHeight = band;
    }
    let left = btnRect.right - width;
    if (viewW) {
      if (left + width > viewW - side) left = viewW - side - width;
      if (left < side) left = side;
    }
    return { top, left, openUp, maxHeight };
  }

  function readCardMenuSafeArea(viewH) {
    let topSafe = CARD_MENU_SIDE_MARGIN;
    let bottomSafe = viewH - CARD_MENU_SIDE_MARGIN;
    if (typeof document === 'undefined' || typeof document.querySelector !== 'function') {
      return { topSafe, bottomSafe };
    }
    const rectOf = (sel) => {
      const el = document.querySelector(sel);
      if (!el || typeof el.getBoundingClientRect !== 'function') return null;
      const r = el.getBoundingClientRect();
      if (!r || !(r.width > 0) || !(r.height > 0)) return null;
      return r;
    };
    const header = rectOf('.mobile-header');
    if (header) topSafe = Math.max(topSafe, header.bottom + CARD_MENU_SIDE_MARGIN);
    const filter = rectOf('#section-braindump .filter-bar') || rectOf('.section.active .filter-bar');
    if (filter && filter.bottom > 0 && filter.top < viewH / 2) {
      topSafe = Math.max(topSafe, filter.bottom + CARD_MENU_SIDE_MARGIN);
    }
    const tabBar = rectOf('.mobile-tab-bar');
    if (tabBar && tabBar.top < viewH) bottomSafe = Math.min(bottomSafe, tabBar.top - CARD_MENU_SIDE_MARGIN);
    const fab = rectOf('.mobile-fab');
    if (fab && fab.top < viewH) bottomSafe = Math.min(bottomSafe, fab.top - CARD_MENU_SIDE_MARGIN);
    return { topSafe, bottomSafe };
  }

  function positionCardMenu(menu, btn) {
    if (!menu || !btn || typeof btn.getBoundingClientRect !== 'function' || typeof menu.getBoundingClientRect !== 'function') return;
    const card = typeof btn.closest === 'function' ? btn.closest('.braindump-card') : null;
    if (card && card.style && !Object.prototype.hasOwnProperty.call(card, '_mjVt')) {
      card._mjVt = card.style.viewTransitionName || '';
      card.style.viewTransitionName = 'none';
    }
    // A transform or running animation on the card (new notes use
    // item-new-appear) would become the containing block for fixed children.
    if (card && card.style && !Object.prototype.hasOwnProperty.call(card, '_mjAnim')) {
      card._mjAnim = { animation: card.style.animation || '', transform: card.style.transform || '' };
      card.style.animation = 'none';
      card.style.transform = 'none';
    }
    // Portal to the body so the card stacking context cannot trap the menu
    // under the header, tab bar or FAB.
    if (typeof document !== 'undefined' && document.body && menu.parentNode && menu.parentNode !== document.body) {
      menu._mjHome = { parent: menu.parentNode, next: menu.nextSibling };
      if (menu.dataset && card && card.dataset) menu.dataset.cardId = card.dataset.id;
      document.body.appendChild(menu);
      if (!menu._mjForward && typeof menu.addEventListener === 'function') {
        menu._mjForward = true;
        menu.addEventListener('click', function(e) {
          if (containerClickHandler && container) containerClickHandler.call(container, e);
        });
      }
    }
    menu._mjBtn = btn;
    const docEl = typeof document !== 'undefined' ? document.documentElement : null;
    const dir = docEl && docEl.getAttribute ? (docEl.getAttribute('dir') || 'ltr') : 'ltr';
    if (menu.setAttribute) menu.setAttribute('dir', dir);
    if (menu.style) {
      menu.style.position = 'fixed';
      menu.style.top = '0px';
      menu.style.left = '0px';
      menu.style.right = 'auto';
      menu.style.bottom = 'auto';
      menu.style.maxHeight = '';
      menu.style.overflowY = '';
      menu.style.zIndex = '120';
    }
    let btnRect = btn.getBoundingClientRect();
    if ((!btnRect || (btnRect.width === 0 && btnRect.height === 0)) && card && typeof card.getBoundingClientRect === 'function') {
      btnRect = card.getBoundingClientRect();
    }
    const menuRect = menu.getBoundingClientRect();
    const width = menuRect.width || menu.offsetWidth || 200;
    const height = menuRect.height || menu.offsetHeight || 196;
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const viewW = (typeof window !== 'undefined' && window.innerWidth) || 0;
    const viewH = (vv && vv.height) || (typeof window !== 'undefined' && window.innerHeight) || 0;
    const safe = readCardMenuSafeArea(viewH);
    const pos = computeCardMenuPosition({
      btnRect, menuWidth: width, menuHeight: height, viewW, viewH,
      topSafe: safe.topSafe, bottomSafe: safe.bottomSafe, sideMargin: CARD_MENU_SIDE_MARGIN
    });
    if (menu.style) {
      menu.style.top = pos.top + 'px';
      menu.style.left = pos.left + 'px';
      if (pos.maxHeight) {
        menu.style.maxHeight = pos.maxHeight + 'px';
        menu.style.overflowY = 'auto';
      }
    }
    if (menu.classList) menu.classList.toggle('open-up', pos.openUp);
  }

  function getVisibleFocusableElements(root, anchorBtn) {
    if (!root || typeof root.querySelectorAll !== 'function') return [];
    const selector = [
      'a[href]',
      'button:not([disabled])',
      'textarea:not([disabled])',
      'input:not([disabled]):not([type="hidden"])',
      'select:not([disabled])',
      '[tabindex]:not([tabindex="-1"])'
    ].join(', ');
    return Array.from(root.querySelectorAll(selector)).filter((el) => {
      if (!el || el.disabled) return false;
      if (typeof el.getAttribute === 'function' && el.getAttribute('aria-hidden') === 'true') return false;
      if (typeof el.tabIndex === 'number' && el.tabIndex < 0) return false;
      if (typeof el.closest === 'function' && el.closest('.card-actions-menu')) return false;
      const hasClientRects = typeof el.getClientRects === 'function';
      if (hasClientRects && el.getClientRects().length === 0) return false;
      let node = el;
      while (node && node !== document.body && node !== document.documentElement) {
        if (node.hidden || (typeof node.hasAttribute === 'function' && (node.hasAttribute('hidden') || node.hasAttribute('inert')))) {
          return false;
        }
        if (node.inert === true) return false;
        if (typeof node.getAttribute === 'function' && node.getAttribute('aria-hidden') === 'true') {
          return false;
        }
        if (node.classList && node.classList.contains('section') && !node.classList.contains('active')) {
          return false;
        }
        const allowFakeMainContent = !hasClientRects && node.id === 'main-content' && anchorBtn && typeof node.contains === 'function' && node.contains(anchorBtn);
        if (!allowFakeMainContent) {
          if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
            const style = window.getComputedStyle(node);
            if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
          } else if (node.style && (node.style.display === 'none' || node.style.visibility === 'hidden')) {
            return false;
          }
        }
        node = node.parentElement;
      }
      return true;
    });
  }

  function openCardMenu(btn) {
    if (!btn || typeof document === 'undefined') return;
    const actions = typeof btn.closest === 'function' ? btn.closest('.braindump-card-actions') : null;
    const menu = actions && typeof actions.querySelector === 'function' ? actions.querySelector('.card-actions-menu') : null;
    if (!menu) return;
    if (btn.getAttribute && btn.getAttribute('aria-expanded') === 'true') {
      closeCardMenu();
      return;
    }
    closeCardMenuDOM();
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    positionCardMenu(menu, btn);
    if (typeof window !== 'undefined' && window.App && typeof window.App.openLayer === 'function') {
      window.App.openLayer(CARD_MENU_LAYER, closeCardMenuDOM);
    }
    const items = typeof menu.querySelectorAll === 'function' ? menu.querySelectorAll('[role="menuitem"]') : [];
    const first = items && items[0];
    if (first && typeof first.focus === 'function') {
      setTimeout(() => {
        if (!menu.hidden) first.focus();
      }, 0);
    }

    cardMenuScrollClose = (e) => {
      const target = e && e.target;
      if (target && typeof menu.contains === 'function' && target !== document && menu.contains(target)) return;
      closeCardMenu({ restoreFocus: false });
    };
    document.addEventListener('scroll', cardMenuScrollClose, true);
    const vvp = typeof window !== 'undefined' ? window.visualViewport : null;
    if (vvp && typeof vvp.addEventListener === 'function') {
      cardMenuViewportClose = () => closeCardMenu({ restoreFocus: false });
      vvp.addEventListener('scroll', cardMenuViewportClose);
      vvp.addEventListener('resize', cardMenuViewportClose);
    }

    if (cardMenuDocClick) document.removeEventListener('click', cardMenuDocClick);
    cardMenuDocClick = (e) => {
      const target = e && e.target;
      if (!target) return;
      if (typeof menu.contains === 'function' && menu.contains(target)) return;
      if (typeof btn.contains === 'function' && btn.contains(target)) return;
      closeCardMenu();
    };
    setTimeout(() => {
      if (menu.hidden || typeof document === 'undefined') return;
      document.addEventListener('click', cardMenuDocClick);
    }, 0);

    if (cardMenuDocKey) document.removeEventListener('keydown', cardMenuDocKey, true);
    cardMenuDocKey = (e) => {
      if (!e || menu.hidden) return;
      const list = Array.from(menu.querySelectorAll('[role="menuitem"]'));
      if (!list.length) return;
      const active = document.activeElement;
      const inMenu = (typeof menu.contains === 'function' && menu.contains(active)) || active === btn;
      if (!inMenu && e.key !== 'Escape' && e.key !== 'Tab') return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
        if (e.preventDefault) e.preventDefault();
        const idx = list.indexOf(active);
        let next = 0;
        if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = list.length - 1;
        else if (e.key === 'ArrowDown') next = idx < 0 ? 0 : (idx + 1) % list.length;
        else next = idx < 0 ? list.length - 1 : (idx - 1 + list.length) % list.length;
        if (list[next] && typeof list[next].focus === 'function') list[next].focus();
        return;
      }
      if (e.key === 'Escape') {
        if (e.defaultPrevented) return;
        if (e.preventDefault) e.preventDefault();
        if (e.stopPropagation) e.stopPropagation();
        closeCardMenu();
        return;
      }
      if (e.key === 'Tab') {
        const focusables = getVisibleFocusableElements(document, btn);
        const btnIdx = focusables.indexOf(btn);
        const target = btnIdx !== -1
          ? (e.shiftKey ? focusables[btnIdx - 1] : focusables[btnIdx + 1])
          : null;
        if (e.preventDefault) e.preventDefault();
        closeCardMenu({ restoreFocus: false });
        if (target && typeof target.focus === 'function') {
          target.focus();
        } else {
          const currentActive = typeof document !== 'undefined' ? document.activeElement : null;
          if (currentActive && currentActive !== document.body && typeof currentActive.blur === 'function') {
            currentActive.blur();
          } else if (active && active !== document.body && typeof active.blur === 'function') {
            active.blur();
          }
        }
      }
    };
    document.addEventListener('keydown', cardMenuDocKey, true);
  }

  function handoffCardMenuToModal(modalId) {
    const hasMenuLayer = typeof window !== 'undefined' && window.App && typeof window.App.hasLayer === 'function' && window.App.hasLayer(CARD_MENU_LAYER);
    if (hasMenuLayer && typeof window.App.replaceLayer === 'function') {
      window.App.replaceLayer(CARD_MENU_LAYER, modalId, function() {
        if (modalId === 'modal-view-braindump') {
          try {
            if (typeof window !== 'undefined' && window.BrainDump && typeof window.BrainDump.onModalClosed === 'function') {
              window.BrainDump.onModalClosed();
            } else {
              onModalClosed();
            }
          } catch (e) {}
        }
        const modal = typeof document !== 'undefined' ? document.getElementById(modalId) : null;
        if (!modal) return;
        if (modal.classList) modal.classList.remove('active');
        if (modal.setAttribute) modal.setAttribute('aria-hidden', 'true');
      });
      return;
    }
    closeCardMenu({ consumeOnly: true });
  }

  function applyModalColor(modal, color) {
    if (!modal) return;
    const resolved = color || getDefaultNoteColor();
    if (modal.dataset) modal.dataset.color = resolved;

    const dot = typeof document !== 'undefined' ? document.getElementById('view-braindump-color-dot') : null;
    if (dot && dot.style) {
      dot.style.backgroundColor = resolved;
    }

    const picker = typeof document !== 'undefined' ? document.getElementById('note-color-picker') : null;
    if (picker && typeof picker.querySelectorAll === 'function') {
      picker.querySelectorAll('.color-dot').forEach((btn) => {
        const btnColor = btn.dataset ? btn.dataset.color : '';
        const isSelected = Boolean(btnColor && btnColor.toUpperCase() === resolved.toUpperCase());
        if (typeof btn.setAttribute === 'function') {
          btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
        }
        if (btn.classList) {
          btn.classList.toggle('selected', isSelected);
        }
      });
    }

    const modalContent = typeof modal.querySelector === 'function' ? modal.querySelector('.modal-content') : null;
    if (modalContent && modalContent.style) {
      const isDark = typeof document !== 'undefined' && (
        (document.body && document.body.dataset && document.body.dataset.theme === 'dark') ||
        (document.documentElement && document.documentElement.dataset && document.documentElement.dataset.theme === 'dark')
      );
      const isMobile = typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth <= 768;
      modalContent.style.borderLeft = 'none';
      if (isDark || isMobile) {
        modalContent.style.backgroundColor = 'var(--bg-secondary)';
        modalContent.style.color = 'var(--text-primary)';
      } else {
        modalContent.style.backgroundColor = resolved;
        modalContent.style.color = '#1a1a1a';
      }
    }
  }

  function updateConvertTypeButton(isChecklist) {
    if (typeof document === 'undefined') return;
    const convertBtn = document.getElementById('modal-convert-type-btn');
    const convertLabel = document.getElementById('modal-convert-type-label');
    if (!convertBtn || !convertLabel) return;

    const i18nKey = isChecklist ? 'braindump.convert_to_note' : 'braindump.convert_to_checklist';
    const labelText = t(i18nKey);
    const iconName = isChecklist ? 'file-text' : 'check-square';

    convertLabel.textContent = labelText;
    if (typeof convertLabel.setAttribute === 'function') {
      convertLabel.setAttribute('data-i18n', i18nKey);
    }
    if (typeof convertBtn.setAttribute === 'function') {
      convertBtn.setAttribute('title', labelText);
    }

    if (typeof convertBtn.querySelector === 'function') {
      const existingIcon = convertBtn.querySelector('i, svg');
      if (existingIcon) {
        if (existingIcon.tagName && existingIcon.tagName.toLowerCase() === 'svg' && typeof document.createElement === 'function' && existingIcon.parentNode) {
          const freshIcon = document.createElement('i');
          freshIcon.setAttribute('data-lucide', iconName);
          existingIcon.parentNode.replaceChild(freshIcon, existingIcon);
        } else if (typeof existingIcon.setAttribute === 'function') {
          existingIcon.setAttribute('data-lucide', iconName);
        }
      }
    }

    if (typeof window !== 'undefined' && window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons({ root: convertBtn });
    }
  }

  function getModalNotePlainText(modal) {
    if (!modal) return '';
    if (typeof window !== 'undefined' && window.modalQuillInstance) {
      if (typeof window.modalQuillInstance.getText === 'function') {
        return String(window.modalQuillInstance.getText() || '').trim();
      }
      if (window.modalQuillInstance.root) {
        return String(window.modalQuillInstance.root.innerText || window.modalQuillInstance.root.textContent || '').trim();
      }
    }
    const editor = typeof modal.querySelector === 'function' ? modal.querySelector('#view-braindump-editor') : null;
    if (editor) {
      return String(editor.innerText || editor.textContent || '').trim();
    }
    return '';
  }

  function getModalNoteHtml(modal) {
    if (!modal) return '';
    if (typeof window !== 'undefined' && window.modalQuillInstance && window.modalQuillInstance.root) {
      return window.modalQuillInstance.root.innerHTML || '';
    }
    const editor = typeof modal.querySelector === 'function' ? modal.querySelector('#view-braindump-editor') : null;
    if (editor) {
      return editor.innerHTML || '';
    }
    return '';
  }

  function getModalChecklistItems(modal, id, isNew, currentItem) {
    let items = isNew
      ? modalNewChecklistItems.map(it => ({ ...it }))
      : (currentItem && Array.isArray(currentItem.items) ? currentItem.items.map(it => ({ ...it })) : []);
    if (!isNew && items.length === 0 && currentItem && currentItem.text && /\[([ xX])\]/.test(currentItem.text)) {
      items = plainTextToItems(currentItem.text);
    }
    const itemInputs = (modal && typeof modal.querySelectorAll === 'function')
      ? modal.querySelectorAll('.checklist-item-input')
      : [];
    if (itemInputs && itemInputs.length > 0) {
      itemInputs.forEach((input) => {
        const itemId = input.dataset ? input.dataset.itemId : null;
        const target = items.find(it => it.id === itemId);
        if (target) {
          target.text = (input.value || '').trim().slice(0, 500);
        }
      });
    }
    return items;
  }

  function asNodeList(nodes) {
    if (!nodes) return [];
    if (typeof nodes.length === 'number') {
      const list = [];
      for (let i = 0; i < nodes.length; i++) list.push(nodes[i]);
      return list;
    }
    return [];
  }

  function cancelChecklistWriteTimer() {
    if (checklistWriteTimer) {
      clearTimeout(checklistWriteTimer);
      checklistWriteTimer = null;
    }
  }

  function checklistTextsFromDom(modal) {
    const map = new Map();
    if (!modal || typeof modal.querySelectorAll !== 'function') return map;
    asNodeList(modal.querySelectorAll('.checklist-item-input')).forEach((input) => {
      const itemId = input.dataset ? input.dataset.itemId : null;
      if (!itemId) return;
      map.set(itemId, String(input.value || '').slice(0, 500));
    });
    return map;
  }

  function modalChecklistState(modal) {
    const id = modal && modal.dataset ? (modal.dataset.id || '') : '';
    const isNew = !modal || !modal.dataset || modal.dataset.isNew === 'true' || !id;
    const currentItem = (!isNew && window.MJStorage && typeof window.MJStorage.getItem === 'function')
      ? window.MJStorage.getItem('mj_braindump', id)
      : null;
    const items = getModalChecklistItems(modal, id, isNew, currentItem).map((it) => ({
      id: it.id,
      text: it.text || '',
      completed: !!it.completed
    }));
    return { id: id, isNew: isNew, currentItem: currentItem, items: items };
  }

  function refreshOpenChecklistSurfaces() {
    if (typeof document === 'undefined') return;
    const notes = document.getElementById('section-braindump');
    if (notes && notes.classList && notes.classList.contains('active')) render();
    const dash = document.getElementById('section-dashboard');
    if (dash && dash.classList && dash.classList.contains('active') && window.Dashboard && typeof window.Dashboard.render === 'function') {
      window.Dashboard.render();
    }
  }

  function moveChecklistItemStep(modal, itemId, delta, focusWhich) {
    const state = modalChecklistState(modal);
    const idx = state.items.findIndex((it) => it.id === itemId);
    if (idx < 0) return;
    const completed = !!state.items[idx].completed;
    const target = idx + delta;
    const canMove = target >= 0 && target < state.items.length && !!state.items[target].completed === completed;
    if (canMove) {
      const next = state.items.map((it) => ({ ...it }));
      const swap = next[target];
      next[target] = next[idx];
      next[idx] = swap;
      if (modal.dataset) modal.dataset.dirty = 'true';
      commitModalChecklist(modal, next, { immediate: true });
    }
    renderModalChecklist(state.isNew ? '' : state.id, { itemId: itemId, which: focusWhich === 'handle' ? 'handle' : 'input' });
  }

  function insertChecklistLines(modal, itemId, lines) {
    const state = modalChecklistState(modal);
    const idx = state.items.findIndex((it) => it.id === itemId);
    if (idx < 0) return;
    const next = state.items.map((it) => ({ ...it }));
    next[idx].text = lines[0];
    const room = 200 - next.length;
    const extras = lines.slice(1);
    const accepted = extras.slice(0, Math.max(0, room));
    if (extras.length > accepted.length && window.App && window.App.showToast) {
      window.App.showToast(t('braindump.max_items_reached'), 'warning');
    }
    const created = accepted.map((text) => ({
      id: generateItemId(),
      text: text,
      completed: !!next[idx].completed
    }));
    if (modal && typeof modal.querySelectorAll === 'function') {
      asNodeList(modal.querySelectorAll('.checklist-item-input')).forEach((input) => {
        if (input.dataset && input.dataset.itemId === itemId) input.value = lines[0];
      });
    }
    next.splice(idx + 1, 0, ...created);
    if (modal.dataset) modal.dataset.dirty = 'true';
    commitModalChecklist(modal, next, { immediate: true });
    const focusId = created.length ? created[created.length - 1].id : itemId;
    renderModalChecklist(state.isNew ? '' : state.id, { itemId: focusId, which: 'input', caret: 0 });
  }

  function shareOpenNote() {
    const modal = typeof document !== 'undefined' ? document.getElementById('modal-view-braindump') : null;
    if (!modal || !window.Share || typeof window.Share.openCardModal !== 'function') return;
    const state = modalChecklistState(modal);
    const titleEl = typeof modal.querySelector === 'function' ? modal.querySelector('#view-braindump-title') : null;
    const title = titleEl ? String(titleEl.value || '').trim() : ((state.currentItem && state.currentItem.title) || '');
    const dateEl = typeof document !== 'undefined' ? document.getElementById('view-braindump-date') : null;
    const date = dateEl ? dateEl.textContent : '';
    const isChecklist = (modal.dataset && modal.dataset.type === 'checklist') || (state.currentItem && state.currentItem.type === 'checklist');
    if (isChecklist) {
      const nonempty = state.items.some((it) => it.text && it.text.trim());
      if (!nonempty && !title) {
        if (window.App && window.App.showToast) window.App.showToast(t('braindump.note_empty', 'Note cannot be empty'), 'error');
        return;
      }
      window.Share.openCardModal({
        title: title,
        text: itemsToPlainText(state.items),
        date: date,
        theme: 'yellow',
        items: state.items.map((it) => ({ text: it.text || '', completed: !!it.completed }))
      });
      return;
    }
    const text = getModalNoteHtml(modal);
    window.Share.openCardModal({
      title: title || ((state.currentItem && state.currentItem.title) || ''),
      text: text,
      date: date,
      theme: 'yellow'
    });
  }

  function syncNoteHeaderActions(modal, item, isNew) {
    if (typeof document === 'undefined') return;
    const pinBtn = document.getElementById('modal-pin-braindump');
    const archiveBtn = document.getElementById('modal-archive-braindump');
    [pinBtn, archiveBtn].forEach((btn) => {
      if (!btn) return;
      if ('hidden' in btn) btn.hidden = !!isNew;
      if (btn.style) btn.style.display = isNew ? 'none' : '';
    });
    if (isNew || !item) return;
    if (pinBtn && typeof pinBtn.setAttribute === 'function') {
      const label = t(item.pinned ? 'braindump.unpin' : 'braindump.pin', item.pinned ? 'Unpin' : 'Pin');
      pinBtn.setAttribute('aria-label', label);
      pinBtn.setAttribute('title', label);
      pinBtn.setAttribute('aria-pressed', item.pinned ? 'true' : 'false');
    }
    if (archiveBtn && typeof archiveBtn.setAttribute === 'function') {
      const label = t(item.archived ? 'braindump.unarchive' : 'braindump.archive', item.archived ? 'Unarchive' : 'Archive');
      archiveBtn.setAttribute('aria-label', label);
      archiveBtn.setAttribute('title', label);
      archiveBtn.setAttribute('aria-pressed', item.archived ? 'true' : 'false');
    }
  }

  function toggleModalPinnedOrArchived(field) {
    const modal = typeof document !== 'undefined' ? document.getElementById('modal-view-braindump') : null;
    if (!modal || !modal.dataset || !window.MJStorage) return;
    const id = modal.dataset.id;
    const isNew = modal.dataset.isNew === 'true' || !id;
    if (isNew) return;
    const item = window.MJStorage.getItem('mj_braindump', id);
    if (!item) return;
    const next = !item[field];
    const patch = {};
    patch[field] = next;
    if (!writeEditorFields(id, patch, true)) return;
    syncNoteHeaderActions(modal, Object.assign({}, item, patch), false);
    refreshOpenChecklistSurfaces();
  }

  function commitModalChecklist(modal, items, options) {
    const immediate = !!(options && options.immediate);
    cancelChecklistWriteTimer();
    if (!modal) return [];
    const id = modal.dataset ? (modal.dataset.id || '') : '';
    const isNew = !modal.dataset || modal.dataset.isNew === 'true' || !id;
    const currentItem = (!isNew && window.MJStorage && typeof window.MJStorage.getItem === 'function')
      ? window.MJStorage.getItem('mj_braindump', id)
      : null;
    const source = Array.isArray(items)
      ? items
      : getModalChecklistItems(modal, id, isNew, currentItem);
    const texts = checklistTextsFromDom(modal);
    const next = source.map((it) => {
      const copy = { id: it.id, text: it.text || '', completed: !!it.completed };
      if (texts.has(it.id)) copy.text = texts.get(it.id).trim().slice(0, 500);
      else copy.text = String(copy.text || '').trim().slice(0, 500);
      return copy;
    });
    if (isNew) {
      modalNewChecklistItems = next.map((it) => ({ ...it }));
      return next;
    }
    const write = () => {
      if (!window.MJStorage || typeof window.MJStorage.updateItem !== 'function') return;
      writeEditorFields(id, {
        items: next.map((it) => ({ id: it.id, text: it.text || '', completed: !!it.completed })),
        text: itemsToPlainText(next)
      });
    };
    if (immediate) write();
    else {
      checklistWriteTimer = setTimeout(() => {
        checklistWriteTimer = null;
        write();
      }, 400);
    }
    return next;
  }

  function resizeChecklistInput(el) {
    if (!el || !el.style) return;
    el.style.height = 'auto';
    const next = el.scrollHeight;
    if (typeof next === 'number' && next > 0) el.style.height = next + 'px';
  }

  function resizeChecklistInputs(root) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    asNodeList(root.querySelectorAll('.checklist-item-input')).forEach(resizeChecklistInput);
  }

  function bindChecklistAutoresize(container) {
    if (!container) return;
    resizeChecklistInputs(container);
    if (container._mjChecklistResize) return;
    container._mjChecklistResize = true;
    if (typeof ResizeObserver === 'function') {
      try {
        const observer = new ResizeObserver(() => resizeChecklistInputs(container));
        observer.observe(container);
      } catch (err) {}
    }
  }

  function prefersReducedChecklistMotion() {
    try {
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      if (root && typeof root.getAttribute === 'function' && root.getAttribute('data-reduced-motion') === 'true') return true;
      if (typeof document !== 'undefined' && document.body && document.body.dataset && document.body.dataset.reducedMotion === 'true') return true;
    } catch (err) {}
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      try {
        const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (mq && mq.matches) return true;
      } catch (err) {}
    }
    return false;
  }

  function createChecklistDrag(listEl, options) {
    const onDrop = options && options.onDrop;
    let session = null;

    function rows() {
      if (!listEl || typeof listEl.querySelectorAll !== 'function') return [];
      return asNodeList(listEl.querySelectorAll('.braindump-checklist-item'));
    }

    function rowId(row) {
      return row && row.dataset ? row.dataset.itemId : '';
    }

    function rowCompleted(row) {
      return !!(row && row.classList && row.classList.contains('is-completed'));
    }

    function groupRows(completed) {
      return rows().filter((row) => rowCompleted(row) === completed);
    }

    function rowHeight(row) {
      if (row && typeof row.getBoundingClientRect === 'function') {
        const rect = row.getBoundingClientRect();
        if (rect && typeof rect.height === 'number' && rect.height > 0) return rect.height;
      }
      return 48;
    }

    function clearMotion(row) {
      if (!row || !row.style) return;
      row.style.transform = '';
      row.style.transition = '';
      row.style.zIndex = '';
      row.style.boxShadow = '';
      if (row.classList) row.classList.remove('is-dragging');
    }

    function autoScroll(clientY) {
      const scroller = typeof document !== 'undefined' && typeof document.querySelector === 'function'
        ? document.querySelector('#modal-view-braindump .modal-body')
        : null;
      if (!scroller || typeof scroller.getBoundingClientRect !== 'function' || typeof scroller.scrollTop !== 'number') return;
      const rect = scroller.getBoundingClientRect();
      if (!rect || typeof rect.top !== 'number') return;
      if (clientY < rect.top + 48) scroller.scrollTop -= 12;
      else if (clientY > rect.bottom - 48) scroller.scrollTop += 12;
    }

    function applyShift(active) {
      const completed = rowCompleted(active.row);
      const group = groupRows(completed);
      const height = active.height || 48;
      const dy = active.lastY - active.originY;
      let shift = 0;
      if (dy > 0) {
        let traveled = 0;
        for (let i = active.fromIndex + 1; i < group.length; i++) {
          const rowH = rowHeight(group[i]) || height;
          traveled += rowH;
          if (dy >= traveled - rowH / 2) shift = i - active.fromIndex;
          else break;
        }
      } else if (dy < 0) {
        let traveled = 0;
        for (let i = active.fromIndex - 1; i >= 0; i--) {
          const rowH = rowHeight(group[i]) || height;
          traveled += rowH;
          if (-dy >= traveled - rowH / 2) shift = i - active.fromIndex;
          else break;
        }
      }
      active.shift = shift;
      const reduced = prefersReducedChecklistMotion();
      group.forEach((row, index) => {
        if (row === active.row) {
          if (row.style) {
            row.style.transition = 'none';
            row.style.transform = 'translateY(' + (active.lastY - active.originY) + 'px) scale(1.02)';
          }
          return;
        }
        let offset = 0;
        if (shift > 0 && index > active.fromIndex && index <= active.fromIndex + shift) offset = -height;
        if (shift < 0 && index < active.fromIndex && index >= active.fromIndex + shift) offset = height;
        if (row.style) {
          row.style.transition = reduced ? 'none' : 'transform 150ms ease';
          row.style.transform = offset ? 'translateY(' + offset + 'px)' : '';
        }
      });
    }

    function begin(active, clientY) {
      if (!active || active.active || active.aborted) return;
      active.active = true;
      active.originY = clientY;
      active.lastY = clientY;
      active.height = rowHeight(active.row);
      if (active.row.classList) active.row.classList.add('is-dragging');
      if (active.row.style) {
        active.row.style.zIndex = '5';
        active.row.style.boxShadow = '0 8px 20px rgba(0,0,0,0.16)';
        active.row.style.transform = 'translateY(0) scale(1.02)';
        active.row.style.transition = 'none';
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate(10); } catch (err) {}
      }
    }

    function endSession(commit) {
      const active = session;
      session = null;
      if (!active) return;
      if (active.timer) clearTimeout(active.timer);
      const doc = typeof document !== 'undefined' ? document : null;
      if (doc && typeof doc.removeEventListener === 'function') {
        if (active.onMove) doc.removeEventListener('pointermove', active.onMove);
        if (active.onUp) doc.removeEventListener('pointerup', active.onUp);
        if (active.onCancel) doc.removeEventListener('pointercancel', active.onCancel);
        if (active.onKey) doc.removeEventListener('keydown', active.onKey);
      }
      const completed = rowCompleted(active.row);
      const group = groupRows(completed);
      rows().forEach(clearMotion);
      if (!commit || !active.active || !active.shift) return;
      const ids = group.map(rowId);
      const from = active.fromIndex;
      const to = from + active.shift;
      if (to === from || to < 0 || to >= ids.length) return;
      const moved = ids.splice(from, 1)[0];
      ids.splice(to, 0, moved);
      const other = groupRows(!completed).map(rowId);
      const full = completed ? other.concat(ids) : ids.concat(other);
      if (typeof onDrop === 'function') onDrop(full);
    }

    function onPointerDown(e) {
      const target = e && e.target;
      const handle = target && typeof target.closest === 'function' ? target.closest('.checklist-drag-handle') : null;
      if (!handle) return;
      const row = typeof handle.closest === 'function' ? handle.closest('.braindump-checklist-item') : null;
      if (!row) return;
      if (session) endSession(false);
      const type = e.pointerType || 'mouse';
      const group = groupRows(rowCompleted(row));
      const active = {
        pointerId: e.pointerId,
        type: type,
        row: row,
        handle: handle,
        startX: e.clientX || 0,
        startY: e.clientY || 0,
        lastY: e.clientY || 0,
        originY: e.clientY || 0,
        fromIndex: group.indexOf(row),
        shift: 0,
        active: false,
        aborted: false,
        timer: null
      };
      session = active;
      if (handle.setPointerCapture && e.pointerId != null) {
        try { handle.setPointerCapture(e.pointerId); } catch (err) {}
      }
      const doc = typeof document !== 'undefined' ? document : null;
      active.onMove = onPointerMove;
      active.onUp = onPointerUp;
      active.onCancel = onPointerCancel;
      active.onKey = onKeyDown;
      if (doc && typeof doc.addEventListener === 'function') {
        doc.addEventListener('pointermove', onPointerMove);
        doc.addEventListener('pointerup', onPointerUp);
        doc.addEventListener('pointercancel', onPointerCancel);
        doc.addEventListener('keydown', onKeyDown);
      }
      if (type === 'touch' || type === 'pen') {
        active.timer = setTimeout(() => {
          if (session === active && !active.aborted) begin(active, active.startY);
        }, 180);
      }
    }

    function samePointer(e) {
      if (!session || !e) return false;
      if (session.pointerId == null || e.pointerId == null) return true;
      return session.pointerId === e.pointerId;
    }

    function onPointerMove(e) {
      if (!samePointer(e)) return;
      const x = e.clientX || 0;
      const y = e.clientY || 0;
      const dist = Math.hypot(x - session.startX, y - session.startY);
      if (!session.active) {
        if (session.type === 'mouse') {
          if (dist < 4) return;
          begin(session, y);
        } else {
          if (dist > 8) {
            session.aborted = true;
            if (session.timer) clearTimeout(session.timer);
          }
          return;
        }
      }
      session.lastY = y;
      applyShift(session);
      autoScroll(y);
    }

    function onPointerUp(e) {
      if (!samePointer(e)) return;
      endSession(true);
    }

    function onPointerCancel(e) {
      if (!samePointer(e)) return;
      endSession(false);
    }

    function onKeyDown(e) {
      if (!session || !e || e.key !== 'Escape') return;
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      endSession(false);
    }

    if (listEl && typeof listEl.addEventListener === 'function' && !listEl._mjChecklistDrag) {
      listEl._mjChecklistDrag = true;
      listEl.addEventListener('pointerdown', onPointerDown);
    }
    return { cancel() { endSession(false); } };
  }

  function checklistRowHtml(it) {
    const safeId = window.escapeHTML(it.id);
    const safeText = window.escapeHTML(it.text || '');
    const dragLabel = window.escapeHTML(t('braindump.drag_to_reorder', 'Drag to reorder'));
    const deleteLabel = window.escapeHTML(t('braindump.delete_item', 'Delete item'));
    const placeholder = window.escapeHTML(t('braindump.item_placeholder', 'List item'));
    const checkLabel = window.escapeHTML((it.completed ? t('braindump.mark_incomplete', 'Mark incomplete') : t('braindump.mark_complete', 'Mark complete')) + ': ' + (it.text || ''));
    return `
      <div class="braindump-checklist-item ${it.completed ? 'is-completed' : ''}" data-item-id="${safeId}">
        <button type="button" class="checklist-drag-handle" data-item-id="${safeId}" aria-label="${dragLabel}"><i data-lucide="grip-vertical" aria-hidden="true"></i></button>
        <input type="checkbox" class="checklist-item-check" data-item-id="${safeId}" ${it.completed ? 'checked' : ''} aria-label="${checkLabel}">
        <textarea rows="1" class="input checklist-item-input" data-item-id="${safeId}" placeholder="${placeholder}" dir="auto" maxlength="500" aria-label="${placeholder}">${safeText}</textarea>
        <button type="button" class="btn-icon delete-item-btn" data-item-id="${safeId}" aria-label="${deleteLabel}" title="${deleteLabel}"><i data-lucide="x" aria-hidden="true"></i></button>
      </div>
    `;
  }

  function focusChecklistControl(container, focus) {
    if (!focus || !container || typeof container.querySelector !== 'function') return;
    let el = null;
    if (focus.which === 'ticked-toggle') {
      el = container.querySelector('.checklist-ticked-toggle');
    } else if (focus.itemId && typeof container.querySelectorAll === 'function') {
      const sel = focus.which === 'handle' ? '.checklist-drag-handle' : '.checklist-item-input';
      el = asNodeList(container.querySelectorAll(sel)).find((node) => node.dataset && node.dataset.itemId === focus.itemId) || null;
    }
    if (!el || typeof el.focus !== 'function') return;
    try { el.focus({ preventScroll: true }); } catch (err) { try { el.focus(); } catch (e2) {} }
    if (focus.which !== 'handle' && typeof focus.caret === 'number' && typeof el.setSelectionRange === 'function') {
      try { el.setSelectionRange(focus.caret, focus.caret); } catch (err) {}
    }
  }

  function renderModalChecklist(id, focus) {
    const modal = typeof document !== 'undefined' ? document.getElementById('modal-view-braindump') : null;
    const isNew = modal && (modal.dataset.isNew === 'true' || !id);
    let items = [];

    if (isNew) {
      items = modalNewChecklistItems;
    } else {
      let item = window.MJStorage.getItem('mj_braindump', id);
      if (!item) return;
      items = Array.isArray(item.items) ? item.items : [];
      if (item.type === 'checklist' && items.length === 0 && item.text && /\[([ xX])\]/.test(item.text)) {
        const rebuilt = plainTextToItems(item.text);
        if (rebuilt.length > 0) {
          window.MJStorage.updateItem('mj_braindump', id, { items: rebuilt });
          items = rebuilt;
        }
      }
    }

    const chkContainer = typeof document !== 'undefined' ? document.getElementById('view-braindump-checklist-container') : null;
    if (!chkContainer) return;

    const unticked = items.filter((it) => !it.completed);
    const ticked = items.filter((it) => it.completed);
    const addLabel = window.escapeHTML(t('braindump.list_item', 'List item'));
    const headerLabel = window.escapeHTML(t('braindump.ticked_items_header', '{count} ticked items', { count: ticked.length }));
    let html = '<div class="braindump-checklist-items-list">';
    unticked.forEach((it) => { html += checklistRowHtml(it); });
    html += `
      <button type="button" id="modal-add-checklist-item" class="checklist-add-item">
        <i data-lucide="plus" aria-hidden="true"></i>
        <span>${addLabel}</span>
      </button>
    `;
    if (ticked.length) {
      html += `
        <button type="button" class="checklist-ticked-toggle" aria-expanded="${tickedSectionCollapsed ? 'false' : 'true'}">
          <i data-lucide="chevron-down" class="checklist-ticked-chevron" aria-hidden="true"></i>
          <span>${headerLabel}</span>
        </button>
      `;
      if (!tickedSectionCollapsed) {
        ticked.forEach((it) => { html += checklistRowHtml(it); });
      }
    }
    html += '</div>';
    chkContainer.innerHTML = html;
    if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons({ root: chkContainer });
    bindChecklistAutoresize(chkContainer);
    const listEl = typeof chkContainer.querySelector === 'function' ? chkContainer.querySelector('.braindump-checklist-items-list') : null;
    if (listEl && modal) {
      createChecklistDrag(listEl, {
        onDrop(orderedIds) {
          const current = getModalChecklistItems(modal, modal.dataset ? modal.dataset.id : '', modal.dataset && (modal.dataset.isNew === 'true' || !modal.dataset.id), window.MJStorage && modal.dataset && modal.dataset.id ? window.MJStorage.getItem('mj_braindump', modal.dataset.id) : null);
          const byId = new Map(current.map((it) => [it.id, it]));
          const next = [];
          orderedIds.forEach((itemId) => {
            if (byId.has(itemId)) next.push(byId.get(itemId));
          });
          current.forEach((it) => {
            if (!next.some((row) => row.id === it.id)) next.push(it);
          });
          if (modal.dataset) modal.dataset.dirty = 'true';
          commitModalChecklist(modal, next, { immediate: true });
          const noteId = modal.dataset && modal.dataset.isNew === 'true' ? '' : (modal.dataset ? modal.dataset.id : '');
          renderModalChecklist(noteId);
          refreshOpenChecklistSurfaces();
        }
      });
    }
    focusChecklistControl(chkContainer, focus);
  }

  function saveModalChecklist(id, title, folder, color, options = {}) {
    const silent = options && options.silent === true;
    const modal = typeof document !== 'undefined' ? document.getElementById('modal-view-braindump') : null;
    const isNew = modal && (modal.dataset.isNew === 'true' || !id);
    let item = id ? window.MJStorage.getItem('mj_braindump', id) : null;
    if (!item && !isNew) return false;

    const items = getModalChecklistItems(modal, id, isNew, item);
    const validItems = items.filter(it => it.text && it.text.trim().length > 0);
    if (validItems.length === 0 && !title) {
      if (!silent && window.App && window.App.showToast) {
        window.App.showToast(t('braindump.note_empty', 'Note cannot be empty'), 'error');
      }
      return false;
    }

    const noteColor = color || (modal && modal.dataset && modal.dataset.color) || (item && item.color) || getDefaultNoteColor();
    const text = itemsToPlainText(validItems);
    if (isNew) {
      const created = window.MJStorage.addItem('mj_braindump', {
        title: title || '',
        folder: folder || '',
        type: 'checklist',
        items: validItems,
        text: text,
        color: noteColor,
        pinned: false,
        archived: false,
        tags: []
      });
      if (created && created.id) {
        lastAddedNoteId = created.id;
        switchFromBinToAll();
        if (modal && modal.dataset) {
          modal.dataset.id = created.id;
          modal.dataset.isNew = 'false';
        }
      }
    } else {
      window.MJStorage.updateItem('mj_braindump', id, {
        title: title || '',
        folder: folder || '',
        type: 'checklist',
        items: validItems,
        text: text,
        color: noteColor
      });
    }
    if (modal && modal.dataset) {
      modal.dataset.dirty = '';
    }
    return true;
  }

  function saveCurrentModal(options = {}) {
    const silent = options && options.silent === true;
    const modal = typeof document !== 'undefined' ? document.getElementById('modal-view-braindump') : null;
    if (!modal) return false;

    const id = modal.dataset ? modal.dataset.id : '';
    const isNew = !modal.dataset || modal.dataset.isNew === 'true' || !id;
    const currentItem = (!isNew && id && window.MJStorage) ? window.MJStorage.getItem('mj_braindump', id) : null;
    const isChecklist = (modal.dataset && modal.dataset.type === 'checklist') || (currentItem && currentItem.type === 'checklist');

    const titleEl = typeof modal.querySelector === 'function' ? modal.querySelector('#view-braindump-title') : null;
    const title = titleEl ? String(titleEl.value || '').trim() : '';
    const folderEl = typeof modal.querySelector === 'function' ? modal.querySelector('#view-braindump-folder') : null;
    const folder = folderEl ? (folderEl.value || '') : '';
    const color = (modal.dataset && modal.dataset.color) || (currentItem && currentItem.color) || getDefaultNoteColor();

    if (isChecklist) {
      const saved = saveModalChecklist(id, title, folder, color, { silent });
      if (saved) {
        if (modal.dataset) modal.dataset.dirty = '';
        const savedId = modal.dataset ? modal.dataset.id : '';
        const savedItem = (savedId && window.MJStorage && typeof window.MJStorage.getItem === 'function')
          ? window.MJStorage.getItem('mj_braindump', savedId)
          : null;
        if (savedItem) captureModalSnapshot(savedItem, false);
        syncNoteSaveStatus(modal, 'clean');
        if (container) render();
        if (typeof window !== 'undefined' && window.Dashboard && typeof window.Dashboard.render === 'function') {
          window.Dashboard.render();
        }
      }
      return saved;
    }

    const text = getModalNoteHtml(modal);
    const plainText = getModalNotePlainText(modal);

    if (!plainText && !title) {
      if (!silent && typeof window !== 'undefined' && window.App && typeof window.App.showToast === 'function') {
        window.App.showToast(t('braindump.note_empty', 'Note cannot be empty'), 'error');
      }
      return false;
    }

    if (isNew) {
      const created = window.MJStorage.addItem('mj_braindump', {
        title: title || '',
        text: text,
        folder: folder || '',
        type: 'note',
        color: color,
        pinned: false,
        archived: false,
        tags: []
      });
      if (created && created.id) {
        lastAddedNoteId = created.id;
        switchFromBinToAll();
        if (modal.dataset) {
          modal.dataset.id = created.id;
          modal.dataset.isNew = 'false';
        }
      }
    } else {
      window.MJStorage.updateItem('mj_braindump', id, {
        title: title || '',
        text: text,
        folder: folder || '',
        color: color
      });
    }

    if (modal.dataset) modal.dataset.dirty = '';
    const savedNoteId = modal.dataset ? modal.dataset.id : '';
    const savedNoteItem = (savedNoteId && window.MJStorage && typeof window.MJStorage.getItem === 'function')
      ? window.MJStorage.getItem('mj_braindump', savedNoteId)
      : null;
    if (savedNoteItem) captureModalSnapshot(savedNoteItem, false);
    syncNoteSaveStatus(modal, 'clean');
    if (container) render();
    if (typeof window !== 'undefined' && window.Dashboard && typeof window.Dashboard.render === 'function') {
      window.Dashboard.render();
    }
    return true;
  }

  function commitModalIfDirty() {
    cancelChecklistWriteTimer();
    setActionsSheetOpen(false);
    setAiToolbarOpen(false);
    const modal = typeof document !== 'undefined' ? document.getElementById('modal-view-braindump') : null;
    if (!modal || !modal.dataset || modal.dataset.dirty !== 'true') {
      return { saved: false };
    }

    const id = modal.dataset.id;
    const isNew = modal.dataset.isNew === 'true' || !id;
    const currentItem = (!isNew && id && window.MJStorage) ? window.MJStorage.getItem('mj_braindump', id) : null;
    const isChecklist = (modal.dataset.type === 'checklist') || (currentItem && currentItem.type === 'checklist');

    const titleEl = typeof modal.querySelector === 'function' ? modal.querySelector('#view-braindump-title') : null;
    const title = titleEl ? String(titleEl.value || '').trim() : '';

    if (isChecklist) {
      const items = getModalChecklistItems(modal, id, isNew, currentItem);
      const hasValidItem = items.some(it => it.text && it.text.trim().length > 0);
      if (!hasValidItem && !title) {
        modal.dataset.dirty = '';
        syncNoteSaveStatus(modal, 'clean');
        return { saved: false };
      }
    } else {
      const plainText = getModalNotePlainText(modal);
      if (!plainText && !title) {
        modal.dataset.dirty = '';
        syncNoteSaveStatus(modal, 'clean');
        return { saved: false };
      }
    }

    const wasNew = isNew;
    const didSave = saveCurrentModal({ silent: true });
    if (didSave) {
      syncNoteSaveStatus(modal, 'saved');
      const savedId = (modal && modal.dataset && modal.dataset.id) ? modal.dataset.id : '';
      if (typeof window !== 'undefined' && window.App && typeof window.App.showToast === 'function') {
        if (wasNew && savedId) {
          window.App.showToast(t('braindump.saved', 'Saved'), 'success', {
            actionLabel: t('common.undo', 'Undo'),
            onAction: () => {
              if (window.MJStorage && typeof window.MJStorage.deleteItem === 'function') {
                window.MJStorage.deleteItem('mj_braindump', savedId);
              }
              if (container) render();
              if (typeof window !== 'undefined' && window.Dashboard && typeof window.Dashboard.render === 'function') {
                window.Dashboard.render();
              }
              if (typeof window !== 'undefined' && window.App && typeof window.App.showToast === 'function') {
                window.App.showToast(t('quick_capture.undone', 'Undone'), 'info');
              }
            }
          });
        } else {
          window.App.showToast(t('braindump.saved', 'Saved'), 'success');
        }
      }
      return { saved: true };
    }
    return { saved: false };
  }

  function resetDesktopComposerDraft() {
    isFormVisible = false;
    composerType = 'note';
    draftChecklistItems = [];
    selectedColor = getDefaultNoteColor();
    quillInstance = null;
    openKeepMenu = null;
  }

  function syncDraftChecklistInputs() {
    if (!container || typeof container.querySelectorAll !== 'function') return;
    const inputs = container.querySelectorAll('.composer-item-input');
    inputs.forEach((inp) => {
      const id = inp.dataset ? inp.dataset.itemId : null;
      const target = draftChecklistItems.find((it) => it.id === id);
      if (target) {
        target.text = String(inp.value || '').trim().slice(0, 500);
      }
    });
  }

  function getDesktopNoteContent() {
    let textHTML = '';
    let plainText = '';
    if (quillInstance) {
      textHTML = quillInstance.root ? (quillInstance.root.innerHTML || '') : '';
      if (typeof quillInstance.getText === 'function') {
        plainText = String(quillInstance.getText() || '').trim();
      } else if (quillInstance.root) {
        plainText = String(quillInstance.root.innerText || quillInstance.root.textContent || '').trim();
      }
    } else if (container && typeof container.querySelector === 'function') {
      const inputEl = container.querySelector('#thought-input');
      if (inputEl) {
        textHTML = inputEl.innerHTML || '';
        plainText = String(inputEl.innerText || inputEl.textContent || '').trim();
      }
    }
    if (!plainText) {
      textHTML = '';
    }
    return { textHTML, plainText };
  }

  function showBrainDumpUndoToast(message, createdId) {
    if (typeof window === 'undefined' || !window.App || typeof window.App.showToast !== 'function') return;
    if (!createdId) {
      window.App.showToast(message, 'success');
      return;
    }
    window.App.showToast(message, 'success', {
      actionLabel: t('common.undo', 'Undo'),
      onAction: () => {
        if (window.MJStorage && typeof window.MJStorage.deleteItem === 'function') {
          window.MJStorage.deleteItem('mj_braindump', createdId);
        }
        if (container) render();
        if (typeof window !== 'undefined' && window.Dashboard && typeof window.Dashboard.render === 'function') {
          window.Dashboard.render();
        }
        if (typeof window !== 'undefined' && window.App && typeof window.App.showToast === 'function') {
          window.App.showToast(t('quick_capture.undone', 'Undone'), 'info');
        }
      }
    });
  }

  function runPostSaveNoteIntelligence(savedId, title, plainText) {
    if (!plainText || typeof window === 'undefined') return;

    if (window.AINotes && typeof window.AINotes.checkDuplicate === 'function') {
      try {
        Promise.resolve(window.AINotes.checkDuplicate(plainText)).then((dupe) => {
          if (!dupe) return;
          if (savedId && window.MJStorage && typeof window.MJStorage.getItem === 'function') {
            if (!window.MJStorage.getItem('mj_braindump', savedId)) return;
          }
          if (window.App && typeof window.App.showToast === 'function') {
            window.App.showToast(
              t('braindump.note_saved_similar_warning', 'Note saved! Warning: You might already have a similar note.'),
              'warning'
            );
          }
        }).catch(() => {});
      } catch (e) {}
    }

    if (window.AISearch && window.AISearch.isReady && typeof window.AISearch.updateEmbeddings === 'function') {
      try {
        window.AISearch.updateEmbeddings();
      } catch (e) {}
    }

    const aiSettings = window.AIProvider && typeof window.AIProvider.getSettings === 'function'
      ? window.AIProvider.getSettings()
      : null;
    if (window.AINotes && savedId && aiSettings && aiSettings.autoMetadata === true) {
      const promises = [];
      promises.push(window.AINotes.autoTag(plainText).catch(() => []));
      if (!title) {
        promises.push(window.AINotes.autoTitle(plainText).catch(() => ''));
      } else {
        promises.push(Promise.resolve(''));
      }
      Promise.all(promises).then(([suggestedTags, suggestedTitle]) => {
        if (window.MJStorage && typeof window.MJStorage.getItem === 'function' && !window.MJStorage.getItem('mj_braindump', savedId)) {
          return;
        }
        const hasTags = Array.isArray(suggestedTags) && suggestedTags.length > 0;
        const hasTitle = Boolean(suggestedTitle && String(suggestedTitle).trim());
        if (!hasTags && !hasTitle) return;

        if (window.AINotes && typeof window.AINotes.previewMetadata === 'function') {
          window.AINotes.previewMetadata({
            collection: 'mj_braindump',
            id: savedId,
            title: hasTitle ? String(suggestedTitle).trim() : null,
            tags: hasTags ? suggestedTags : null,
            onApply: () => {
              const brainEl = document.getElementById('section-braindump');
              if (brainEl && brainEl.classList.contains('active')) {
                render();
              }
              const dashEl = document.getElementById('section-dashboard');
              if (dashEl && dashEl.classList.contains('active')) {
                if (window.Dashboard && typeof window.Dashboard.render === 'function') {
                  window.Dashboard.render();
                }
              }
            }
          });
        }
      }).catch(() => {});
    }
  }

  function setKeepMenu(menuName) {
    openKeepMenu = menuName || null;
    if (!container || typeof container.querySelector !== 'function') return;
    const colorBtn = container.querySelector('#keep-color-btn');
    const colorMenu = container.querySelector('#keep-color-menu');
    const aiBtn = container.querySelector('#keep-ai-menu-btn');
    const aiMenu = container.querySelector('#keep-ai-menu');

    const isColor = openKeepMenu === 'color';
    const isAi = openKeepMenu === 'ai';

    if (colorBtn && typeof colorBtn.setAttribute === 'function') {
      colorBtn.setAttribute('aria-expanded', isColor ? 'true' : 'false');
    }
    if (colorMenu && colorMenu.classList) {
      colorMenu.classList.toggle('active', isColor);
    }
    if (aiBtn && typeof aiBtn.setAttribute === 'function') {
      aiBtn.setAttribute('aria-expanded', isAi ? 'true' : 'false');
    }
    if (aiMenu && aiMenu.classList) {
      aiMenu.classList.toggle('active', isAi);
    }
  }

  function closeQuickFolderMenu() {
    if (typeof document === 'undefined') return;
    const qMenu = (container && typeof container.querySelector === 'function' && container.querySelector('#quick-folder-dropdown-menu'))
      || document.getElementById('quick-folder-dropdown-menu');
    if (qMenu && qMenu.classList && qMenu.classList.contains('open')) {
      qMenu.classList.remove('open');
    }
  }

  function focusCollapsedKeepBarSafely() {
    if (!container || typeof container.querySelector !== 'function') return;
    const barTarget = container.querySelector('#keep-bar-trigger') || container.querySelector('#braindump-keep-bar');
    if (barTarget && typeof barTarget.focus === 'function') {
      suppressBarFocusExpand = true;
      try {
        try {
          barTarget.focus({ preventScroll: true });
        } catch (err) {
          barTarget.focus();
        }
      } finally {
        suppressBarFocusExpand = false;
      }
    }
  }

  function focusDesktopComposer(targetType) {
    if (!container || typeof container.querySelector !== 'function') return;
    if (targetType === 'checklist') {
      const firstItem = container.querySelector('.composer-item-input');
      if (firstItem && typeof firstItem.focus === 'function') {
        firstItem.focus();
        return;
      }
    }
    if (quillInstance && typeof quillInstance.focus === 'function') {
      quillInstance.focus();
      return;
    }
    const titleInput = container.querySelector('#thought-title');
    if (titleInput && typeof titleInput.focus === 'function') {
      titleInput.focus();
    }
  }

  function expandDesktopComposer(targetType = 'note') {
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
    if (isMobile || !container) return;

    const nextType = targetType === 'checklist' ? 'checklist' : 'note';
    const wasVisible = isFormVisible;
    const prevType = composerType;

    let pendingConvertedHtml = null;
    if (wasVisible && prevType !== nextType) {
      if (nextType === 'checklist') {
        const { plainText } = getDesktopNoteContent();
        if (plainText) {
          draftChecklistItems = plainTextToItems(plainText);
        }
      } else {
        syncDraftChecklistInputs();
        const nonEmpty = draftChecklistItems.filter((it) => it.text && it.text.trim().length > 0);
        if (nonEmpty.length > 0) {
          pendingConvertedHtml = window.escapeHTML
            ? nonEmpty.map((it) => `<p>${window.escapeHTML(itemsToPlainText([it]))}</p>`).join('')
            : itemsToPlainText(nonEmpty);
        }
      }
    }

    isFormVisible = true;
    composerType = nextType;
    openKeepMenu = null;
    if (!wasVisible) {
      selectedColor = getDefaultNoteColor();
    }
    if (composerType === 'checklist' && draftChecklistItems.length === 0) {
      draftChecklistItems = [{ id: generateItemId(), text: '', completed: false }];
    }

    render();

    if (pendingConvertedHtml && composerType === 'note') {
      if (quillInstance && quillInstance.root) {
        quillInstance.root.innerHTML = pendingConvertedHtml;
      } else {
        const fallbackEl = typeof container.querySelector === 'function' ? container.querySelector('#thought-input') : null;
        if (fallbackEl) fallbackEl.innerHTML = pendingConvertedHtml;
      }
    }

    focusDesktopComposer(composerType);
  }

  function commitDesktopComposerIfNonEmpty() {
    if (isCommittingDesktop) return { saved: false };
    if (!container || !isFormVisible) return { saved: false };
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
    if (isMobile) return { saved: false };

    isCommittingDesktop = true;
    try {
      const titleEl = typeof container.querySelector === 'function' ? container.querySelector('#thought-title') : null;
      const title = titleEl ? String(titleEl.value || '').trim() : '';
      const folderEl = typeof container.querySelector === 'function' ? container.querySelector('#thought-folder') : null;
      const folder = folderEl ? (folderEl.value || '') : '';

      if (composerType === 'checklist') {
        syncDraftChecklistInputs();
        const validItems = draftChecklistItems
          .map((it) => ({
            ...it,
            text: String(it.text || '').trim().slice(0, 500)
          }))
          .filter((it) => it.text.length > 0);

        if (validItems.length === 0 && !title) {
          resetDesktopComposerDraft();
          render();
          return { saved: false };
        }

        const text = itemsToPlainText(validItems);
        const noteColor = selectedColor || getDefaultNoteColor();
        const created = window.MJStorage.addItem('mj_braindump', {
          title: title || '',
          text: text,
          type: 'checklist',
          items: validItems,
          color: noteColor,
          pinned: false,
          archived: false,
          folder: folder,
          tags: []
        });
        const savedId = created && created.id ? created.id : null;
        lastAddedNoteId = savedId;
        resetDesktopComposerDraft();
        switchFromBinToAll();
        render();
        if (typeof window !== 'undefined' && window.Dashboard && typeof window.Dashboard.render === 'function') {
          window.Dashboard.render();
        }
        showBrainDumpUndoToast(t('quick_capture.note_saved', 'Note saved'), savedId);
        runPostSaveNoteIntelligence(savedId, title, text);
        return { saved: true, id: savedId };
      }

      const { textHTML, plainText } = getDesktopNoteContent();
      if (!plainText && !title) {
        resetDesktopComposerDraft();
        render();
        return { saved: false };
      }

      const noteColor = selectedColor || getDefaultNoteColor();
      const created = window.MJStorage.addItem('mj_braindump', {
        title: title || '',
        text: textHTML,
        color: noteColor,
        pinned: false,
        archived: false,
        folder: folder,
        tags: []
      });
      const savedId = created && created.id ? created.id : null;
      lastAddedNoteId = savedId;
      resetDesktopComposerDraft();
      switchFromBinToAll();
      render();
      if (typeof window !== 'undefined' && window.Dashboard && typeof window.Dashboard.render === 'function') {
        window.Dashboard.render();
      }
      showBrainDumpUndoToast(t('quick_capture.note_saved', 'Note saved'), savedId);
      runPostSaveNoteIntelligence(savedId, title, plainText);
      return { saved: true, id: savedId };
    } finally {
      isCommittingDesktop = false;
    }
  }

  function bindGlobalDesktopAndLifecycleListeners() {
    if (!desktopListenersAttached && typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      desktopListenersAttached = true;

      document.addEventListener('mousedown', function(e) {
        const target = e && e.target;
        if (!target || typeof target.closest !== 'function') {
          pointerStartedInsideKeep = false;
          return;
        }
        pointerStartedInsideKeep = Boolean(
          target.closest('.braindump-keep-composer') ||
          target.closest('#braindump-keep-bar')
        );
      }, true);

      document.addEventListener('mouseup', function() {
        if (!pointerStartedInsideKeep) return;
        setTimeout(() => {
          pointerStartedInsideKeep = false;
        }, 0);
      }, true);

      document.addEventListener('click', function(e) {
        const startedInside = pointerStartedInsideKeep;
        pointerStartedInsideKeep = false;
        const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
        if (isMobile || !isFormVisible || !container) return;
        if (startedInside || (e && e._mjKeepInternal)) return;
        const target = e && e.target;
        if (!target || typeof target.closest !== 'function') return;
        if (target.closest('.braindump-keep-composer')) return;
        if (target.closest('#braindump-keep-bar')) return;
        if (target.closest('.modal-overlay')) return;
        if (target.closest('.toast') || target.closest('#toast-container')) return;
        if (target.closest('.themed-select-popover') || target.closest('.themed-select-scrim')) return;
        commitDesktopComposerIfNonEmpty();
      });

      document.addEventListener('keydown', function(e) {
        if (!e || e.key !== 'Escape') return;
        const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
        if (isMobile || !isFormVisible || !container) return;
        if (e.defaultPrevented) return;
        if (typeof document.querySelector === 'function') {
          if (document.querySelector('.modal-overlay.active') ||
              document.querySelector('#search-overlay.active') ||
              document.querySelector('#mobile-create-menu.active')) {
            return;
          }
        }
        if (typeof window !== 'undefined' && window.App && typeof window.App.getLayers === 'function' && window.App.getLayers().length > 0) {
          return;
        }
        if (findOpenCardMenu()) return;

        if (openKeepMenu) {
          const returnSel = openKeepMenu === 'color' ? '#keep-color-btn' : '#keep-ai-menu-btn';
          const returnBtn = typeof container.querySelector === 'function' ? container.querySelector(returnSel) : null;
          if (e.preventDefault) e.preventDefault();
          if (e.stopPropagation) e.stopPropagation();
          setKeepMenu(null);
          if (returnBtn && typeof returnBtn.focus === 'function') returnBtn.focus();
          return;
        }

        const folderMenu = (typeof container.querySelector === 'function' && container.querySelector('#quick-folder-dropdown-menu'))
          || (typeof document.getElementById === 'function' && document.getElementById('quick-folder-dropdown-menu'));
        if (folderMenu && folderMenu.classList && folderMenu.classList.contains('open')) {
          if (e.preventDefault) e.preventDefault();
          if (e.stopPropagation) e.stopPropagation();
          folderMenu.classList.remove('open');
          const folderBtn = (typeof container.querySelector === 'function' && container.querySelector('#quick-folder-trigger'))
            || (typeof document.getElementById === 'function' && document.getElementById('quick-folder-trigger'));
          if (folderBtn && typeof folderBtn.focus === 'function') folderBtn.focus();
          return;
        }

        if (e.preventDefault) e.preventDefault();
        commitDesktopComposerIfNonEmpty();
        focusCollapsedKeepBarSafely();
      });
    }

    if (!lifecycleListenersAttached) {
      lifecycleListenersAttached = true;
      const handlePageLeave = () => {
        const modal = typeof document !== 'undefined' && typeof document.getElementById === 'function'
          ? document.getElementById('modal-view-braindump')
          : null;
        if (modal && modal.classList && modal.classList.contains('active') && modal.dataset && modal.dataset.dirty === 'true') {
          commitModalIfDirty();
        }
        const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
        if (!isMobile && isFormVisible) {
          commitDesktopComposerIfNonEmpty();
        }
      };

      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('visibilitychange', function() {
          if (document.visibilityState === 'hidden') {
            handlePageLeave();
          }
        });
      }
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('pagehide', handlePageLeave);
        window.addEventListener('mj:data-changed', function(e) {
          if (container && !isInternalUpdate && e && e.detail && e.detail.key === 'mj_braindump_bin') {
            render();
          }
        });
      }
    }
  }

  function init() {
    function update(actionFn) {
      if (actionFn) {
        isInternalUpdate = true;
        try {
          actionFn();
        } finally {
          isInternalUpdate = false;
        }
      }
      if (typeof document !== 'undefined' && document.startViewTransition) {
        document.startViewTransition(() => render());
      } else {
        render();
      }
    }

    bindGlobalDesktopAndLifecycleListeners();

    if (container) {
      container.addEventListener('focusin', function(e) {
        if (suppressBarFocusExpand) return;
        const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
        if (isMobile || isFormVisible) return;
        const target = e && e.target;
        if (!target || typeof target.closest !== 'function') return;
        if (target.closest('#keep-bar-checklist-btn') || target.closest('#keep-bar-note-btn')) return;
        if (target.closest('#keep-bar-trigger') || target.id === 'braindump-keep-bar') {
          expandDesktopComposer('note');
        }
      });

      containerClickHandler = function(e) {
        if (e.target.closest('.empty-state-cta[data-empty-action="add-thought"]')) {
          e._mjKeepInternal = true;
          const isMobile = typeof window !== 'undefined' &&
            ((window.MobileNav && typeof window.MobileNav.isMobile === 'function' && window.MobileNav.isMobile()) ||
              window.innerWidth <= 768);
          if (isMobile) {
            openNewThoughtModal('note');
          } else {
            expandDesktopComposer('note');
          }
          return;
        }
        if (e.target.closest('#keep-bar-checklist-btn')) {
          e._mjKeepInternal = true;
          expandDesktopComposer('checklist');
          return;
        }
        if (e.target.closest('#keep-bar-note-btn') || e.target.closest('#braindump-keep-bar')) {
          e._mjKeepInternal = true;
          expandDesktopComposer('note');
          return;
        }
        if (e.target.closest('#keep-close-btn')) {
          e._mjKeepInternal = true;
          setKeepMenu(null);
          closeQuickFolderMenu();
          commitDesktopComposerIfNonEmpty();
          focusCollapsedKeepBarSafely();
          return;
        }
        if (e.target.closest('#keep-toggle-type-btn')) {
          e._mjKeepInternal = true;
          setKeepMenu(null);
          closeQuickFolderMenu();
          expandDesktopComposer(composerType === 'checklist' ? 'note' : 'checklist');
          return;
        }
        if (e.target.closest('#keep-color-btn')) {
          e._mjKeepInternal = true;
          e.stopPropagation();
          closeQuickFolderMenu();
          setKeepMenu(openKeepMenu === 'color' ? null : 'color');
          return;
        }
        if (e.target.closest('#keep-ai-menu-btn')) {
          e._mjKeepInternal = true;
          e.stopPropagation();
          closeQuickFolderMenu();
          setKeepMenu(openKeepMenu === 'ai' ? null : 'ai');
          return;
        }
        if (e.target.closest('#keep-ai-menu .ai-toolbar-btn')) {
          e._mjKeepInternal = true;
          setKeepMenu(null);
          return;
        }
        if (e.target.closest('#composer-add-item-btn')) {
          e._mjKeepInternal = true;
          syncDraftChecklistInputs();
          if (draftChecklistItems.length >= 200) {
            window.App.showToast(t('braindump.max_items_reached'), 'warning');
            return;
          }
          draftChecklistItems.push({ id: generateItemId(), text: '', completed: false });
          render();
          setTimeout(() => {
            const inputs = container.querySelectorAll('.composer-item-input');
            if (inputs.length > 0) inputs[inputs.length - 1].focus();
          }, 50);
          return;
        }
        if (e.target.closest('.composer-item-check')) {
          e._mjKeepInternal = true;
          syncDraftChecklistInputs();
          const check = e.target.closest('.composer-item-check');
          const itemId = check.dataset.itemId;
          draftChecklistItems = reorderOnToggle(draftChecklistItems, itemId);
          render();
          return;
        }
        if (e.target.closest('.composer-move-up-btn')) {
          e._mjKeepInternal = true;
          syncDraftChecklistInputs();
          const btn = e.target.closest('.composer-move-up-btn');
          const itemId = btn.dataset.itemId;
          const idx = draftChecklistItems.findIndex(it => it.id === itemId);
          if (idx > 0) {
            const temp = draftChecklistItems[idx - 1];
            draftChecklistItems[idx - 1] = draftChecklistItems[idx];
            draftChecklistItems[idx] = temp;
            render();
          }
          return;
        }
        if (e.target.closest('.composer-move-down-btn')) {
          e._mjKeepInternal = true;
          syncDraftChecklistInputs();
          const btn = e.target.closest('.composer-move-down-btn');
          const itemId = btn.dataset.itemId;
          const idx = draftChecklistItems.findIndex(it => it.id === itemId);
          if (idx >= 0 && idx < draftChecklistItems.length - 1) {
            const temp = draftChecklistItems[idx + 1];
            draftChecklistItems[idx + 1] = draftChecklistItems[idx];
            draftChecklistItems[idx] = temp;
            render();
          }
          return;
        }
        if (e.target.closest('.composer-delete-btn')) {
          e._mjKeepInternal = true;
          syncDraftChecklistInputs();
          const btn = e.target.closest('.composer-delete-btn');
          const itemId = btn.dataset.itemId;
          draftChecklistItems = draftChecklistItems.filter(it => it.id !== itemId);
          if (draftChecklistItems.length === 0) {
            draftChecklistItems = [{ id: generateItemId(), text: '', completed: false }];
          }
          render();
          return;
        }
        if (e.target.closest('.color-circle')) {
          e._mjKeepInternal = true;
          e.stopPropagation();
          const circle = e.target.closest('.color-circle');
          selectedColor = circle.dataset.color;
          const colorMenu = container.querySelector('#keep-color-menu');
          if (colorMenu && typeof colorMenu.querySelectorAll === 'function') {
            colorMenu.querySelectorAll('.color-circle').forEach((btn) => {
              const isMatch = btn.dataset && btn.dataset.color === selectedColor;
              if (btn.classList) btn.classList.toggle('selected', isMatch);
              if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-checked', isMatch ? 'true' : 'false');
              if (btn.style) btn.style.border = isMatch ? '2px solid var(--text-primary)' : '1px solid var(--border)';
            });
          }
          const composerEl = container.querySelector('.braindump-keep-composer');
          if (composerEl && composerEl.dataset) {
            composerEl.dataset.color = selectedColor;
          }
          setKeepMenu(null);
          return;
        }
        if (e.target.closest('#open-add-folder-btn')) {
          const titleEl = document.getElementById('folder-form-modal-title');
          if (titleEl) titleEl.textContent = t('braindump.new_folder');
          const badgeIcon = document.getElementById('folder-form-modal-icon');
          if (badgeIcon) badgeIcon.setAttribute('data-lucide', 'folder-plus');
          document.getElementById('folder-name-input').value = '';
          document.getElementById('folder-old-name').value = '';
          window.App.openModal('modal-folder-form');
          setTimeout(() => document.getElementById('folder-name-input').focus(), 150);
          if (window.lucide) window.lucide.createIcons();
          return;
        }
        if (e.target.closest('.rename-folder-btn')) {
          e.stopPropagation();
          const fName = e.target.closest('.rename-folder-btn').dataset.folder;
          const titleEl = document.getElementById('folder-form-modal-title');
          if (titleEl) titleEl.textContent = t('braindump.rename_folder', 'Rename Folder');
          const badgeIcon = document.getElementById('folder-form-modal-icon');
          if (badgeIcon) badgeIcon.setAttribute('data-lucide', 'edit-2');
          document.getElementById('folder-name-input').value = fName;
          document.getElementById('folder-old-name').value = fName;
          window.App.openModal('modal-folder-form');
          setTimeout(() => document.getElementById('folder-name-input').focus(), 150);
          if (window.lucide) window.lucide.createIcons();
          return;
        }
        if (e.target.closest('.delete-folder-btn')) {
          e.stopPropagation();
          const fName = e.target.closest('.delete-folder-btn').dataset.folder;
          window.App.confirmDelete(() => {
            window.Folders.deleteFolder(fName);
            window.App.showToast(t('braindump.folder_deleted', 'Folder "{name}" deleted. Notes moved to General.', { name: fName }), 'info');
            currentFolder = 'all';
            render();
          });
          return;
        }
        if (e.target.closest('.folder-tab-pill')) {
          const pill = e.target.closest('.folder-tab-pill');
          update(() => {
            currentFolder = pill.dataset.folder;
          });
          return;
        }
        if (e.target.closest('.filter-btn')) {
          update(() => {
            currentFilter = e.target.closest('.filter-btn').dataset.filter;
          });
          return;
        }
        if (e.target.closest('.view-toggle-btn')) {
          const vBtn = e.target.closest('.view-toggle-btn');
          const view = vBtn.dataset.view;
          if (window.Settings && window.Settings.setNoteSetting) {
            window.Settings.setNoteSetting('defaultView', view);
          }
          update(() => render());
          return;
        }
        if (e.target.closest('.card-more-btn')) {
          e.stopPropagation();
          openCardMenu(e.target.closest('.card-more-btn'));
          return;
        }
        if (e.target.closest('.share-card-btn')) {
          e.stopPropagation();
          const id = cardIdFromTarget(e.target);
          const fromMenu = !!e.target.closest('.card-actions-menu');
          const item = window.MJStorage.getItem('mj_braindump', id);
          if (fromMenu) {
            if (item && window.Share) handoffCardMenuToModal('modal-share-card');
            else closeCardMenu();
          }
          if (item && window.Share) {
            const isChecklist = item.type === 'checklist' && Array.isArray(item.items);
            const items = isChecklist ? item.items.map((it) => ({ text: it.text || '', completed: !!it.completed })) : null;
            const nonempty = items ? items.some((it) => (it.text || '').trim()) : false;
            if (isChecklist && !nonempty && !(item.title || '').trim()) {
              if (window.App && window.App.showToast) window.App.showToast(t('braindump.note_empty', 'Note cannot be empty'), 'error');
            } else {
              const payload = {
                title: item.title || '',
                text: item.text,
                date: new Date(item.createdAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }),
                theme: 'yellow'
              };
              if (items) payload.items = items;
              window.Share.openCardModal(payload);
            }
          }
          return;
        }
        if (e.target.closest('.pin-btn')) {
          e.stopPropagation();
          const id = cardIdFromTarget(e.target);
          if (e.target.closest('.card-actions-menu')) closeCardMenu();
          update(() => {
            const item = window.MJStorage.getItem('mj_braindump', id);
            window.MJStorage.updateItem('mj_braindump', id, { pinned: !item.pinned });
          });
          return;
        }
        if (e.target.closest('.archive-btn')) {
          e.stopPropagation();
          const id = cardIdFromTarget(e.target);
          if (e.target.closest('.card-actions-menu')) closeCardMenu();
          update(() => {
            const item = window.MJStorage.getItem('mj_braindump', id);
            window.MJStorage.updateItem('mj_braindump', id, { archived: !item.archived });
          });
          return;
        }
        if (e.target.closest('#btn-empty-bin')) {
          e.stopPropagation();
          const performEmpty = () => {
            update(() => {
              if (window.MJStorage && typeof window.MJStorage.emptyBin === 'function') {
                window.MJStorage.emptyBin();
              }
            });
          };
          if (window.App && typeof window.App.confirmDelete === 'function') {
            window.App.confirmDelete(performEmpty, {
              message: t('braindump.confirm_empty_bin', 'Delete all notes in the Bin forever? This cannot be undone.'),
              confirmLabel: t('braindump.empty_bin', 'Empty Bin')
            });
          } else {
            performEmpty();
          }
          return;
        }
        if (e.target.closest('.bin-restore-btn')) {
          e.stopPropagation();
          const id = cardIdFromTarget(e.target);
          if (e.target.closest('.card-actions-menu')) closeCardMenu();
          let restored = false;
          update(() => {
            if (window.MJStorage && typeof window.MJStorage.restoreFromBin === 'function') {
              restored = window.MJStorage.restoreFromBin(id);
            }
          });
          if (typeof window !== 'undefined' && window.Dashboard && typeof window.Dashboard.render === 'function') {
            window.Dashboard.render();
          }
          if (restored && window.App && typeof window.App.showToast === 'function') {
            window.App.showToast(t('braindump.restored', 'Note restored'), 'success');
          }
          return;
        }
        if (e.target.closest('.bin-delete-forever-btn')) {
          e.stopPropagation();
          const id = cardIdFromTarget(e.target);
          const fromMenu = !!e.target.closest('.card-actions-menu');
          const shouldConfirm = window.Settings ? (window.Settings.getNoteSetting('confirmDelete') !== false) : true;
          const performDeleteForever = () => {
            update(() => {
              if (window.MJStorage && typeof window.MJStorage.deleteFromBinForever === 'function') {
                window.MJStorage.deleteFromBinForever(id);
              }
            });
          };
          if (shouldConfirm && window.App && typeof window.App.confirmDelete === 'function') {
            if (fromMenu) handoffCardMenuToModal('modal-confirm');
            window.App.confirmDelete(performDeleteForever, {
              message: t('braindump.confirm_delete_forever', 'Delete this note forever? This cannot be undone.'),
              confirmLabel: t('braindump.delete_forever', 'Delete forever')
            });
          } else {
            if (fromMenu) closeCardMenu();
            performDeleteForever();
          }
          return;
        }
        if (e.target.closest('.delete-btn')) {
          e.stopPropagation();
          const id = cardIdFromTarget(e.target);
          const fromMenu = !!e.target.closest('.card-actions-menu');
          if (fromMenu) closeCardMenu();
          let moved = false;
          let moveFailed = false;
          update(() => {
            if (window.MJStorage && typeof window.MJStorage.moveToBin === 'function') {
              try {
                moved = window.MJStorage.moveToBin('mj_braindump', id);
              } catch (err) {
                moveFailed = true;
                console.error('Move to bin failed:', err);
              }
            } else if (window.MJStorage && typeof window.MJStorage.deleteItem === 'function') {
              window.MJStorage.deleteItem('mj_braindump', id);
            }
          });
          if (typeof window !== 'undefined' && window.Dashboard && typeof window.Dashboard.render === 'function') {
            window.Dashboard.render();
          }
          if (moveFailed) {
            if (window.App && typeof window.App.showToast === 'function') {
              window.App.showToast(t('braindump.bin_write_failed', 'Could not move note to Bin'), 'error');
            }
            return;
          }
          if (moved && typeof moved === 'object' && window.App && typeof window.App.showToast === 'function') {
            window.App.showToast(t('braindump.moved_to_bin', 'Moved to Bin'), 'info', {
              actionLabel: t('common.undo', 'Undo'),
              onAction: () => {
                update(() => {
                  if (window.MJStorage && typeof window.MJStorage.restoreFromBin === 'function') {
                    window.MJStorage.restoreFromBin(id);
                  }
                });
                if (typeof window !== 'undefined' && window.Dashboard && typeof window.Dashboard.render === 'function') {
                  window.Dashboard.render();
                }
                if (window.App && typeof window.App.showToast === 'function') {
                  window.App.showToast(t('braindump.restored', 'Note restored'), 'info');
                }
              }
            });
          } else if (moved === true && window.App && typeof window.App.showToast === 'function') {
            window.App.showToast(t('braindump.note_deleted', 'Note deleted'), 'info');
          }
          return;
        }
        if (e.target.closest('#quick-folder-trigger')) {
          e._mjKeepInternal = true;
          e.stopPropagation();
          setKeepMenu(null);
          const menu = (typeof container.querySelector === 'function' && container.querySelector('#quick-folder-dropdown-menu'))
            || document.getElementById('quick-folder-dropdown-menu');
          if (menu) menu.classList.toggle('open');
          return;
        }
        if (e.target.closest('#quick-folder-dropdown-menu .custom-folder-option')) {
          e._mjKeepInternal = true;
          e.stopPropagation();
          const opt = e.target.closest('.custom-folder-option');
          const selected = opt.dataset.folder;
          const hiddenInput = (typeof container.querySelector === 'function' && container.querySelector('#thought-folder'))
            || document.getElementById('thought-folder');
          const labelEl = (typeof container.querySelector === 'function' && container.querySelector('#quick-folder-selected-name'))
            || document.getElementById('quick-folder-selected-name');
          const menu = (typeof container.querySelector === 'function' && container.querySelector('#quick-folder-dropdown-menu'))
            || document.getElementById('quick-folder-dropdown-menu');
          if (hiddenInput) hiddenInput.value = selected;
          if (labelEl) labelEl.textContent = selected ? translateFolderName(selected) : t('braindump.general_folder', 'General');
          populateFolderDropdownMenu(menu, selected);
          if (menu && menu.classList) menu.classList.remove('open');
          return;
        }
        if (e.target.closest('#quick-folder-dropdown-menu #dropdown-new-folder-action')) {
          e._mjKeepInternal = true;
          e.stopPropagation();
          closeQuickFolderMenu();
          const addFolderBtn = (typeof container.querySelector === 'function' && container.querySelector('#open-add-folder-btn'))
            || document.getElementById('open-add-folder-btn');
          if (addFolderBtn) addFolderBtn.click();
          return;
        }
        if (!e.target.closest('#quick-folder-dropdown-container')) {
          closeQuickFolderMenu();
        }
        if (e.target.closest('.braindump-keep-composer')) {
          e._mjKeepInternal = true;
          if (!e.target.closest('.keep-popover-wrap')) {
            setKeepMenu(null);
          }
          return;
        }
        const clickedCard = e.target.closest('.braindump-card');
        if (clickedCard) {
          const openMenu = findOpenCardMenu();
          if (openMenu && !e.target.closest('.card-actions-menu') && !e.target.closest('.card-more-btn')) {
            closeCardMenu();
            return;
          }
          if ((clickedCard.classList && clickedCard.classList.contains('braindump-bin-card')) || (clickedCard.dataset && clickedCard.dataset.bin === 'true')) {
            const moreBtn = typeof clickedCard.querySelector === 'function' ? clickedCard.querySelector('.card-more-btn') : null;
            if (moreBtn) openCardMenu(moreBtn);
            return;
          }
          const id = clickedCard.dataset.id;
          openThoughtModal(id);
        }
      };
      container.addEventListener('click', containerClickHandler);

      container.addEventListener('input', function(e) {
        if (e.target.classList.contains('composer-item-input')) {
          const input = e.target;
          const itemId = input.dataset.itemId;
          const target = draftChecklistItems.find(it => it.id === itemId);
          if (target) {
            target.text = (input.value || '').slice(0, 500);
          }
        }
      });

      container.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && e.target.classList.contains('composer-item-input')) {
          e.preventDefault();
          if (draftChecklistItems.length >= 200) {
            window.App.showToast(t('braindump.max_items_reached'), 'warning');
            return;
          }
          const input = e.target;
          const itemId = input.dataset.itemId;
          const idx = draftChecklistItems.findIndex(it => it.id === itemId);
          const newItem = { id: generateItemId(), text: '', completed: false };
          if (idx !== -1) {
            draftChecklistItems.splice(idx + 1, 0, newItem);
          } else {
            draftChecklistItems.push(newItem);
          }
          render();
          setTimeout(() => {
            const nextInput = container.querySelector(`.composer-item-input[data-item-id="${newItem.id}"]`);
            if (nextInput) nextInput.focus();
          }, 50);
          return;
        }
        if ((e.key === 'Enter' || e.key === ' ') &&
            e.target &&
            e.target.classList &&
            e.target.classList.contains('braindump-card') &&
            typeof e.target.closest === 'function' &&
            !e.target.closest('button, a, input, select, textarea, [role="menuitem"], .card-actions-menu')) {
          if (e.preventDefault) e.preventDefault();
          if (e.target.classList.contains('braindump-bin-card') || (e.target.dataset && e.target.dataset.bin === 'true')) {
            const moreBtn = typeof e.target.querySelector === 'function' ? e.target.querySelector('.card-more-btn') : null;
            if (moreBtn) openCardMenu(moreBtn);
            return;
          }
          openThoughtModal(e.target.dataset.id);
        }
      });
    }

    const viewModal = typeof document !== 'undefined' ? document.getElementById('modal-view-braindump') : null;
    if (viewModal) {
      viewModal.addEventListener('click', function(e) {
        if (e.target.closest('#note-more-actions-btn')) {
          e.stopPropagation();
          const folderMenu = document.getElementById('view-folder-dropdown-menu');
          if (folderMenu && folderMenu.classList) folderMenu.classList.remove('open');
          setAiToolbarOpen(false);
          setActionsSheetOpen(!isActionsSheetOpen());
          return;
        }

        if (e.target.closest('#note-ai-toggle-btn')) {
          e.stopPropagation();
          const folderMenu = document.getElementById('view-folder-dropdown-menu');
          if (folderMenu && folderMenu.classList) folderMenu.classList.remove('open');
          setActionsSheetOpen(false);
          setAiToolbarOpen(!isAiToolbarOpen());
          return;
        }

        if (e.target.closest('#view-braindump-ai-toolbar .ai-toolbar-btn')) {
          setAiToolbarOpen(false);
          return;
        }

        if (e.target.closest('#modal-discard-braindump')) {
          e.stopPropagation();
          requestDiscard(viewModal);
          return;
        }

        if (e.target.closest('#note-color-picker .color-dot')) {
          e.stopPropagation();
          const dot = e.target.closest('#note-color-picker .color-dot');
          const pickedColor = dot.dataset ? dot.dataset.color : '';
          if (pickedColor) {
            applyModalColor(viewModal, pickedColor);
            markModalDirty(viewModal);
          }
          return;
        }

        if (e.target.closest('#modal-export-md-braindump')) {
          setActionsSheetOpen(false);
          return;
        }

        if (e.target.closest('#modal-share-braindump')) {
          setActionsSheetOpen(false);
          shareOpenNote();
          if (e.stopPropagation) e.stopPropagation();
          return;
        }

        if (e.target.closest('#modal-pin-braindump')) {
          e.stopPropagation();
          toggleModalPinnedOrArchived('pinned');
          return;
        }

        if (e.target.closest('#modal-archive-braindump')) {
          e.stopPropagation();
          toggleModalPinnedOrArchived('archived');
          return;
        }

        if (!e.target.closest('#note-actions-sheet') && !e.target.closest('#note-more-actions-btn')) {
          if (isActionsSheetOpen()) setActionsSheetOpen(false);
        }

        if (!e.target.closest('#view-braindump-ai-toolbar') && !e.target.closest('#note-ai-toggle-btn')) {
          if (isAiToolbarOpen()) setAiToolbarOpen(false);
        }

        if (e.target.closest('#view-folder-dropdown-trigger')) {
          e.stopPropagation();
          setActionsSheetOpen(false);
          setAiToolbarOpen(false);
          const menu = document.getElementById('view-folder-dropdown-menu');
          if (menu) menu.classList.toggle('open');
          return;
        }
        if (e.target.closest('#view-folder-dropdown-menu .custom-folder-option')) {
          e.stopPropagation();
          const opt = e.target.closest('.custom-folder-option');
          const selected = opt.dataset.folder;
          const hiddenInput = document.getElementById('view-braindump-folder');
          const labelEl = document.getElementById('view-folder-selected-name');
          if (hiddenInput) hiddenInput.value = selected;
          if (labelEl) labelEl.textContent = selected ? translateFolderName(selected) : t('braindump.general_folder', 'General');
          populateFolderDropdownMenu(document.getElementById('view-folder-dropdown-menu'), selected);
          document.getElementById('view-folder-dropdown-menu').classList.remove('open');
          markModalDirty(viewModal);
          return;
        }
        if (e.target.closest('#view-folder-dropdown-menu #dropdown-new-folder-action')) {
          e.stopPropagation();
          document.getElementById('view-folder-dropdown-menu').classList.remove('open');
          const titleEl = document.getElementById('folder-form-modal-title');
          if (titleEl) titleEl.textContent = t('braindump.new_folder', 'New Folder');
          const badgeIcon = document.getElementById('folder-form-modal-icon');
          if (badgeIcon) badgeIcon.setAttribute('data-lucide', 'folder-plus');
          document.getElementById('folder-name-input').value = '';
          document.getElementById('folder-old-name').value = '';
          window.App.openModal('modal-folder-form');
          setTimeout(() => document.getElementById('folder-name-input').focus(), 150);
          if (window.lucide) window.lucide.createIcons();
          return;
        }
        if (!e.target.closest('#view-folder-dropdown-container')) {
          const menu = document.getElementById('view-folder-dropdown-menu');
          if (menu) menu.classList.remove('open');
        }

        if (e.target.closest('.checklist-ticked-toggle')) {
          const state = modalChecklistState(viewModal);
          commitModalChecklist(viewModal, state.items, { immediate: true });
          tickedSectionCollapsed = !tickedSectionCollapsed;
          renderModalChecklist(state.isNew ? '' : state.id, { which: 'ticked-toggle' });
          return;
        }

        if (e.target.closest('.checklist-item-check')) {
          const check = e.target.closest('.checklist-item-check');
          const state = modalChecklistState(viewModal);
          const itemId = check.dataset.itemId;
          markModalDirty(viewModal);
          const next = reorderOnToggle(state.items, itemId);
          commitModalChecklist(viewModal, next, { immediate: true });
          renderModalChecklist(state.isNew ? '' : state.id, { itemId: itemId, which: 'input' });
          refreshOpenChecklistSurfaces();
          return;
        }

        if (e.target.closest('#modal-add-checklist-item')) {
          const state = modalChecklistState(viewModal);
          markModalDirty(viewModal);
          if (state.items.length >= 200) {
            if (window.App && window.App.showToast) window.App.showToast(t('braindump.max_items_reached'), 'warning');
            return;
          }
          const newItem = { id: generateItemId(), text: '', completed: false };
          const next = state.items.map((it) => ({ ...it }));
          const firstCompletedIdx = next.findIndex((it) => it.completed);
          if (firstCompletedIdx === -1) next.push(newItem);
          else next.splice(firstCompletedIdx, 0, newItem);
          commitModalChecklist(viewModal, next, { immediate: true });
          renderModalChecklist(state.isNew ? '' : state.id, { itemId: newItem.id, which: 'input', caret: 0 });
          return;
        }

        if (e.target.closest('.delete-item-btn')) {
          const btn = e.target.closest('.delete-item-btn');
          const state = modalChecklistState(viewModal);
          const itemId = btn.dataset.itemId;
          markModalDirty(viewModal);
          const next = state.items.filter((it) => it.id !== itemId);
          commitModalChecklist(viewModal, next, { immediate: true });
          renderModalChecklist(state.isNew ? '' : state.id);
          refreshOpenChecklistSurfaces();
          return;
        }

        if (e.target.closest('#modal-convert-type-btn')) {
          setActionsSheetOpen(false);
          setAiToolbarOpen(false);
          const id = viewModal.dataset.id;
          const isNew = viewModal.dataset.isNew === 'true' || !id;

          if (isNew) {
            const isChecklist = viewModal.dataset.type === 'checklist';
            const editorContainer = document.getElementById('view-braindump-editor-container');
            const chkContainer = document.getElementById('view-braindump-checklist-container');

            if (viewModal.classList) viewModal.classList.remove('reorder-mode');

            if (isChecklist) {
              const fallbackText = itemsToPlainText(modalNewChecklistItems);
              viewModal.dataset.type = 'note';
              updateConvertTypeButton(false);
              if (chkContainer) chkContainer.style.display = 'none';
              if (editorContainer) editorContainer.style.display = 'flex';
              syncAiControlForType(false);
              ensureModalQuill(viewModal);
              syncEditorWritingPrompt(viewModal);
              isPopulatingModal = true;
              try {
                const convertedHtml = window.sanitizeHTML(fallbackText.replace(/\n/g, '<br>'));
                if (window.modalQuillInstance) {
                  if (window.modalQuillInstance.clipboard && typeof window.modalQuillInstance.clipboard.convert === 'function' && typeof window.modalQuillInstance.setContents === 'function') {
                    window.modalQuillInstance.setContents(window.modalQuillInstance.clipboard.convert(convertedHtml), 'silent');
                  } else if (window.modalQuillInstance.root) {
                    window.modalQuillInstance.root.innerHTML = convertedHtml;
                  }
                  if (typeof window.modalQuillInstance.update === 'function') {
                    window.modalQuillInstance.update('silent');
                  }
                } else {
                  const editor = document.getElementById('view-braindump-editor');
                  if (editor) editor.innerHTML = convertedHtml;
                }
              } finally {
                isPopulatingModal = false;
              }
            } else {
              const editor = viewModal.querySelector ? viewModal.querySelector('#view-braindump-editor') : null;
              let currentText = '';
              if (window.modalQuillInstance && typeof window.modalQuillInstance.getText === 'function') {
                currentText = window.modalQuillInstance.getText();
              } else if (editor) {
                currentText = editor.innerText || editor.textContent || '';
              }
              modalNewChecklistItems = plainTextToItems(currentText);
              if (modalNewChecklistItems.length === 0) {
                modalNewChecklistItems = [{ id: generateItemId(), text: '', completed: false }];
              }
              viewModal.dataset.type = 'checklist';
              updateConvertTypeButton(true);
              if (editorContainer) editorContainer.style.display = 'none';
              syncAiControlForType(true);
              if (chkContainer) {
                chkContainer.style.display = 'flex';
                renderModalChecklist('');
              }
            }
            markModalDirty(viewModal);
            if (window.lucide) window.lucide.createIcons({ root: viewModal });
            return;
          }

          const item = window.MJStorage.getItem('mj_braindump', id);
          if (!item) return;

          if (item.type === 'checklist') {
            const priorSnapshot = openedModalSnapshot;
            const fallbackText = itemsToPlainText(item.items || []);
            if (!writeEditorFields(id, {
              type: 'note',
              items: [],
              text: fallbackText,
              keepAsNote: true
            })) return;
            openThoughtModal(id);
            if (priorSnapshot && priorSnapshot.id === id) openedModalSnapshot = priorSnapshot;
            markModalDirty(viewModal);
            if (document.getElementById('section-braindump') && document.getElementById('section-braindump').classList.contains('active')) render();
            if (document.getElementById('section-dashboard') && document.getElementById('section-dashboard').classList.contains('active') && window.Dashboard) window.Dashboard.render();
          } else {
            const priorSnapshot = openedModalSnapshot;
            const editor = viewModal.querySelector ? viewModal.querySelector('#view-braindump-editor') : null;
            let currentText = '';
            if (window.modalQuillInstance && typeof window.modalQuillInstance.getText === 'function') {
              currentText = window.modalQuillInstance.getText();
            } else if (window.modalQuillInstance && window.modalQuillInstance.root) {
              currentText = window.modalQuillInstance.root.innerHTML;
            } else if (editor) {
              currentText = editor.innerHTML;
            } else {
              currentText = item.text || '';
            }
            if (!currentText || !currentText.trim()) {
              currentText = item.text || '';
            }
            const newItems = plainTextToItems(currentText);
            const fallbackText = itemsToPlainText(newItems);
            if (!writeEditorFields(id, {
              type: 'checklist',
              items: newItems,
              text: fallbackText,
              keepAsNote: false
            })) return;
            openThoughtModal(id);
            if (priorSnapshot && priorSnapshot.id === id) openedModalSnapshot = priorSnapshot;
            markModalDirty(viewModal);
            if (document.getElementById('section-braindump') && document.getElementById('section-braindump').classList.contains('active')) render();
            if (document.getElementById('section-dashboard') && document.getElementById('section-dashboard').classList.contains('active') && window.Dashboard) window.Dashboard.render();
          }
          return;
        }
      });

      viewModal.addEventListener('input', function(e) {
        if (e.target && e.target.id === 'view-braindump-title') {
          markModalDirty(viewModal);
          return;
        }

        if (e.target && e.target.classList && e.target.classList.contains('checklist-item-input')) {
          markModalDirty(viewModal);
          resizeChecklistInput(e.target);
          const isNew = !viewModal.dataset || viewModal.dataset.isNew === 'true' || !viewModal.dataset.id;
          commitModalChecklist(viewModal, null, { immediate: !!isNew });
        }
      });

      viewModal.addEventListener('focusout', function(e) {
        if (!e.target || !e.target.classList || !e.target.classList.contains('checklist-item-input')) return;
        const isNew = !viewModal.dataset || viewModal.dataset.isNew === 'true' || !viewModal.dataset.id;
        if (isNew) {
          commitModalChecklist(viewModal, null, { immediate: true });
          return;
        }
        if (checklistWriteTimer) commitModalChecklist(viewModal, null, { immediate: true });
      });

      viewModal.addEventListener('paste', function(e) {
        const input = e.target;
        if (!input || !input.classList || !input.classList.contains('checklist-item-input')) return;
        let pasted = '';
        if (e.clipboardData && typeof e.clipboardData.getData === 'function') {
          pasted = e.clipboardData.getData('text/plain') || e.clipboardData.getData('text') || '';
        }
        if (!pasted || pasted.indexOf('\n') === -1) return;
        if (e.preventDefault) e.preventDefault();
        const normalized = String(pasted).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        const parts = normalized.split('\n');
        if (parts.length && parts[parts.length - 1] === '') parts.pop();
        if (parts.length <= 1) return;
        const value = input.value || '';
        const start = typeof input.selectionStart === 'number' ? input.selectionStart : value.length;
        const end = typeof input.selectionEnd === 'number' ? input.selectionEnd : start;
        const before = value.slice(0, start);
        const after = value.slice(end);
        const lines = parts.map((line, index) => {
          if (index === 0) return (before + line).slice(0, 500);
          if (index === parts.length - 1) return (line + after).slice(0, 500);
          return line.slice(0, 500);
        });
        insertChecklistLines(viewModal, input.dataset ? input.dataset.itemId : '', lines);
      });

      viewModal.addEventListener('change', function(e) {
        if (e.target && e.target.classList && e.target.classList.contains('checklist-item-check')) {
          markModalDirty(viewModal);
        }
      });

      viewModal.addEventListener('keydown', function(e) {
        const onInput = e.target && e.target.classList && e.target.classList.contains('checklist-item-input');
        const onHandle = e.target && e.target.classList && e.target.classList.contains('checklist-drag-handle');
        if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.altKey && (onInput || onHandle)) {
          if (e.preventDefault) e.preventDefault();
          const itemId = e.target.dataset ? e.target.dataset.itemId : '';
          moveChecklistItemStep(viewModal, itemId, e.key === 'ArrowDown' ? 1 : -1, onHandle ? 'handle' : 'input');
          return;
        }
        if (e.key === 'Enter' && onInput) {
          if (e.preventDefault) e.preventDefault();
          const state = modalChecklistState(viewModal);
          if (state.items.length >= 200) {
            if (window.App && window.App.showToast) window.App.showToast(t('braindump.max_items_reached'), 'warning');
            return;
          }
          const itemId = e.target.dataset ? e.target.dataset.itemId : '';
          const next = state.items.map((it) => ({ ...it }));
          const currentIdx = next.findIndex((it) => it.id === itemId);
          const newItem = { id: generateItemId(), text: '', completed: currentIdx !== -1 ? !!next[currentIdx].completed : false };
          if (currentIdx !== -1) next.splice(currentIdx + 1, 0, newItem);
          else next.push(newItem);
          markModalDirty(viewModal);
          commitModalChecklist(viewModal, next, { immediate: true });
          renderModalChecklist(state.isNew ? '' : state.id, { itemId: newItem.id, which: 'input', caret: 0 });
        }
      });

      if (!modalGlobalListenersAttached && typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        modalGlobalListenersAttached = true;
        document.addEventListener('click', function(e) {
          if (isActionsSheetOpen() && !e.target.closest('#note-actions-sheet') && !e.target.closest('#note-more-actions-btn')) {
            setActionsSheetOpen(false);
          }
          if (isAiToolbarOpen() && !e.target.closest('#view-braindump-ai-toolbar') && !e.target.closest('#note-ai-toggle-btn')) {
            setAiToolbarOpen(false);
          }
        });
        document.addEventListener('keydown', function(e) {
          if (e.key === 'Escape' && viewModal.classList && viewModal.classList.contains('active')) {
            if (isActionsSheetOpen()) {
              e.preventDefault();
              e.stopPropagation();
              setActionsSheetOpen(false);
              const moreBtn = document.getElementById('note-more-actions-btn');
              if (moreBtn && typeof moreBtn.focus === 'function') moreBtn.focus();
              return;
            }
            if (isAiToolbarOpen()) {
              e.preventDefault();
              e.stopPropagation();
              setAiToolbarOpen(false);
              const aiBtn = document.getElementById('note-ai-toggle-btn');
              if (aiBtn && typeof aiBtn.focus === 'function') aiBtn.focus();
            }
          }
        }, true);
      }
    }
  }

  async function replaceSelectionWithReview(quill, triggerEl) {
    if (!quill) return;
    const range = quill.getSelection();
    if (!range || range.length === 0) {
      window.App.showToast(t('braindump.highlight_text_ai', 'Highlight some text first to use AI assist.'), 'warning');
      return;
    }

    const textToImprove = quill.getText(range.index, range.length);
    if (!textToImprove.trim()) return;
    const index = range.index;
    const length = range.length;

    if (!window.AIProvider || typeof window.AIProvider.improve !== 'function') {
      window.App.showToast(t('braindump.ai_unavailable', 'AI is unavailable. The text was not changed.'), 'error');
      return;
    }

    window.App.showToast(t('braindump.ai_improving', 'AI is improving text...'), 'success');

    try {
      const improvedText = await window.AIProvider.improve(textToImprove);
      if (!window.AIAssistant || typeof window.AIAssistant.reviewTextChange !== 'function') {
        window.App.showToast(t('braindump.review_open_failed', 'Could not open review. The text was not changed.'), 'error');
        return;
      }
      if (triggerEl && typeof triggerEl.focus === 'function') triggerEl.focus();
      window.AIAssistant.reviewTextChange({
        before: textToImprove,
        after: improvedText,
        subtitle: t('braindump.review_selection_subtitle', 'Highlighted text stays as it is until you choose Apply.'),
        onApply(finalText) {
          quill.deleteText(index, length);
          quill.insertText(index, finalText, { 'background': '#FFF9C4' });
        }
      });
    } catch (err) {
      if (err && (err.cancelled || err.fallbackAttempted || err.byokFailed || err.rateLimited || err.idempotentReplay || err.requiresAuth)) {
        return;
      }
      window.App.showToast(err.message, 'error');
    }
  }

  async function handleAIAssist(e) {
    e.preventDefault();
    await replaceSelectionWithReview(quillInstance, e.currentTarget);
  }

  function populateFolderDropdownMenu(menuEl, activeFolder) {
    if (!menuEl) return;
    const folders = window.Folders ? window.Folders.getFolders() : ['Ideas', 'Work', 'Personal'];
    const active = activeFolder || '';

    menuEl.innerHTML = `
      <button type="button" class="custom-folder-option ${!active ? 'active' : ''}" data-folder="">
        <span class="opt-left"><i data-lucide="inbox"></i> ${window.escapeHTML(t('braindump.general_folder', 'General'))}</span>
        ${!active ? '<i data-lucide="check" class="opt-check"></i>' : ''}
      </button>
      ${folders.map(f => `
        <button type="button" class="custom-folder-option ${active === f ? 'active' : ''}" data-folder="${window.escapeHTML(f)}">
          <span class="opt-left" dir="auto"><i data-lucide="folder"></i> ${window.escapeHTML(translateFolderName(f))}</span>
          ${active === f ? '<i data-lucide="check" class="opt-check"></i>' : ''}
        </button>
      `).join('')}
      <div class="custom-folder-divider"></div>
      <button type="button" class="custom-folder-new-action" id="dropdown-new-folder-action">
        <i data-lucide="plus"></i> ${window.escapeHTML(t('braindump.new_folder', 'New Folder'))}...
      </button>
    `;

    if (window.lucide) window.lucide.createIcons({ root: menuEl });
  }

  function editorHost(modal) {
    if (modal && typeof modal.querySelector === 'function') {
      const inModal = modal.querySelector('#view-braindump-editor-container') || modal.querySelector('.ql-container');
      if (inModal) return inModal;
    }
    if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
      return document.getElementById('view-braindump-editor-container');
    }
    return null;
  }

  function tapIsBelowEditorText(editor, event) {
    if (!editor || typeof editor.querySelectorAll !== 'function') return false;
    const y = event && typeof event.clientY === 'number' ? event.clientY : null;
    if (y == null) return false;
    const blocks = asNodeList(editor.querySelectorAll('p, li, h1, h2, h3, h4, h5, h6, pre, blockquote'));
    const last = blocks.length ? blocks[blocks.length - 1] : editor.lastElementChild;
    if (!last || typeof last.getBoundingClientRect !== 'function') return false;
    const rect = last.getBoundingClientRect();
    if (!rect || typeof rect.bottom !== 'number') return false;
    return y > rect.bottom + 1;
  }

  function bindTapBelowText(modal) {
    const host = editorHost(modal);
    if (!host || host._mjTapToEndBound || typeof host.addEventListener !== 'function') return;
    host._mjTapToEndBound = true;
    host.addEventListener('pointerup', function(e) {
      const quill = window.modalQuillInstance;
      if (!quill || typeof quill.focus !== 'function' || typeof quill.setSelection !== 'function' || typeof quill.getLength !== 'function') return;
      const target = e && e.target;
      if (target && typeof target.closest === 'function') {
        if (target.closest('.ql-toolbar')) return;
        if (target.closest('button, a, input, textarea, select, label')) return;
        const editor = target.closest('.ql-editor');
        if (editor && !tapIsBelowEditorText(editor, e)) return;
      }
      quill.focus();
      const len = quill.getLength();
      quill.setSelection(typeof len === 'number' ? len : 0, 0, 'user');
    });
  }

  function readKbInsetPx() {
    if (typeof document === 'undefined' || !document.documentElement || !document.documentElement.style || typeof document.documentElement.style.getPropertyValue !== 'function') {
      return 0;
    }
    const val = parseFloat(document.documentElement.style.getPropertyValue('--kb-inset'));
    return Number.isFinite(val) && val > 0 ? val : 0;
  }

  let activeCaretKbObserver = null;
  let activeCaretVvTarget = null;
  let activeCaretVvHandler = null;
  let activeCaretRafFrame = 0;

  function disconnectCaretKbObserver() {
    if (activeCaretRafFrame && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      try {
        window.cancelAnimationFrame(activeCaretRafFrame);
      } catch (e) {}
      activeCaretRafFrame = 0;
    }
    if (activeCaretKbObserver && typeof activeCaretKbObserver.disconnect === 'function') {
      try {
        activeCaretKbObserver.disconnect();
      } catch (e) {}
    }
    activeCaretKbObserver = null;
    if (activeCaretVvTarget && activeCaretVvHandler && typeof activeCaretVvTarget.removeEventListener === 'function') {
      try {
        activeCaretVvTarget.removeEventListener('resize', activeCaretVvHandler);
      } catch (e) {}
    }
    activeCaretVvTarget = null;
    activeCaretVvHandler = null;
  }

  function bindCaretAboveKeyboard(quill) {
    if (!quill || typeof quill.on !== 'function') return;
    disconnectCaretKbObserver();

    if (!quill._mjScheduleCaret) {
      function keepCaretVisible() {
        if (typeof quill.getSelection !== 'function' || typeof quill.getBounds !== 'function') return;
        const hasVv = typeof window !== 'undefined' && window.visualViewport && typeof window.visualViewport.height === 'number';
        const hasInnerH = typeof window !== 'undefined' && typeof window.innerHeight === 'number';
        if (!hasVv && !hasInnerH) return;
        const range = quill.getSelection();
        if (!range || typeof range.index !== 'number') return;
        const bounds = quill.getBounds(range.index);
        if (!bounds || typeof bounds.bottom !== 'number') return;
        // Quill 1.3.7 getBounds is relative to quill.container, so the caret's
        // viewport position uses that box. The limit is the visible ceiling above
        // the scrolling container bottom, translated sheet footer, and keyboard inset.
        const origin = (quill.container && typeof quill.container.getBoundingClientRect === 'function')
          ? quill.container
          : quill.root;
        if (!origin || typeof origin.getBoundingClientRect !== 'function') return;
        const originRect = origin.getBoundingClientRect();
        if (!originRect || typeof originRect.top !== 'number') return;
        const caretBottom = originRect.top + bounds.bottom;

        const vvH = hasVv ? window.visualViewport.height : window.innerHeight;
        const layoutH = hasInnerH ? window.innerHeight : vvH;
        const kbInset = readKbInsetPx();
        const effectiveViewportH = kbInset > 0 ? Math.min(vvH, Math.max(0, layoutH - kbInset)) : vvH;
        const vvLimit = effectiveViewportH - 16;

        const scroller = (quill.scrollingContainer && quill.scrollingContainer !== quill.root && typeof quill.scrollingContainer.scrollTop === 'number')
          ? quill.scrollingContainer
          : (typeof document !== 'undefined' && typeof document.querySelector === 'function'
            ? document.querySelector('#modal-view-braindump .modal-body')
            : null);
        let limit = vvLimit;
        if (scroller && typeof scroller.getBoundingClientRect === 'function') {
          const scrollRect = scroller.getBoundingClientRect();
          if (scrollRect && typeof scrollRect.bottom === 'number') limit = Math.min(limit, scrollRect.bottom - 8);
        }

        if (kbInset > 0) {
          const footerEl = (typeof document !== 'undefined' && typeof document.querySelector === 'function')
            ? document.querySelector('#modal-view-braindump .note-sheet-footer')
            : null;
          const footerRect = footerEl && typeof footerEl.getBoundingClientRect === 'function'
            ? footerEl.getBoundingClientRect()
            : null;
          if (footerRect && typeof footerRect.top === 'number' && footerRect.height > 0) {
            limit = Math.min(limit, footerRect.top - 8);
          } else {
            const footerHeight = (footerEl && typeof footerEl.offsetHeight === 'number' && footerEl.offsetHeight > 0)
              ? footerEl.offsetHeight
              : 56;
            limit = Math.min(limit, effectiveViewportH - footerHeight - 8);
          }
        }

        if (caretBottom <= limit) return;
        if (!scroller || typeof scroller.scrollTop !== 'number') return;
        scroller.scrollTop += caretBottom - limit;
      }

      quill._mjScheduleCaret = function scheduleKeepCaretVisible() {
        if (activeCaretRafFrame) return;
        const run = () => {
          activeCaretRafFrame = 0;
          keepCaretVisible();
        };
        if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
          activeCaretRafFrame = window.requestAnimationFrame(run) || 1;
        } else {
          run();
        }
      };
    }

    const scheduleKeepCaretVisible = quill._mjScheduleCaret;

    if (!quill._mjCaretBound) {
      quill._mjCaretBound = true;
      quill.on('selection-change', function(range, _oldRange, source) {
        if (source !== 'user' || !range) return;
        scheduleKeepCaretVisible();
      });
      quill.on('text-change', function(_delta, _oldDelta, source) {
        if (source !== 'user') return;
        scheduleKeepCaretVisible();
      });
      if (quill.root && typeof quill.root.addEventListener === 'function') {
        quill.root.addEventListener('focus', function() {
          scheduleKeepCaretVisible();
        });
      }
    }

    if (typeof window !== 'undefined' && window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
      activeCaretVvTarget = window.visualViewport;
      activeCaretVvHandler = scheduleKeepCaretVisible;
      window.visualViewport.addEventListener('resize', scheduleKeepCaretVisible);
    }
    if (typeof document !== 'undefined' && document.documentElement && typeof MutationObserver === 'function') {
      let lastKb = readKbInsetPx();
      activeCaretKbObserver = new MutationObserver(() => {
        const nextKb = readKbInsetPx();
        if (nextKb !== lastKb) {
          lastKb = nextKb;
          if (typeof quill.hasFocus !== 'function' || quill.hasFocus()) {
            scheduleKeepCaretVisible();
          }
        }
      });
      activeCaretKbObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['style']
      });
    }
  }

  function onModalClosed() {
    cancelChecklistWriteTimer();
    disconnectCaretKbObserver();
    setActionsSheetOpen(false);
    setAiToolbarOpen(false);
    openedModalSnapshot = null;
    syncNoteSaveStatus(null, 'clean');
  }

  function ensureModalQuill(modal) {
    if (window.Quill && !window.modalQuillInstance) {
      window.modalQuillInstance = new Quill('#view-braindump-editor', {
        theme: 'snow',
        scrollingContainer: '#modal-view-braindump .modal-body',
        placeholder: t('braindump.start_writing', 'Start writing...'),
        modules: {
          toolbar: [
            ['bold', 'italic', 'underline', 'strike'],
            [{ 'background': [] }],
            [{ 'list': 'bullet' }],
            ['clean'],
            ['ai-assist', 'voice-dictate']
          ]
        }
      });
      window.modalQuillInstance.root.setAttribute('dir', 'auto');

      const toolbar = modal.querySelector('.ql-toolbar');
      if (toolbar) {
        toolbar.style.border = 'none';
        toolbar.style.borderBottom = 'none';
      }
      const container = modal.querySelector('.ql-container');
      if (container) container.style.border = 'none';

      const aiBtn = modal.querySelector('.ql-ai-assist');
      if (aiBtn) {
        aiBtn.innerHTML = '<i data-lucide="sparkles" style="width: 14px; height: 14px; pointer-events: none; color: inherit;"></i>';
        aiBtn.style.display = 'flex';
        aiBtn.style.alignItems = 'center';
        aiBtn.style.justifyContent = 'center';
        aiBtn.addEventListener('click', (evt) => {
          evt.preventDefault();
          replaceSelectionWithReview(window.modalQuillInstance, aiBtn);
        });
      }

      const voiceBtn = modal.querySelector('.ql-voice-dictate');
      if (voiceBtn && window.Voice && window.Voice.isSupported) {
        voiceBtn.innerHTML = '<i data-lucide="mic" style="width: 14px; height: 14px; pointer-events: none; color: inherit;"></i>';
        voiceBtn.style.display = 'flex';
        voiceBtn.style.alignItems = 'center';
        voiceBtn.style.justifyContent = 'center';
        voiceBtn.addEventListener('click', (evt) => {
          evt.preventDefault();
          if (window.Voice.isRecording) {
            window.Voice.stop();
            voiceBtn.classList.remove('recording');
            voiceBtn.style.color = '';
          } else {
            voiceBtn.classList.add('recording');
            voiceBtn.style.color = 'red';
            window.App.showToast(t('braindump.listening', 'Listening...'), 'info');
            window.Voice.start((final, interim) => {
              if (final && !interim) {
                const range = window.modalQuillInstance.getSelection(true);
                window.modalQuillInstance.insertText(range.index, final + ' ');
              }
            }, () => {
              voiceBtn.classList.remove('recording');
              voiceBtn.style.color = '';
            });
          }
        });
      }

      if (window.lucide) window.lucide.createIcons({ root: toolbar });
      labelQuillToolbar(toolbar);
    }
    bindTapBelowText(modal);
    bindCaretAboveKeyboard(window.modalQuillInstance);
    syncEditorWritingPrompt(modal);
    if (window.modalQuillInstance && typeof window.modalQuillInstance.on === 'function' && !window.modalQuillInstance._mjDirtyBound) {
      window.modalQuillInstance._mjDirtyBound = true;
      window.modalQuillInstance.on('text-change', function(_delta, _oldDelta, source) {
        if (!isPopulatingModal && source !== 'api' && source !== 'silent') {
          const targetModal = typeof document !== 'undefined' ? document.getElementById('modal-view-braindump') : null;
          markModalDirty(targetModal);
        }
      });
    }
    return window.modalQuillInstance;
  }

  function openThoughtModal(id) {
    let item = window.MJStorage.getItem('mj_braindump', id);
    if (!item) return;

    if (item.type === 'checklist') {
      const curItems = Array.isArray(item.items) ? item.items : [];
      if (curItems.length === 0 && item.text && /\[([ xX])\]/.test(item.text)) {
        const rebuilt = plainTextToItems(item.text);
        if (rebuilt.length > 0) {
          window.MJStorage.updateItem('mj_braindump', id, { items: rebuilt });
          item = window.MJStorage.getItem('mj_braindump', id) || { ...item, items: rebuilt };
        }
      }
    } else if (item.text && !item.keepAsNote) {
      // A plain note whose every non-empty line is a "[ ]"/"[x]" marker is a checklist
      // saved as text (typed or pasted markdown). Open it as an interactive checklist
      // instead of showing the raw markers.
      const plainLines = String(item.text)
        .replace(/<\/(p|div|li|h[1-6]|blockquote|tr)>/gi, '\n')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]*>?/gm, ' ')
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean);
      if (plainLines.length > 0 && plainLines.every(l => /^(?:[-*]\s*)?\[[ xX]\]/.test(l))) {
        const rebuilt = plainTextToItems(item.text);
        if (rebuilt.length > 0) {
          window.MJStorage.updateItem('mj_braindump', id, { type: 'checklist', items: rebuilt });
          item = window.MJStorage.getItem('mj_braindump', id) || { ...item, type: 'checklist', items: rebuilt };
        }
      }
    }

    const modal = typeof document !== 'undefined' ? document.getElementById('modal-view-braindump') : null;
    if (!modal) return;
    if (modal.classList) modal.classList.remove('reorder-mode');
    setActionsSheetOpen(false);
    captureModalSnapshot(item, false);
    if (modal.dataset) {
      modal.dataset.id = id;
      modal.dataset.isNew = 'false';
      modal.dataset.type = item.type || 'note';
      modal.dataset.dirty = '';
    }
    const titleInput = typeof modal.querySelector === 'function' ? modal.querySelector('#view-braindump-title') : null;
    if (titleInput) titleInput.value = item.title || '';

    const isChecklist = item.type === 'checklist';
    const editorContainer = document.getElementById('view-braindump-editor-container');
    const chkContainer = document.getElementById('view-braindump-checklist-container');

    updateConvertTypeButton(isChecklist);
    syncAiControlForType(isChecklist);

    if (isChecklist) {
      if (editorContainer && editorContainer.style) editorContainer.style.display = 'none';
      if (chkContainer && chkContainer.style) {
        chkContainer.style.display = 'flex';
        renderModalChecklist(id);
      }
    } else {
      if (chkContainer && chkContainer.style) chkContainer.style.display = 'none';
      if (editorContainer && editorContainer.style) editorContainer.style.display = 'flex';

      ensureModalQuill(modal);
      syncEditorWritingPrompt(modal);

      isPopulatingModal = true;
      try {
        const cleanHtml = window.sanitizeHTML(item.text || '');
        if (window.modalQuillInstance) {
          if (window.modalQuillInstance.clipboard && typeof window.modalQuillInstance.clipboard.convert === 'function' && typeof window.modalQuillInstance.setContents === 'function') {
            const delta = window.modalQuillInstance.clipboard.convert(cleanHtml);
            window.modalQuillInstance.setContents(delta, 'silent');
          } else if (window.modalQuillInstance.root) {
            window.modalQuillInstance.root.innerHTML = cleanHtml;
          }
          if (typeof window.modalQuillInstance.update === 'function') {
            window.modalQuillInstance.update('silent');
          }
          if (window.modalQuillInstance.history && typeof window.modalQuillInstance.history.clear === 'function') {
            window.modalQuillInstance.history.clear();
          }
        } else {
          const editorEl = document.getElementById('view-braindump-editor');
          if (editorEl) editorEl.innerHTML = cleanHtml;
        }
      } finally {
        isPopulatingModal = false;
      }
    }

    const dateEl = document.getElementById('view-braindump-date');
    if (dateEl) {
      dateEl.textContent = (window.I18n && typeof window.I18n.formatDate === 'function')
        ? window.I18n.formatDate(item.createdAt)
        : new Date(item.createdAt).toLocaleDateString();
    }

    const modalMenu = document.getElementById('view-folder-dropdown-menu');
    const modalHidden = document.getElementById('view-braindump-folder');
    const modalLabel = document.getElementById('view-folder-selected-name');
    if (modalHidden && modalLabel) {
      modalHidden.value = item.folder || '';
      modalLabel.textContent = item.folder ? translateFolderName(item.folder) : t('braindump.general_folder', 'General');
      populateFolderDropdownMenu(modalMenu, item.folder || '');
    }

    applyModalColor(modal, item.color || '#FFF9C4');

    const relatedContainer = document.getElementById('view-braindump-related');
    const relatedList = document.getElementById('view-braindump-related-list');
    if (relatedContainer && relatedContainer.style) relatedContainer.style.display = 'none';
    if (relatedList) relatedList.innerHTML = '';
    if (!isChecklist && relatedContainer && relatedList && window.AINotes && typeof window.AINotes.findRelated === 'function') {
      const requestId = id;
      window.AINotes.findRelated(item.text, id, 3).then(related => {
        const current = typeof document !== 'undefined' ? document.getElementById('modal-view-braindump') : null;
        if (!current || !current.dataset || current.dataset.id !== requestId) return;
        if (current.dataset.type === 'checklist') return;
        if (!Array.isArray(related) || related.length === 0) {
          relatedContainer.style.display = 'none';
          relatedList.innerHTML = '';
          return;
        }
        relatedContainer.style.display = 'block';
        relatedList.innerHTML = related.map(r => `
              <div class="related-thought-item" data-id="${window.escapeHTML(r.id)}" style="background: var(--bg-tertiary); padding: 0.5rem; border-radius: var(--radius-sm); font-size: 0.85rem; cursor: pointer; border: 1px solid var(--border); color: var(--text-primary);">
                <strong style="display:block; margin-bottom: 2px;">${window.escapeHTML((r.rawItem && r.rawItem.title) || 'Thought')} <span style="opacity: 0.5; font-size: 0.7rem; font-weight: normal;">(Match: ${Math.round(r.score * 100)}%)</span></strong>
                <span style="opacity: 0.8; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${window.escapeHTML((r.rawItem && r.rawItem.text) ? r.rawItem.text.replace(/<[^>]*>?/gm, '') : r.text)}</span>
              </div>
            `).join('');
        relatedList.onclick = (evt) => {
          const itemEl = evt.target.closest('.related-thought-item');
          if (itemEl && itemEl.dataset.id) {
            const targetId = itemEl.dataset.id;
            window.App.closeModal('modal-view-braindump');
            setTimeout(() => window.BrainDump.openThoughtModal(targetId), 300);
          }
        };
      }).catch(() => {});
    }

    if (modal.dataset) modal.dataset.dirty = '';
    syncNoteSaveStatus(modal, 'clean');
    syncNoteHeaderActions(modal, item, false);
    if (window.lucide) window.lucide.createIcons({ root: modal });
    if (window.App && typeof window.App.openModal === 'function') {
      window.App.openModal('modal-view-braindump');
    }
  }

  function isRtlDocument() {
    if (typeof document === 'undefined' || !document.documentElement || typeof document.documentElement.getAttribute !== 'function') return false;
    return document.documentElement.getAttribute('dir') === 'rtl';
  }

  function masonryMeasureOptions() {
    let compact = false;
    if (typeof document !== 'undefined' && document.documentElement && typeof document.documentElement.getAttribute === 'function') {
      compact = document.documentElement.getAttribute('data-density') === 'compact';
    }
    return {
      narrowMax: 300,
      mobileMax: 768,
      minCol: compact ? 240 : 280,
      gap: compact ? 12 : 24
    };
  }

  function masonryAvailableWidth() {
    if (container && typeof container.querySelector === 'function') {
      const grid = container.querySelector('.braindump-grid');
      if (grid && grid.clientWidth) return grid.clientWidth;
    }
    if (container && container.clientWidth) return container.clientWidth;
    if (typeof window !== 'undefined' && window.innerWidth) return window.innerWidth;
    return 0;
  }

  function masonryColumnCount(width, options) {
    const opts = options || {};
    const w = Math.max(0, Number(width) || 0);
    const narrowMax = opts.narrowMax != null ? opts.narrowMax : 300;
    const mobileMax = opts.mobileMax != null ? opts.mobileMax : 768;
    const minCol = opts.minCol != null ? opts.minCol : 280;
    const gap = opts.gap != null ? opts.gap : 24;
    if (w < narrowMax) return 1;
    if (w < mobileMax) return 2;
    const count = Math.floor((w + gap) / (minCol + gap));
    return Math.max(1, count);
  }

  function distributeMasonry(heights, columnCount) {
    const n = Math.max(1, columnCount | 0);
    const columns = [];
    const colHeights = [];
    for (let c = 0; c < n; c++) {
      columns.push([]);
      colHeights.push(0);
    }
    const list = Array.isArray(heights) ? heights : [];
    for (let i = 0; i < list.length; i++) {
      let target = 0;
      for (let c = 1; c < n; c++) {
        if (colHeights[c] < colHeights[target]) target = c;
      }
      columns[target].push(i);
      const raw = Number(list[i]);
      colHeights[target] += Number.isFinite(raw) && raw > 0 ? raw : 1;
    }
    return columns;
  }

  function mirrorMasonryColumns(columns) {
    return (Array.isArray(columns) ? columns : []).map(col => (Array.isArray(col) ? col.slice() : [])).reverse();
  }

  function buildMasonryMarkup(cardMarkupList, options) {
    const opts = options || {};
    const viewMode = opts.viewMode || 'grid';
    const items = Array.isArray(cardMarkupList) ? cardMarkupList : [];
    if (viewMode === 'list') {
      return `<div class="braindump-grid braindump-list-view">${items.join('')}</div>`;
    }
    if (!items.length) {
      return `<div class="braindump-grid">${opts.emptyHtml || ''}</div>`;
    }
    const width = Number(opts.width);
    const measured = Number.isFinite(width) ? width : masonryAvailableWidth();
    const count = masonryColumnCount(measured, opts);
    const heights = Array.isArray(opts.heights) && opts.heights.length === items.length
      ? opts.heights
      : items.map(() => 0);
    const columns = distributeMasonry(heights, count);
    const rtlAttr = opts.rtl ? ' data-masonry-rtl="true"' : '';
    const cols = columns.map((idxs, colIndex) => {
      const inner = idxs.map(i => items[i]).join('');
      return `<div class="braindump-masonry-col" data-masonry-col="${colIndex}">${inner}</div>`;
    }).join('');
    return `<div class="braindump-grid braindump-masonry"${rtlAttr}>${cols}</div>`;
  }

  function renderBinActionsMarkup(menuId, moreLabel) {
    const restoreLabel = window.escapeHTML(t('braindump.restore', 'Restore'));
    const deleteForeverLabel = window.escapeHTML(t('braindump.delete_forever', 'Delete forever'));
    return `
      <div class="braindump-card-actions" style="display: flex; gap: 0.5rem; margin-inline-start: auto;">
        <button type="button" class="btn-icon card-more-btn" aria-label="${moreLabel}" title="${moreLabel}" aria-haspopup="menu" aria-expanded="false" aria-controls="${menuId}"><i data-lucide="more-horizontal" aria-hidden="true"></i></button>
        <div class="card-actions-menu" id="${menuId}" role="menu" aria-label="${moreLabel}" hidden>
          <button type="button" class="card-action-item bin-restore-btn" role="menuitem" tabindex="-1"><i data-lucide="rotate-ccw" aria-hidden="true"></i><span>${restoreLabel}</span></button>
          <button type="button" class="card-action-item bin-delete-forever-btn" role="menuitem" tabindex="-1"><i data-lucide="trash-2" aria-hidden="true"></i><span>${deleteForeverLabel}</span></button>
        </div>
      </div>
    `;
  }

  function renderThoughtCard(thought, index, viewMode, showPreview, showTimestamps, options = {}) {
    const isBin = Boolean(options && options.isBin);
    const isChecklist = thought.type === 'checklist' && Array.isArray(thought.items);
    const progressStr = isChecklist ? formatProgress(thought.items) : '';
    const orderAttr = ` data-masonry-index="${index}"`;
    const cleanSnippet = isChecklist
      ? thought.items.map(it => (it.text || '').trim()).filter(Boolean).join(', ')
      : (thought.text || '').replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim();
    const ariaSnippet = isChecklist
      ? thought.items.map(it => it.text || '').filter(Boolean).join(' ').trim().slice(0, 45)
      : cleanSnippet.slice(0, 45).trim();
    const ariaTitle = (thought.title || ariaSnippet || t('braindump.untitled_note', 'Untitled Note')).trim();
    const moreLabel = window.escapeHTML(t('braindump.more_actions', 'More actions'));
    const cardAriaLabel = isBin
      ? window.escapeHTML(`${moreLabel}: ${ariaTitle}`)
      : window.escapeHTML(t('cards.open_note', 'Open note: {title}', { title: ariaTitle }));

    const shareLabel = window.escapeHTML(t('braindump.share_card', 'Share as card'));
    const pinLabel = window.escapeHTML(thought.pinned ? t('braindump.unpin', 'Unpin') : t('braindump.pin', 'Pin'));
    const archiveLabel = window.escapeHTML(thought.archived ? t('braindump.unarchive', 'Unarchive') : t('braindump.archive', 'Archive'));
    const deleteLabel = window.escapeHTML(t('common.delete', 'Delete'));
    const folderLabel = thought.folder ? translateFolderName(thought.folder) : '';
    const menuId = (isBin ? 'bin-card-menu-' : 'card-menu-') + window.escapeHTML(thought.id);
    const displayDate = thought.createdAt || thought.binnedAt;
    const formattedDate = (showTimestamps && displayDate)
      ? ((window.I18n && typeof window.I18n.formatDate === 'function')
          ? window.I18n.formatDate(displayDate)
          : new Date(displayDate).toLocaleDateString())
      : '';

    if (viewMode === 'list') {
      const displayTitle = thought.title ? window.escapeHTML(thought.title) : (cleanSnippet ? window.escapeHTML(cleanSnippet.slice(0, 45)) : window.escapeHTML(t('braindump.untitled_note', 'Untitled Note')));
      const snippetText = thought.title ? cleanSnippet : cleanSnippet.slice(45);
      const pinnedTitle = window.escapeHTML(t('braindump.pinned', 'Pinned'));
      const actionsMarkup = isBin ? renderBinActionsMarkup(menuId, moreLabel) : `
                <div class="list-item-actions">
                  <button class="btn-icon share-card-btn" title="${shareLabel}" aria-label="${shareLabel}" style="background:none;border:none;cursor:pointer;"><i data-lucide="share-2"></i></button>
                  <button class="btn-icon pin-btn ${thought.pinned ? 'is-pinned' : ''}" title="${pinLabel}" aria-label="${pinLabel}" aria-pressed="${!!thought.pinned}" style="background:none;border:none;cursor:pointer;"><i data-lucide="pin" style="${thought.pinned ? 'fill: currentColor;' : ''}"></i></button>
                  <button class="btn-icon archive-btn ${thought.archived ? 'is-archived' : ''}" title="${archiveLabel}" aria-label="${archiveLabel}" aria-pressed="${!!thought.archived}" style="background:none;border:none;cursor:pointer;"><i data-lucide="archive" style="color: ${thought.archived ? 'var(--accent-primary)' : 'inherit'}"></i></button>
                  <button class="btn-icon delete-btn" title="${deleteLabel}" aria-label="${deleteLabel}" style="background:none;border:none;cursor:pointer;"><i data-lucide="trash-2"></i></button>
                </div>`;
      return `
            <div class="braindump-card braindump-list-item ${isBin ? 'braindump-bin-card ' : ''}card ${!isBin && thought.id === lastAddedNoteId ? 'item-new-appear' : ''}" data-id="${window.escapeHTML(thought.id)}"${isBin ? ' data-bin="true"' : ''}${orderAttr} role="button" tabindex="0" aria-label="${cardAriaLabel}" style="border-inline-start-color: ${window.escapeHTML(thought.color || '#FFF9C4')}; cursor: pointer; position: relative; view-transition-name: braindump-${window.escapeHTML(thought.id)};">
              <div class="list-item-left">
                ${!isBin && thought.pinned ? `<span class="list-pin-indicator" title="${pinnedTitle}"><i data-lucide="pin" style="width: 13px; height: 13px; fill: currentColor;"></i></span>` : ''}
                <span class="list-item-title" dir="auto">${displayTitle}</span>
                ${isChecklist ? `<span class="checklist-progress-badge" style="margin-inline: 4px;">${progressStr}</span>` : ''}
                ${snippetText ? `
                  <span class="list-item-separator">-</span>
                  <span class="list-item-snippet" dir="auto">${window.escapeHTML(snippetText)}</span>
                ` : ''}
              </div>
              <div class="list-item-right">
                ${sampleBadgeHtml(thought)}
                ${folderLabel ? `<span class="thought-folder-tag" dir="auto"><i data-lucide="folder" style="width: 11px; height: 11px;"></i> ${window.escapeHTML(folderLabel)}</span>` : ''}
                ${showTimestamps ? `<span class="list-item-date">${window.escapeHTML(formattedDate)}</span>` : ''}
                ${actionsMarkup}
              </div>
            </div>
            `;
    }

    let cardContentHtml = '';
    if (isChecklist) {
      const untickedPreview = thought.items.filter(it => !it.completed);
      const tickedCount = thought.items.filter(it => it.completed).length;
      const shown = untickedPreview.slice(0, 8);
      const extraUnticked = untickedPreview.length > 8;
      const tickedLine = tickedCount > 0
        ? t('braindump.ticked_items_count', '+ {count} ticked items', { count: tickedCount })
        : '';
      cardContentHtml = `
              <div class="braindump-checklist-preview bd-check-preview">
                ${shown.map(it => `
                  <div class="bd-check-preview-row">
                    <span class="bd-check-box" aria-hidden="true"></span>
                    <span class="bd-check-text" dir="auto">${window.escapeHTML(it.text || '')}</span>
                  </div>
                `).join('')}
                ${extraUnticked ? '<div class="bd-check-more" aria-hidden="true">...</div>' : ''}
                ${tickedLine ? `<div class="bd-check-more">${window.escapeHTML(tickedLine)}</div>` : ''}
              </div>
            `;
    } else if (showPreview) {
      cardContentHtml = `<div class="braindump-content quill-content" style="margin-bottom: 1rem;" dir="auto">${window.sanitizeHTML(thought.text)}</div>`;
    }

    const topActionsHtml = isBin ? renderBinActionsMarkup(menuId, moreLabel) : `
              ${thought.pinned ? `<div class="braindump-pin-badge" style="display: inline-flex; align-items: center; gap: 4px; background: rgba(0,0,0,0.08); padding-inline: 8px; padding-block: 4px; border-radius: 12px; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); margin-bottom: 0.5rem;"><i data-lucide="pin" style="width: 12px; height: 12px; fill: currentColor;"></i> ${window.escapeHTML(t('braindump.pinned', 'Pinned'))}</div>` : ''}
              <div class="braindump-card-actions" style="display: flex; gap: 0.5rem; margin-inline-start: auto;">
                <button type="button" class="btn-icon card-more-btn" aria-label="${moreLabel}" title="${moreLabel}" aria-haspopup="menu" aria-expanded="false" aria-controls="${menuId}"><i data-lucide="more-horizontal" aria-hidden="true"></i></button>
                <div class="card-actions-menu" id="${menuId}" role="menu" aria-label="${moreLabel}" hidden>
                  <button type="button" class="card-action-item share-card-btn" role="menuitem" tabindex="-1"><i data-lucide="share-2" aria-hidden="true"></i><span>${shareLabel}</span></button>
                  <button type="button" class="card-action-item pin-btn" role="menuitem" tabindex="-1" aria-pressed="${thought.pinned ? 'true' : 'false'}"><i data-lucide="pin" aria-hidden="true"></i><span>${pinLabel}</span></button>
                  <button type="button" class="card-action-item archive-btn" role="menuitem" tabindex="-1" aria-pressed="${thought.archived ? 'true' : 'false'}"><i data-lucide="archive" aria-hidden="true"></i><span>${archiveLabel}</span></button>
                  <button type="button" class="card-action-item delete-btn" role="menuitem" tabindex="-1"><i data-lucide="trash-2" aria-hidden="true"></i><span>${deleteLabel}</span></button>
                </div>
                <button type="button" class="btn-icon card-action-icon share-card-btn" title="${shareLabel}" aria-label="${shareLabel}" style="background:none;border:none;cursor:pointer;"><i data-lucide="share-2" aria-hidden="true"></i></button>
                <button type="button" class="btn-icon card-action-icon pin-btn" title="${pinLabel}" aria-label="${pinLabel}" aria-pressed="${thought.pinned ? 'true' : 'false'}" style="${thought.pinned ? 'background: var(--text-primary); color: var(--bg-primary);' : 'background:none;border:none;cursor:pointer;'}"><i data-lucide="pin" aria-hidden="true" style="${thought.pinned ? 'fill: currentColor;' : ''}"></i></button>
                <button type="button" class="btn-icon card-action-icon archive-btn" title="${archiveLabel}" aria-label="${archiveLabel}" aria-pressed="${thought.archived ? 'true' : 'false'}" style="background:none;border:none;cursor:pointer;"><i data-lucide="archive" aria-hidden="true" style="color: ${thought.archived ? 'var(--accent-primary)' : 'inherit'}"></i></button>
                <button type="button" class="btn-icon card-action-icon delete-btn" title="${deleteLabel}" aria-label="${deleteLabel}" style="background:none;border:none;cursor:pointer;"><i data-lucide="trash-2" aria-hidden="true"></i></button>
              </div>`;

    return `
          <div class="braindump-card ${isBin ? 'braindump-bin-card ' : ''}card ${!isBin && thought.id === lastAddedNoteId ? 'item-new-appear' : ''}" data-id="${window.escapeHTML(thought.id)}"${isBin ? ' data-bin="true"' : ''}${orderAttr} role="button" tabindex="0" aria-label="${cardAriaLabel}" style="background-color: ${window.escapeHTML(thought.color || '#FFF9C4')}; cursor: pointer; position: relative; view-transition-name: braindump-${window.escapeHTML(thought.id)};">
            <div class="braindump-card-top" style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.5rem;">
              ${topActionsHtml}
            </div>
            ${thought.title ? `<h3 style="margin-top: 0; margin-bottom: 0.5rem; font-size: 1.2rem;" dir="auto">${window.escapeHTML(thought.title)}</h3>` : ''}
            ${cardContentHtml}
            <div class="braindump-card-meta" style="display: flex; justify-content: space-between; align-items: center; opacity: 0.8; font-size: 0.8rem; flex-wrap: wrap; gap: 0.5rem;">
              ${showTimestamps ? `<span style="opacity: 0.7;">${window.escapeHTML(formattedDate)}</span>` : '<span></span>'}
              <div style="display: inline-flex; align-items: center; gap: 0.35rem; flex-wrap: wrap;">
                ${sampleBadgeHtml(thought)}
                ${folderLabel ? `<span class="thought-folder-tag" dir="auto"><i data-lucide="folder" style="width: 11px; height: 11px;"></i> ${window.escapeHTML(folderLabel)}</span>` : ''}
              </div>
            </div>
          </div>
        `;
  }

  function renderBinArea(binEntries, viewMode, showPreview, showTimestamps) {
    const list = Array.isArray(binEntries) ? binEntries : [];
    if (!list.length) {
      const listClass = viewMode === 'list' ? ' braindump-list-view' : '';
      const empty = `
        <div class="empty-state empty-state-block" style="grid-column: 1 / -1; width: 100%;">
          <i data-lucide="trash-2" class="empty-state-icon" aria-hidden="true"></i>
          <h3 class="empty-state-title">${window.escapeHTML(t('braindump.bin_empty_title', 'The Bin is empty'))}</h3>
          <p class="empty-state-subtitle">${window.escapeHTML(t('braindump.bin_hint', 'Deleted notes stay in the Bin on this device until you delete them forever.'))}</p>
        </div>
      `;
      return `<div class="braindump-grid${listClass}">${empty}</div>`;
    }
    const cards = list.map((thought, index) => renderThoughtCard(thought, index, viewMode, showPreview, showTimestamps, { isBin: true }));
    return buildMasonryMarkup(cards, Object.assign({
      viewMode,
      width: masonryAvailableWidth(),
      rtl: isRtlDocument()
    }, masonryMeasureOptions()));
  }

  function renderNotesArea(thoughts, viewMode, showPreview, showTimestamps, totalThoughtsCount) {
    const list = Array.isArray(thoughts) ? thoughts : [];
    if (!list.length) {
      const listClass = viewMode === 'list' ? ' braindump-list-view' : '';
      const isEmptyWorkspace = totalThoughtsCount === 0;
      const emptyTitle = isEmptyWorkspace
        ? t('braindump.empty_title', 'No notes yet')
        : t('braindump.no_thoughts_found', 'No notes found.');
      const emptySubtitle = isEmptyWorkspace
        ? t('braindump.empty_subtitle', 'Jot down a quick note, checklist, or idea before it slips away.')
        : t('braindump.empty_filtered_subtitle', 'No notes match this folder or filter yet.');
      const empty = `
        <div class="empty-state empty-state-block" style="grid-column: 1 / -1; width: 100%;">
          <i data-lucide="lightbulb" class="empty-state-icon" aria-hidden="true"></i>
          <h3 class="empty-state-title">${window.escapeHTML(emptyTitle)}</h3>
          <p class="empty-state-subtitle">${window.escapeHTML(emptySubtitle)}</p>
          <button type="button" class="btn btn-primary empty-state-cta" data-empty-action="add-thought">${window.escapeHTML(t('braindump.new_note', 'New note'))}</button>
        </div>
      `;
      return `<div class="braindump-grid${listClass}">${empty}</div>`;
    }
    const pinned = list.filter(thought => thought && thought.pinned);
    const others = list.filter(thought => thought && !thought.pinned);
    const groups = (pinned.length && others.length)
      ? [
          { label: t('braindump.section_pinned', 'Pinned'), items: pinned },
          { label: t('braindump.section_others', 'Others'), items: others }
        ]
      : [{ label: '', items: list }];
    const markup = groups.map(group => {
      const cards = group.items.map((thought, index) => renderThoughtCard(thought, index, viewMode, showPreview, showTimestamps));
      const grid = buildMasonryMarkup(cards, Object.assign({
        viewMode,
        width: masonryAvailableWidth(),
        rtl: isRtlDocument()
      }, masonryMeasureOptions()));
      if (!group.label) return grid;
      return `<h3 class="braindump-section-heading">${window.escapeHTML(group.label)}</h3>${grid}`;
    }).join('');
    if (groups.length > 1) return `<div class="braindump-note-sections">${markup}</div>`;
    return markup;
  }

  let masonryResizeBound = false;
  let masonryFontBound = false;
  let masonryObserver = null;
  let masonryFrame = 0;
  let masonryApplying = false;
  const masonryPasses = new Map();

  function cardMasonryIndex(card) {
    if (!card || typeof card.getAttribute !== 'function') return 0;
    const value = Number(card.getAttribute('data-masonry-index'));
    return Number.isFinite(value) ? value : 0;
  }

  function cardOffsetHeight(card) {
    if (!card) return 0;
    const h = Number(card.offsetHeight);
    if (Number.isFinite(h) && h > 0) return h;
    if (typeof card.getBoundingClientRect === 'function') {
      const rect = card.getBoundingClientRect();
      if (rect && Number(rect.height) > 0) return Number(rect.height);
    }
    return 0;
  }

  function masonryColumnsOf(grid) {
    return Array.from(grid.children || []).filter(el => el.classList && el.classList.contains('braindump-masonry-col'));
  }

  function readMasonryAssignment(grid) {
    return masonryColumnsOf(grid).map(col => {
      return Array.from(col.children || [])
        .filter(el => el.classList && el.classList.contains('braindump-card'))
        .map(cardMasonryIndex);
    });
  }

  function assignmentKey(columns) {
    return columns.map(col => col.join('.')).join('|');
  }

  function syncMasonryRtlFlag(grid) {
    if (!grid || typeof grid.setAttribute !== 'function') return;
    if (isRtlDocument()) grid.setAttribute('data-masonry-rtl', 'true');
    else if (typeof grid.removeAttribute === 'function') grid.removeAttribute('data-masonry-rtl');
  }

  function applyMasonryColumns(grid, cards, columns) {
    const doc = (grid && grid.ownerDocument) || (typeof document !== 'undefined' ? document : null);
    let cols = masonryColumnsOf(grid);
    while (cols.length < columns.length) {
      if (!doc || typeof doc.createElement !== 'function') return;
      const col = doc.createElement('div');
      col.className = 'braindump-masonry-col';
      if (typeof col.setAttribute === 'function') col.setAttribute('data-masonry-col', String(cols.length));
      grid.appendChild(col);
      cols.push(col);
    }
    while (cols.length > columns.length) {
      const extra = cols.pop();
      Array.from(extra.children || []).forEach(child => {
        if (cols[0] && typeof cols[0].appendChild === 'function') cols[0].appendChild(child);
      });
      if (extra.parentElement && typeof extra.parentElement.removeChild === 'function') {
        extra.parentElement.removeChild(extra);
      }
    }
    columns.forEach((idxs, colIndex) => {
      const col = cols[colIndex];
      if (!col) return;
      if (typeof col.setAttribute === 'function') col.setAttribute('data-masonry-col', String(colIndex));
      idxs.forEach(index => {
        const card = cards[index];
        if (card && typeof col.appendChild === 'function') col.appendChild(card);
      });
    });
    syncMasonryRtlFlag(grid);
  }

  function rebalanceGrid(grid) {
    if (!grid || !grid.classList || !grid.classList.contains('braindump-masonry')) return;
    if (grid.classList.contains('braindump-list-view')) return;
    const cards = [];
    masonryColumnsOf(grid).forEach(col => {
      Array.from(col.children || []).forEach(child => {
        if (child.classList && child.classList.contains('braindump-card')) cards.push(child);
      });
    });
    if (!cards.length) return;
    cards.sort((a, b) => cardMasonryIndex(a) - cardMasonryIndex(b));
    const width = grid.clientWidth || masonryAvailableWidth();
    const widthKey = String(Math.round(Number(width) || 0));
    const heights = cards.map(cardOffsetHeight);
    const columns = distributeMasonry(heights, masonryColumnCount(width, masonryMeasureOptions()));
    syncMasonryRtlFlag(grid);
    const nextKey = widthKey + ':' + assignmentKey(columns);
    const sameShape = masonryColumnsOf(grid).length === columns.length
      && assignmentKey(readMasonryAssignment(grid)) === assignmentKey(columns);
    if (sameShape) {
      masonryPasses.delete(nextKey);
      return;
    }
    const passes = masonryPasses.get(nextKey) || 0;
    if (passes >= 3) return;
    masonryPasses.set(nextKey, passes + 1);
    if (findOpenCardMenu()) closeCardMenu();
    applyMasonryColumns(grid, cards, columns);
  }

  function rebalanceMasonryGrids() {
    if (masonryApplying || !container || typeof container.querySelectorAll !== 'function') return;
    masonryApplying = true;
    try {
      const grids = container.querySelectorAll('.braindump-grid.braindump-masonry');
      const list = grids && typeof grids.forEach === 'function' ? grids : Array.from(grids || []);
      list.forEach(rebalanceGrid);
    } finally {
      masonryApplying = false;
    }
  }

  function scheduleMasonry() {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      if (masonryFrame) return;
      masonryFrame = window.requestAnimationFrame(() => {
        masonryFrame = 0;
        rebalanceMasonryGrids();
      });
      return;
    }
    rebalanceMasonryGrids();
  }

  function handleMasonryResize() {
    if (findOpenCardMenu()) closeCardMenu();
    scheduleMasonry();
  }

  function bindMasonryWatchers() {
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && !masonryResizeBound) {
      masonryResizeBound = true;
      window.addEventListener('resize', handleMasonryResize);
    }
    if (typeof document !== 'undefined' && document.fonts && !masonryFontBound) {
      masonryFontBound = true;
      if (typeof document.fonts.addEventListener === 'function') {
        document.fonts.addEventListener('loadingdone', scheduleMasonry);
      }
      if (document.fonts.ready && typeof document.fonts.ready.then === 'function') {
        document.fonts.ready.then(() => scheduleMasonry()).catch(() => {});
      }
    }
    if (typeof ResizeObserver === 'function' && container && !masonryObserver) {
      let lastObservedWidth = null;
      masonryObserver = new ResizeObserver((entries) => {
        const entry = entries && entries[0];
        const nextWidth = entry && entry.contentRect
          ? Math.round(entry.contentRect.width)
          : Math.round(container.clientWidth || 0);
        if (lastObservedWidth !== null && nextWidth !== lastObservedWidth) {
          if (findOpenCardMenu()) closeCardMenu();
        }
        lastObservedWidth = nextWidth;
        scheduleMasonry();
      });
      masonryObserver.observe(container);
    }
  }

  function notesSurfaceIsMobile() {
    const width = (typeof window !== 'undefined' && typeof window.innerWidth === 'number') ? window.innerWidth : 0;
    if (width > 768) return false;
    if (typeof window !== 'undefined' && window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function') {
      try {
        if (window.Capacitor.isNativePlatform()) return true;
      } catch (err) {}
    }
    if (typeof window !== 'undefined' && window.MobileNav && typeof window.MobileNav.isMobile === 'function') {
      try {
        return !!window.MobileNav.isMobile();
      } catch (err) {}
    }
    return typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth <= 768;
  }

  function render() {
    if (!container) return;
    const isMobile = notesSurfaceIsMobile();
    const folders = window.Folders ? window.Folders.getFolders() : ['Ideas', 'Work', 'Personal'];
    const allThoughts = window.MJStorage.getData('mj_braindump');

    const existingTitleEl = typeof container.querySelector === 'function' ? container.querySelector('#thought-title') : null;
    const existingFolderEl = typeof container.querySelector === 'function' ? container.querySelector('#thought-folder') : null;
    const hadRenderedComposer = !isMobile && isFormVisible && Boolean(existingTitleEl);
    const draftTitle = hadRenderedComposer ? existingTitleEl.value : '';
    let draftHtml = '';
    if (!isMobile && isFormVisible) {
      if (quillInstance && quillInstance.root) {
        draftHtml = quillInstance.root.innerHTML;
      } else if (typeof container.querySelector === 'function') {
        const rawThoughtInput = container.querySelector('#thought-input');
        if (rawThoughtInput) draftHtml = rawThoughtInput.innerHTML || '';
      }
      if (composerType === 'checklist') {
        syncDraftChecklistInputs();
      }
    }
    const draftFolder = hadRenderedComposer && existingFolderEl ? existingFolderEl.value : undefined;

    const isBinView = currentFilter === 'bin';
    const sortMode = window.Settings ? (window.Settings.getNoteSetting('defaultSort') || 'created_desc') : 'created_desc';
    const viewMode = window.Settings ? (window.Settings.getNoteSetting('defaultView') || 'grid') : 'grid';
    const showPreview = window.Settings ? (window.Settings.getNoteSetting('showPreview') !== false) : true;
    const showTimestamps = window.Settings ? (window.Settings.getNoteSetting('showTimestamps') !== false) : true;

    let filtered = [];
    let binEntries = [];
    if (isBinView) {
      binEntries = (window.MJStorage && typeof window.MJStorage.listBin === 'function')
        ? window.MJStorage.listBin()
        : ((window.MJStorage && window.MJStorage.getData('mj_braindump_bin')) || []).slice().sort((a, b) => {
            const tA = Date.parse((a && (a.binnedAt || a.updatedAt || a.createdAt)) || '') || 0;
            const tB = Date.parse((b && (b.binnedAt || b.updatedAt || b.createdAt)) || '') || 0;
            return tB - tA;
          });
    } else {
      filtered = allThoughts;
      if (currentFolder !== 'all') {
        filtered = filtered.filter(t => (t.folder || '') === currentFolder);
      }

      if (currentFilter === 'all') filtered = filtered.filter(t => !t.archived);
      if (currentFilter === 'pinned') filtered = filtered.filter(t => t.pinned && !t.archived);
      if (currentFilter === 'archived') filtered = filtered.filter(t => t.archived);

      filtered.sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        if (sortMode === 'edited_desc') {
          const timeA = new Date(a.updatedAt || a.createdAt);
          const timeB = new Date(b.updatedAt || b.createdAt);
          return timeB - timeA;
        }
        if (sortMode === 'alpha_asc') {
          const titleA = (a.title || a.text || '').replace(/<[^>]*>?/gm, '').toLowerCase();
          const titleB = (b.title || b.text || '').replace(/<[^>]*>?/gm, '').toLowerCase();
          return titleA.localeCompare(titleB);
        }
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
    }

    const activeThoughts = allThoughts.filter(t => !t.archived);
    const allCount = activeThoughts.length;
    const binBannerHtml = isBinView ? `
      <div class="braindump-bin-banner">
        <p class="braindump-bin-hint">${window.escapeHTML(t('braindump.bin_hint', 'Deleted notes stay in the Bin on this device until you delete them forever.'))}</p>
        ${binEntries.length > 0 ? `<button type="button" id="btn-empty-bin" class="btn btn-danger btn-sm braindump-empty-bin-btn"><i data-lucide="trash-2" aria-hidden="true"></i> <span>${window.escapeHTML(t('braindump.empty_bin', 'Empty Bin'))}</span></button>` : ''}
      </div>
    ` : '';

    let html = `
      <div class="section-header" style="align-items: flex-start;">
        <div>
          <h2 class="section-title">
            <span class="desktop-only-braindump-title">${t('braindump.title')}</span>
            <span class="mobile-only-notes-title">${t('nav.notes', 'Notes')}</span>
          </h2>
          <p class="desktop-only-braindump-title" style="color: var(--text-secondary); margin-top: 0.5rem; max-width: 600px; font-size: 0.95rem;">${t('braindump.subtitle')}</p>
          <p class="section-subtitle-mobile">${t('braindump.title')}</p>
        </div>
      </div>

      <!-- Folder Bar -->
      <div class="folder-bar-container">
        <div class="folder-tabs-strip">
          <button class="folder-tab-pill ${currentFolder === 'all' ? 'active' : ''}" data-folder="all">
            <i data-lucide="layout-grid" style="width: 14px; height: 14px;"></i>
            ${t('braindump.all_notes')}
            <span class="folder-count">${allCount}</span>
          </button>
          ${folders.map(f => {
            const count = activeThoughts.filter(t => t.folder === f).length;
            const isActive = currentFolder === f;
            const safeFolderAttr = window.escapeHTML(f);
            const displayFolderName = window.escapeHTML(translateFolderName(f));
            return `
              <button class="folder-tab-pill ${isActive ? 'active' : ''}" data-folder="${safeFolderAttr}">
                <i data-lucide="folder" style="width: 14px; height: 14px;"></i>
                <span dir="auto">${displayFolderName}</span>
                <span class="folder-count">${count}</span>
                ${isActive ? `
                  <span class="folder-tab-action rename-folder-btn" data-folder="${safeFolderAttr}" title="${window.escapeHTML(t('braindump.rename_folder', 'Rename Folder'))}">
                    <i data-lucide="edit-2" style="width: 12px; height: 12px;"></i>
                  </span>
                  <span class="folder-tab-action delete-folder-btn" data-folder="${safeFolderAttr}" title="${window.escapeHTML(t('braindump.delete_folder', 'Delete Folder'))}">
                    <i data-lucide="trash-2" style="width: 12px; height: 12px;"></i>
                  </span>
                ` : ''}
              </button>
            `;
          }).join('')}
          <button id="open-add-folder-btn" class="add-folder-pill" title="${window.escapeHTML(t('braindump.new_folder', 'New Folder'))}">
            <i data-lucide="plus" style="width: 13px; height: 13px;"></i>
            ${t('braindump.new_folder', 'New Folder')}
          </button>
        </div>
      </div>

      ${!isMobile ? `
      <div class="braindump-keep-wrap">
        ${!isFormVisible ? `
        <div class="braindump-keep-bar" id="braindump-keep-bar">
          <button type="button" id="keep-bar-trigger" class="keep-bar-prompt" style="min-height: 44px;">${window.escapeHTML(t('quick_capture.take_note', 'Take a note...'))}</button>
          <div class="keep-bar-actions">
            <button type="button" id="keep-bar-checklist-btn" class="keep-icon-btn" title="${window.escapeHTML(t('braindump.add_checklist', 'New Checklist'))}" aria-label="${window.escapeHTML(t('braindump.add_checklist', 'New Checklist'))}">
              <i data-lucide="check-square" aria-hidden="true"></i>
            </button>
            <button type="button" id="keep-bar-note-btn" class="keep-icon-btn" title="${window.escapeHTML(t('braindump.add_thought', 'Add Thought'))}" aria-label="${window.escapeHTML(t('braindump.add_thought', 'Add Thought'))}">
              <i data-lucide="plus" aria-hidden="true"></i>
            </button>
          </div>
        </div>
        ` : `
        <div class="card braindump-keep-composer" data-composer-type="${composerType}" data-color="${window.escapeHTML(selectedColor)}">
          <input type="text" id="thought-title" class="input keep-title-input" dir="auto" placeholder="${window.escapeHTML(t('braindump.thought_title_placeholder', 'Title'))}">

          ${composerType === 'checklist' ? `
            <div id="quick-braindump-checklist-container" style="margin-bottom: 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--border); padding: 0.85rem; background: var(--bg-primary);">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
                <span class="checklist-progress-badge">${formatProgress(draftChecklistItems)}</span>
                <button type="button" id="composer-add-item-btn" class="btn btn-secondary btn-sm" style="display: flex; align-items: center; gap: 4px;">
                  <i data-lucide="plus" style="width: 14px; height: 14px;"></i> <span>${t('braindump.add_item')}</span>
                </button>
              </div>
              <div class="composer-checklist-items" style="display: flex; flex-direction: column; gap: 0.5rem;">
                ${draftChecklistItems.map((it) => `
                  <div class="braindump-checklist-item ${it.completed ? 'is-completed' : ''}" data-item-id="${window.escapeHTML(it.id)}" style="display: flex; align-items: center; gap: 0.5rem; width: 100%;">
                    <input type="checkbox" class="composer-item-check" data-item-id="${window.escapeHTML(it.id)}" ${it.completed ? 'checked' : ''} aria-label="${it.completed ? t('braindump.mark_incomplete') : t('braindump.mark_complete')}: ${window.escapeHTML(it.text || '')}" style="cursor: pointer; width: 16px; height: 16px;">
                    <input type="text" class="input composer-item-input" data-item-id="${window.escapeHTML(it.id)}" value="${window.escapeHTML(it.text || '')}" placeholder="${t('braindump.item_placeholder')}" dir="auto" maxlength="500" aria-label="${t('braindump.item_placeholder')}" style="flex: 1 1 auto; min-width: 0; padding-inline: 8px; padding-block: 4px; font-size: 0.95rem; ${it.completed ? 'text-decoration: line-through; opacity: 0.6;' : ''}">
                    <div style="display: flex; gap: 2px;">
                      <button type="button" class="btn-icon composer-move-up-btn" data-item-id="${window.escapeHTML(it.id)}" aria-label="${t('braindump.move_item_up')}" title="${t('braindump.move_item_up')}" style="background:none;border:none;cursor:pointer;padding:2px;"><i data-lucide="chevron-up" style="width:14px;height:14px;"></i></button>
                      <button type="button" class="btn-icon composer-move-down-btn" data-item-id="${window.escapeHTML(it.id)}" aria-label="${t('braindump.move_item_down')}" title="${t('braindump.move_item_down')}" style="background:none;border:none;cursor:pointer;padding:2px;"><i data-lucide="chevron-down" style="width:14px;height:14px;"></i></button>
                      <button type="button" class="btn-icon composer-delete-btn" data-item-id="${window.escapeHTML(it.id)}" aria-label="${t('braindump.delete_item')}" title="${t('braindump.delete_item')}" style="background:none;border:none;cursor:pointer;padding:2px;"><i data-lucide="trash-2" style="width:14px;height:14px;"></i></button>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : `
            <div id="thought-input-container" style="margin-bottom: 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--border); overflow: hidden; background: var(--bg-primary);">
              <div id="thought-input" style="min-height: 100px; font-family: var(--font-body); font-size: 1rem;" dir="auto"></div>
            </div>
          `}

          <div class="keep-bottom-bar">
            <div class="keep-toolbar-actions">
              <button type="button" id="keep-toggle-type-btn" class="keep-icon-btn" aria-pressed="${composerType === 'checklist' ? 'true' : 'false'}" title="${window.escapeHTML(composerType === 'checklist' ? t('braindump.convert_to_note', 'Convert to note') : t('quick_capture.checklist', 'Checklist'))}" aria-label="${window.escapeHTML(composerType === 'checklist' ? t('braindump.convert_to_note', 'Convert to note') : t('quick_capture.checklist', 'Checklist'))}">
                <i data-lucide="${composerType === 'checklist' ? 'file-text' : 'check-square'}" aria-hidden="true"></i>
              </button>

              <div class="keep-popover-wrap">
                <button type="button" id="keep-color-btn" class="keep-icon-btn" aria-haspopup="true" aria-expanded="${openKeepMenu === 'color' ? 'true' : 'false'}" aria-controls="keep-color-menu" title="${window.escapeHTML(t('quick_capture.color', 'Colour'))}" aria-label="${window.escapeHTML(t('quick_capture.color', 'Colour'))}">
                  <i data-lucide="palette" aria-hidden="true"></i>
                </button>
                <div class="keep-popover-menu keep-color-menu${openKeepMenu === 'color' ? ' active' : ''}" id="keep-color-menu" role="radiogroup" aria-label="${window.escapeHTML(t('note.color_label', 'Note color'))}">
                  ${colors.map(c => `
                    <button type="button" class="color-circle ${c === selectedColor ? 'selected' : ''}" data-color="${c}" role="radio" aria-checked="${c === selectedColor}" aria-label="${window.escapeHTML(t('note.color_label', 'Note color'))} ${c}" style="background-color: ${c}; border: ${c === selectedColor ? '2px solid var(--text-primary)' : '1px solid var(--border)'};"></button>
                  `).join('')}
                </div>
              </div>

              <div class="custom-folder-dropdown" id="quick-folder-dropdown-container">
                <button type="button" class="custom-folder-trigger" id="quick-folder-trigger" title="${window.escapeHTML(t('braindump.select_folder', 'Select folder'))}">
                  <i data-lucide="folder"></i>
                  <span id="quick-folder-selected-name">${window.escapeHTML(currentFolder === 'all' ? t('braindump.general_folder', 'General') : translateFolderName(currentFolder))}</span>
                  <i data-lucide="chevron-down" id="quick-folder-chevron"></i>
                </button>
                <div class="custom-folder-menu open-up" id="quick-folder-dropdown-menu"></div>
                <input type="hidden" id="thought-folder" value="${window.escapeHTML(currentFolder === 'all' ? '' : currentFolder)}">
              </div>

              <div class="keep-popover-wrap"${composerType === 'checklist' ? ' hidden style="display: none;"' : ''}>
                <button type="button" id="keep-ai-menu-btn" class="keep-icon-btn" aria-haspopup="menu" aria-expanded="${openKeepMenu === 'ai' ? 'true' : 'false'}" aria-controls="keep-ai-menu" title="${window.escapeHTML(t('quick_capture.ai_menu', 'AI actions'))}" aria-label="${window.escapeHTML(t('quick_capture.ai_menu', 'AI actions'))}">
                  <i data-lucide="sparkles" aria-hidden="true"></i>
                </button>
                <div class="keep-popover-menu keep-ai-menu${openKeepMenu === 'ai' ? ' active' : ''}" id="keep-ai-menu" role="menu" aria-label="${window.escapeHTML(t('quick_capture.ai_menu', 'AI actions'))}">
                  <button type="button" class="ai-toolbar-btn" role="menuitem" data-ai-action="grammar" data-target="quick-add" title="${window.escapeHTML(t('braindump.fix_grammar', 'Fix Grammar'))}">
                    <i data-lucide="check-check" aria-hidden="true"></i> <span>${t('braindump.fix_grammar', 'Fix Grammar')}</span>
                  </button>
                  <button type="button" class="ai-toolbar-btn" role="menuitem" data-ai-action="refine" data-target="quick-add" title="${window.escapeHTML(t('braindump.refine_voice', 'Refine Voice'))}">
                    <i data-lucide="sparkles" aria-hidden="true"></i> <span>${t('braindump.refine_voice', 'Refine Voice')}</span>
                  </button>
                  <button type="button" class="ai-toolbar-btn" role="menuitem" data-ai-action="summarize" data-target="quick-add" title="${window.escapeHTML(t('braindump.summarize', 'Summarize'))}">
                    <i data-lucide="file-text" aria-hidden="true"></i> <span>${t('braindump.summarize', 'Summarize')}</span>
                  </button>
                  <button type="button" class="ai-toolbar-btn" role="menuitem" data-ai-action="expand" data-target="quick-add" title="${window.escapeHTML(t('braindump.expand_idea', 'Expand Idea'))}">
                    <i data-lucide="maximize-2" aria-hidden="true"></i> <span>${t('braindump.expand_idea', 'Expand Idea')}</span>
                  </button>
                  <button type="button" class="ai-toolbar-btn" role="menuitem" data-ai-action="tasks" data-target="quick-add" title="${window.escapeHTML(t('braindump.extract_tasks', 'Extract Tasks'))}">
                    <i data-lucide="list-todo" aria-hidden="true"></i> <span>${t('braindump.extract_tasks', 'Extract Tasks')}</span>
                  </button>
                </div>
              </div>
            </div>
            <button type="button" id="keep-close-btn" class="btn btn-secondary btn-sm keep-close-btn">${window.escapeHTML(t('quick_capture.close', 'Close'))}</button>
          </div>
        </div>
        `}
      </div>
      ` : ''}

      <div class="filter-bar" style="margin-bottom: 1.5rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
        <div style="display: flex; gap: 0.5rem;" role="tablist" aria-label="${window.escapeHTML(t('braindump.title', 'Brain Dump'))}">
          <button type="button" class="btn filter-btn ${currentFilter === 'all' ? 'btn-primary' : 'btn-secondary'}" data-filter="all" role="tab" aria-selected="${currentFilter === 'all'}">${t('braindump.filter_all', 'All')}</button>
          <button type="button" class="btn filter-btn ${currentFilter === 'pinned' ? 'btn-primary' : 'btn-secondary'}" data-filter="pinned" role="tab" aria-selected="${currentFilter === 'pinned'}">${t('braindump.filter_pinned')}</button>
          <button type="button" class="btn filter-btn ${currentFilter === 'archived' ? 'btn-primary' : 'btn-secondary'}" data-filter="archived" role="tab" aria-selected="${currentFilter === 'archived'}">${t('braindump.filter_archived')}</button>
          <button type="button" class="btn filter-btn braindump-filter-bin-btn ${currentFilter === 'bin' ? 'btn-primary' : 'btn-secondary'}" data-filter="bin" role="tab" aria-selected="${currentFilter === 'bin'}"><i data-lucide="trash-2" aria-hidden="true" style="width: 14px; height: 14px;"></i> <span>${window.escapeHTML(t('braindump.filter_bin', 'Bin'))}</span></button>
        </div>
        <div class="view-toggle-container" role="tablist" aria-label="${window.escapeHTML(t('braindump.view_grid', 'Grid'))}" style="display: flex; align-items: center; gap: 4px; background: var(--bg-tertiary); padding: 3px; border-radius: var(--radius-sm); border: 1px solid var(--border);">
          <button type="button" class="view-toggle-btn ${viewMode === 'grid' ? 'active' : ''}" data-view="grid" title="${window.escapeHTML(t('braindump.view_grid', 'Grid'))}" role="tab" aria-selected="${viewMode === 'grid'}" aria-label="${window.escapeHTML(t('braindump.view_grid', 'Grid'))}" style="display: inline-flex; align-items: center; gap: 4px; padding-inline: 10px; padding-block: 4px; border-radius: 4px; border: none; font-size: 0.8rem; font-weight: 500; cursor: pointer; background: ${viewMode === 'grid' ? 'var(--bg-secondary)' : 'transparent'}; color: var(--text-primary); box-shadow: ${viewMode === 'grid' ? 'var(--shadow-sm)' : 'none'};">
            <i data-lucide="layout-grid" style="width: 14px; height: 14px;"></i>
            <span>${t('braindump.view_grid')}</span>
          </button>
          <button type="button" class="view-toggle-btn ${viewMode === 'list' ? 'active' : ''}" data-view="list" title="${window.escapeHTML(t('braindump.view_list', 'List'))}" role="tab" aria-selected="${viewMode === 'list'}" aria-label="${window.escapeHTML(t('braindump.view_list', 'List'))}" style="display: inline-flex; align-items: center; gap: 4px; padding-inline: 10px; padding-block: 4px; border-radius: 4px; border: none; font-size: 0.8rem; font-weight: 500; cursor: pointer; background: ${viewMode === 'list' ? 'var(--bg-secondary)' : 'transparent'}; color: var(--text-primary); box-shadow: ${viewMode === 'list' ? 'var(--shadow-sm)' : 'none'};">
            <i data-lucide="list" style="width: 14px; height: 14px;"></i>
            <span>${t('braindump.view_list')}</span>
          </button>
        </div>
      </div>

      ${binBannerHtml}
      ${isBinView ? renderBinArea(binEntries, viewMode, showPreview, showTimestamps) : renderNotesArea(filtered, viewMode, showPreview, showTimestamps, allThoughts.length)}
    `;

    closeCardMenu({ restoreFocus: false });
    container.innerHTML = html;
    rebalanceMasonryGrids();
    bindMasonryWatchers();
    lastAddedNoteId = null;
    if (window.lucide) window.lucide.createIcons();
    scheduleMasonry();

    if (!isMobile && isFormVisible) {
      if (draftTitle) {
        const titleInput = container.querySelector('#thought-title');
        if (titleInput) titleInput.value = draftTitle;
      }
      const activeFolder = draftFolder !== undefined ? draftFolder : (currentFolder === 'all' ? '' : currentFolder);
      const folderInput = container.querySelector('#thought-folder') || document.getElementById('thought-folder');
      const folderLabel = container.querySelector('#quick-folder-selected-name') || document.getElementById('quick-folder-selected-name');
      if (folderInput) folderInput.value = activeFolder;
      if (folderLabel) folderLabel.textContent = activeFolder ? translateFolderName(activeFolder) : t('braindump.general_folder', 'General');
      populateFolderDropdownMenu(
        container.querySelector('#quick-folder-dropdown-menu') || document.getElementById('quick-folder-dropdown-menu'),
        activeFolder
      );

      if (composerType === 'note') {
        if (window.Quill) {
          quillInstance = new Quill('#thought-input', {
            theme: 'snow',
            placeholder: t('braindump.quill_placeholder', "What's on your mind?"),
            modules: {
              toolbar: [
                ['bold', 'italic', 'underline', 'strike'],
                [{ 'background': [] }],
                [{ 'list': 'bullet' }],
                ['clean'],
                ['ai-assist', 'voice-dictate']
              ]
            }
          });
          quillInstance.root.setAttribute('dir', 'auto');

          if (draftHtml && draftHtml !== '<p><br></p>') {
            quillInstance.root.innerHTML = draftHtml;
          }

          const qlToolbar = container.querySelector('.ql-toolbar');
          if (qlToolbar) {
            qlToolbar.style.border = 'none';
            qlToolbar.style.borderBottom = 'none';
          }
          const qlContainer = container.querySelector('.ql-container');
          if (qlContainer) qlContainer.style.border = 'none';

          const aiBtn = container.querySelector('.ql-ai-assist') || document.querySelector('.ql-ai-assist');
          if (aiBtn) {
            aiBtn.innerHTML = '<i data-lucide="sparkles" style="width: 14px; height: 14px; pointer-events: none; color: inherit;"></i>';
            aiBtn.style.display = 'flex';
            aiBtn.style.alignItems = 'center';
            aiBtn.style.justifyContent = 'center';
            aiBtn.addEventListener('click', handleAIAssist);
          }

          const voiceBtn = container.querySelector('.ql-voice-dictate') || document.querySelector('.ql-voice-dictate');
          if (voiceBtn && window.Voice && window.Voice.isSupported) {
            voiceBtn.innerHTML = '<i data-lucide="mic" style="width: 14px; height: 14px; pointer-events: none; color: inherit;"></i>';
            voiceBtn.style.display = 'flex';
            voiceBtn.style.alignItems = 'center';
            voiceBtn.style.justifyContent = 'center';
            voiceBtn.addEventListener('click', (evt) => {
              evt.preventDefault();
              if (window.Voice.isRecording) {
                window.Voice.stop();
                voiceBtn.classList.remove('recording');
                voiceBtn.style.color = '';
              } else {
                voiceBtn.classList.add('recording');
                voiceBtn.style.color = 'red';
                window.App.showToast(t('braindump.listening', 'Listening...'), 'info');
                window.Voice.start((final, interim) => {
                  if (final && !interim) {
                    const range = quillInstance.getSelection(true);
                    quillInstance.insertText(range.index, final + ' ');
                  }
                }, () => {
                  voiceBtn.classList.remove('recording');
                  voiceBtn.style.color = '';
                });
              }
            });
          }

          if (window.lucide) window.lucide.createIcons({ root: qlToolbar || document.querySelector('.ql-toolbar') });
          labelQuillToolbar(qlToolbar);
        } else {
          quillInstance = null;
          if (draftHtml) {
            const rawThoughtInput = container.querySelector('#thought-input');
            if (rawThoughtInput) rawThoughtInput.innerHTML = draftHtml;
          }
        }
      } else {
        quillInstance = null;
      }
    } else {
      quillInstance = null;
    }
  }

  function openNewThoughtModal(type = 'note') {
    const modal = typeof document !== 'undefined' ? document.getElementById('modal-view-braindump') : null;
    if (!modal) return;

    if (modal.classList) modal.classList.remove('reorder-mode');
    setActionsSheetOpen(false);
    if (modal.dataset) {
      modal.dataset.id = '';
      modal.dataset.isNew = 'true';
      modal.dataset.type = type;
      modal.dataset.dirty = '';
    }

    const titleInput = typeof modal.querySelector === 'function' ? modal.querySelector('#view-braindump-title') : null;
    if (titleInput) titleInput.value = '';

    setActionsSheetOpen(false);
    captureModalSnapshot(null, true);
    const isChecklist = type === 'checklist';
    const editorContainer = document.getElementById('view-braindump-editor-container');
    const chkContainer = document.getElementById('view-braindump-checklist-container');

    updateConvertTypeButton(isChecklist);
    syncAiControlForType(isChecklist);

    if (isChecklist) {
      if (editorContainer && editorContainer.style) editorContainer.style.display = 'none';
      if (chkContainer && chkContainer.style) {
        chkContainer.style.display = 'flex';
        modalNewChecklistItems = [{ id: generateItemId(), text: '', completed: false }];
        renderModalChecklist('');
      }
    } else {
      if (chkContainer && chkContainer.style) chkContainer.style.display = 'none';
      if (editorContainer && editorContainer.style) editorContainer.style.display = 'flex';

      ensureModalQuill(modal);
      syncEditorWritingPrompt(modal);
      isPopulatingModal = true;
      try {
        if (window.modalQuillInstance) {
          if (typeof window.modalQuillInstance.setText === 'function') {
            window.modalQuillInstance.setText('', 'silent');
          } else if (window.modalQuillInstance.root) {
            window.modalQuillInstance.root.innerHTML = '';
          }
          if (typeof window.modalQuillInstance.update === 'function') {
            window.modalQuillInstance.update('silent');
          }
          if (window.modalQuillInstance.history && typeof window.modalQuillInstance.history.clear === 'function') {
            window.modalQuillInstance.history.clear();
          }
        } else {
          const editor = document.getElementById('view-braindump-editor');
          if (editor) editor.innerHTML = '';
        }
      } finally {
        isPopulatingModal = false;
      }
    }

    const relatedContainer = document.getElementById('view-braindump-related');
    const relatedList = document.getElementById('view-braindump-related-list');
    if (relatedContainer && relatedContainer.style) {
      relatedContainer.style.display = 'none';
    }
    if (relatedList) relatedList.innerHTML = '';

    const dateEl = document.getElementById('view-braindump-date');
    if (dateEl) {
      dateEl.textContent = (window.I18n && typeof window.I18n.formatDate === 'function')
        ? window.I18n.formatDate(new Date())
        : new Date().toLocaleDateString();
    }

    const modalMenu = document.getElementById('view-folder-dropdown-menu');
    const modalHidden = document.getElementById('view-braindump-folder');
    const modalLabel = document.getElementById('view-folder-selected-name');
    if (modalHidden && modalLabel) {
      modalHidden.value = '';
      modalLabel.textContent = t('braindump.general_folder', 'General');
      populateFolderDropdownMenu(modalMenu, '');
    }

    applyModalColor(modal, getDefaultNoteColor());
    if (modal.dataset) modal.dataset.dirty = '';
    syncNoteSaveStatus(modal, 'clean');
    syncNoteHeaderActions(modal, null, true);

    if (window.lucide) window.lucide.createIcons({ root: modal });

    if (window.App && typeof window.App.openModal === 'function') {
      window.App.openModal('modal-view-braindump');
    }
  }

  function openForm(type = 'note') {
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
    if (isMobile) {
      return;
    }
    const targetType = type === 'checklist' ? 'checklist' : 'note';
    if (!isFormVisible || composerType !== targetType) {
      expandDesktopComposer(targetType);
    } else {
      focusDesktopComposer(targetType);
    }
  }

  return {
    init,
    render,
    openThoughtModal,
    openNewThoughtModal,
    renderModalChecklist,
    openForm,
    getFilter: () => currentFilter,
    setFilter,
    getQuillInstance: () => quillInstance,
    itemsToPlainText,
    plainTextToItems,
    reorderOnToggle,
    formatProgress,
    masonryColumnCount,
    computeCardMenuPosition,
    distributeMasonry,
    mirrorMasonryColumns,
    buildMasonryMarkup,
    saveModalChecklist,
    saveCurrentModal,
    discardCurrentModal: () => requestDiscard(document.getElementById('modal-view-braindump')),
    commitModalIfDirty,
    commitModalChecklist,
    isAiToolbarOpen,
    setAiToolbarOpen,
    onModalClosed,
    handoffCardMenuToModal,
    createChecklistDrag,
    commitDesktopComposerIfNonEmpty
  };
})();
