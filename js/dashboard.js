window.Dashboard = (function() {
  const container = document.getElementById('section-dashboard');

  function init() {
    container.addEventListener('click', function(e) {
      if (e.target.closest('.braindump-card')) {
        e.stopPropagation();
        const card = e.target.closest('.braindump-card');
        if (window.BrainDump && window.BrainDump.openThoughtModal) {
          window.BrainDump.openThoughtModal(card.dataset.id);
        }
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

    // Resurfacing Logic
    const now = new Date();
    const isSameDay = (d1, d2) => d1.getDate() === d2.getDate() && d1.getMonth() === d2.getMonth() && d1.getFullYear() === d2.getFullYear();
    const resurfacedNotes = [];
    
    // Check all notes (Braindump + Journal)
    const allPast = [
      ...braindump.map(b => ({ ...b, type: 'braindump', date: new Date(b.createdAt), content: b.text.replace(/<[^>]*>?/gm, '') })),
      ...journal.map(j => ({ ...j, type: 'journal', date: new Date(j.date), content: j.content, color: 'var(--bg-secondary)' }))
    ];

    allPast.forEach(item => {
      if (isNaN(item.date)) return;
      
      const diffTime = Math.abs(now - item.date);
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      
      // We look for exact matches: 7 days, 30 days, 365 days
      if (diffDays === 7) resurfacedNotes.push({ ...item, label: '1 Week Ago' });
      else if (diffDays === 30 || diffDays === 31) resurfacedNotes.push({ ...item, label: '1 Month Ago' });
      else if (diffDays >= 364 && diffDays <= 366) resurfacedNotes.push({ ...item, label: '1 Year Ago' });
    });
    
    // Limit to 3 random resurfaced notes if there are many
    resurfacedNotes.sort(() => 0.5 - Math.random());
    const finalResurfaced = resurfacedNotes.slice(0, 3);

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
          return `
          <div class="braindump-card card" data-id="${b.id}" style="background-color: ${b.color}; cursor: pointer;">
            ${b.title ? `<h3 style="margin-top: 0; margin-bottom: 0.5rem; font-size: 1.2rem;">${b.title}</h3>` : ''}
            <div class="braindump-content" style="white-space: pre-wrap; margin-bottom: 1rem;">${b.text}</div>
            <div style="opacity: 0.6; font-size: 0.8rem;">${new Date(b.createdAt).toLocaleDateString()}</div>
          </div>
        `}).join('')}
      </div>

      <h3 style="margin-top: 2rem; margin-bottom: 1rem;">From Your Past</h3>
      <div class="braindump-grid">
        ${finalResurfaced.length === 0 ? '<p class="empty-state">No notes to resurface today.</p>' : finalResurfaced.map(n => {
          return `
          <div class="card" style="background-color: ${n.color || 'var(--bg-secondary)'}; cursor: pointer;" onclick="window.App.navigate('${n.type}')">
            <div style="font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; opacity: 0.7; margin-bottom: 0.5rem; display: flex; align-items: center; gap: 4px;">
              <i data-lucide="history" style="width: 14px; height: 14px;"></i> ${n.label}
            </div>
            ${n.title ? `<h3 style="margin-top: 0; margin-bottom: 0.5rem; font-size: 1.1rem;">${n.title}</h3>` : ''}
            <div style="white-space: pre-wrap; margin-bottom: 1rem; opacity: 0.9; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;">${n.content}</div>
          </div>
        `}).join('')}
      </div>
    `;
    container.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
  }

  return { init, render };
})();

