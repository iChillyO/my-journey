window.Goals = (function() {
  const container = document.getElementById('section-goals');
  let currentFilter = 'all'; // all, active, completed, paused
  let editingId = null;

  function init() {
    function withTransition(renderFn) {
      if (document.startViewTransition) {
        document.startViewTransition(renderFn);
      } else {
        renderFn();
      }
    }

    container.addEventListener('click', function(e) {
      if (e.target.closest('#add-goal-btn')) {
        editingId = null;
        withTransition(renderForm);
      }
      if (e.target.closest('#cancel-goal')) {
        withTransition(render);
      }
      if (e.target.closest('.filter-btn')) {
        currentFilter = e.target.closest('.filter-btn').dataset.filter;
        withTransition(render);
      }
      if (e.target.closest('#add-milestone-btn')) {
        const msContainer = container.querySelector('#milestones-container');
        const id = window.Storage.generateId();
        const div = document.createElement('div');
        div.style.display = 'flex';
        div.style.gap = '0.5rem';
        div.style.marginBottom = '0.5rem';
        div.innerHTML = `<input type="text" class="input milestone-input" dir="auto" data-id="${window.escapeHTML(id)}" placeholder="Milestone" style="flex:1;"><button class="btn btn-icon remove-ms-btn" type="button"><i data-lucide="x"></i></button>`;
        msContainer.appendChild(div);
        if (window.lucide) window.lucide.createIcons();
      }
      if (e.target.closest('.remove-ms-btn')) {
        e.target.closest('div').remove();
      }
      if (e.target.closest('#save-goal')) {
        const title = container.querySelector('#goal-title').value.trim();
        const description = container.querySelector('#goal-desc').value.trim();
        const pitfalls = container.querySelector('#goal-pitfalls').value.trim();
        const category = container.querySelector('#goal-cat').value.trim();
        const deadline = container.querySelector('#goal-deadline').value;
        const status = container.querySelector('#goal-status').value;
        const msInputs = Array.from(container.querySelectorAll('.milestone-input'));
        
        if (!title) return window.App.showToast('Title required', 'error');
        if (!pitfalls) return window.App.showToast('Project Pitfalls (Guardrails) are required', 'error');

        let milestones = [];
        if (editingId) {
            const existing = window.Storage.getItem('mj_goals', editingId);
            milestones = msInputs.map(input => {
                const ex = existing.milestones.find(m => m.id === input.dataset.id);
                return { id: input.dataset.id || window.Storage.generateId(), text: input.value.trim(), completed: ex ? ex.completed : false };
            }).filter(m => m.text);
            window.Storage.updateItem('mj_goals', editingId, { title, description, pitfalls, category, deadline, status, milestones });
            window.App.showToast('Goal updated', 'success');
        } else {
            milestones = msInputs.map(input => ({ id: window.Storage.generateId(), text: input.value.trim(), completed: false })).filter(m => m.text);
            window.Storage.addItem('mj_goals', { title, description, pitfalls, category, deadline, status, milestones, tags: [] });
            window.App.showToast('Goal created', 'success');
        }
        editingId = null;
        withTransition(render);
      }
      if (e.target.closest('.share-goal-btn')) {
        const id = e.target.closest('.goal-card').dataset.id;
        const goal = window.Storage.getItem('mj_goals', id);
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
      }
      if (e.target.closest('.delete-btn')) {
        const id = e.target.closest('.goal-card').dataset.id;
        window.App.confirmDelete(() => {
          window.Storage.deleteItem('mj_goals', id);
          withTransition(render);
        });
      }
    });

    container.addEventListener('change', function(e) {
      if (e.target.classList.contains('ms-checkbox')) {
        const goalId = e.target.closest('.goal-card').dataset.id;
        const msId = e.target.dataset.id;
        const goal = window.Storage.getItem('mj_goals', goalId);
        const ms = goal.milestones.find(m => m.id === msId);
        if (ms) {
          ms.completed = e.target.checked;
          window.Storage.updateItem('mj_goals', goalId, { milestones: goal.milestones });
          withTransition(render);
        }
      }
    });
  }

  function getDaysLeft(deadline) {
    if (!deadline) return '';
    const diff = new Date(deadline) - new Date();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    if (days < 0) return 'Overdue';
    if (days === 0) return 'Due today';
    return `${days} days left`;
  }

  function renderForm() {
    let goal = editingId ? window.Storage.getItem('mj_goals', editingId) : { title: '', description: '', pitfalls: '', category: '', deadline: '', status: 'active', milestones: [] };
    
    const safeTitle = window.escapeHTML(goal.title || '');
    const safeDesc = window.escapeHTML(goal.description || '');
    const safePitfalls = window.escapeHTML(goal.pitfalls || '');
    const safeCat = window.escapeHTML(goal.category || '');
    const safeDeadline = window.escapeHTML(goal.deadline || '');

    let html = `
      <div class="section-header">
        <h2 class="section-title">${editingId ? 'Edit Goal' : 'New Goal'}</h2>
      </div>
      <div class="card" style="padding: 1.5rem; margin-bottom: 2rem;">
        <div style="display: grid; gap: 1rem;">
          <input type="text" id="goal-title" class="input" dir="auto" placeholder="Goal Title" aria-label="Goal title" value="${safeTitle}">
          <textarea id="goal-desc" class="textarea" dir="auto" placeholder="Description" aria-label="Goal description">${safeDesc}</textarea>
          
          <div>
            <label style="display: block; margin-bottom: 0.5rem; font-weight: 500; font-size: 0.9rem;">Project Pitfalls (What NOT to do)</label>
            <textarea id="goal-pitfalls" class="textarea" dir="auto" placeholder="List the traps, distractions, and anti-goals you need to avoid to make this successful." style="border-left: 3px solid var(--accent-secondary);">${safePitfalls}</textarea>
          </div>

          <div class="responsive-form-grid">
            <input type="text" id="goal-cat" class="input" dir="auto" placeholder="Category" aria-label="Goal category" value="${safeCat}">
            <input type="date" id="goal-deadline" class="input" aria-label="Goal target deadline" value="${safeDeadline}">
            <select id="goal-status" class="select" aria-label="Goal status">
              <option value="active" ${goal.status === 'active' ? 'selected' : ''}>Active</option>
              <option value="completed" ${goal.status === 'completed' ? 'selected' : ''}>Completed</option>
              <option value="paused" ${goal.status === 'paused' ? 'selected' : ''}>Paused</option>
            </select>
          </div>
          <div>
            <h4>Milestones</h4>
            <div id="milestones-container">
              ${(goal.milestones || []).map(m => `
                <div style="display:flex; gap: 0.5rem; margin-bottom: 0.5rem;">
                  <input type="text" class="input milestone-input" dir="auto" data-id="${window.escapeHTML(m.id)}" value="${window.escapeHTML(m.text || '')}" style="flex:1;">
                  <button class="btn btn-icon remove-ms-btn" type="button"><i data-lucide="x"></i></button>
                </div>
              `).join('')}
            </div>
            <button id="add-milestone-btn" class="btn btn-secondary btn-sm" type="button">Add Milestone</button>
          </div>
          <div style="display: flex; gap: 1rem; justify-content: flex-end; margin-top: 1rem;">
            <button id="cancel-goal" class="btn btn-secondary">Cancel</button>
            <button id="save-goal" class="btn btn-primary">Save Goal</button>
          </div>
        </div>
      </div>
    `;
    container.innerHTML = html;

    // Defense-in-depth: assign DOM properties directly to ensure values are exact
    const titleInput = container.querySelector('#goal-title');
    if (titleInput) titleInput.value = goal.title || '';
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

    if (window.lucide) window.lucide.createIcons();
  }

  function render() {
    const goals = window.Storage.getData('mj_goals');
    let filtered = goals;
    if (currentFilter !== 'all') {
      filtered = goals.filter(g => g.status === currentFilter);
    }

    let html = `
      <div class="section-header">
        <h2 class="section-title">Goals</h2>
        <button id="add-goal-btn" class="btn btn-primary">Add Goal</button>
      </div>

      <div class="filter-bar" style="margin-bottom: 1rem; display: flex; gap: 1rem;" role="tablist" aria-label="Goal status filters">
        <button type="button" class="btn filter-btn ${currentFilter === 'all' ? 'btn-primary' : 'btn-secondary'}" data-filter="all" role="tab" aria-selected="${currentFilter === 'all'}">All</button>
        <button type="button" class="btn filter-btn ${currentFilter === 'active' ? 'btn-primary' : 'btn-secondary'}" data-filter="active" role="tab" aria-selected="${currentFilter === 'active'}">Active</button>
        <button type="button" class="btn filter-btn ${currentFilter === 'completed' ? 'btn-primary' : 'btn-secondary'}" data-filter="completed" role="tab" aria-selected="${currentFilter === 'completed'}">Completed</button>
        <button type="button" class="btn filter-btn ${currentFilter === 'paused' ? 'btn-primary' : 'btn-secondary'}" data-filter="paused" role="tab" aria-selected="${currentFilter === 'paused'}">Paused</button>
      </div>

      <div class="card-grid">
        ${filtered.length === 0 ? '<p class="empty-state" style="grid-column: 1 / -1; text-align: center;">No goals found.</p>' : filtered.map(g => {
          const total = g.milestones ? g.milestones.length : 0;
          const completed = g.milestones ? g.milestones.filter(m => m.completed).length : 0;
          const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
          return `
          <div class="goal-card card" data-id="${window.escapeHTML(g.id)}" style="padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem; view-transition-name: goal-${window.escapeHTML(g.id)};">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; flex-wrap: wrap;">
              <div>
                <h3 style="margin: 0 0 0.5rem 0;" dir="auto">${window.escapeHTML(g.title)}</h3>
                <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                  ${g.category ? `<span class="tag" style="background: var(--bg-tertiary); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem;" dir="auto">${window.escapeHTML(g.category)}</span>` : ''}
                  ${g.deadline ? `<span class="tag ${getDaysLeft(g.deadline) === 'Overdue' ? 'text-danger' : ''}" style="background: var(--bg-tertiary); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem;">${window.escapeHTML(getDaysLeft(g.deadline))}</span>` : ''}
                  <span class="status-badge ${window.escapeHTML(g.status)}" style="background: var(--bg-tertiary); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem; text-transform: capitalize;">${window.escapeHTML(g.status)}</span>
                </div>
              </div>
              <div style="display: flex; gap: 0.5rem;">
                <button class="btn-icon share-goal-btn" title="Invite a friend to this goal" aria-label="Invite a friend to ${window.escapeHTML(g.title)}" style="background:none;border:none;cursor:pointer;color:var(--text-secondary);"><i data-lucide="users"></i></button>
                <button class="btn-icon edit-btn" title="Edit goal" aria-label="Edit goal ${window.escapeHTML(g.title)}" style="background:none;border:none;cursor:pointer;"><i data-lucide="edit-2"></i></button>
                <button class="btn-icon delete-btn" title="Delete goal" aria-label="Delete goal ${window.escapeHTML(g.title)}" style="background:none;border:none;cursor:pointer;"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
            ${g.description ? `<p style="margin: 0; color: var(--text-secondary); line-height: 1.5;" dir="auto">${window.escapeHTML(g.description)}</p>` : ''}
            ${g.pitfalls ? `
              <div style="background: rgba(255, 82, 82, 0.05); border-left: 3px solid var(--accent-secondary); padding: 0.75rem 1rem; border-radius: 0 var(--radius-sm) var(--radius-sm) 0;">
                <div style="font-weight: 600; font-size: 0.75rem; color: var(--accent-secondary); margin-bottom: 0.35rem; text-transform: uppercase; letter-spacing: 0.05em;">Project Guardrails</div>
                <p style="margin: 0; font-size: 0.9rem; color: var(--text-primary); line-height: 1.4;" dir="auto">${window.escapeHTML(g.pitfalls)}</p>
              </div>
            ` : ''}
            <div>
              <div style="display:flex; justify-content:space-between; font-size:0.9rem; margin-bottom: 0.25rem;"><span>Progress</span><span>${percent}%</span></div>
              <div class="progress-bar" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100" aria-label="${window.escapeHTML(g.title)} progress" style="background: var(--bg-tertiary); border-radius: var(--radius-full); height: 8px; overflow: hidden;">
                <div class="progress-fill" style="background: var(--accent-primary); height: 100%; width: ${percent}%;"></div>
              </div>
            </div>
            ${g.milestones && g.milestones.length > 0 ? `
              <div style="margin-top: 0.5rem; display: flex; flex-direction: column; gap: 0.5rem;">
                ${g.milestones.map(m => `
                  <label style="display: flex; align-items: center; gap: 0.5rem; cursor: pointer;">
                    <input type="checkbox" class="ms-checkbox" data-id="${window.escapeHTML(m.id)}" ${m.completed ? 'checked' : ''} aria-label="Milestone: ${window.escapeHTML(m.text)}">
                    <span style="${m.completed ? 'text-decoration: line-through; opacity: 0.6;' : ''}" dir="auto">${window.escapeHTML(m.text)}</span>
                  </label>
                `).join('')}
              </div>
            ` : ''}
          </div>
        `}).join('')}
      </div>
    `;

    container.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
  }

  return { init, render };
})();
