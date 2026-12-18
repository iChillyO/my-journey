window.Tasks = (function() {
  const container = document.getElementById('section-tasks');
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

  const DEFAULT_CATEGORY_KEYS = {
    work: 'categories.work',
    personal: 'categories.personal',
    health: 'categories.health',
    learning: 'categories.learning',
    career: 'categories.career',
    general: 'categories.general',
    ideas: 'categories.ideas',
    projects: 'categories.projects',
    finance: 'categories.finance'
  };

  function translateCategory(cat) {
    if (!cat) return '';
    const key = DEFAULT_CATEGORY_KEYS[String(cat).trim().toLowerCase()];
    return key ? t(key, cat) : cat;
  }

  function translateStatus(status) {
    if (status === 'todo') return t('tasks.status_todo', 'Todo');
    if (status === 'in-progress') return t('tasks.filter_inprogress', 'In Progress');
    if (status === 'done') return t('common.done', 'Done');
    return status || '';
  }

  function sampleBadgeHtml(item) {
    if (window.StarterContent && typeof window.StarterContent.getSampleBadgeHtml === 'function') {
      return window.StarterContent.getSampleBadgeHtml(item);
    }
    if (!item || (item.isStarter !== true && item.is_starter !== true)) return '';
    return '<span class="tag starter-badge" data-starter-badge="true">' + window.escapeHTML(t('starter.sample_badge', 'Sample')) + '</span>';
  }

  function getLocalDateStr(d = new Date()) {
    if (typeof window !== 'undefined' && typeof window.getLocalDateStr === 'function') {
      return window.getLocalDateStr(d);
    }
    if (typeof window !== 'undefined' && window.MJStorage && typeof window.MJStorage.getLocalDateStr === 'function') {
      return window.MJStorage.getLocalDateStr(d);
    }
    if (typeof globalThis !== 'undefined' && typeof globalThis.getLocalDateStr === 'function') {
      return globalThis.getLocalDateStr(d);
    }
    const date = (d instanceof Date) ? d : (d ? new Date(d) : new Date());
    if (isNaN(date.getTime())) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  let currentFilter = 'all'; // all, todo, in-progress, done
  let currentSort = 'dueDate'; // dueDate, priority, createdAt
  let editingId = null;

  const DEFAULT_GROUP_EXPANDED = {
    'group-tasks-today': true,
    'group-tasks-upcoming': true,
    'group-tasks-done': false
  };
  let groupExpandedState = new Map(Object.entries(DEFAULT_GROUP_EXPANDED));
  let pendingFocusTaskId = null;
  let skipNextDomSync = false;

  function isGroupExpanded(groupId) {
    if (groupExpandedState.has(groupId)) {
      return Boolean(groupExpandedState.get(groupId));
    }
    if (Object.prototype.hasOwnProperty.call(DEFAULT_GROUP_EXPANDED, groupId)) {
      return DEFAULT_GROUP_EXPANDED[groupId];
    }
    return true;
  }

  function syncGroupStateFromDom() {
    if (skipNextDomSync) {
      skipNextDomSync = false;
      return;
    }
    if (!container || typeof container.querySelectorAll !== 'function') return;
    const headers = container.querySelectorAll('.mobile-group-header[data-target]');
    if (!headers) return;
    const groups = container.querySelectorAll('.mobile-group-items');
    for (let i = 0; i < headers.length; i++) {
      const header = headers[i];
      const targetId = (header.dataset && header.dataset.target) ||
        (typeof header.getAttribute === 'function' ? header.getAttribute('data-target') : '');
      if (!targetId) continue;

      const headerCollapsed = Boolean(header.classList && header.classList.contains('collapsed'));
      const hasAria = typeof header.hasAttribute === 'function' && header.hasAttribute('aria-expanded');
      const ariaExpanded = typeof header.getAttribute === 'function' ? header.getAttribute('aria-expanded') : null;

      let itemsEl = null;
      if (groups) {
        for (let j = 0; j < groups.length; j++) {
          const g = groups[j];
          const gId = g.id || (typeof g.getAttribute === 'function' ? g.getAttribute('id') : '');
          if (gId === targetId) {
            itemsEl = g;
            break;
          }
        }
      }
      if (!itemsEl && typeof document !== 'undefined' && typeof document.getElementById === 'function') {
        itemsEl = document.getElementById(targetId);
      }
      const itemsCollapsed = Boolean(itemsEl && itemsEl.classList && itemsEl.classList.contains('collapsed'));

      let isExpanded;
      if (headerCollapsed || ariaExpanded === 'false') {
        isExpanded = false;
      } else if (ariaExpanded === 'true' && !headerCollapsed) {
        isExpanded = true;
      } else if (itemsCollapsed) {
        isExpanded = false;
      } else if (hasAria || header.classList) {
        isExpanded = !itemsCollapsed;
      } else {
        continue;
      }

      groupExpandedState.set(targetId, isExpanded);
    }
  }

  function findTaskCheckboxById(taskId) {
    if (!container || !taskId) return null;
    const idStr = String(taskId);
    if (typeof container.querySelectorAll === 'function') {
      const items = container.querySelectorAll('.task-item');
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const itemId = (item.dataset && item.dataset.id) ||
          (typeof item.getAttribute === 'function' ? item.getAttribute('data-id') : '');
        if (String(itemId) === idStr && typeof item.querySelector === 'function') {
          return item.querySelector('.task-checkbox');
        }
      }
    }
    if (typeof container.querySelector === 'function') {
      const escapedId = idStr.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      return container.querySelector(`.task-item[data-id="${escapedId}"] .task-checkbox`);
    }
    return null;
  }

  function enhanceSelects() {
    if (typeof window !== 'undefined' && window.ThemedSelect && typeof window.ThemedSelect.enhance === 'function') {
      window.ThemedSelect.enhance(container);
    }
  }

  function isMobileLayout() {
    return window.MobileNav && typeof window.MobileNav.isMobile === 'function'
      ? window.MobileNav.isMobile()
      : (typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth <= 768);
  }

  let lastAddedTaskId = null;

  function markRecentlyAdded(id) {
    lastAddedTaskId = id || null;
  }

  function withTransition(renderFn, options) {
    if (typeof window !== 'undefined' && window.App && typeof window.App.animateListTransition === 'function') {
      window.App.animateListTransition('#tasks-list', renderFn, options);
      return;
    }
    if (typeof document !== 'undefined' && document.startViewTransition) {
      document.startViewTransition(renderFn);
    } else {
      renderFn();
    }
  }

  function saveTaskFromForm() {
    if (!container) return;
    const titleEl = container.querySelector('#task-title');
    const title = titleEl ? titleEl.value.trim() : '';
    const descEl = container.querySelector('#task-desc');
    const description = descEl ? descEl.value.trim() : '';
    const catEl = container.querySelector('#task-cat');
    const category = catEl ? catEl.value.trim() : '';
    const dueEl = container.querySelector('#task-due');
    const dueDate = dueEl ? dueEl.value : '';
    const priorityEl = container.querySelector('#task-priority');
    const priority = priorityEl ? priorityEl.value : 'medium';

    if (!title) return window.App.showToast(t('tasks.title_required'), 'error');

    if (editingId) {
      window.MJStorage.updateItem('mj_tasks', editingId, { title, description, category, dueDate, priority });
      window.App.showToast(t('tasks.task_updated'), 'success');
    } else {
      const created = window.MJStorage.addItem('mj_tasks', { title, description, category, dueDate, priority, status: 'todo', tags: [] });
      if (created && created.id) markRecentlyAdded(created.id);
      window.App.showToast(t('tasks.task_created'), 'success');
    }
    editingId = null;
    withTransition(render);
  }

  function openAddTaskFlow() {
    if (window.QuickCapture) {
      if (isMobileLayout() && typeof window.QuickCapture.open === 'function') {
        window.QuickCapture.open({ kind: 'task', source: 'tasks' });
        return;
      }
      if (!isMobileLayout() && typeof window.QuickCapture.focusInline === 'function') {
        window.QuickCapture.focusInline('task');
        return;
      }
    }
    editingId = null;
    withTransition(renderForm);
  }

  function init() {
    if (!container) return;

    function update(actionFn) {
      if (actionFn) actionFn();
      // Only run transitions if we are calling render() - not for renderForm
      // But wait, we can just transition renderForm too!
    }

    function toggleTaskDetails(taskCard) {
      if (!taskCard) return false;
      const details = taskCard.querySelector('.task-details');
      if (!details) return false;
      const willOpen = details.style.display === 'none';
      details.style.display = willOpen ? 'block' : 'none';
      if (typeof taskCard.setAttribute === 'function') {
        taskCard.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      }
      return true;
    }

    container.addEventListener('click', function(e) {
      if (e.target.closest('#export-tasks-csv-btn')) {
        if (window.Backup) window.Backup.exportTasksCSV();
      }
      if (e.target.closest('#add-task-btn') || e.target.closest('.empty-state-cta[data-empty-action="add-task"]')) {
        openAddTaskFlow();
        return;
      }
      if (e.target.closest('#cancel-task')) {
        withTransition(render);
      }
      if (e.target.closest('.filter-btn')) {
        currentFilter = e.target.closest('.filter-btn').dataset.filter;
        withTransition(render);
      }
      if (e.target.closest('#save-task')) {
        saveTaskFromForm();
      }
      if (e.target.closest('.edit-btn')) {
        e.stopPropagation();
        editingId = e.target.closest('.task-item').dataset.id;
        withTransition(renderForm);
      }
      if (e.target.closest('.delete-btn')) {
        e.stopPropagation();
        const id = e.target.closest('.task-item').dataset.id;
        window.App.confirmDelete(() => {
          window.MJStorage.deleteItem('mj_tasks', id);
          withTransition(render, { removedId: id });
        });
      }
      if (e.target.closest('.task-main-row') && !e.target.closest('button, input, select, a, .status-badge')) {
        toggleTaskDetails(e.target.closest('.task-item'));
      }
      if (e.target.closest('.status-badge')) {
        e.stopPropagation();
        const id = e.target.closest('.task-item').dataset.id;
        const task = window.MJStorage.getItem('mj_tasks', id);
        const cycle = { 'todo': 'in-progress', 'in-progress': 'done', 'done': 'todo' };
        window.MJStorage.updateItem('mj_tasks', id, { status: cycle[task.status] });
        withTransition(render);
      }
    });

    container.addEventListener('change', function(e) {
      if (e.target.id === 'sort-select') {
        currentSort = e.target.value;
        withTransition(render);
      }
      if (e.target.classList.contains('task-checkbox')) {
        const taskEl = typeof e.target.closest === 'function' ? e.target.closest('.task-item') : null;
        const id = (taskEl && taskEl.dataset && taskEl.dataset.id) ||
          (taskEl && typeof taskEl.getAttribute === 'function' ? taskEl.getAttribute('data-id') : null);
        if (!id) return;
        if (typeof window.MJStorage.getItem === 'function') {
          window.MJStorage.getItem('mj_tasks', id);
        }
        pendingFocusTaskId = String(id);
        window.MJStorage.updateItem('mj_tasks', id, { status: e.target.checked ? 'done' : 'todo' });
        withTransition(render);
      }
    });

    container.addEventListener('keydown', function(e) {
      if ((e.key === 'Enter' || e.key === ' ') &&
          e.target &&
          e.target.classList &&
          e.target.classList.contains('task-item') &&
          typeof e.target.closest === 'function' &&
          !e.target.closest('button, input, select, a, .status-badge')) {
        if (e.preventDefault) e.preventDefault();
        const taskCard = e.target;
        if (!toggleTaskDetails(taskCard)) {
          editingId = taskCard.dataset.id;
          withTransition(renderForm);
        }
      }
    });
  }

  function renderForm() {
    if (!container) return;
    syncGroupStateFromDom();
    pendingFocusTaskId = null;
    let task = editingId ? window.MJStorage.getItem('mj_tasks', editingId) : { title: '', description: '', category: '', dueDate: '', priority: 'medium' };
    
    const safeTitle = window.escapeHTML(task.title || '');
    const safeDesc = window.escapeHTML(task.description || '');
    const safeCat = window.escapeHTML(task.category || '');
    const safeDue = window.escapeHTML(task.dueDate || '');

    let html = `
      <div class="section-header">
        <h2 class="section-title">${editingId ? t('tasks.edit_task') : t('tasks.new_task')}</h2>
      </div>
      <div class="card" style="padding: 1.5rem; margin-bottom: 2rem;">
        <div style="display: grid; gap: 1rem;">
          <input type="text" id="task-title" class="input" dir="auto" placeholder="${t('tasks.task_title_placeholder')}" aria-label="${window.escapeHTML(t('tasks.task_title_placeholder', 'Task Title'))}" value="${safeTitle}">
          <textarea id="task-desc" class="textarea" dir="auto" placeholder="${t('tasks.description_placeholder')}" aria-label="${window.escapeHTML(t('tasks.description_placeholder', 'Description'))}">${safeDesc}</textarea>
          <div class="responsive-form-grid">
            <input type="text" id="task-cat" class="input" dir="auto" placeholder="${t('tasks.category_placeholder')}" aria-label="${window.escapeHTML(t('tasks.category_placeholder', 'Category'))}" value="${safeCat}">
            <input type="date" id="task-due" class="input" aria-label="${window.escapeHTML(t('tasks.due_date', 'Due Date'))}" value="${safeDue}">
            <select id="task-priority" class="select" aria-label="${window.escapeHTML(t('tasks.priority_aria', 'Task priority'))}">
              <option value="low" ${task.priority === 'low' ? 'selected' : ''}>${t('tasks.priority_low')}</option>
              <option value="medium" ${task.priority === 'medium' ? 'selected' : ''}>${t('tasks.priority_medium')}</option>
              <option value="high" ${task.priority === 'high' ? 'selected' : ''}>${t('tasks.priority_high')}</option>
            </select>
          </div>
          <div style="display: flex; gap: 1rem; justify-content: flex-end; margin-top: 1rem;">
            <button id="cancel-task" class="btn btn-secondary">${t('common.cancel')}</button>
            <button id="save-task" class="btn btn-primary">${t('tasks.save_task')}</button>
          </div>
        </div>
      </div>
    `;
    container.innerHTML = html;

    // Defense-in-depth: assign DOM properties directly to ensure values are exact
    const titleInput = container.querySelector('#task-title');
    if (titleInput) {
      titleInput.value = task.title || '';
      if (typeof titleInput.addEventListener === 'function') {
        titleInput.addEventListener('keydown', function(e) {
          if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            const saveBtn = container.querySelector('#save-task');
            if (saveBtn && typeof saveBtn.click === 'function') {
              saveBtn.click();
            } else {
              saveTaskFromForm();
            }
          }
        });
      }
    }
    const descInput = container.querySelector('#task-desc');
    if (descInput) descInput.value = task.description || '';
    const catInput = container.querySelector('#task-cat');
    if (catInput) catInput.value = task.category || '';
    const dueInput = container.querySelector('#task-due');
    if (dueInput) dueInput.value = task.dueDate || '';

    enhanceSelects();
    if (window.lucide) window.lucide.createIcons();
  }

  function render() {
    if (!container) return;
    syncGroupStateFromDom();

    const prevContainerScroll = typeof container.scrollTop === 'number' ? container.scrollTop : 0;
    const mainEl = typeof document !== 'undefined' && typeof document.getElementById === 'function'
      ? document.getElementById('main-content')
      : null;
    const prevMainScroll = mainEl && typeof mainEl.scrollTop === 'number' ? mainEl.scrollTop : 0;
    const hasWinScrollX = typeof window !== 'undefined' && typeof window.scrollX === 'number';
    const hasWinScrollY = typeof window !== 'undefined' && typeof window.scrollY === 'number';
    const prevWinScrollX = hasWinScrollX ? window.scrollX : 0;
    const prevWinScrollY = hasWinScrollY ? window.scrollY : 0;

    const tasks = window.MJStorage.getData('mj_tasks');
    let filtered = tasks;
    if (currentFilter !== 'all') {
      filtered = tasks.filter(t => t.status === currentFilter);
    }

    filtered.sort((a, b) => {
      if (currentSort === 'dueDate') {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate) - new Date(b.dueDate);
      } else if (currentSort === 'priority') {
        const val = { 'high': 3, 'medium': 2, 'low': 1 };
        return val[b.priority] - val[a.priority];
      } else {
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
    });

    const todayStr = getLocalDateStr();

    let html = `
      <div class="section-header">
        <h2 class="section-title">${t('tasks.title')}</h2>
        <div style="display: flex; gap: 0.5rem; align-items: center;">
          ${tasks.length > 0 ? `
          <button id="export-tasks-csv-btn" class="btn btn-secondary btn-sm" title="${window.escapeHTML(t('tasks.export_csv', 'Export CSV'))}" style="display: inline-flex; align-items: center; gap: 0.4rem;">
            <i data-lucide="download" style="width: 14px; height: 14px;"></i>
            <span>${t('tasks.export_csv')}</span>
          </button>
          ` : ''}
          <button id="add-task-btn" class="btn btn-primary">${t('tasks.add_task')}</button>
        </div>
      </div>

      <div class="filter-bar" style="margin-bottom: 1rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
        <div style="display: flex; gap: 1rem;" role="tablist" aria-label="${window.escapeHTML(t('tasks.title', 'Tasks'))}">
          <button type="button" class="btn filter-btn ${currentFilter === 'all' ? 'btn-primary' : 'btn-secondary'}" data-filter="all" role="tab" aria-selected="${currentFilter === 'all'}">${t('tasks.filter_all')}</button>
          <button type="button" class="btn filter-btn ${currentFilter === 'todo' ? 'btn-primary' : 'btn-secondary'}" data-filter="todo" role="tab" aria-selected="${currentFilter === 'todo'}">${t('tasks.filter_todo')}</button>
          <button type="button" class="btn filter-btn ${currentFilter === 'in-progress' ? 'btn-primary' : 'btn-secondary'}" data-filter="in-progress" role="tab" aria-selected="${currentFilter === 'in-progress'}">${t('tasks.filter_inprogress')}</button>
          <button type="button" class="btn filter-btn ${currentFilter === 'done' ? 'btn-primary' : 'btn-secondary'}" data-filter="done" role="tab" aria-selected="${currentFilter === 'done'}">${t('tasks.filter_done')}</button>
        </div>
        <div>
          <select id="sort-select" class="select" aria-label="${window.escapeHTML(t('tasks.sort_by_aria', 'Sort tasks by'))}" style="width: auto;">
            <option value="dueDate" ${currentSort === 'dueDate' ? 'selected' : ''}>${t('tasks.sort_due')}</option>
            <option value="priority" ${currentSort === 'priority' ? 'selected' : ''}>${t('tasks.sort_priority')}</option>
            <option value="createdAt" ${currentSort === 'createdAt' ? 'selected' : ''}>${t('tasks.sort_created')}</option>
          </select>
        </div>
      </div>

      <div class="quick-capture-inline-host" data-qc-kind="task">${window.QuickCapture && typeof window.QuickCapture.getInlineHtml === 'function' ? window.QuickCapture.getInlineHtml('task') : ''}</div>

      <div class="task-list" style="display: flex; flex-direction: column; gap: 0.5rem;">
        ${(() => {
          function renderTask(taskItem) {
            const isOverdue = taskItem.dueDate && taskItem.dueDate < todayStr && taskItem.status !== 'done';
            const priorityColor = taskItem.priority === 'high' ? 'var(--priority-high)' : taskItem.priority === 'medium' ? 'var(--priority-medium)' : 'var(--priority-low)';
            const taskAriaLabel = window.escapeHTML(t('cards.open_task', 'Task: {title}', { title: taskItem.title || '' }));
            const expandedAttr = taskItem.description ? ' aria-expanded="false"' : '';
            const toggleAriaLabel = window.escapeHTML(`${taskItem.status === 'done' ? t('braindump.mark_incomplete', 'Mark incomplete') : t('braindump.mark_complete', 'Mark complete')}: ${taskItem.title || ''}`);
            const editLabel = window.escapeHTML(t('common.edit', 'Edit'));
            const deleteLabel = window.escapeHTML(t('common.delete', 'Delete'));
            const categoryLabel = translateCategory(taskItem.category);
            const statusLabel = translateStatus(taskItem.status);
            return `
            <div class="task-item card${taskItem.id === lastAddedTaskId ? ' item-new-appear' : ''}" data-id="${window.escapeHTML(taskItem.id)}" role="button" tabindex="0" aria-label="${taskAriaLabel}"${expandedAttr} style="padding: 1rem; border-inline-start: 4px solid ${priorityColor}; ${isOverdue ? 'background: rgba(255,82,82,0.05);' : ''} view-transition-name: task-${window.escapeHTML(taskItem.id)};">
              <div class="task-main-row" style="display: flex; align-items: center; gap: 1rem; cursor: pointer;">
                <input type="checkbox" class="task-checkbox" ${taskItem.status === 'done' ? 'checked' : ''} aria-label="${toggleAriaLabel}" style="cursor: pointer; flex-shrink: 0;">
                <div style="flex: 1; display: flex; align-items: center; gap: 1rem; flex-wrap: wrap;">
                  <span style="font-weight: 500; font-size: 1.1rem; ${taskItem.status === 'done' ? 'text-decoration: line-through; opacity: 0.6;' : ''}" dir="auto">${window.escapeHTML(taskItem.title)}</span>
                  ${sampleBadgeHtml(taskItem)}
                  ${categoryLabel ? `<span class="tag" style="background: var(--bg-tertiary); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem;" dir="auto">${window.escapeHTML(categoryLabel)}</span>` : ''}
                  ${taskItem.dueDate ? `<span class="tag ${isOverdue ? 'text-danger' : ''}" style="background: var(--bg-tertiary); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem; ${isOverdue ? 'color: var(--priority-high); font-weight: bold;' : ''}"><i data-lucide="calendar" style="width:12px;height:12px;"></i> ${window.escapeHTML(taskItem.dueDate)}</span>` : ''}
                  <span class="status-badge ${window.escapeHTML(taskItem.status)}" style="background: var(--bg-tertiary); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem; text-transform: capitalize; cursor: pointer; user-select: none;">${window.escapeHTML(statusLabel)}</span>
                </div>
                <div style="display: flex; gap: 0.5rem; margin-inline-start: 1rem;">
                  <button class="btn-icon edit-btn" title="${editLabel}" aria-label="${editLabel} ${window.escapeHTML(taskItem.title)}" style="background:none;border:none;cursor:pointer;"><i data-lucide="edit-2"></i></button>
                  <button class="btn-icon delete-btn" title="${deleteLabel}" aria-label="${deleteLabel} ${window.escapeHTML(taskItem.title)}" style="background:none;border:none;cursor:pointer;"><i data-lucide="trash-2"></i></button>
                </div>
              </div>
              ${taskItem.description ? `
              <div class="task-details" style="display: none; margin-top: 1rem; padding-inline-start: 2.5rem; color: var(--text-secondary);" dir="auto">
                ${window.escapeHTML(taskItem.description)}
              </div>` : ''}
            </div>`;
          }

          if (filtered.length === 0) {
            const isEmptyWorkspace = tasks.length === 0;
            const emptyTitle = isEmptyWorkspace
              ? t('tasks.empty_title', 'No tasks yet')
              : t('tasks.no_tasks_found', 'No tasks found.');
            const emptySubtitle = isEmptyWorkspace
              ? t('tasks.empty_subtitle', 'Capture what needs doing so nothing slips through the cracks.')
              : t('tasks.empty_filtered_subtitle', 'No tasks match this filter right now.');
            return `
              <div class="empty-state empty-state-block">
                <i data-lucide="check-square" class="empty-state-icon" aria-hidden="true"></i>
                <h3 class="empty-state-title">${window.escapeHTML(emptyTitle)}</h3>
                <p class="empty-state-subtitle">${window.escapeHTML(emptySubtitle)}</p>
                <button type="button" class="btn btn-primary empty-state-cta" data-empty-action="add-task">${window.escapeHTML(t('tasks.add_task', 'Add Task'))}</button>
              </div>
            `;
          }

          if (isMobileLayout() && currentFilter === 'all') {
            const todayTasks = filtered.filter(t => t.status !== 'done' && t.dueDate && t.dueDate <= todayStr);
            const upcomingTasks = filtered.filter(t => t.status !== 'done' && (!t.dueDate || t.dueDate > todayStr));
            const doneTasks = filtered.filter(t => t.status === 'done');

            function renderMobileGroup(groupId, labelText, groupTasks) {
              if (!groupTasks || groupTasks.length === 0) return '';
              const expanded = isGroupExpanded(groupId);
              const collapsedClass = expanded ? '' : ' collapsed';
              const ariaExpanded = expanded ? 'true' : 'false';
              return `
                <button type="button" class="mobile-group-header${collapsedClass}" data-target="${groupId}" aria-expanded="${ariaExpanded}">
                  <span>${labelText} (${groupTasks.length})</span>
                  <i data-lucide="chevron-down"></i>
                </button>
                <div class="mobile-group-items${collapsedClass}" id="${groupId}" style="display: flex; flex-direction: column; gap: 0.5rem;">
                  ${groupTasks.map(renderTask).join('')}
                </div>
              `;
            }

            let groupsHtml = '';
            groupsHtml += renderMobileGroup('group-tasks-today', t('mobile.today_overdue'), todayTasks);
            groupsHtml += renderMobileGroup('group-tasks-upcoming', t('mobile.upcoming'), upcomingTasks);
            groupsHtml += renderMobileGroup('group-tasks-done', t('mobile.done'), doneTasks);
            return groupsHtml || filtered.map(renderTask).join('');
          }
          return filtered.map(renderTask).join('');
        })()}
      </div>
    `;

    container.innerHTML = html;
    lastAddedTaskId = null;
    if (window.QuickCapture && typeof window.QuickCapture.initInline === 'function') {
      window.QuickCapture.initInline(container, 'task');
    }
    enhanceSelects();
    if (window.lucide) window.lucide.createIcons();

    if (typeof container.scrollTop === 'number') {
      container.scrollTop = prevContainerScroll;
    }
    if (mainEl && typeof mainEl.scrollTop === 'number') {
      mainEl.scrollTop = prevMainScroll;
    }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function' &&
        (prevWinScrollY > 0 || prevWinScrollX > 0 ||
          (hasWinScrollY && window.scrollY !== prevWinScrollY) ||
          (hasWinScrollX && window.scrollX !== prevWinScrollX))) {
      window.scrollTo(prevWinScrollX, prevWinScrollY);
    }

    if (pendingFocusTaskId) {
      const targetId = pendingFocusTaskId;
      pendingFocusTaskId = null;
      const checkbox = findTaskCheckboxById(targetId);
      if (checkbox && typeof checkbox.focus === 'function') {
        try {
          checkbox.focus({ preventScroll: true });
        } catch (err) {
          checkbox.focus();
        }
      }
    }
  }

  function _resetGroupStateForTesting() {
    groupExpandedState = new Map(Object.entries(DEFAULT_GROUP_EXPANDED));
    pendingFocusTaskId = null;
    lastAddedTaskId = null;
    skipNextDomSync = true;
  }

  return { init, render, withTransition, markRecentlyAdded, _resetGroupStateForTesting };
})();
