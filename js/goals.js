window.Goals = (function() {
  const container = document.getElementById('section-goals');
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
  let currentFilter = 'all'; // all, active, completed, paused
  let editingId = null;
  let activePlan = null;
  let activePlannerContext = null;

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

  function translateGoalStatus(status) {
    if (status === 'active') return t('goals.status_active', 'Active');
    if (status === 'completed') return t('goals.status_completed', 'Completed');
    if (status === 'paused') return t('goals.status_paused', 'Paused');
    return status || '';
  }

  function sampleBadgeHtml(item) {
    if (window.StarterContent && typeof window.StarterContent.getSampleBadgeHtml === 'function') {
      return window.StarterContent.getSampleBadgeHtml(item);
    }
    if (!item || (item.isStarter !== true && item.is_starter !== true)) return '';
    return '<span class="tag starter-badge" data-starter-badge="true">' + window.escapeHTML(t('starter.sample_badge', 'Sample')) + '</span>';
  }

  const DEFAULT_GROUP_EXPANDED = {
    'group-goals-active': true,
    'group-goals-completed': false
  };
  let groupExpandedState = new Map(Object.entries(DEFAULT_GROUP_EXPANDED));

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

  function isMobileLayout() {
    return window.MobileNav && typeof window.MobileNav.isMobile === 'function'
      ? window.MobileNav.isMobile()
      : (typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth <= 768);
  }

  function enhanceSelects() {
    if (typeof window !== 'undefined' && window.ThemedSelect && typeof window.ThemedSelect.enhance === 'function') {
      window.ThemedSelect.enhance(container);
    }
  }

  let lastAddedGoalId = null;

  function markRecentlyAdded(id) {
    lastAddedGoalId = id || null;
  }

  function withTransition(renderFn, options) {
    if (typeof window !== 'undefined' && window.App && typeof window.App.animateListTransition === 'function') {
      window.App.animateListTransition('#goals-grid', renderFn, options);
      return;
    }
    if (typeof document !== 'undefined' && document.startViewTransition) {
      document.startViewTransition(renderFn);
    } else {
      renderFn();
    }
  }

  function createMilestoneRow(id, value) {
    const div = document.createElement('div');
    div.style.display = 'flex';
    div.style.gap = '0.5rem';
    div.style.marginBottom = '0.5rem';
    const valAttr = value ? ` value="${window.escapeHTML(value)}"` : ` placeholder="${window.escapeHTML(t('goals.milestone_placeholder', 'Milestone'))}"`;
    div.innerHTML = `<input type="text" class="input milestone-input" dir="auto" data-id="${window.escapeHTML(id)}"${valAttr} style="flex:1;"><button class="btn btn-icon remove-ms-btn" type="button" aria-label="${window.escapeHTML(t('common.delete', 'Delete'))}"><i data-lucide="x"></i></button>`;
    return div;
  }

  function buildFormContext(rootEl, selectors) {
    return {
      getValues() {
        const titleEl = rootEl.querySelector(selectors.title);
        const descEl = rootEl.querySelector(selectors.desc);
        const catEl = rootEl.querySelector(selectors.cat);
        const deadlineEl = rootEl.querySelector(selectors.deadline);
        const pitfallsEl = rootEl.querySelector(selectors.pitfalls);
        const msInputs = Array.from(rootEl.querySelectorAll(`${selectors.milestones} .milestone-input`));
        return {
          title: titleEl ? titleEl.value.trim() : '',
          description: descEl ? descEl.value.trim() : '',
          category: catEl ? catEl.value.trim() : '',
          deadline: deadlineEl ? deadlineEl.value : '',
          pitfalls: pitfallsEl ? pitfallsEl.value.trim() : '',
          milestones: msInputs.map(el => el.value.trim()).filter(Boolean)
        };
      },
      applyPlan({ title, pitfalls, milestones }) {
        const titleEl = rootEl.querySelector(selectors.title);
        const pitfallsEl = rootEl.querySelector(selectors.pitfalls);
        if (titleEl && title) titleEl.value = title;
        if (pitfallsEl) pitfallsEl.value = pitfalls;
        const msContainer = rootEl.querySelector(selectors.milestones);
        if (msContainer) {
          msContainer.innerHTML = '';
          (milestones || []).forEach(msTitle => {
            msContainer.appendChild(createMilestoneRow(window.MJStorage.generateId(), msTitle));
          });
        }
      }
    };
  }

  function getDefaultFormContext() {
    if (container && container.querySelector('#goal-title')) {
      return buildFormContext(container, {
        title: '#goal-title',
        desc: '#goal-desc',
        cat: '#goal-cat',
        deadline: '#goal-deadline',
        pitfalls: '#goal-pitfalls',
        milestones: '#milestones-container'
      });
    }

    const qcRoot = (typeof document !== 'undefined' && typeof document.querySelector === 'function' && document.querySelector('#quick-capture-sheet.active')) ||
      (container && typeof container.querySelector === 'function' && (container.querySelector('.quick-capture-inline.is-expanded') || container.querySelector('.quick-capture-inline-host')));
    if (qcRoot) {
      return buildFormContext(qcRoot, {
        title: '#qc-sheet-title, #qc-inline-goal-title, .qc-title-input',
        desc: '#qc-sheet-goal-desc, #qc-inline-goal-desc, .qc-goal-desc',
        cat: '#qc-sheet-goal-cat, #qc-inline-goal-cat, .qc-goal-cat',
        deadline: '#qc-sheet-goal-deadline, #qc-inline-goal-deadline, .qc-goal-deadline',
        pitfalls: '#qc-sheet-goal-pitfalls, #qc-inline-goal-pitfalls, .qc-goal-pitfalls',
        milestones: '#qc-sheet-goal-milestones, #qc-inline-goal-milestones, .qc-milestones-container'
      });
    }

    return {
      getValues: () => ({ title: '', description: '', category: '', deadline: '', pitfalls: '', milestones: [] }),
      applyPlan: () => {}
    };
  }

  function launchGoalPlanner(context) {
    const ctx = (context && typeof context.getValues === 'function') ? context : getDefaultFormContext();
    const vals = ctx.getValues() || {};
    const title = (vals.title || '').trim();
    if (!title) {
      return window.App.showToast(t('goals.enter_title_first', 'Please enter a goal title first.'), 'warning');
    }

    const desc = (vals.description || '').trim();
    const cat = (vals.category || '').trim();
    const deadline = vals.deadline || '';

    activePlannerContext = ctx;
    window.App.showToast(t('goals.generating_plan', 'Generating action plan for your goal...'), 'info');

    return window.AIProvider.planGoal(title, { description: desc, category: cat, deadline })
      .then(res => {
        let plan = window.AIProvider.safeParseJSON(res, null);
        if (!plan || !plan.milestones || plan.milestones.length === 0) {
          plan = window.AIProvider.planGoalLocal(title, { description: desc, category: cat, deadline });
        }
        openGoalPlannerModal(plan, ctx);
      })
      .catch(err => {
        if (err && (err.cancelled || err.idempotentReplay)) {
          return;
        }
        console.error('Goal planning error:', err);
        if (!err || !err.requiresAuth) {
          window.App.showToast(err.message || t('goals.plan_fallback', 'Failed to generate plan. Using offline planner.'), 'warning');
        }
        const fallbackPlan = window.AIProvider.planGoalLocal(title, { description: desc, category: cat, deadline });
        openGoalPlannerModal(fallbackPlan, ctx);
      });
  }

  function saveGoalFromForm() {
    if (!container) return;
    const titleEl = container.querySelector('#goal-title');
    const title = titleEl ? titleEl.value.trim() : '';
    const descEl = container.querySelector('#goal-desc');
    const description = descEl ? descEl.value.trim() : '';
    const pitfallsEl = container.querySelector('#goal-pitfalls');
    const pitfalls = pitfallsEl ? pitfallsEl.value.trim() : '';
    const catEl = container.querySelector('#goal-cat');
    const category = catEl ? catEl.value.trim() : '';
    const deadlineEl = container.querySelector('#goal-deadline');
    const deadline = deadlineEl ? deadlineEl.value : '';
    const statusEl = container.querySelector('#goal-status');
    const status = statusEl ? statusEl.value : 'active';
    const msInputs = Array.from(container.querySelectorAll('.milestone-input'));

    if (!title) return window.App.showToast(t('goals.title_required'), 'error');

    let milestones = [];
    if (editingId) {
      const existing = window.MJStorage.getItem('mj_goals', editingId);
      const existingMilestones = existing && Array.isArray(existing.milestones) ? existing.milestones : [];
      milestones = msInputs.map(input => {
        const inputId = (input.dataset && input.dataset.id) ||
          (typeof input.getAttribute === 'function' ? input.getAttribute('data-id') : '');
        const ex = existingMilestones.find(m => m.id === inputId);
        return { id: inputId || window.MJStorage.generateId(), text: input.value.trim(), completed: ex ? ex.completed : false };
      }).filter(m => m.text);
      window.MJStorage.updateItem('mj_goals', editingId, { title, description, pitfalls, category, deadline, status, milestones });
      window.App.showToast(t('goals.goal_updated'), 'success');
    } else {
      milestones = msInputs.map(input => ({ id: window.MJStorage.generateId(), text: input.value.trim(), completed: false })).filter(m => m.text);
      const created = window.MJStorage.addItem('mj_goals', { title, description, pitfalls, category, deadline, status, milestones, tags: [] });
      if (created && created.id) markRecentlyAdded(created.id);
      window.App.showToast(t('goals.goal_created'), 'success');
    }
    editingId = null;
    withTransition(render);
  }

  function openAddGoalFlow() {
    if (window.QuickCapture) {
      if (isMobileLayout() && typeof window.QuickCapture.open === 'function') {
        window.QuickCapture.open({ kind: 'goal', source: 'goals' });
        return;
      }
      if (!isMobileLayout() && typeof window.QuickCapture.focusInline === 'function') {
        window.QuickCapture.focusInline('goal');
        return;
      }
    }
    editingId = null;
    withTransition(renderForm);
  }

  function init() {
    setupGoalPlannerListeners();
    if (!container) return;

    container.addEventListener('click', function(e) {
      if (e.target.closest('#btn-ai-goal-plan') && !e.target.closest('.quick-capture-inline-host')) {
        launchGoalPlanner();
        return;
      }
      if (e.target.closest('#add-goal-btn') || e.target.closest('.empty-state-cta[data-empty-action="add-goal"]')) {
        openAddGoalFlow();
        return;
      }
      if (e.target.closest('#cancel-goal')) {
        withTransition(render);
        return;
      }
      if (e.target.closest('.filter-btn')) {
        currentFilter = e.target.closest('.filter-btn').dataset.filter;
        withTransition(render);
        return;
      }
      if (e.target.closest('#add-milestone-btn') && !e.target.closest('.quick-capture-inline-host')) {
        const msContainer = container.querySelector('#milestones-container');
        if (!msContainer) return;
        const msRow = createMilestoneRow(window.MJStorage.generateId(), '');
        if (msRow && msRow.classList) msRow.classList.add('item-new-appear');
        msContainer.appendChild(msRow);
        const inp = msRow && msRow.querySelector ? msRow.querySelector('.milestone-input') : null;
        if (inp && typeof inp.focus === 'function') {
          try { inp.focus({ preventScroll: true }); } catch (err) {}
        }
        if (window.lucide) window.lucide.createIcons();
        return;
      }
      if (e.target.closest('.remove-ms-btn') && !e.target.closest('.quick-capture-inline-host')) {
        const row = e.target.closest('div');
        if (row) row.remove();
        return;
      }
      if (e.target.closest('#save-goal')) {
        saveGoalFromForm();
        return;
      }
      if (e.target.closest('.share-goal-btn')) {
        const id = e.target.closest('.goal-card').dataset.id;
        const goal = window.MJStorage.getItem('mj_goals', id);
        if (goal && window.Share) {
          window.Share.shareChallenge({
            type: 'goal',
            title: goal.title,
            days: 30
          });
        }
        return;
      }
      if (e.target.closest('.edit-btn')) {
        editingId = e.target.closest('.goal-card').dataset.id;
        withTransition(renderForm);
        return;
      }
      if (e.target.closest('.delete-btn')) {
        const id = e.target.closest('.goal-card').dataset.id;
        window.App.confirmDelete(() => {
          window.MJStorage.deleteItem('mj_goals', id);
          withTransition(render, { removedId: id });
        });
        return;
      }
      const goalCard = e.target.closest('.goal-card');
      if (goalCard && !e.target.closest('button, input, label, select, textarea, a')) {
        editingId = goalCard.dataset.id;
        withTransition(renderForm);
      }
    });

    container.addEventListener('keydown', function(e) {
      if ((e.key === 'Enter' || e.key === ' ') &&
          e.target &&
          typeof e.target.closest === 'function') {
        const goalCard = e.target.closest('.goal-card');
        if (goalCard && !e.target.closest('button, input, label, select, textarea, a')) {
          if (e.preventDefault) e.preventDefault();
          editingId = goalCard.dataset.id;
          withTransition(renderForm);
        }
      }
    });

    container.addEventListener('change', function(e) {
      if (e.target.classList.contains('ms-checkbox')) {
        const goalCard = e.target.closest('.goal-card');
        if (!goalCard) return;
        const goalId = goalCard.dataset.id;
        const msId = e.target.dataset.id;
        const goal = window.MJStorage.getItem('mj_goals', goalId);
        if (!goal || !goal.milestones) return;
        const ms = goal.milestones.find(m => m.id === msId);
        if (ms) {
          ms.completed = e.target.checked;
          window.MJStorage.updateItem('mj_goals', goalId, { milestones: goal.milestones });

          // Smooth milestone text strike-through
          const label = e.target.closest('label');
          const textSpan = label ? label.querySelector('.ms-text') : null;
          if (textSpan) {
            if (ms.completed) {
              textSpan.style.textDecoration = 'line-through';
              textSpan.style.opacity = '0.55';
            } else {
              textSpan.style.textDecoration = 'none';
              textSpan.style.opacity = '1';
            }
          }

          // Calculate new completion percentage
          const total = goal.milestones.length;
          const completed = goal.milestones.filter(m => m.completed).length;
          const newPercent = total === 0 ? 0 : Math.round((completed / total) * 100);

          const progressFill = goalCard.querySelector('.progress-fill');
          const progressBar = goalCard.querySelector('.progress-bar');
          const percentSpan = goalCard.querySelector('.goal-percent-text');

          if (progressBar) {
            progressBar.setAttribute('aria-valuenow', newPercent);
          }

          // Read current percentage for smooth count up
          let oldPercent = 0;
          if (percentSpan) {
            oldPercent = parseInt(percentSpan.textContent, 10) || 0;
          }

          // Animate progress bar fill smoothly
          if (progressFill) {
            progressFill.style.width = `${newPercent}%`;
            if (newPercent === 100) {
              progressFill.style.backgroundColor = 'var(--accent-success)';
              progressFill.classList.add('celebration');
            } else {
              progressFill.style.backgroundColor = 'var(--accent-primary)';
              progressFill.classList.remove('celebration');
            }
          }

          // Animate percentage text counter smoothly
          if (percentSpan) {
            animatePercentCounter(percentSpan, oldPercent, newPercent, 650);
          }

          // Goal status update & celebratory toast on 100%
          const statusBadge = goalCard.querySelector('.status-badge');
          if (newPercent === 100 && goal.status === 'active') {
            goal.status = 'completed';
            window.MJStorage.updateItem('mj_goals', goalId, { status: 'completed' });
            if (statusBadge) {
              statusBadge.className = 'status-badge completed';
              statusBadge.textContent = translateGoalStatus('completed');
            }
            if (window.App && window.App.showToast) {
              window.App.showToast(t('goals.completed_toast', 'Goal completed! Outstanding achievement.'), 'success');
            }
          } else if (newPercent < 100 && goal.status === 'completed') {
            goal.status = 'active';
            window.MJStorage.updateItem('mj_goals', goalId, { status: 'active' });
            if (statusBadge) {
              statusBadge.className = 'status-badge active';
              statusBadge.textContent = translateGoalStatus('active');
            }
          }
        }
      }
    });
  }

  function animatePercentCounter(element, start, end, duration) {
    if (start === end) {
      element.textContent = `${end}%`;
      return;
    }
    const startTime = performance.now();
    function tick(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Quintic ease out for silky smooth feel
      const ease = 1 - Math.pow(1 - progress, 5);
      const value = Math.round(start + (end - start) * ease);
      element.textContent = `${value}%`;
      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        element.textContent = `${end}%`;
      }
    }
    requestAnimationFrame(tick);
  }

  function getDaysLeft(deadline) {
    if (!deadline) return '';
    const diff = new Date(deadline) - new Date();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    if (days < 0) return t('goals.overdue');
    if (days === 0) return t('goals.due_today');
    return days === 1 ? t('goals.day_left') : t('goals.days_left', { days });
  }

  function openGoalPlannerModal(plan, context) {
    activePlan = plan;
    if (context !== undefined) {
      activePlannerContext = context;
    }
    const modal = document.getElementById('modal-ai-goal-planner');
    if (!modal) return;

    const titleInput = document.getElementById('ai-goal-plan-title-input');
    const timeframeEl = document.getElementById('ai-goal-plan-timeframe');
    const pitfallsInput = document.getElementById('ai-goal-plan-pitfalls');
    const milestonesList = document.getElementById('ai-goal-plan-milestones-list');

    if (titleInput) titleInput.value = plan.goalTitle || '';
    if (timeframeEl) timeframeEl.textContent = plan.timeframe || t('ai.goal_timeframe_val', '30 Days');
    if (pitfallsInput) {
      pitfallsInput.value = Array.isArray(plan.pitfalls) ? plan.pitfalls.join('\n\n') : (plan.pitfalls || '');
    }

    if (milestonesList) {
      milestonesList.innerHTML = (plan.milestones || []).map((ms, msIdx) => `
        <div class="card" style="padding: 1rem; background: var(--bg-secondary); border: 1px solid var(--border);">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.5rem;">
            <label style="display: flex; align-items: center; gap: 0.5rem; font-weight: 600; font-size: 0.95rem; cursor: pointer;">
              <input type="checkbox" class="ai-goal-ms-check" data-ms-idx="${msIdx}" checked style="accent-color: var(--accent-primary); width: 16px; height: 16px;">
              <span dir="auto">${window.escapeHTML(ms.title || `${t('goals.milestone_placeholder', 'Milestone')} ${msIdx + 1}`)}</span>
            </label>
            ${ms.targetDay ? `<span class="tag" style="font-size: 0.75rem; background: var(--accent-subtle); color: var(--accent-primary); font-weight: 600;">${window.escapeHTML(t('goals.plan_day', 'Day {day}', { day: ms.targetDay }))}</span>` : ''}
          </div>
          <div style="padding-inline-start: 1.5rem; display: flex; flex-direction: column; gap: 0.4rem;">
            ${(ms.tasks || []).map((tItem, tIdx) => `
              <label style="display: flex; align-items: center; gap: 0.5rem; font-size: 0.85rem; color: var(--text-secondary); cursor: pointer;">
                <input type="checkbox" class="ai-goal-task-check" data-ms-idx="${msIdx}" data-t-idx="${tIdx}" checked style="accent-color: var(--accent-primary); width: 14px; height: 14px;">
                <span dir="auto">${window.escapeHTML(tItem)}</span>
              </label>
            `).join('')}
          </div>
        </div>
      `).join('');
    }

    window.App.openModal('modal-ai-goal-planner');
    if (window.lucide) window.lucide.createIcons();
  }

  function setupGoalPlannerListeners() {
    const applyBtn = document.getElementById('btn-apply-goal-plan');
    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        if (!activePlan) return;

        const titleInput = document.getElementById('ai-goal-plan-title-input');
        const pitfallsInput = document.getElementById('ai-goal-plan-pitfalls');
        const updatedTitle = titleInput ? titleInput.value.trim() : (activePlan.goalTitle || '');
        const updatedPitfalls = pitfallsInput ? pitfallsInput.value.trim() : '';

        const selectedMsIndices = Array.from(document.querySelectorAll('.ai-goal-ms-check:checked'))
          .map(el => parseInt(el.dataset.msIdx, 10));
        const selectedTaskInputs = Array.from(document.querySelectorAll('.ai-goal-task-check:checked'));

        const ctx = (activePlannerContext && typeof activePlannerContext.getValues === 'function')
          ? activePlannerContext
          : getDefaultFormContext();
        const currentVals = ctx.getValues() || {};
        const currentTitle = (currentVals.title || '').trim();
        const currentPitfalls = (currentVals.pitfalls || '').trim();
        const currentMilestones = Array.isArray(currentVals.milestones)
          ? currentVals.milestones.map(m => String(m || '').trim()).filter(Boolean)
          : [];
        const nextMilestones = selectedMsIndices
          .map(idx => (activePlan.milestones[idx] && activePlan.milestones[idx].title) || '')
          .map(title => title.trim())
          .filter(Boolean);

        const beforeText = [
          `Title: ${currentTitle}`,
          `Pitfalls: ${currentPitfalls}`,
          'Milestones:',
          ...(currentMilestones.length ? currentMilestones.map(item => `- ${item}`) : ['- (none)'])
        ].join('\n');
        const afterText = [
          `Title: ${updatedTitle}`,
          `Pitfalls: ${updatedPitfalls}`,
          'Milestones:',
          ...(nextMilestones.length ? nextMilestones.map(item => `- ${item}`) : ['- (none)'])
        ].join('\n');

        const commitGoalPlan = () => {
          if (typeof ctx.applyPlan === 'function') {
            ctx.applyPlan({
              title: updatedTitle,
              pitfalls: updatedPitfalls,
              milestones: nextMilestones,
              selectedMsIndices,
              plan: activePlan
            });
          }

          const existingTasks = window.MJStorage.getData('mj_tasks');
          const existingTaskTitles = new Set(existingTasks.map(t => (t.title || '').trim().toLowerCase()));

          let tasksCreated = 0;
          selectedTaskInputs.forEach(el => {
            const msIdx = parseInt(el.dataset.msIdx, 10);
            const tIdx = parseInt(el.dataset.tIdx, 10);
            const ms = activePlan.milestones && activePlan.milestones[msIdx];
            const taskText = ms && ms.tasks ? ms.tasks[tIdx] : undefined;
            if (!taskText || !taskText.trim()) return;

            const cleanTaskText = taskText.trim();
            if (!existingTaskTitles.has(cleanTaskText.toLowerCase())) {
              window.MJStorage.addItem('mj_tasks', {
                title: cleanTaskText,
                description: `Generated for goal: ${updatedTitle}`,
                category: 'Personal',
                dueDate: null,
                priority: 'medium',
                status: 'todo',
                tags: ['goal-task']
              });
              existingTaskTitles.add(cleanTaskText.toLowerCase());
              tasksCreated++;
            }
          });

          if (window.Tasks && document.getElementById('section-tasks') && document.getElementById('section-tasks').classList.contains('active')) {
            window.Tasks.render();
          }

          window.App.showToast(t('goals.plan_applied', 'Plan applied with {milestones} milestones and {tasks} new tasks.', { milestones: selectedMsIndices.length, tasks: tasksCreated }), 'success');
          if (window.lucide) window.lucide.createIcons();
        };

        const closePlanner = () => {
          if (window.App && window.App.closeModal) window.App.closeModal('modal-ai-goal-planner');
        };

        if (beforeText === afterText) {
          commitGoalPlan();
          closePlanner();
          return;
        }

        if (!window.AIAssistant || typeof window.AIAssistant.reviewTextChange !== 'function') {
          window.App.showToast(t('goals.review_open_failed', 'Could not open review. The goal was not changed.'), 'error');
          return;
        }

        if (typeof applyBtn.focus === 'function') applyBtn.focus();
        const opened = window.AIAssistant.reviewTextChange({
          before: beforeText,
          after: afterText,
          subtitle: t('goals.review_subtitle', 'The goal form stays as it is until you choose Apply.'),
          onApply() {
            commitGoalPlan();
            setTimeout(closePlanner, 0);
          }
        });
        if (!opened) {
          commitGoalPlan();
          closePlanner();
        }
      });
    }
  }

  function renderForm() {
    if (!container) return;
    syncGroupStateFromDom();
    let goal = editingId ? window.MJStorage.getItem('mj_goals', editingId) : { title: '', description: '', pitfalls: '', category: '', deadline: '', status: 'active', milestones: [] };
    
    const safeTitle = window.escapeHTML(goal.title || '');
    const safeDesc = window.escapeHTML(goal.description || '');
    const safePitfalls = window.escapeHTML(goal.pitfalls || '');
    const safeCat = window.escapeHTML(goal.category || '');
    const safeDeadline = window.escapeHTML(goal.deadline || '');

    let html = `
      <div class="section-header">
        <h2 class="section-title">${editingId ? t('goals.edit_goal') : t('goals.new_goal')}</h2>
      </div>
      <div class="card" style="padding: 1.5rem; margin-bottom: 2rem;">
        <div style="display: grid; gap: 1rem;">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.4rem;">
              <label for="goal-title" style="font-weight: 500; font-size: 0.9rem;">${t('common.title')}</label>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-ai-goal-plan" style="display: inline-flex; align-items: center; gap: 0.35rem; font-size: 0.775rem; padding: 3px 8px;">
                <i data-lucide="sparkles" style="width: 13px; height: 13px; color: var(--accent-primary);"></i> ${t('goals.ai_action_planner')}
              </button>
            </div>
            <input type="text" id="goal-title" class="input" dir="auto" placeholder="${t('goals.goal_title_placeholder')}" aria-label="${window.escapeHTML(t('goals.goal_title_placeholder', 'What do you want to accomplish?'))}" value="${safeTitle}">
          </div>
          <textarea id="goal-desc" class="textarea" dir="auto" placeholder="${t('goals.description_placeholder')}" aria-label="${window.escapeHTML(t('goals.description_placeholder', 'Description'))}">${safeDesc}</textarea>
          
          <div>
            <label for="goal-pitfalls" style="display: block; margin-bottom: 0.5rem; font-weight: 500; font-size: 0.9rem;">${t('quick_capture.pitfalls_optional', t('goals.pitfalls_label'))}</label>
            <textarea id="goal-pitfalls" class="textarea" dir="auto" placeholder="${t('goals.pitfalls_placeholder')}" style="border-inline-start: 3px solid var(--accent-primary);">${safePitfalls}</textarea>
          </div>

          <div class="responsive-form-grid">
            <input type="text" id="goal-cat" class="input" dir="auto" placeholder="${t('goals.category_placeholder')}" aria-label="${window.escapeHTML(t('goals.category_placeholder', 'Category'))}" value="${safeCat}">
            <input type="date" id="goal-deadline" class="input" aria-label="${window.escapeHTML(t('goals.deadline', 'Target Deadline'))}" value="${safeDeadline}">
            <select id="goal-status" class="select" aria-label="${window.escapeHTML(t('goals.status_aria', 'Goal status'))}">
              <option value="active" ${goal.status === 'active' ? 'selected' : ''}>${t('goals.status_active')}</option>
              <option value="completed" ${goal.status === 'completed' ? 'selected' : ''}>${t('goals.status_completed')}</option>
              <option value="paused" ${goal.status === 'paused' ? 'selected' : ''}>${t('goals.status_paused')}</option>
            </select>
          </div>
          <div>
            <h4>${t('goals.milestones')}</h4>
            <div id="milestones-container">
              ${(goal.milestones || []).map(m => `
                <div style="display:flex; gap: 0.5rem; margin-bottom: 0.5rem;">
                  <input type="text" class="input milestone-input" dir="auto" data-id="${window.escapeHTML(m.id)}" value="${window.escapeHTML(m.text || '')}" style="flex:1;">
                  <button class="btn btn-icon remove-ms-btn" type="button"><i data-lucide="x"></i></button>
                </div>
              `).join('')}
            </div>
            <button id="add-milestone-btn" class="btn btn-secondary btn-sm" type="button">${t('goals.add_milestone')}</button>
          </div>
          <div style="display: flex; gap: 1rem; justify-content: flex-end; margin-top: 1rem;">
            <button id="cancel-goal" class="btn btn-secondary">${t('common.cancel')}</button>
            <button id="save-goal" class="btn btn-primary">${t('goals.save_goal')}</button>
          </div>
        </div>
      </div>
    `;
    container.innerHTML = html;

    // Defense-in-depth: assign DOM properties directly to ensure values are exact
    const titleInput = container.querySelector('#goal-title');
    if (titleInput) {
      titleInput.value = goal.title || '';
      if (typeof titleInput.addEventListener === 'function') {
        titleInput.addEventListener('keydown', function(e) {
          if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            const saveBtn = container.querySelector('#save-goal');
            if (saveBtn && typeof saveBtn.click === 'function') {
              saveBtn.click();
            } else {
              saveGoalFromForm();
            }
          }
        });
      }
    }
    const descInput = container.querySelector('#goal-desc');
    if (descInput) descInput.value = goal.description || '';
    const pitfallsInput = container.querySelector('#goal-pitfalls');
    if (pitfallsInput) pitfallsInput.value = goal.pitfalls || '';
    const catInput = container.querySelector('#goal-cat');
    if (catInput) catInput.value = goal.category || '';
    const deadlineInput = container.querySelector('#goal-deadline');
    if (deadlineInput) deadlineInput.value = goal.deadline || '';

    // Assign milestone values directly
    const msInputs = container.querySelectorAll('.milestone-input');
    (goal.milestones || []).forEach((m, idx) => {
      if (msInputs[idx]) msInputs[idx].value = m.text || '';
    });

    enhanceSelects();
    if (window.lucide) window.lucide.createIcons();
  }

  function render() {
    if (!container) return;
    syncGroupStateFromDom();

    const goals = window.MJStorage.getData('mj_goals');
    let filtered = goals;
    if (currentFilter !== 'all') {
      filtered = goals.filter(g => g.status === currentFilter);
    }

    let html = `
      <div class="section-header">
        <h2 class="section-title">${t('goals.title')}</h2>
        <button id="add-goal-btn" class="btn btn-primary">${t('goals.add_goal')}</button>
      </div>

      <div class="filter-bar" style="margin-bottom: 1rem; display: flex; gap: 1rem;" role="tablist" aria-label="${window.escapeHTML(t('goals.title', 'Goals'))}">
        <button type="button" class="btn filter-btn ${currentFilter === 'all' ? 'btn-primary' : 'btn-secondary'}" data-filter="all" role="tab" aria-selected="${currentFilter === 'all'}">${t('common.all', 'All')}</button>
        <button type="button" class="btn filter-btn ${currentFilter === 'active' ? 'btn-primary' : 'btn-secondary'}" data-filter="active" role="tab" aria-selected="${currentFilter === 'active'}">${t('goals.status_active')}</button>
        <button type="button" class="btn filter-btn ${currentFilter === 'completed' ? 'btn-primary' : 'btn-secondary'}" data-filter="completed" role="tab" aria-selected="${currentFilter === 'completed'}">${t('goals.status_completed')}</button>
        <button type="button" class="btn filter-btn ${currentFilter === 'paused' ? 'btn-primary' : 'btn-secondary'}" data-filter="paused" role="tab" aria-selected="${currentFilter === 'paused'}">${t('goals.status_paused')}</button>
      </div>

      <div class="quick-capture-inline-host" data-qc-kind="goal">${window.QuickCapture && typeof window.QuickCapture.getInlineHtml === 'function' ? window.QuickCapture.getInlineHtml('goal') : ''}</div>

      <div class="card-grid">
        ${(() => {
          function renderGoal(g) {
            const total = g.milestones ? g.milestones.length : 0;
            const completed = g.milestones ? g.milestones.filter(m => m.completed).length : 0;
            const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
            const goalAriaLabel = window.escapeHTML(t('cards.open_goal', 'Open goal: {title}', { title: g.title || '' }));
            const categoryLabel = translateCategory(g.category);
            const daysLeftText = getDaysLeft(g.deadline);
            const isOverdue = Boolean(g.deadline && daysLeftText === t('goals.overdue'));
            const statusLabel = translateGoalStatus(g.status);
            const shareLabel = window.escapeHTML(t('goals.share_challenge', 'Invite a friend to this goal'));
            const editLabel = window.escapeHTML(t('goals.edit_goal', 'Edit Goal'));
            const deleteLabel = window.escapeHTML(t('common.delete', 'Delete'));
            return `
            <div class="goal-card card${g.id === lastAddedGoalId ? ' item-new-appear' : ''}" data-id="${window.escapeHTML(g.id)}" role="button" tabindex="0" aria-label="${goalAriaLabel}" style="padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem; cursor: pointer; view-transition-name: goal-${window.escapeHTML(g.id)};">
              <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; flex-wrap: wrap;">
                <div>
                  <h3 style="margin: 0 0 0.5rem 0;" dir="auto">${window.escapeHTML(g.title)}</h3>
                  <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                    ${sampleBadgeHtml(g)}
                    ${categoryLabel ? `<span class="tag" style="background: var(--bg-tertiary); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem;" dir="auto">${window.escapeHTML(categoryLabel)}</span>` : ''}
                    ${g.deadline ? `<span class="tag ${isOverdue ? 'text-danger' : ''}" style="background: var(--bg-tertiary); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem;">${window.escapeHTML(daysLeftText)}</span>` : ''}
                    <span class="status-badge ${window.escapeHTML(g.status)}" style="background: var(--bg-tertiary); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem; text-transform: capitalize;">${window.escapeHTML(statusLabel)}</span>
                  </div>
                </div>
                <div style="display: flex; gap: 0.5rem;">
                  <button class="btn-icon share-goal-btn" title="${shareLabel}" aria-label="${shareLabel}: ${window.escapeHTML(g.title)}" style="background:none;border:none;cursor:pointer;color:var(--text-secondary);"><i data-lucide="users"></i></button>
                  <button class="btn-icon edit-btn" title="${editLabel}" aria-label="${editLabel}: ${window.escapeHTML(g.title)}" style="background:none;border:none;cursor:pointer;"><i data-lucide="edit-2"></i></button>
                  <button class="btn-icon delete-btn" title="${deleteLabel}" aria-label="${deleteLabel}: ${window.escapeHTML(g.title)}" style="background:none;border:none;cursor:pointer;"><i data-lucide="trash-2"></i></button>
                </div>
              </div>
              ${g.description ? `<p style="margin: 0; color: var(--text-secondary); line-height: 1.5;" dir="auto">${window.escapeHTML(g.description)}</p>` : ''}
              ${g.pitfalls ? `
                <div style="background: rgba(255, 82, 82, 0.05); border-inline-start: 3px solid var(--accent-secondary); padding: 0.75rem 1rem; border-start-start-radius: 0; border-start-end-radius: var(--radius-sm); border-end-end-radius: var(--radius-sm); border-end-start-radius: 0;">
                  <div style="font-weight: 600; font-size: 0.75rem; color: var(--accent-secondary); margin-bottom: 0.35rem; text-transform: uppercase; letter-spacing: 0.05em;">${t('goals.guardrails')}</div>
                  <p style="margin: 0; font-size: 0.9rem; color: var(--text-primary); line-height: 1.4;" dir="auto">${window.escapeHTML(g.pitfalls)}</p>
                </div>
              ` : ''}
              <div>
                <div style="display:flex; justify-content:space-between; font-size:0.9rem; margin-bottom: 0.25rem;">
                  <span style="font-weight: 500;">${t('goals.progress')}</span>
                  <span class="goal-percent-text" style="font-weight: 600; color: ${percent === 100 ? 'var(--accent-success)' : 'var(--text-primary)'}; transition: color 0.3s ease;">${percent}%</span>
                </div>
                <div class="progress-bar" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100" aria-label="${window.escapeHTML(g.title)} ${window.escapeHTML(t('goals.progress', 'Progress'))}" style="background: var(--bg-tertiary); border-radius: var(--radius-full); height: 8px; overflow: hidden; position: relative;">
                  <div class="progress-fill ${percent === 100 ? 'celebration' : ''}" style="background: ${percent === 100 ? 'var(--accent-success)' : 'var(--accent-primary)'}; height: 100%; width: ${percent}%;"></div>
                </div>
              </div>
              ${g.milestones && g.milestones.length > 0 ? `
                <div style="margin-top: 0.5rem; display: flex; flex-direction: column; gap: 0.5rem;">
                  ${g.milestones.map(m => `
                    <label style="display: flex; align-items: center; gap: 0.6rem; cursor: pointer; user-select: none;">
                      <input type="checkbox" class="ms-checkbox" data-id="${window.escapeHTML(m.id)}" ${m.completed ? 'checked' : ''} aria-label="${window.escapeHTML(t('goals.milestone_placeholder', 'Milestone'))}: ${window.escapeHTML(m.text)}" style="accent-color: var(--accent-primary); width: 16px; height: 16px; cursor: pointer;">
                      <span class="ms-text" style="transition: opacity 0.25s ease, text-decoration 0.25s ease, color 0.25s ease; ${m.completed ? 'text-decoration: line-through; opacity: 0.55;' : ''}" dir="auto">${window.escapeHTML(m.text)}</span>
                    </label>
                  `).join('')}
                </div>
              ` : ''}
            </div>
            `;
          }

          if (filtered.length === 0) {
            const isEmptyWorkspace = goals.length === 0;
            const emptyTitle = isEmptyWorkspace
              ? t('goals.empty_title', 'No goals yet')
              : t('goals.no_goals_found', 'No goals found.');
            const emptySubtitle = isEmptyWorkspace
              ? t('goals.empty_subtitle', 'Set a meaningful goal with milestones and guardrails to stay on track.')
              : t('goals.empty_filtered_subtitle', 'No goals match this filter right now.');
            return `
              <div class="empty-state empty-state-block" style="grid-column: 1 / -1;">
                <i data-lucide="target" class="empty-state-icon" aria-hidden="true"></i>
                <h3 class="empty-state-title">${window.escapeHTML(emptyTitle)}</h3>
                <p class="empty-state-subtitle">${window.escapeHTML(emptySubtitle)}</p>
                <button type="button" class="btn btn-primary empty-state-cta" data-empty-action="add-goal">${window.escapeHTML(t('goals.add_goal', 'Add Goal'))}</button>
              </div>
            `;
          }

          if (isMobileLayout() && currentFilter === 'all') {
            const active = filtered.filter(g => g.status === 'active');
            const completed = filtered.filter(g => g.status === 'completed');
            const others = filtered.filter(g => g.status !== 'active' && g.status !== 'completed');

            let groupsHtml = '';
            if (active.length > 0) {
              const activeExpanded = isGroupExpanded('group-goals-active');
              const activeCollapsedClass = activeExpanded ? '' : ' collapsed';
              groupsHtml += `
                <button type="button" class="mobile-group-header${activeCollapsedClass}" data-target="group-goals-active" aria-expanded="${activeExpanded ? 'true' : 'false'}" style="grid-column: 1 / -1;">
                  <span>${t('mobile.active') || 'Active'} (${active.length})</span>
                  <i data-lucide="chevron-down"></i>
                </button>
                <div class="mobile-group-items${activeCollapsedClass}" id="group-goals-active" style="grid-column: 1 / -1; display: contents;">
                  ${active.map(renderGoal).join('')}
                </div>
              `;
            }
            if (completed.length > 0) {
              const completedExpanded = isGroupExpanded('group-goals-completed');
              const completedCollapsedClass = completedExpanded ? '' : ' collapsed';
              groupsHtml += `
                <button type="button" class="mobile-group-header${completedCollapsedClass}" data-target="group-goals-completed" aria-expanded="${completedExpanded ? 'true' : 'false'}" style="grid-column: 1 / -1;">
                  <span>${t('mobile.completed') || 'Completed'} (${completed.length})</span>
                  <i data-lucide="chevron-down"></i>
                </button>
                <div class="mobile-group-items${completedCollapsedClass}" id="group-goals-completed" style="grid-column: 1 / -1; display: contents;">
                  ${completed.map(renderGoal).join('')}
                </div>
              `;
            }
            if (others.length > 0) {
              groupsHtml += others.map(renderGoal).join('');
            }
            return groupsHtml || filtered.map(renderGoal).join('');
          }
          return filtered.map(renderGoal).join('');
        })()}
      </div>
    `;

    container.innerHTML = html;
    lastAddedGoalId = null;
    if (window.QuickCapture && typeof window.QuickCapture.initInline === 'function') {
      window.QuickCapture.initInline(container, 'goal');
    }
    enhanceSelects();
    if (window.lucide) window.lucide.createIcons();
  }

  return { init, render, withTransition, markRecentlyAdded, launchGoalPlanner };
})();
