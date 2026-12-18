/**
 * Universal Search — My Journey
 * Searches notes, habits, goals, projects, tasks, journal entries, and calendar events from one place.
 * Features:
 * - Full-text and substring searching across all collections
 * - Category filter pills (All, Notes, Habits, Goals, Projects, Tasks, Journal)
 * - Result count badges per collection
 * - Keyboard navigation (ArrowUp, ArrowDown, Enter, Escape)
 * - Safe HTML highlighting and snippet extraction
 * - Direct deep linking into item modals or views
 * - Optional semantic search integration
 */
window.Search = (function() {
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

  function getScrollBehavior() {
    if (typeof window !== 'undefined' && window.App && typeof window.App.getScrollBehavior === 'function') {
      return window.App.getScrollBehavior();
    }
    if (typeof document !== 'undefined') {
      if (document.body && document.body.dataset && document.body.dataset.reducedMotion === 'true') {
        return 'auto';
      }
      if (document.documentElement && document.documentElement.dataset && document.documentElement.dataset.reducedMotion === 'true') {
        return 'auto';
      }
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      try {
        const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (mql && mql.matches) return 'auto';
      } catch (e) {}
    }
    return 'smooth';
  }

  let debounceTimeout;
  let activeFilter = 'all';
  let activeResultsFlat = [];
  let selectedResultIndex = -1;
  let resizeListener = null;
  let previousFocusedEl = null;
  let suppressFocusRestore = false;

  function isNodeInDocument(node) {
    if (!node || typeof document === 'undefined') return false;
    if (typeof node.isConnected === 'boolean') return node.isConnected;
    if (typeof document.contains === 'function') {
      try {
        return document.contains(node);
      } catch (e) {}
    }
    return true;
  }

  function isRtlDirection(el) {
    if (typeof document !== 'undefined') {
      var docRoot = document.documentElement;
      if (docRoot) {
        var rootDir = docRoot.dir || (typeof docRoot.getAttribute === 'function' ? docRoot.getAttribute('dir') : '');
        if (rootDir === 'rtl') return true;
        if (rootDir === 'ltr') return false;
      }
      var docBody = document.body;
      if (docBody) {
        var bodyDir = docBody.dir || (typeof docBody.getAttribute === 'function' ? docBody.getAttribute('dir') : '');
        if (bodyDir === 'rtl') return true;
      }
    }
    if (el && typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      try {
        return window.getComputedStyle(el).direction === 'rtl';
      } catch (err) {}
    }
    return false;
  }

  function sampleBadgeHtml(item) {
    if (window.StarterContent && typeof window.StarterContent.getSampleBadgeHtml === 'function') {
      return window.StarterContent.getSampleBadgeHtml(item);
    }
    if (!item || (item.isStarter !== true && item.is_starter !== true)) return '';
    return '<span class="tag starter-badge" data-starter-badge="true">' + escapeHTML(t('starter.sample_badge', 'Sample')) + '</span>';
  }

  function syncPlaceholder() {
    const searchInput = typeof document !== 'undefined' && typeof document.getElementById === 'function'
      ? document.getElementById('search-input')
      : null;
    if (!searchInput) return;

    const isMobile = Boolean(
      (window.MobileNav && typeof window.MobileNav.isMobile === 'function' && window.MobileNav.isMobile()) ||
      (typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth <= 768)
    );
    const key = isMobile ? 'search.placeholder_mobile' : 'search.placeholder';
    const fallback = isMobile ? 'Search' : 'Search notes, habits, goals, projects, tasks...';
    const text = t(key, fallback);
    if (typeof searchInput.setAttribute === 'function') {
      searchInput.setAttribute('data-i18n-placeholder', key);
      searchInput.setAttribute('placeholder', text);
    }
    searchInput.placeholder = text;
  }

  function init() {
    const searchBtn = document.getElementById('search-btn');
    const mobileSearchBtn = document.getElementById('mobile-search-btn');
    const searchClose = document.getElementById('search-close');
    const searchOverlay = document.getElementById('search-overlay');
    const searchInput = document.getElementById('search-input');
    const filterPillsContainer = document.getElementById('search-filter-pills');

    syncPlaceholder();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && !resizeListener) {
      resizeListener = () => syncPlaceholder();
      window.addEventListener('resize', resizeListener);
    }

    if (searchBtn) searchBtn.addEventListener('click', () => open());
    if (mobileSearchBtn) mobileSearchBtn.addEventListener('click', () => open());
    if (searchClose) {
      searchClose.addEventListener('click', () => close());
      searchClose.addEventListener('focusin', clearSelection);
    }

    if (searchOverlay) {
      searchOverlay.addEventListener('click', (e) => {
        if (e.target === searchOverlay) close();
      });
    }

    // Keyboard shortcuts & navigation
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (e.defaultPrevented) return;
        if (!searchOverlay || !searchOverlay.classList.contains('active')) return;
        if (window.App && typeof window.App.getLayers === 'function') {
          const currentLayers = window.App.getLayers();
          if (currentLayers.length > 0 && currentLayers[currentLayers.length - 1].id !== 'search') return;
        }
        e.preventDefault();
        close();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open();
      }

      // Handle keyboard navigation when search overlay is open
      if (searchOverlay && searchOverlay.classList.contains('active')) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          moveSelection(1);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          moveSelection(-1);
        } else if (e.key === 'Enter') {
          var activeEl = typeof document !== 'undefined' ? document.activeElement : null;
          var isInteractiveControl = Boolean(
            activeEl && (
              activeEl.id === 'search-close' ||
              activeEl.id === 'ai-search-toggle' ||
              (activeEl.classList && (
                activeEl.classList.contains('search-filter-pill') ||
                activeEl.classList.contains('search-result-item')
              ))
            )
          );
          if (!isInteractiveControl && selectedResultIndex >= 0 && activeResultsFlat[selectedResultIndex]) {
            e.preventDefault();
            activateResult(activeResultsFlat[selectedResultIndex]);
          }
        }
      }
    });

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimeout);
        debounceTimeout = setTimeout(() => {
          performSearch(e.target.value);
        }, 200);
      });
    }

    if (filterPillsContainer) {
      filterPillsContainer.addEventListener('focusin', clearSelection);
      filterPillsContainer.addEventListener('click', (e) => {
        const pill = e.target && typeof e.target.closest === 'function'
          ? e.target.closest('.search-filter-pill')
          : null;
        if (!pill) return;
        const filter = (pill.dataset && pill.dataset.filter) ? pill.dataset.filter : 'all';
        setFilter(filter);
      });

      filterPillsContainer.addEventListener('keydown', (e) => {
        const pill = e.target && typeof e.target.closest === 'function'
          ? e.target.closest('.search-filter-pill')
          : null;
        if (!pill) return;
        const pills = Array.prototype.slice.call(filterPillsContainer.querySelectorAll('.search-filter-pill'));
        if (pills.length === 0) return;
        const currentIndex = pills.indexOf(pill);
        if (currentIndex === -1) return;

        const rtl = isRtlDirection(filterPillsContainer);
        let nextIndex = -1;
        if (e.key === 'ArrowRight') {
          nextIndex = rtl
            ? (currentIndex - 1 + pills.length) % pills.length
            : (currentIndex + 1) % pills.length;
        } else if (e.key === 'ArrowLeft') {
          nextIndex = rtl
            ? (currentIndex + 1) % pills.length
            : (currentIndex - 1 + pills.length) % pills.length;
        } else if (e.key === 'Home') {
          nextIndex = 0;
        } else if (e.key === 'End') {
          nextIndex = pills.length - 1;
        }

        if (nextIndex >= 0) {
          e.preventDefault();
          const targetPill = pills[nextIndex];
          if (targetPill) {
            if (typeof targetPill.focus === 'function') {
              targetPill.focus();
            }
            if (typeof targetPill.scrollIntoView === 'function') {
              try {
                targetPill.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: getScrollBehavior() });
              } catch (err) {
                try { targetPill.scrollIntoView(); } catch (err2) {}
              }
            }
            setFilter((targetPill.dataset && targetPill.dataset.filter) ? targetPill.dataset.filter : 'all');
          }
        }
      });
    }

    const aiToggle = document.getElementById('ai-search-toggle');
    const aiStatus = document.getElementById('ai-search-status');
    if (aiToggle) {
      aiToggle.addEventListener('focusin', clearSelection);
      aiToggle.addEventListener('change', (e) => {
        if (e.target.checked && window.AISearch && !window.AISearch.isReady) {
          if (aiStatus) aiStatus.style.display = 'inline';
          window.AISearch.initModel(
            (progress) => {
              if (progress.status === 'progress' && aiStatus) {
                aiStatus.textContent = t('search.loading_model', 'Loading semantic model: {percent}%...', { percent: Math.round(progress.progress) });
              }
            },
            (statusMsg) => {
              if (aiStatus) {
                aiStatus.textContent = statusMsg;
                const readyMsg = t('search.ai_model_ready', 'AI Search Ready (Local & Private)');
                const failedMsg = t('search.ai_model_failed', 'Failed to load AI model.');
                if (statusMsg === readyMsg || statusMsg === failedMsg || statusMsg.includes('Ready') || statusMsg.includes('Failed')) {
                  setTimeout(() => { aiStatus.style.display = 'none'; }, 3000);
                }
              }
            }
          );
        }
        if (searchInput && searchInput.value.trim()) {
          performSearch(searchInput.value);
        }
      });
    }
  }

  function renderInitialHint() {
    const searchResults = document.getElementById('search-results');
    if (searchResults) {
      searchResults.innerHTML = `
        <div class="search-initial-hint" style="text-align: center; padding: 3rem 1.5rem; color: var(--text-secondary);">
          <div style="width: 44px; height: 44px; border-radius: 50%; background: var(--bg-tertiary); display: inline-flex; align-items: center; justify-content: center; margin-bottom: 0.75rem; color: var(--accent-primary);">
            <i data-lucide="search" style="width: 22px; height: 22px;"></i>
          </div>
          <p style="margin: 0; font-size: 0.95rem; font-weight: 500; color: var(--text-primary);">${t('search.universal_title', 'Universal Search')}</p>
          <p style="margin: 4px 0 0 0; font-size: 0.8rem; opacity: 0.8;">${t('search.universal_desc', 'Instantly find notes, habits, goals, projects, tasks, and journals across your workspace.')}</p>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
    }
  }

  function resetFilterCounts() {
    const pills = document.querySelectorAll('.search-filter-pill');
    pills.forEach(p => {
      const f = p.dataset ? p.dataset.filter : null;
      if (f) p.textContent = getFilterLabel(f);
    });
  }

  function open() {
    const searchOverlay = document.getElementById('search-overlay');
    if (searchOverlay && searchOverlay.classList.contains('active')) return;

    previousFocusedEl = (typeof document !== 'undefined' && document.activeElement &&
      (!searchOverlay || typeof searchOverlay.contains !== 'function' || !searchOverlay.contains(document.activeElement)))
      ? document.activeElement
      : null;

    const searchInput = document.getElementById('search-input');
    syncPlaceholder();

    if (searchOverlay) searchOverlay.classList.add('active');
    if (window.App && typeof window.App.openLayer === 'function') {
      window.App.openLayer('search', closeDOM);
    }
    if (searchInput) {
      searchInput.value = '';
      setTimeout(() => searchInput.focus(), 50);
    }
    renderInitialHint();
    activeFilter = 'all';
    resetFilterCounts();
    updatePillVisuals();
    selectedResultIndex = -1;
    activeResultsFlat = [];
  }

  function closeDOM() {
    const searchOverlay = document.getElementById('search-overlay');
    const shouldRestoreFocus = !suppressFocusRestore && Boolean(
      searchOverlay &&
      typeof document !== 'undefined' &&
      document.activeElement &&
      typeof searchOverlay.contains === 'function' &&
      searchOverlay.contains(document.activeElement)
    );
    if (searchOverlay) searchOverlay.classList.remove('active');
    selectedResultIndex = -1;
    activeResultsFlat = [];
    suppressFocusRestore = false;

    const restoreTarget = previousFocusedEl;
    previousFocusedEl = null;
    if (shouldRestoreFocus && restoreTarget && isNodeInDocument(restoreTarget) && typeof restoreTarget.focus === 'function') {
      try {
        restoreTarget.focus({ preventScroll: true });
      } catch (e) {
        try { restoreTarget.focus(); } catch (err2) {}
      }
    }
  }

  function close(options) {
    if (options && options.restoreFocus === false) {
      suppressFocusRestore = true;
    }
    if (window.App && typeof window.App.closeLayer === 'function') {
      const closed = window.App.closeLayer('search', options);
      if (!closed) closeDOM();
    } else {
      closeDOM();
    }
  }

  function clearSelection() {
    selectedResultIndex = -1;
    if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
      const items = document.querySelectorAll('.search-result-item.keyboard-selected');
      items.forEach(item => {
        if (item.classList) item.classList.remove('keyboard-selected');
      });
    }
  }

  function setFilter(filter) {
    activeFilter = filter;
    clearSelection();
    updatePillVisuals();
    const searchInput = document.getElementById('search-input');
    if (searchInput && searchInput.value.trim()) {
      performSearch(searchInput.value);
    }
  }

  function updatePillVisuals() {
    const pills = document.querySelectorAll('.search-filter-pill');
    pills.forEach(p => {
      const isSelected = Boolean(p.dataset && p.dataset.filter === activeFilter);
      if (isSelected) {
        p.classList.add('active');
      } else {
        p.classList.remove('active');
      }
      if (typeof p.setAttribute === 'function') {
        p.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      }
    });
  }

  function stripHtml(html) {
    if (!html) return '';
    return html.replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim();
  }

  function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g,
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag])
    );
  }

  function highlightQuery(text, query) {
    if (!text) return '';
    if (!query) return escapeHTML(text);

    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);

    return parts.map((part, i) => {
      if (i % 2 === 1) {
        return `<mark style="background: var(--accent-subtle); color: var(--accent-primary); font-weight: 700; padding: 1px 3px; border-radius: 2px;">${escapeHTML(part)}</mark>`;
      } else {
        return escapeHTML(part);
      }
    }).join('');
  }

  function createSnippet(rawText, query) {
    const clean = stripHtml(rawText);
    if (!clean) return '';
    if (!query) return escapeHTML(clean.length > 130 ? clean.substring(0, 130) + '...' : clean);

    const lower = clean.toLowerCase();
    const qLower = query.toLowerCase();
    const idx = lower.indexOf(qLower);

    let snippet = clean;
    if (idx > -1) {
      const start = Math.max(0, idx - 45);
      const end = Math.min(clean.length, idx + query.length + 95);
      snippet = (start > 0 ? '... ' : '') + clean.substring(start, end) + (end < clean.length ? ' ...' : '');
    } else {
      snippet = clean.length > 130 ? clean.substring(0, 130) + '...' : clean;
    }

    return highlightQuery(snippet, query);
  }

  /**
   * Universal search engine executing across all data collections.
   */
  function search(query) {
    if (!query || !query.trim()) return { groups: [], counts: {} };

    const lowerQuery = query.toLowerCase().trim();
    const allData = window.MJStorage.getAllItems ? window.MJStorage.getAllItems() : {};

    const braindump = allData.braindump || [];
    const habits = allData.habits || [];
    const goals = allData.goals || [];
    const tasks = allData.tasks || [];
    const journal = allData.journal || [];
    const events = allData.events || [];

    // 1. BrainDump Notes
    const noteMatches = braindump.filter(item => {
      const t = (item.title || '').toLowerCase();
      const txt = stripHtml(item.text || '').toLowerCase();
      const folder = (item.folder || '').toLowerCase();
      const tags = (item.tags || []).join(' ').toLowerCase();
      const itemTexts = (Array.isArray(item.items) ? item.items.map(it => (it.text || '').toLowerCase()).join(' ') : '');
      return t.includes(lowerQuery) || txt.includes(lowerQuery) || folder.includes(lowerQuery) || tags.includes(lowerQuery) || itemTexts.includes(lowerQuery);
    });

    // 2. Habits
    const habitMatches = habits.filter(item => {
      const name = (item.name || '').toLowerCase();
      const streak = item.streak ? item.streak.toString() : '';
      return name.includes(lowerQuery) || streak.includes(lowerQuery);
    });

    // 3. Goals
    const goalMatches = goals.filter(item => {
      const t = (item.title || '').toLowerCase();
      const desc = (item.description || '').toLowerCase();
      const cat = (item.category || '').toLowerCase();
      const pitfalls = (item.pitfalls || '').toLowerCase();
      const milestones = (item.milestones || []).map(m => (m.text || m.title || '')).join(' ').toLowerCase();
      return t.includes(lowerQuery) || desc.includes(lowerQuery) || cat.includes(lowerQuery) || pitfalls.includes(lowerQuery) || milestones.includes(lowerQuery);
    });

    // 4. Projects (Cross-entity aggregation of project goals, notes, and tasks)
    const projectMatches = [];
    goals.forEach(item => {
      const cat = (item.category || '').toLowerCase();
      const t = (item.title || '').toLowerCase();
      const desc = (item.description || '').toLowerCase();
      const isProject = cat.includes('project') || t.includes('project') || item.pitfalls;
      if (isProject && (t.includes(lowerQuery) || desc.includes(lowerQuery) || cat.includes(lowerQuery))) {
        projectMatches.push({
          ...item,
          projectSource: 'goal',
          displayCategory: item.category || t('search.project', 'Project')
        });
      }
    });

    braindump.forEach(item => {
      const folder = (item.folder || '').toLowerCase();
      const t = (item.title || '').toLowerCase();
      const txt = stripHtml(item.text || '').toLowerCase();
      const isProjectNote = folder.includes('project') || (item.tags || []).some(tg => tg.toLowerCase().includes('project'));
      if (isProjectNote && (t.includes(lowerQuery) || txt.includes(lowerQuery))) {
        projectMatches.push({
          ...item,
          projectSource: 'note',
          displayCategory: item.folder || t('search.filter_projects', 'Projects')
        });
      }
    });

    // 5. Tasks
    const taskMatches = tasks.filter(item => {
      const t = (item.title || '').toLowerCase();
      const desc = (item.description || '').toLowerCase();
      const cat = (item.category || '').toLowerCase();
      const prio = (item.priority || '').toLowerCase();
      return t.includes(lowerQuery) || desc.includes(lowerQuery) || cat.includes(lowerQuery) || prio.includes(lowerQuery);
    });

    // 6. Journal Entries
    const journalMatches = journal.filter(item => {
      const t = (item.title || '').toLowerCase();
      const content = (item.content || '').toLowerCase();
      const tags = (item.tags || []).join(' ').toLowerCase();
      const mood = (item.mood || '').toLowerCase();
      return t.includes(lowerQuery) || content.includes(lowerQuery) || tags.includes(lowerQuery) || mood.includes(lowerQuery);
    });

    // 7. Calendar Events
    const eventMatches = events.filter(item => {
      const t = (item.title || '').toLowerCase();
      const notes = (item.notes || '').toLowerCase();
      const type = (item.type || '').toLowerCase();
      return t.includes(lowerQuery) || notes.includes(lowerQuery) || type.includes(lowerQuery);
    });

    const counts = {
      all: noteMatches.length + habitMatches.length + goalMatches.length + projectMatches.length + taskMatches.length + journalMatches.length + eventMatches.length,
      braindump: noteMatches.length,
      habits: habitMatches.length,
      goals: goalMatches.length,
      projects: projectMatches.length,
      tasks: taskMatches.length,
      journal: journalMatches.length,
      events: eventMatches.length
    };

    const allGroups = [
      { key: 'braindump', label: t('search.filter_notes', 'Notes'), icon: 'file-text', badgeClass: 'badge-notes', items: noteMatches },
      { key: 'habits', label: t('search.filter_habits', 'Habits'), icon: 'activity', badgeClass: 'badge-habits', items: habitMatches },
      { key: 'goals', label: t('search.filter_goals', 'Goals'), icon: 'target', badgeClass: 'badge-goals', items: goalMatches },
      { key: 'projects', label: t('search.filter_projects', 'Projects'), icon: 'briefcase', badgeClass: 'badge-projects', items: projectMatches },
      { key: 'tasks', label: t('search.filter_tasks', 'Tasks'), icon: 'check-square', badgeClass: 'badge-tasks', items: taskMatches },
      { key: 'journal', label: t('search.filter_journal', 'Journal'), icon: 'book-open', badgeClass: 'badge-journal', items: journalMatches },
      { key: 'events', label: t('search.filter_calendar', 'Calendar'), icon: 'calendar', badgeClass: 'badge-events', items: eventMatches }
    ];

    let filteredGroups = allGroups.filter(g => g.items.length > 0);
    if (activeFilter !== 'all') {
      filteredGroups = filteredGroups.filter(g => g.key === activeFilter);
    }

    return { groups: filteredGroups, counts };
  }

  function moveSelection(direction) {
    if (activeResultsFlat.length === 0) return;
    selectedResultIndex += direction;
    if (selectedResultIndex < 0) selectedResultIndex = activeResultsFlat.length - 1;
    if (selectedResultIndex >= activeResultsFlat.length) selectedResultIndex = 0;

    const searchInput = typeof document !== 'undefined' && typeof document.getElementById === 'function'
      ? document.getElementById('search-input')
      : null;
    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    const keepInputFocus = Boolean(searchInput && activeEl === searchInput);

    const items = document.querySelectorAll('.search-result-item');
    items.forEach((item, idx) => {
      if (idx === selectedResultIndex) {
        item.classList.add('keyboard-selected');
        if (!keepInputFocus && typeof item.focus === 'function') {
          try {
            item.focus({ preventScroll: true });
          } catch (err) {
            try { item.focus(); } catch (err2) {}
          }
        }
        if (typeof item.scrollIntoView === 'function') {
          try {
            item.scrollIntoView({ block: 'nearest', behavior: getScrollBehavior() });
          } catch (err3) {
            try { item.scrollIntoView(); } catch (err4) {}
          }
        }
      } else {
        item.classList.remove('keyboard-selected');
      }
    });
  }

  function activateResult(result) {
    if (!result) return;
    const type = result.type;
    const item = result.item;

    let targetSection = null;
    let openThoughtId = null;

    if (type === 'braindump') {
      targetSection = 'braindump';
      openThoughtId = item.id;
    } else if (type === 'habits') {
      targetSection = 'progress';
    } else if (type === 'goals') {
      targetSection = 'goals';
    } else if (type === 'projects') {
      if (item.projectSource === 'note') {
        targetSection = 'braindump';
        openThoughtId = item.id;
      } else {
        targetSection = 'goals';
      }
    } else if (type === 'tasks') {
      targetSection = 'tasks';
    } else if (type === 'journal') {
      targetSection = 'journal';
    } else if (type === 'events') {
      targetSection = 'calendar';
    }

    const searchOverlay = document.getElementById('search-overlay');
    const isActive = Boolean(searchOverlay && searchOverlay.classList.contains('active'));
    const currentSection = (window.App && typeof window.App.getActiveSection === 'function')
      ? window.App.getActiveSection()
      : null;

    if (isActive && targetSection && currentSection && targetSection !== currentSection) {
      close({ consumeOnly: true, restoreFocus: false });
      if (window.App && typeof window.App.navigate === 'function') {
        window.App.navigate(targetSection, { replaceHistory: true });
      }
    } else {
      close({ restoreFocus: false });
      if (targetSection && window.App && typeof window.App.navigate === 'function') {
        window.App.navigate(targetSection);
      }
    }

    if (openThoughtId && window.BrainDump && typeof window.BrainDump.openThoughtModal === 'function') {
      setTimeout(() => window.BrainDump.openThoughtModal(openThoughtId), 120);
    }
  }

  async function performSearch(query) {
    const searchResults = document.getElementById('search-results');
    const aiToggle = document.getElementById('ai-search-toggle');
    if (!searchResults) return;

    if (!query.trim()) {
      renderInitialHint();
      resetFilterCounts();
      selectedResultIndex = -1;
      activeResultsFlat = [];
      return;
    }

    let isAiSearch = aiToggle && aiToggle.checked && window.AISearch && window.AISearch.isReady;

    if (isAiSearch) {
      selectedResultIndex = -1;
      activeResultsFlat = [];
      searchResults.innerHTML = `
        <div style="text-align:center; color: var(--text-secondary); padding: 2.5rem 1rem;">
          <div style="margin-bottom: 0.5rem; color: var(--accent-primary);">
            <i data-lucide="loader-2" class="spin" style="width: 24px; height: 24px;"></i>
          </div>
          <p style="margin: 0; font-size: 0.9rem;">${t('search.ai_progress', 'Neural semantic search in progress...')}</p>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
      const aiItems = await window.AISearch.search(query);
      if (aiItems && aiItems.length > 0) {
        renderAiSearchResults(aiItems.map(a => a.rawItem), query);
        return;
      }
    }

    const { groups, counts } = search(query);

    // Update filter pills with counts
    updateFilterCounts(counts);

    if (groups.length === 0) {
      const filterLabel = activeFilter === 'all' ? t('search.filter_everything', 'everything') : getFilterLabel(activeFilter);
      searchResults.innerHTML = `
        <div class="empty-state" style="text-align: center; padding: 3rem 1.5rem; color: var(--text-secondary);">
          <div style="width: 44px; height: 44px; border-radius: 50%; background: var(--bg-tertiary); display: inline-flex; align-items: center; justify-content: center; margin-bottom: 0.75rem; color: var(--text-tertiary);">
            <i data-lucide="inbox" style="width: 22px; height: 22px;"></i>
          </div>
          <p style="margin: 0; font-size: 0.95rem; font-weight: 500; color: var(--text-primary);">${t('search.no_results', 'No matches found')}</p>
          <p style="margin: 4px 0 0 0; font-size: 0.8rem;">${t('search.no_results_desc', 'No results found for "{query}" in {filter}.', { query: escapeHTML(query), filter: filterLabel })}</p>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
      activeResultsFlat = [];
      selectedResultIndex = -1;
      return;
    }

    activeResultsFlat = [];
    let html = '';

    groups.forEach(group => {
      const matchCountLabel = group.items.length === 1 ? t('search.match_singular', 'match') : t('search.match_plural', 'matches');
      html += `
        <div class="search-result-group" style="margin-bottom: 1.5rem;">
          <div class="search-group-header" style="padding: 0.4rem 0.75rem; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-secondary); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.25rem 0.5rem; border-bottom: 1px solid var(--border); margin-bottom: 0.4rem;">
            <span style="display: flex; align-items: center; gap: 6px;">
              <i data-lucide="${group.icon}" style="width: 14px; height: 14px; color: var(--accent-primary);"></i>
              ${group.label}
            </span>
            <span style="font-size: 0.7rem; opacity: 0.8;">${group.items.length} ${matchCountLabel}</span>
          </div>
          <div style="display: flex; flex-direction: column; gap: 4px;">
      `;

      group.items.forEach(item => {
        let titleRaw = '';
        let snippetRaw = '';
        let metaBadge = '';

        if (group.key === 'braindump') {
          titleRaw = item.title || t('search.untitled_note', 'Untitled Note');
          if (item.type === 'checklist' && Array.isArray(item.items) && item.items.length > 0) {
            const matchingItem = item.items.find(it => (it.text || '').toLowerCase().includes(lowerQuery));
            snippetRaw = matchingItem ? matchingItem.text : item.items.map(it => it.text).join(' ');
          } else {
            snippetRaw = item.text || '';
          }
          if (item.folder) metaBadge = `<span class="search-meta-pill" dir="auto"><i data-lucide="folder" style="width:11px;height:11px;"></i> ${escapeHTML(item.folder)}</span>`;
        } else if (group.key === 'habits') {
          titleRaw = item.name || t('search.habit', 'Habit');
          snippetRaw = item.streak ? t('search.streak_snippet', 'Current streak: {count} days', { count: item.streak }) : t('search.habit_snippet', 'Daily habit tracking');
          metaBadge = `<span class="search-meta-pill" style="color: #10B981;"><i data-lucide="check" style="width:11px;height:11px;"></i> ${t('search.habit', 'Habit')}</span>`;
        } else if (group.key === 'goals') {
          titleRaw = item.title || t('search.goal', 'Goal');
          snippetRaw = item.description || item.pitfalls || '';
          if (item.category) metaBadge = `<span class="search-meta-pill" dir="auto">${escapeHTML(item.category)}</span>`;
        } else if (group.key === 'projects') {
          titleRaw = item.title || t('search.project', 'Project');
          snippetRaw = item.description || item.text || item.pitfalls || '';
          metaBadge = `<span class="search-meta-pill" dir="auto" style="color: var(--accent-primary);"><i data-lucide="briefcase" style="width:11px;height:11px;"></i> ${escapeHTML(item.displayCategory || t('search.project', 'Project'))}</span>`;
        } else if (group.key === 'tasks') {
          titleRaw = item.title || t('search.task', 'Task');
          snippetRaw = item.description || '';
          const prioColor = item.priority === 'high' ? 'var(--priority-high)' : (item.priority === 'low' ? 'var(--text-tertiary)' : 'var(--accent-primary)');
          const priorityLabel = item.priority === 'high'
            ? t('tasks.priority_high', 'High Priority')
            : (item.priority === 'low'
              ? t('tasks.priority_low', 'Low Priority')
              : (item.priority === 'medium'
                ? t('tasks.priority_medium', 'Medium Priority')
                : t('search.task', 'Task')));
          metaBadge = `<span class="search-meta-pill" style="color: ${prioColor};">${escapeHTML(priorityLabel)}</span>`;
        } else if (group.key === 'journal') {
          titleRaw = item.title || t('search.journal_entry', 'Journal Entry');
          snippetRaw = item.content || '';
          if (item.mood) {
            const moodKey = ['great', 'good', 'okay', 'bad', 'awful'].includes(item.mood) ? `journal.mood_${item.mood}` : '';
            const moodLabel = moodKey ? t(moodKey, item.mood) : item.mood;
            metaBadge = `<span class="search-meta-pill" dir="auto">${escapeHTML(moodLabel)}</span>`;
          }
        } else if (group.key === 'events') {
          titleRaw = item.title || t('search.event', 'Event');
          snippetRaw = item.notes || '';
          if (item.date) metaBadge = `<span class="search-meta-pill">${escapeHTML(item.date)}</span>`;
        }

        const flatIdx = activeResultsFlat.length;
        activeResultsFlat.push({ type: group.key, item });

        html += `
          <div class="search-result-item" data-flat-index="${flatIdx}" tabindex="0" role="button" style="padding: 0.65rem 0.85rem; cursor: pointer; border-radius: var(--radius-md); border: 1px solid transparent; transition: all var(--transition-fast);">
            <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 0.35rem 0.5rem; margin-bottom: 2px;">
              <span class="search-result-title" style="font-weight: 600; font-size: 0.95rem; color: var(--text-primary); line-height: 1.3; min-width: 0; overflow-wrap: anywhere;" dir="auto">${highlightQuery(titleRaw, query)}</span>
              <span style="display: inline-flex; align-items: center; gap: 0.35rem; flex-wrap: wrap; flex-shrink: 0;">
                ${sampleBadgeHtml(item)}
                ${metaBadge}
              </span>
            </div>
            ${snippetRaw ? `<div class="search-result-snippet" style="font-size: 0.825rem; color: var(--text-secondary); line-height: 1.45;" dir="auto">${createSnippet(snippetRaw, query)}</div>` : ''}
          </div>
        `;
      });

      html += `
          </div>
        </div>
      `;
    });

    searchResults.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
    selectedResultIndex = -1;
    bindResultCardInteractions(searchResults);
  }

  function bindResultCardInteractions(searchResults) {
    if (!searchResults) return;
    const cardEls = searchResults.querySelectorAll('.search-result-item');
    cardEls.forEach(card => {
      function handleActivate() {
        const idx = parseInt(card.dataset.flatIndex, 10);
        if (!isNaN(idx) && activeResultsFlat[idx]) {
          activateResult(activeResultsFlat[idx]);
        }
      }
      // Tab and pointer focus must establish the same anchor as arrow navigation.
      card.addEventListener('focusin', () => {
        const idx = parseInt(card.dataset.flatIndex, 10);
        if (idx === selectedResultIndex || !activeResultsFlat[idx]) return;
        clearSelection();
        selectedResultIndex = idx;
        card.classList.add('keyboard-selected');
      });
      card.addEventListener('click', handleActivate);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          handleActivate();
        }
      });
    });
  }

  function updateFilterCounts(counts) {
    const pills = document.querySelectorAll('.search-filter-pill');
    pills.forEach(p => {
      const f = p.dataset.filter;
      const count = counts[f] !== undefined ? counts[f] : 0;
      const baseLabel = getFilterLabel(f);
      p.innerHTML = `${baseLabel} <span class="pill-count" style="font-size: 0.7rem; opacity: 0.75; font-weight: 600; padding: 1px 5px; border-radius: 8px; background: rgba(0,0,0,0.08);">${count}</span>`;
    });
  }

  function getFilterLabel(f) {
    switch (f) {
      case 'all': return t('search.filter_all', 'All');
      case 'braindump': return t('search.filter_notes', 'Notes');
      case 'habits': return t('search.filter_habits', 'Habits');
      case 'goals': return t('search.filter_goals', 'Goals');
      case 'projects': return t('search.filter_projects', 'Projects');
      case 'tasks': return t('search.filter_tasks', 'Tasks');
      case 'journal': return t('search.filter_journal', 'Journal');
      case 'events': return t('search.filter_calendar', 'Calendar');
      default: return f;
    }
  }

  function renderAiSearchResults(items, query) {
    const searchResults = document.getElementById('search-results');
    if (!searchResults) return;

    activeResultsFlat = [];
    let html = `
      <div class="search-result-group" style="margin-bottom: 1.5rem;">
        <div class="search-group-header" style="padding: 0.4rem 0.75rem; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent-primary); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.25rem 0.5rem; border-bottom: 1px solid var(--border); margin-bottom: 0.4rem;">
          <span style="display: flex; align-items: center; gap: 6px;">
            <i data-lucide="sparkles" style="width: 14px; height: 14px;"></i>
            ${t('search.ai_matches', 'Semantic AI Matches')}
          </span>
          <span style="font-size: 0.7rem; opacity: 0.8;">${items.length} ${t('search.relevant_suffix', 'relevant')}</span>
        </div>
        <div style="display: flex; flex-direction: column; gap: 4px;">
    `;

    items.forEach(item => {
      const type = item.content !== undefined ? 'journal' : (item.text !== undefined ? 'braindump' : 'tasks');
      const titleRaw = item.title || t('search.matched_note', 'Matched Note');
      const bodyRaw = item.content || item.text || item.description || '';
      const flatIdx = activeResultsFlat.length;
      activeResultsFlat.push({ type, item });

      html += `
        <div class="search-result-item" data-flat-index="${flatIdx}" tabindex="0" role="button" style="padding: 0.65rem 0.85rem; cursor: pointer; border-radius: var(--radius-md); border: 1px solid transparent; transition: all var(--transition-fast);">
          <div class="search-result-title" style="font-weight: 600; font-size: 0.95rem; color: var(--text-primary); margin-bottom: 2px; overflow-wrap: anywhere;" dir="auto">${escapeHTML(titleRaw)}</div>
          <div style="font-size: 0.825rem; color: var(--text-secondary); line-height: 1.45;" dir="auto">${createSnippet(bodyRaw, query)}</div>
        </div>
      `;
    });

    html += `
        </div>
      </div>
    `;

    searchResults.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
    selectedResultIndex = -1;
    bindResultCardInteractions(searchResults);
  }

  return {
    init,
    open,
    close,
    search,
    setFilter,
    syncPlaceholder
  };
})();
