window.Progress = (function() {
  const container = document.getElementById('section-progress');

  function init() {
    function withTransition(renderFn) {
      if (document.startViewTransition) {
        document.startViewTransition(renderFn);
      } else {
        renderFn();
      }
    }

    container.addEventListener('click', function(e) {
      if (e.target.closest('#add-habit-btn')) {
        withTransition(() => {
          document.getElementById('habit-form-panel').style.display = 'block';
        });
      }
      if (e.target.closest('#cancel-habit')) {
        withTransition(() => {
          document.getElementById('habit-form-panel').style.display = 'none';
        });
      }
      if (e.target.closest('#save-habit')) {
        const name = container.querySelector('#habit-name').value.trim();
        const color = container.querySelector('#habit-color').value;
        if (!name) return window.App.showToast('Name required', 'error');

        window.Storage.addItem('mj_habits', { name, color, entries: {} });
        window.App.showToast('Habit added', 'success');
        withTransition(render);
      }
      if (e.target.classList.contains('habit-cell')) {
        const date = e.target.dataset.date;
        // only allow toggling today and past days
        if (date > new Date().toISOString().split('T')[0]) return;
        
        const habitId = e.target.closest('.habit-grid-container').dataset.id;
        const habit = window.Storage.getItem('mj_habits', habitId);
        if (habit.entries[date]) {
          delete habit.entries[date];
        } else {
          habit.entries[date] = true;
        }
        window.Storage.updateItem('mj_habits', habitId, { entries: habit.entries });
        withTransition(render);
      }
      if (e.target.closest('.delete-habit-btn')) {
        const id = e.target.closest('.habit-item').dataset.id;
        window.App.confirmDelete(() => {
          window.Storage.deleteItem('mj_habits', id);
          withTransition(render);
        });
      }
    });
  }

  function render() {
    const habits = window.Storage.getData('mj_habits');
    const goals = window.Storage.getData('mj_goals');
    
    // Stats calculation
    const totalHabits = habits.length;
    let bestStreak = 0;
    
    const todayStr = new Date().toISOString().split('T')[0];
    const todayObj = new Date(todayStr);

    habits.forEach(h => {
      // Ensure entries exists to prevent crashes from imported data
      if (!h.entries) h.entries = {};
      if (h.history && Array.isArray(h.history)) {
        h.history.forEach(date => h.entries[date] = true);
        delete h.history; // Convert it permanently
      }

      let streak = 0;
      let d = new Date(todayObj);
      while (h.entries[d.toISOString().split('T')[0]]) {
        streak++;
        d.setDate(d.getDate() - 1);
      }
      if (streak > bestStreak) bestStreak = streak;
    });

    // 12 weeks = 84 days
    const totalDays = 84;
    let completedThisWeek = 0;
    let possibleThisWeek = totalHabits * 7;
    
    habits.forEach(h => {
      for(let i = 0; i < 7; i++) {
        const d = new Date(todayObj);
        d.setDate(d.getDate() - i);
        if (h.entries[d.toISOString().split('T')[0]]) completedThisWeek++;
      }
    });

    const completionRate = possibleThisWeek === 0 ? 0 : Math.round((completedThisWeek / possibleThisWeek) * 100);

    let html = `
      <div class="section-header">
        <h2 class="section-title">Progress</h2>
        <button id="add-habit-btn" class="btn btn-primary">Add Habit</button>
      </div>

      <div id="habit-form-panel" class="card" style="display: none; padding: 1.5rem; margin-bottom: 2rem;">
        <div style="display: flex; gap: 1rem; align-items: center;">
          <input type="text" id="habit-name" class="input" placeholder="Habit Name" style="flex: 1;">
          <input type="color" id="habit-color" value="#4CAF50" style="width: 50px; height: 40px; cursor: pointer;">
          <button id="cancel-habit" class="btn btn-secondary">Cancel</button>
          <button id="save-habit" class="btn btn-primary">Save</button>
        </div>
      </div>

      <div class="card-grid" style="margin-bottom: 2rem;">
        <div class="card stat-card" style="padding: 1.5rem; text-align: center;">
          <h3 style="margin:0; font-size: 2rem;">${totalHabits}</h3>
          <p style="margin:0; color: var(--text-secondary);">Total Habits</p>
        </div>
        <div class="card stat-card" style="padding: 1.5rem; text-align: center;">
          <h3 style="margin:0; font-size: 2rem;">${bestStreak}</h3>
          <p style="margin:0; color: var(--text-secondary);">Best Streak</p>
        </div>
        <div class="card stat-card" style="padding: 1.5rem; text-align: center;">
          <h3 style="margin:0; font-size: 2rem;">${completionRate}%</h3>
          <p style="margin:0; color: var(--text-secondary);">Completion (7 days)</p>
        </div>
      </div>

      <h3>Habit Tracker</h3>
      <div class="habit-list" style="display: flex; flex-direction: column; gap: 1.5rem; margin-bottom: 2rem;">
        ${habits.length === 0 ? '<p class="empty-state">No habits tracked.</p>' : habits.map(h => {
          let streak = 0;
          let d = new Date(todayObj);
          while (h.entries[d.toISOString().split('T')[0]]) {
            streak++;
            d.setDate(d.getDate() - 1);
          }

          let gridCells = '';
          const currentDayOfWeek = todayObj.getDay(); // 0 = Sunday
          const weeksToShow = 24; // Show 24 past weeks + current week (~6 months) to span nicely
          const totalDays = (weeksToShow * 7) + (currentDayOfWeek + 1);
          
          const startDate = new Date(todayObj);
          startDate.setDate(startDate.getDate() - (totalDays - 1));

          for (let i = 0; i < totalDays; i++) {
            const cellDate = new Date(startDate);
            cellDate.setDate(cellDate.getDate() + i);
            const dateStr = cellDate.toISOString().split('T')[0];
            const isCompleted = h.entries[dateStr];
            const isFuture = cellDate > todayObj;
            
            const tooltipDate = cellDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
            
            gridCells += `<div class="habit-cell ${isCompleted ? 'completed' : ''}" data-date="${dateStr}" style="width: 24px; height: 24px; border-radius: 4px; background-color: ${isCompleted ? h.color : 'var(--border)'}; cursor: ${isFuture ? 'not-allowed' : 'pointer'}; opacity: ${isFuture ? 0 : (isCompleted ? 1 : 0.3)}; transition: transform 0.1s, opacity 0.2s, box-shadow 0.2s;" title="${isFuture ? '' : tooltipDate + (isCompleted ? ' (Completed)' : '')}" onmouseover="if(!${isFuture}) { this.style.transform='scale(1.15)'; this.style.opacity='1'; this.style.boxShadow='0 0 6px rgba(0,0,0,0.2)'; this.style.zIndex='2'; this.style.position='relative'; }" onmouseout="if(!${isFuture}) { this.style.transform='scale(1)'; this.style.opacity='${isCompleted ? 1 : 0.3}'; this.style.boxShadow='none'; this.style.zIndex='1'; }"></div>`;
          }

          return `
          <div class="habit-item card" data-id="${h.id}" style="padding: 1.5rem; view-transition-name: habit-${h.id};">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
              <div style="display: flex; align-items: center; gap: 1rem;">
                <div style="width: 16px; height: 16px; border-radius: 50%; background-color: ${h.color};"></div>
                <h4 style="margin: 0; font-size: 1.1rem;">${h.name}</h4>
              </div>
              <div style="display: flex; align-items: center; gap: 1rem;">
                <span class="tag" style="background-color: ${h.color}15; color: ${h.color}; font-weight: 600; font-size: 0.8rem; border: 1px solid ${h.color}30; display: inline-flex; align-items: center; gap: 4px;"><i data-lucide="flame" style="width: 14px; height: 14px;"></i> ${streak} Day Streak</span>
                <button class="btn-icon delete-habit-btn" style="background:none;border:none;cursor:pointer;"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
            
            <div class="habit-grid-container" data-id="${h.id}" style="display: flex; gap: 1rem; overflow-x: auto; padding-bottom: 0.5rem; width: 100%;">
              <!-- Weekday Labels -->
              <div style="display: grid; grid-template-rows: repeat(7, 24px); gap: 6px; font-size: 0.75rem; color: var(--text-tertiary); font-weight: 500; text-align: right; user-select: none; align-items: center;">
                <div style="visibility: hidden;">S</div>
                <div>M</div>
                <div style="visibility: hidden;">T</div>
                <div>W</div>
                <div style="visibility: hidden;">T</div>
                <div>F</div>
                <div style="visibility: hidden;">S</div>
              </div>
              
              <!-- Grid -->
              <div style="display: grid; grid-template-rows: repeat(7, 24px); grid-auto-columns: 24px; grid-auto-flow: column; gap: 6px;">
                ${gridCells}
              </div>
            </div>
          </div>
          `;
        }).join('')}
      </div>

      <h3>Goals Progress</h3>
      <div class="card" style="padding: 1.5rem;">
        ${goals.length === 0 ? '<p class="empty-state">No goals tracked.</p>' : goals.map(g => {
          const total = g.milestones ? g.milestones.length : 0;
          const completed = g.milestones ? g.milestones.filter(m => m.completed).length : 0;
          const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
          return `
          <div style="margin-bottom: 1.5rem; last-child { margin-bottom: 0; }">
            <div style="display:flex; justify-content:space-between; margin-bottom: 0.5rem;">
              <span style="font-weight: 500;">${g.title}</span>
              <span>${percent}%</span>
            </div>
            <div class="progress-bar" style="background: var(--bg-tertiary); border-radius: var(--radius-full); height: 12px; overflow: hidden;">
              <div class="progress-fill" style="background: var(--accent-primary); height: 100%; width: ${percent}%;"></div>
            </div>
          </div>
          `;
        }).join('')}
      </div>
    `;

    container.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
  }

  return { init, render };
})();
