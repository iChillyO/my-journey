window.Dashboard = (function() {
  const container = document.getElementById('section-dashboard');

  function init() {
    container.addEventListener('click', function(e) {
      if (e.target.closest('.toggle-more-btn')) {
        e.stopPropagation();
        const btn = e.target.closest('.toggle-more-btn');
        const id = btn.closest('.braindump-card').dataset.id;
        const item = window.Storage.getItem('mj_braindump', id);
        
        document.getElementById('view-braindump-title').textContent = item.title || 'Thought';
        document.getElementById('view-braindump-text').textContent = item.text;
        document.getElementById('view-braindump-date').textContent = new Date(item.createdAt).toLocaleDateString();
        
        const modalContent = document.getElementById('modal-view-braindump').querySelector('.modal-content');
        modalContent.style.backgroundColor = item.color;
        modalContent.style.color = '#1a1a1a';
        
        window.App.openModal('modal-view-braindump');
        return;
      }
      
      const navTarget = e.target.closest('[data-navigate]');
      if (navTarget) {
        window.App.navigate(navTarget.dataset.navigate);
      }
    });
  }

  function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  function render() {
    const goals = window.Storage.getData('mj_goals');
    const tasks = window.Storage.getData('mj_tasks');
    const braindump = window.Storage.getData('mj_braindump');
    const journal = window.Storage.getData('mj_journal');
    const habits = window.Storage.getData('mj_habits');

    const totalGoals = goals.length;
    const pendingTasks = tasks.filter(t => t.status !== 'done').length;
    
    // Calculate streak from habits
    let streak = 0;
    const today = new Date().toISOString().split('T')[0];
    if (habits.length > 0) {
       streak = habits.reduce((max, h) => {
         let current = 0;
         let d = new Date(today);
         while(h.entries && h.entries[d.toISOString().split('T')[0]]) {
           current++;
           d.setDate(d.getDate() - 1);
         }
         return Math.max(max, current);
       }, 0);
    }

    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const journalThisMonth = journal.filter(j => {
      const d = new Date(j.date);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    }).length;

    const upcomingTasks = tasks
      .filter(t => t.status !== 'done' && t.dueDate)
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, 5);

    const activeGoals = goals.filter(g => g.status === 'active');

    const recentThoughts = braindump
      .filter(b => !b.archived)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 3);

    const dateOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const todayStr = new Date().toLocaleDateString(undefined, dateOptions);

    let html = `
      <div class="section-header">
        <h2 class="section-title">${getGreeting()}!</h2>
        <p>${todayStr}</p>
      </div>

      <div class="card-grid" style="margin-bottom: 2rem;">
        <div class="card stat-card" data-navigate="goals" style="cursor:pointer; display:flex; align-items:center; gap: 1rem; padding: 1.5rem;">
          <div style="background: var(--bg-tertiary); padding: 1rem; border-radius: var(--radius-md);"><i data-lucide="target"></i></div>
          <div><h3 style="margin:0; font-size: 1.5rem;">${totalGoals}</h3><p style="margin:0; color: var(--text-secondary);">Total Goals</p></div>
        </div>
        <div class="card stat-card" data-navigate="tasks" style="cursor:pointer; display:flex; align-items:center; gap: 1rem; padding: 1.5rem;">
          <div style="background: var(--bg-tertiary); padding: 1rem; border-radius: var(--radius-md);"><i data-lucide="check-square"></i></div>
          <div><h3 style="margin:0; font-size: 1.5rem;">${pendingTasks}</h3><p style="margin:0; color: var(--text-secondary);">Pending Tasks</p></div>
        </div>
        <div class="card stat-card" data-navigate="progress" style="cursor:pointer; display:flex; align-items:center; gap: 1rem; padding: 1.5rem;">
          <div style="background: var(--bg-tertiary); padding: 1rem; border-radius: var(--radius-md);"><i data-lucide="flame"></i></div>
          <div><h3 style="margin:0; font-size: 1.5rem;">${streak}</h3><p style="margin:0; color: var(--text-secondary);">Current Streak</p></div>
        </div>
        <div class="card stat-card" data-navigate="journal" style="cursor:pointer; display:flex; align-items:center; gap: 1rem; padding: 1.5rem;">
          <div style="background: var(--bg-tertiary); padding: 1rem; border-radius: var(--radius-md);"><i data-lucide="book-open"></i></div>
          <div><h3 style="margin:0; font-size: 1.5rem;">${journalThisMonth}</h3><p style="margin:0; color: var(--text-secondary);">Journal Entries This Month</p></div>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <h3>Upcoming Tasks</h3>
            <button class="btn btn-sm btn-primary" data-navigate="tasks">Add Task</button>
          </div>
          <div class="card" style="padding: 1rem; margin-top: 0.5rem;">
            ${upcomingTasks.length === 0 ? '<p class="empty-state">No upcoming tasks.</p>' : upcomingTasks.map(t => `
              <div style="display:flex; justify-content:space-between; padding: 0.5rem 0; border-bottom: 1px solid var(--border);">
                <span>${t.title}</span>
                <span class="tag">${t.dueDate}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <div>
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <h3>Active Goals</h3>
            <button class="btn btn-sm btn-primary" data-navigate="goals">Add Goal</button>
          </div>
          <div class="card" style="padding: 1rem; margin-top: 0.5rem;">
            ${activeGoals.length === 0 ? '<p class="empty-state">No active goals.</p>' : activeGoals.map(g => {
              const total = g.milestones ? g.milestones.length : 0;
              const completed = g.milestones ? g.milestones.filter(m => m.completed).length : 0;
              const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
              return `
              <div style="margin-bottom: 1rem;">
                <div style="display:flex; justify-content:space-between; margin-bottom: 0.25rem;">
                  <span>${g.title}</span>
                  <span>${percent}%</span>
                </div>
                <div class="progress-bar" style="background: var(--bg-tertiary); border-radius: var(--radius-full); height: 8px; overflow: hidden;">
                  <div class="progress-fill" style="background: var(--accent-primary); height: 100%; width: ${percent}%;"></div>
                </div>
              </div>
            `}).join('')}
          </div>
        </div>
      </div>

      <h3 style="margin-top: 2rem; margin-bottom: 1rem;">Recent Thoughts</h3>
      <div class="braindump-grid">
        ${recentThoughts.length === 0 ? '<p class="empty-state">No recent thoughts.</p>' : recentThoughts.map(b => {
          const isLong = b.text.length > 300 || (b.text.match(/\n/g) || []).length > 5;
          return `
          <div class="braindump-card card" data-navigate="braindump" style="background-color: ${b.color}; cursor: pointer;">
            ${b.title ? `<h3 style="margin-top: 0; margin-bottom: 0.5rem; font-size: 1.2rem;">${b.title}</h3>` : ''}
            <div class="braindump-content" style="white-space: pre-wrap; margin-bottom: 1rem;">${b.text}</div>
            ${isLong ? `<button class="btn btn-sm btn-secondary toggle-more-btn" style="background: rgba(0,0,0,0.05); border: none; color: inherit; margin-bottom: 1rem; width: 100%;">Show more</button>` : ''}
            <div style="opacity: 0.6; font-size: 0.8rem;">${new Date(b.createdAt).toLocaleDateString()}</div>
          </div>
        `}).join('')}
      </div>
    `;
    container.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
  }

  return { init, render };
})();
