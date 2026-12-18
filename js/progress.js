window.Progress = (function() {
  const container = document.getElementById('section-progress');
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

  // Pre-defined vibrant colors for the habit picker
  const vividColors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];
  let selectedColor = vividColors[0];

  // Map legacy pastel colors (from old dummy data) to vibrant colors
  const legacyMap = {
    '#FFF9C4': '#F59E0B',
    '#B3E5FC': '#3B82F6',
    '#C8E6C9': '#10B981',
    '#F8BBD0': '#EC4899',
    '#E1BEE7': '#8B5CF6',
    '#FFE0B2': '#F97316'
  };

  // Safe local date parsing
  function getLocalDateString(dateObj) {
    if (typeof window !== 'undefined' && typeof window.getLocalDateStr === 'function') {
      return window.getLocalDateStr(dateObj);
    }
    if (typeof window !== 'undefined' && window.MJStorage && typeof window.MJStorage.getLocalDateStr === 'function') {
      return window.MJStorage.getLocalDateStr(dateObj);
    }
    if (typeof globalThis !== 'undefined' && typeof globalThis.getLocalDateStr === 'function') {
      return globalThis.getLocalDateStr(dateObj);
    }
    const d = (dateObj instanceof Date) ? dateObj : (dateObj ? new Date(dateObj) : new Date());
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + 
           String(d.getMonth() + 1).padStart(2, '0') + '-' + 
           String(d.getDate()).padStart(2, '0');
  }

  function getLocalToday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function isStarterItem(item) {
    if (window.StarterContent && typeof window.StarterContent.isStarterItem === 'function') {
      return window.StarterContent.isStarterItem(item);
    }
    return !!(item && (item.isStarter === true || item.is_starter === true));
  }

  function sampleBadgeHtml(item) {
    if (!isStarterItem(item)) return '';
    if (window.StarterContent && typeof window.StarterContent.getSampleBadgeHtml === 'function') {
      return window.StarterContent.getSampleBadgeHtml();
    }
    const label = t('starter.sample_badge', 'Sample');
    return '<span class="tag starter-badge" data-starter-badge="true">' + window.escapeHTML(label) + '</span>';
  }

  function toggleHabitDate(habitId, dateStr) {
    if (!habitId || !dateStr || !window.MJStorage) return null;
    const habit = window.MJStorage.getItem('mj_habits', habitId);
    if (!habit) return null;
    const entries = { ...(habit.entries || {}) };
    const isNowCompleted = !entries[dateStr];
    if (isNowCompleted) {
      entries[dateStr] = true;
    } else {
      delete entries[dateStr];
    }
    window.MJStorage.updateItem('mj_habits', habitId, { entries });
    if (typeof window !== 'undefined' && window.Reminders && typeof window.Reminders.updateRemindersBadge === 'function') {
      window.Reminders.updateRemindersBadge();
    }
    return { habit, entries, isNowCompleted };
  }

  function isMobileLayout() {
    return window.MobileNav && typeof window.MobileNav.isMobile === 'function'
      ? window.MobileNav.isMobile()
      : (typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth <= 768);
  }

  function getNarrowWeekday(dayIdx, fallbackLetter) {
    try {
      const locale = (typeof window !== 'undefined' && window.I18n && typeof window.I18n.getLocale === 'function')
        ? window.I18n.getLocale()
        : undefined;
      if (locale && typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
        // 2024-01-07 is a Sunday (dayIdx 0)
        const refDate = new Date(2024, 0, 7 + dayIdx);
        return new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(refDate);
      }
    } catch (err) {}
    return fallbackLetter;
  }

  function init() {
    if (!container) return;

    function withTransition(renderFn) {
      if (document.startViewTransition) {
        document.startViewTransition(renderFn);
      } else {
        renderFn();
      }
    }

    function openAddHabitFlow() {
      withTransition(() => {
        const panel = document.getElementById('habit-form-panel');
        if (panel) panel.style.display = 'block';
      });
      const habitName = document.getElementById('habit-name');
      if (habitName && typeof habitName.focus === 'function') {
        try {
          habitName.focus({ preventScroll: true });
        } catch (err) {
          habitName.focus();
        }
      }
    }

    container.addEventListener('click', function(e) {
      if (e.target.closest('#add-habit-btn') || e.target.closest('.empty-state-cta[data-empty-action="add-habit"]')) {
        openAddHabitFlow();
        return;
      }
      if (e.target.closest('.empty-state-cta[data-empty-action="add-goal"]')) {
        if (isMobileLayout() && window.QuickCapture && typeof window.QuickCapture.open === 'function') {
          window.QuickCapture.open({ kind: 'goal', source: 'progress' });
          return;
        }
        if (window.App && typeof window.App.navigate === 'function') {
          window.App.navigate('goals');
        }
        if (window.QuickCapture && typeof window.QuickCapture.focusInline === 'function') {
          window.QuickCapture.focusInline('goal');
        } else {
          const addGoalBtn = document.getElementById('add-goal-btn');
          if (addGoalBtn) addGoalBtn.click();
        }
        return;
      }
      if (e.target.closest('#cancel-habit')) {
        withTransition(() => {
          document.getElementById('habit-form-panel').style.display = 'none';
        });
      }
      if (e.target.closest('.habit-color-circle')) {
        const circle = e.target.closest('.habit-color-circle');
        selectedColor = circle.dataset.color;
        // Re-render just the form panel visually without full re-render
        container.querySelectorAll('.habit-color-circle').forEach(c => {
          c.style.border = c.dataset.color === selectedColor ? '2px solid var(--text-primary)' : '1px solid var(--border)';
          if (c.dataset.color === selectedColor) {
            c.classList.add('selected');
          } else {
            c.classList.remove('selected');
          }
        });
      }
      if (e.target.closest('#save-habit')) {
        const name = container.querySelector('#habit-name').value.trim();
        if (!name) return window.App.showToast(t('progress.name_required'), 'error');

        window.MJStorage.addItem('mj_habits', { name, color: selectedColor, entries: {} });
        window.App.showToast(t('progress.habit_added'), 'success');
        withTransition(render);
      }
      const toggleTodayBtn = e.target.closest('.habit-toggle-today-btn');
      if (toggleTodayBtn) {
        const habitId = toggleTodayBtn.dataset ? toggleTodayBtn.dataset.habitId : toggleTodayBtn.getAttribute('data-habit-id');
        const localTodayStr = getLocalDateString(new Date());
        if (habitId && localTodayStr && toggleHabitDate(habitId, localTodayStr)) {
          render();
        }
        return;
      }
      if (e.target.classList.contains('habit-cell')) {
        const dateStr = e.target.dataset.date;
        const localTodayStr = getLocalDateString(new Date());
        
        if (dateStr > localTodayStr) return;
        
        const habitId = e.target.closest('.habit-grid-container').dataset.id;
        const result = toggleHabitDate(habitId, dateStr);
        if (!result) return;

        // Optimistic visual update for instant feel
        const rawColor = result.habit.color || vividColors[0];
        const displayColor = legacyMap[rawColor.toUpperCase()] || rawColor;
        const cell = e.target;
        
        if (result.isNowCompleted) {
          cell.classList.add('completed');
          cell.style.backgroundColor = displayColor;
        } else {
          cell.classList.remove('completed');
          cell.style.backgroundColor = document.body.dataset.theme === 'dark' ? 'var(--bg-tertiary)' : 'rgba(0,0,0,0.05)';
        }
        
        // Render without heavy ViewTransition to keep it snappy
        render();
      }
      if (e.target.closest('.share-challenge-btn')) {
        const id = e.target.closest('.habit-item').dataset.id;
        const habit = window.MJStorage.getItem('mj_habits', id);
        if (habit && window.Share) {
          window.Share.shareChallenge({
            type: 'habit',
            title: habit.name,
            color: habit.color,
            days: 30
          });
        }
        return;
      }
      if (e.target.closest('.delete-habit-btn')) {
        const id = e.target.closest('.habit-item').dataset.id;
        window.App.confirmDelete(() => {
          window.MJStorage.deleteItem('mj_habits', id);
          withTransition(render);
        });
      }
      if (e.target.closest('#btn-generate-trend-insights')) {
        const habits = window.MJStorage.getData('mj_habits');
        const goals = window.MJStorage.getData('mj_goals');
        const todayObj = getLocalToday();

        let bestStreak = 0;
        habits.forEach(h => {
          if (!h.entries) h.entries = {};
          let streak = 0;
          let d = new Date(todayObj);
          while (h.entries[getLocalDateString(d)]) {
            streak++;
            d.setDate(d.getDate() - 1);
          }
          if (streak > bestStreak) bestStreak = streak;
        });

        let completedThisWeek = 0;
        let possibleThisWeek = habits.length * 7;
        habits.forEach(h => {
          for (let i = 0; i < 7; i++) {
            const d = new Date(todayObj);
            d.setDate(d.getDate() - i);
            if (h.entries[getLocalDateString(d)]) completedThisWeek++;
          }
        });
        const completionRate = possibleThisWeek === 0 ? 0 : Math.round((completedThisWeek / possibleThisWeek) * 100);

        const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
        habits.forEach(h => {
          for (let i = 0; i < 28; i++) {
            const d = new Date(todayObj);
            d.setDate(d.getDate() - i);
            if (h.entries[getLocalDateString(d)]) {
              weekdayCounts[d.getDay()]++;
            }
          }
        });
        let maxDayIdx = 0;
        for (let i = 1; i < 7; i++) {
          if (weekdayCounts[i] > weekdayCounts[maxDayIdx]) maxDayIdx = i;
        }
        const bestDayOfWeek = weekdayCounts[maxDayIdx] > 0 ? weekdayNames[maxDayIdx] : 'Midweek';

        const totalGoals = goals.length;
        const completedGoals = goals.filter(g => g.status === 'completed').length;
        const activeGoals = goals.filter(g => g.status === 'active').length;

        const metrics = {
          totalHabits: habits.length,
          bestStreak,
          completionRate7d: completionRate,
          bestDayOfWeek,
          totalGoals,
          completedGoals,
          activeGoals
        };

        const summaryText = `Computed facts: ${habits.length} habits tracked, peak streak ${bestStreak} days, 7-day completion rate ${completionRate}%, peak activity day ${bestDayOfWeek}, ${completedGoals}/${totalGoals} goals completed.`;

        const contentEl = document.getElementById('progress-insights-content');
        const btn = document.getElementById('btn-generate-trend-insights');
        if (btn) btn.disabled = true;
        if (contentEl) contentEl.textContent = t('progress.analyzing_trends', 'Analyzing your completion trends and milestones...');
        window.App.showToast(t('progress.generating_insights', 'Generating AI trend insights...'), 'info');

        window.AIProvider.generateInsights(summaryText, { metrics })
          .then(res => {
            if (contentEl) contentEl.textContent = res;
            localStorage.setItem('mj_progress_insights', res);
            window.App.showToast(t('progress.insights_generated', 'Trend insights generated.'), 'success');
          })
          .catch(err => {
            if (err && err.idempotentReplay) {
              return;
            }
            console.error('Insights generation error:', err);
            if (!err || !err.requiresAuth) {
              window.App.showToast(err.message || t('progress.insights_fallback', 'Falling back to offline heuristics.'), 'warning');
            }
            const fallback = window.AIProvider.generateInsightsLocal(metrics);
            if (contentEl) contentEl.textContent = fallback;
            localStorage.setItem('mj_progress_insights', fallback);
          })
          .finally(() => {
            if (btn) btn.disabled = false;
          });
      }
    });
  }

  function render() {
    const habits = window.MJStorage.getData('mj_habits');
    const goals = window.MJStorage.getData('mj_goals');
    const realHabits = habits.filter(h => !isStarterItem(h));
    
    // Stats calculation (exclude sample habits)
    const totalHabits = realHabits.length;
    let bestStreak = 0;
    
    const todayObj = getLocalToday();
    const todayStr = getLocalDateString(todayObj);

    realHabits.forEach(h => {
      // Ensure entries exists to prevent crashes from imported data
      if (!h.entries) h.entries = {};
      
      let streak = 0;
      let d = new Date(todayObj);
      while (h.entries[getLocalDateString(d)]) {
        streak++;
        d.setDate(d.getDate() - 1);
      }
      if (streak > bestStreak) bestStreak = streak;
    });

    const totalDaysToCalculate = 84; // 12 weeks for stats
    let completedThisWeek = 0;
    let possibleThisWeek = totalHabits * 7;
    
    realHabits.forEach(h => {
      for(let i = 0; i < 7; i++) {
        const d = new Date(todayObj);
        d.setDate(d.getDate() - i);
        if (h.entries && h.entries[getLocalDateString(d)]) completedThisWeek++;
      }
    });

    const completionRate = possibleThisWeek === 0 ? 0 : Math.round((completedThisWeek / possibleThisWeek) * 100);

    let html = `
      <div class="section-header">
        <h2 class="section-title">${t('progress.title')}</h2>
        <button id="add-habit-btn" class="btn btn-primary">${t('progress.add_habit')}</button>
      </div>

      <div id="habit-form-panel" class="card" style="display: none; padding: 1.5rem; margin-bottom: 2rem;">
        <div style="display: flex; gap: 1rem; align-items: center; flex-wrap: wrap;">
          <input type="text" id="habit-name" class="input" dir="auto" placeholder="${t('progress.habit_name_placeholder')}" style="flex: 1; min-width: 200px;">
          <div style="display: flex; gap: 0.5rem;">
            ${vividColors.map(c => `
              <div class="habit-color-circle ${c === selectedColor ? 'selected' : ''}" data-color="${c}" style="width: 28px; height: 28px; border-radius: 50%; background-color: ${c}; cursor: pointer; border: ${c === selectedColor ? '2px solid var(--text-primary)' : '1px solid var(--border)'};"></div>
            `).join('')}
          </div>
          <button id="cancel-habit" class="btn btn-secondary">${t('common.cancel')}</button>
          <button id="save-habit" class="btn btn-primary">${t('common.save')}</button>
        </div>
      </div>

      <div class="card-grid" style="margin-bottom: 1.5rem;">
        <div class="card stat-card" style="padding: 1.5rem; text-align: center;">
          <h3 style="margin:0; font-size: 2rem;">${totalHabits}</h3>
          <p style="margin:0; color: var(--text-secondary);">${t('progress.total_habits')}</p>
        </div>
        <div class="card stat-card" style="padding: 1.5rem; text-align: center;">
          <h3 style="margin:0; font-size: 2rem;">${bestStreak}</h3>
          <p style="margin:0; color: var(--text-secondary);">${t('progress.best_streak')}</p>
        </div>
        <div class="card stat-card" style="padding: 1.5rem; text-align: center;">
          <h3 style="margin:0; font-size: 2rem;">${completionRate}%</h3>
          <p style="margin:0; color: var(--text-secondary);">${t('progress.completion_7_days')}</p>
        </div>
      </div>

      <!-- Grounded AI Trend Insights Card -->
      <div class="card" id="progress-ai-insights-card" style="padding: 1.25rem 1.5rem; margin-bottom: 2rem; background: var(--bg-secondary); border: 1px solid var(--border);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; flex-wrap: wrap; gap: 0.5rem;">
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <div style="width: 30px; height: 30px; border-radius: 6px; background: var(--accent-subtle); display: flex; align-items: center; justify-content: center; color: var(--accent-primary);">
              <i data-lucide="sparkles" style="width: 16px; height: 16px;"></i>
            </div>
            <div>
              <h4 style="margin: 0; font-size: 1rem;">${t('progress.trend_insights_title')}</h4>
              <span style="font-size: 0.75rem; color: var(--text-secondary);">${t('progress.trend_insights_desc')}</span>
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-generate-trend-insights" style="display: inline-flex; align-items: center; gap: 4px; font-size: 0.8rem; padding: 4px 10px;">
            <i data-lucide="sparkles" style="width: 13px; height: 13px; color: var(--accent-primary);"></i> <span>${t('progress.generate_insights')}</span>
          </button>
        </div>
        <div id="progress-insights-content" dir="auto" style="font-size: 0.875rem; line-height: 1.5; color: var(--text-primary); white-space: pre-line; background: var(--bg-primary); padding: 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border);">
          ${window.escapeHTML(localStorage.getItem('mj_progress_insights') || t('progress.insights_placeholder', 'Click "Generate Insights" to examine completion patterns, peak momentum days, and actionable recommendations based on your actual data.'))}
        </div>
      </div>

      <h3>${t('progress.habit_tracker')}</h3>
      <div class="habit-list" style="display: flex; flex-direction: column; gap: 1.5rem; margin-bottom: 2rem;">
        ${habits.length === 0 ? `
          <div class="empty-state empty-state-block">
            <i data-lucide="flame" class="empty-state-icon" aria-hidden="true"></i>
            <h3 class="empty-state-title">${window.escapeHTML(t('progress.empty_habits_title', 'No habits tracked yet'))}</h3>
            <p class="empty-state-subtitle">${window.escapeHTML(t('progress.empty_habits_subtitle', 'Start a daily habit to build momentum and track your streaks.'))}</p>
            <button type="button" class="btn btn-primary empty-state-cta" data-empty-action="add-habit">${window.escapeHTML(t('progress.add_habit', 'Add Habit'))}</button>
          </div>
        ` : habits.map(h => {
          if (!h.entries) h.entries = {};
          let streak = 0;
          let d = new Date(todayObj);
          while (h.entries[getLocalDateString(d)]) {
            streak++;
            d.setDate(d.getDate() - 1);
          }
          
          // Map to vibrant color if legacy pastel
          const rawColor = h.color || vividColors[0];
          const displayColor = legacyMap[rawColor.toUpperCase()] || rawColor;
          const safeHabitId = window.escapeHTML(h.id);
          const safeHabitName = window.escapeHTML(h.name);
          const isDoneToday = !!(h.entries && h.entries[todayStr]);
          const todayToggleLabel = isDoneToday
            ? t('progress.logged_today', 'Logged Today')
            : t('progress.log_today', 'Log Today');
          const streakLabel = streak === 1
            ? t('progress.streak_count_single', '1-day streak')
            : t('progress.streak_count', '{count}-day streak', { count: streak });
          const challengeLabel = window.escapeHTML(t('progress.challenge_badge', 'Challenge'));
          const shareLabel = window.escapeHTML(t('goals.share_challenge', 'Invite a friend to this goal'));
          const deleteLabel = window.escapeHTML(t('common.delete', 'Delete'));

          let gridCells = '';
          const currentDayOfWeek = todayObj.getDay(); // 0 = Sunday
          const weeksToShow = 24; // Show ~6 months
          const totalGridDays = (weeksToShow * 7) + (currentDayOfWeek + 1);
          
          const startDate = new Date(todayObj);
          startDate.setDate(startDate.getDate() - (totalGridDays - 1));

          for (let i = 0; i < totalGridDays; i++) {
            const cellDate = new Date(startDate);
            cellDate.setDate(cellDate.getDate() + i);
            const dateStr = getLocalDateString(cellDate);
            const isCompleted = h.entries[dateStr];
            
            // Strictly check if cell is in the future
            const isFuture = dateStr > todayStr;
            
            const tooltipDate = (window.I18n && typeof window.I18n.formatDate === 'function')
              ? window.I18n.formatDate(cellDate, { weekday: 'short', month: 'short', day: 'numeric' })
              : cellDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
            
            // Styling logic for clear contrast
            const bgColor = isCompleted ? displayColor : (isFuture ? 'transparent' : 'rgba(0,0,0,0.05)');
            const opacity = isFuture ? 0 : 1;
            const cursor = isFuture ? 'not-allowed' : 'pointer';
            // Dark mode adjustment for empty cells
            const darkBgAdjustment = isCompleted ? displayColor : (isFuture ? 'transparent' : 'var(--bg-tertiary)');
            
            const safeDateStr = window.escapeHTML(dateStr);
            const completedSuffix = isCompleted ? ` (${t('progress.completed_label', 'Completed')})` : '';
            const tooltipText = isFuture ? '' : (tooltipDate + completedSuffix);
            const safeTooltip = window.escapeHTML(tooltipText);
            gridCells += `<button type="button" class="habit-cell ${isCompleted ? 'completed' : ''} ${isFuture ? 'future' : ''}" data-date="${safeDateStr}" role="button" aria-pressed="${isCompleted}" aria-label="${safeHabitName} ${safeTooltip}" style="width: 24px; height: 24px; border-radius: 4px; background-color: var(--theme-adjust-bg, ${darkBgAdjustment}); cursor: ${cursor}; opacity: ${opacity}; border: none; padding: 0;" title="${safeTooltip}"></button>`;
          }

          return `
          <div class="habit-item card" data-id="${safeHabitId}" style="padding: 1.5rem; view-transition-name: habit-${safeHabitId};">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; flex-wrap: wrap; gap: 0.75rem;">
              <div style="display: flex; align-items: center; gap: 0.75rem;">
                <div style="width: 16px; height: 16px; border-radius: 50%; background-color: ${displayColor};"></div>
                <h4 style="margin: 0; font-size: 1.1rem; display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;" dir="auto">
                  ${safeHabitName}
                  ${sampleBadgeHtml(h)}
                  ${h.isChallenge ? `<span class="tag" style="background: rgba(139, 92, 246, 0.1); color: #8B5CF6; font-size: 0.7rem; border: 1px solid rgba(139, 92, 246, 0.2);"><i data-lucide="users" style="width: 12px; height: 12px;"></i> ${challengeLabel}</span>` : ''}
                </h4>
              </div>
              <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
                <button type="button" class="btn btn-secondary btn-sm habit-toggle-today-btn" data-habit-id="${safeHabitId}" aria-pressed="${isDoneToday}" aria-label="${safeHabitName}: ${window.escapeHTML(todayToggleLabel)}">${window.escapeHTML(todayToggleLabel)}</button>
                <span class="tag" style="background-color: ${displayColor}15; color: ${displayColor}; font-weight: 600; font-size: 0.8rem; border: 1px solid ${displayColor}30; display: inline-flex; align-items: center; gap: 4px;"><i data-lucide="flame" style="width: 14px; height: 14px;"></i> ${window.escapeHTML(streakLabel)}</span>
                <button class="btn-icon share-challenge-btn" title="${shareLabel}" aria-label="${shareLabel}: ${safeHabitName}" style="background:none;border:none;cursor:pointer;color:var(--text-secondary);"><i data-lucide="users"></i></button>
                <button class="btn-icon delete-habit-btn" title="${deleteLabel}" aria-label="${deleteLabel}: ${safeHabitName}" style="background:none;border:none;cursor:pointer;"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
            
            <div class="habit-grid-container" data-id="${safeHabitId}" style="display: flex; gap: 1rem; overflow-x: auto; padding-bottom: 0.5rem; width: 100%;">
              <!-- Weekday Labels -->
              <div style="display: grid; grid-template-rows: repeat(7, 24px); gap: 6px; font-size: 0.75rem; color: var(--text-tertiary); font-weight: 500; text-align: end; user-select: none; align-items: center;">
                <div style="visibility: hidden;">${window.escapeHTML(getNarrowWeekday(0, 'S'))}</div>
                <div>${window.escapeHTML(getNarrowWeekday(1, 'M'))}</div>
                <div style="visibility: hidden;">${window.escapeHTML(getNarrowWeekday(2, 'T'))}</div>
                <div>${window.escapeHTML(getNarrowWeekday(3, 'W'))}</div>
                <div style="visibility: hidden;">${window.escapeHTML(getNarrowWeekday(4, 'T'))}</div>
                <div>${window.escapeHTML(getNarrowWeekday(5, 'F'))}</div>
                <div style="visibility: hidden;">${window.escapeHTML(getNarrowWeekday(6, 'S'))}</div>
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

      <!-- Goals Progress Overview -->
      <h3>${t('progress.goals_progress', 'Goals Progress')}</h3>
      <div class="goals-progress-list card" style="padding: 1.5rem;">
        ${goals.length === 0 ? `
          <div class="empty-state empty-state-block">
            <i data-lucide="target" class="empty-state-icon" aria-hidden="true"></i>
            <h3 class="empty-state-title">${window.escapeHTML(t('progress.empty_goals_title', 'No goals set yet'))}</h3>
            <p class="empty-state-subtitle">${window.escapeHTML(t('progress.empty_goals_subtitle', 'Create a goal with milestones to track your progress here.'))}</p>
            <button type="button" class="btn btn-primary empty-state-cta" data-empty-action="add-goal">${window.escapeHTML(t('goals.add_goal', 'Add Goal'))}</button>
          </div>
        ` : goals.map(g => {
          const total = g.milestones ? g.milestones.length : 0;
          const completed = g.milestones ? g.milestones.filter(m => m.completed).length : 0;
          const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
          return `
            <div style="margin-bottom: 1.5rem; last-child { margin-bottom: 0; }">
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem;">
                <span style="font-weight: 500; display: inline-flex; align-items: center; gap: 0.4rem; flex-wrap: wrap;" dir="auto">${window.escapeHTML(g.title)} ${sampleBadgeHtml(g)}</span>
                <span style="color: var(--text-secondary); font-size: 0.9rem;">${pct}%</span>
              </div>
              <div class="progress-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${window.escapeHTML(g.title)} ${window.escapeHTML(t('goals.progress', 'Progress'))}">
                <div class="progress-fill" style="width: ${pct}%; background-color: ${pct === 100 ? 'var(--accent-success)' : 'var(--accent-primary)'};"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    container.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
    
    // Apply dark mode fix to empty cells
    const isDark = document.body.dataset.theme === 'dark';
    if(isDark) {
      container.querySelectorAll('.habit-cell:not(.completed)').forEach(cell => {
         if(cell.style.opacity == 1) { // not future
            cell.style.backgroundColor = 'var(--bg-tertiary)';
         }
      });
    } else {
      container.querySelectorAll('.habit-cell:not(.completed)').forEach(cell => {
         if(cell.style.opacity == 1) { // not future
            cell.style.backgroundColor = 'rgba(0,0,0,0.05)';
         }
      });
    }
  }

  return { init, render };
})();

