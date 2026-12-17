window.Calendar = (function() {
  const container = document.getElementById('section-calendar');
  function t(key, fallback, params) {
    if (typeof window !== 'undefined' && window.I18n && typeof window.I18n.t === 'function') {
      const val = window.I18n.t(key, params);
      if (val && val !== key) return val;
    }
    if (typeof fallback === 'string') {
      if (params && typeof params === 'object') {
        return fallback.replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m));
      }
      return fallback;
    }
    return key;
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

  function parseLocalDate(str) {
    if (typeof window !== 'undefined' && typeof window.parseLocalDate === 'function') {
      return window.parseLocalDate(str);
    }
    if (typeof window !== 'undefined' && window.MJStorage && typeof window.MJStorage.parseLocalDate === 'function') {
      return window.MJStorage.parseLocalDate(str);
    }
    if (typeof globalThis !== 'undefined' && typeof globalThis.parseLocalDate === 'function') {
      return globalThis.parseLocalDate(str);
    }
    if (!str || typeof str !== 'string') return new Date();
    const parts = str.split('T')[0].split('-');
    if (parts.length < 3) return new Date(str);
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  let currentDate = new Date();
  let selectedDate = new Date();

  function init() {
    function withTransition(renderFn) {
      if (document.startViewTransition) {
        document.startViewTransition(renderFn);
      } else {
        renderFn();
      }
    }

    container.addEventListener('click', function(e) {
      if (e.target.closest('.prev-month')) {
        currentDate.setMonth(currentDate.getMonth() - 1);
        withTransition(render);
      }
      if (e.target.closest('.next-month')) {
        currentDate.setMonth(currentDate.getMonth() + 1);
        withTransition(render);
      }
      if (e.target.closest('.calendar-day')) {
        const d = e.target.closest('.calendar-day').dataset.date;
        if (d) {
          const parts = d.split('-');
          selectedDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
          withTransition(render);
        }
      }
      if (e.target.closest('#add-event-btn') || e.target.closest('.empty-state-cta[data-empty-action="add-event"]')) {
        withTransition(() => {
          const panel = document.getElementById('event-form-panel');
          if (panel) panel.style.display = 'block';
        });
        const evTitle = document.getElementById('ev-title');
        if (evTitle && typeof evTitle.focus === 'function') {
          try {
            evTitle.focus({ preventScroll: true });
          } catch (err) {
            evTitle.focus();
          }
        }
      }
      if (e.target.closest('#cancel-event')) {
        withTransition(() => {
          document.getElementById('event-form-panel').style.display = 'none';
        });
      }
      if (e.target.closest('#save-event')) {
        const title = container.querySelector('#ev-title').value.trim();
        const date = container.querySelector('#ev-date').value;
        const type = container.querySelector('#ev-type').value;
        const color = container.querySelector('#ev-color').value;
        const notes = container.querySelector('#ev-notes').value.trim();

        if (!title) return window.App.showToast(t('calendar.title_required'), 'error');

        window.MJStorage.addItem('mj_events', { title, date, type, color, notes });
        window.App.showToast(t('calendar.event_saved'), 'success');
        withTransition(render);
      }
      if (e.target.closest('.delete-event-btn')) {
        const id = e.target.closest('.event-item').dataset.id;
        window.App.confirmDelete(() => {
          window.MJStorage.deleteItem('mj_events', id);
          withTransition(render);
        });
      }
      if (e.target.closest('.cal-view-item-btn')) {
        const btn = e.target.closest('.cal-view-item-btn');
        const target = btn.dataset.target;
        if (target && window.App && window.App.navigate) {
          window.App.navigate(target);
        }
      }
    });
  }

  function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
  }

  function render() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    const startOfWeek = window.Settings ? (window.Settings.getNotificationSetting('startOfWeek') || 'monday') : 'monday';
    const isMonday = startOfWeek === 'monday';
    const dayNames = isMonday ? [
      t('calendar.day_mon'),
      t('calendar.day_tue'),
      t('calendar.day_wed'),
      t('calendar.day_thu'),
      t('calendar.day_fri'),
      t('calendar.day_sat'),
      t('calendar.day_sun')
    ] : [
      t('calendar.day_sun'),
      t('calendar.day_mon'),
      t('calendar.day_tue'),
      t('calendar.day_wed'),
      t('calendar.day_thu'),
      t('calendar.day_fri'),
      t('calendar.day_sat')
    ];

    const rawFirstDay = new Date(year, month, 1).getDay();
    const leadingEmpty = isMonday ? (rawFirstDay + 6) % 7 : rawFirstDay;
    const daysInMonth = getDaysInMonth(year, month);
    
    const todayStr = getLocalDateStr();
    const selectedDateStr = getLocalDateStr(selectedDate);
    
    const events = window.MJStorage.getData('mj_events');
    const tasks = window.MJStorage.getData('mj_tasks').filter(t => t.dueDate);
    const goals = window.MJStorage.getData('mj_goals').filter(g => g.deadline);

    const dateItems = {}; // map of date string to array of items

    events.forEach(e => { if(!dateItems[e.date]) dateItems[e.date] = []; dateItems[e.date].push({...e, _itemType: 'event'}); });
    tasks.forEach(t => { if(!dateItems[t.dueDate]) dateItems[t.dueDate] = []; dateItems[t.dueDate].push({...t, _itemType: 'task'}); });
    goals.forEach(g => { if(!dateItems[g.deadline]) dateItems[g.deadline] = []; dateItems[g.deadline].push({...g, _itemType: 'goal'}); });

    let calendarDaysHtml = '';
    
    // Previous month filler
    for (let i = 0; i < leadingEmpty; i++) {
      calendarDaysHtml += `<div class="calendar-day empty"></div>`;
    }

    // Days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isToday = dateStr === todayStr;
      const isSelected = dateStr === selectedDateStr;
      
      const dayItems = dateItems[dateStr] || [];
      const dotsHtml = dayItems.slice(0, 3).map(item => {
        let color = 'var(--accent-primary)';
        if(item._itemType === 'event') color = item.color || 'var(--accent-secondary)';
        if(item._itemType === 'task') color = 'var(--accent-warning)';
        if(item._itemType === 'goal') color = 'var(--accent-success)';
        return `<div class="event-dot" style="background-color:${color};"></div>`;
      }).join('');
      const moreIndicator = dayItems.length > 3 ? `<div style="font-size: 0.7rem; font-weight: bold; color: var(--text-tertiary); margin-inline-start: 2px;">+${dayItems.length - 3}</div>` : '';

      calendarDaysHtml += `
        <div class="calendar-day ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}" data-date="${dateStr}">
          <div style="display:flex; justify-content:flex-end;">
            <div class="calendar-day-num">${d}</div>
          </div>
          <div style="display:flex; gap:4px; margin-top: auto; flex-wrap: wrap; align-items: center;">${dotsHtml}${moreIndicator}</div>
        </div>
      `;
    }

    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const monthDisplay = (window.I18n && typeof window.I18n.formatDate === 'function')
      ? window.I18n.formatDate(currentDate, { month: 'long', year: 'numeric' })
      : `${monthNames[month]} ${year}`;

    const selectedItems = dateItems[selectedDateStr] || [];

    let html = `
      <div class="section-header">
        <h2 class="section-title">${t('calendar.title')}</h2>
      </div>

      <div class="calendar-container card" style="padding: 1.5rem; margin-bottom: 2rem;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem;">
          <button class="btn-icon prev-month" aria-label="${t('calendar.prev_month', 'Previous month')}" style="background:var(--bg-tertiary);border:none;cursor:pointer; border-radius:50%; width:40px;height:40px;display:flex;align-items:center;justify-content:center;"><i data-lucide="chevron-left"></i></button>
          <h3 style="margin: 0; font-size: 1.5rem; font-family: 'Playfair Display', serif; font-weight: 700;">${monthDisplay}</h3>
          <button class="btn-icon next-month" aria-label="${t('calendar.next_month', 'Next month')}" style="background:var(--bg-tertiary);border:none;cursor:pointer; border-radius:50%; width:40px;height:40px;display:flex;align-items:center;justify-content:center;"><i data-lucide="chevron-right"></i></button>
        </div>
        
        <div class="calendar-grid">
          ${dayNames.map(day => `<div style="text-align: center; font-weight: 600; font-size: 0.75rem; letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-secondary);">${day}</div>`).join('')}
          ${calendarDaysHtml}
        </div>
      </div>

      <div class="detail-panel card" style="padding: 1.5rem;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
          <h3 style="margin: 0;">${t('calendar.events_for', 'Events for {date}', { date: window.escapeHTML((window.I18n && typeof window.I18n.formatDate === 'function') ? window.I18n.formatDate(selectedDate) : selectedDate.toLocaleDateString()) })}</h3>
          <button id="add-event-btn" class="btn btn-primary btn-sm">${t('calendar.add_event')}</button>
        </div>

        <div id="event-form-panel" style="display: none; margin-bottom: 1rem; padding: 1rem; background: var(--bg-tertiary); border-radius: var(--radius-md);">
          <div class="responsive-form-grid-pair">
            <input type="text" id="ev-title" class="input" dir="auto" placeholder="${t('calendar.event_title_placeholder')}" aria-label="${t('calendar.event_title_aria', 'Event title')}" style="grid-column: 1 / -1;">
            <input type="date" id="ev-date" class="input" aria-label="${t('calendar.event_date_aria', 'Event date')}" value="${window.escapeHTML(selectedDateStr)}">
            <select id="ev-type" class="select" aria-label="${t('calendar.event_type_aria', 'Event type')}">
              <option value="event">${t('calendar.type_event')}</option>
              <option value="deadline">${t('calendar.type_deadline')}</option>
              <option value="reminder">${t('calendar.type_reminder')}</option>
            </select>
            <input type="color" id="ev-color" value="#5B7FFF" aria-label="${t('calendar.event_color_aria', 'Event accent color')}" style="width: 100%; height: 40px;">
            <input type="text" id="ev-notes" class="input" dir="auto" placeholder="${t('calendar.event_notes_placeholder')}" aria-label="${t('calendar.event_notes_aria', 'Event notes')}" style="grid-column: 1 / -1;">
          </div>
          <div style="display: flex; justify-content: flex-end; gap: 1rem; margin-top: 1rem;">
            <button id="cancel-event" class="btn btn-secondary">${t('calendar.cancel')}</button>
            <button id="save-event" class="btn btn-primary">${t('calendar.save_event')}</button>
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 0.5rem;">
          ${selectedItems.length === 0 ? `
            <div class="empty-state empty-state-block">
              <i data-lucide="calendar" class="empty-state-icon" aria-hidden="true"></i>
              <h3 class="empty-state-title">${window.escapeHTML(t('calendar.empty_title', 'Nothing scheduled for this day'))}</h3>
              <p class="empty-state-subtitle">${window.escapeHTML(t('calendar.empty_subtitle', 'Add an event, deadline, or reminder to plan your day.'))}</p>
              <button type="button" class="btn btn-primary empty-state-cta" data-empty-action="add-event">${window.escapeHTML(t('calendar.add_event', 'Add Event'))}</button>
            </div>
          ` : selectedItems.map(item => {
            let icon = 'calendar';
            let subtitle = '';
            if (item._itemType === 'task') { icon = 'check-square'; subtitle = t('calendar.task_event', 'Task'); }
            if (item._itemType === 'goal') { icon = 'target'; subtitle = t('calendar.goal_deadline_event', 'Goal Deadline'); }
            if (item._itemType === 'event' && item.type) {
              const typeKey = item.type === 'event' || item.type === 'deadline' || item.type === 'reminder'
                ? `calendar.type_${item.type}`
                : '';
              subtitle = typeKey ? t(typeKey, item.type) : item.type;
            }
            
            const safeId = window.escapeHTML(item.id || '');
            const safeColor = window.escapeHTML(item.color || (item._itemType === 'task' ? 'var(--accent-warning)' : 'var(--accent-success)'));
            const safeTitle = window.escapeHTML(item.title || '');
            const safeSubtitle = window.escapeHTML(subtitle || item.type || '');
            const safeItemType = window.escapeHTML(item._itemType || '');

            return `
            <div class="event-item" data-id="${safeId}" style="display: flex; justify-content: space-between; align-items: center; padding: 1rem; border: 1px solid var(--border); border-radius: var(--radius-sm); view-transition-name: cal-item-${safeId || 'no-id'};">
              <div style="display: flex; align-items: center; gap: 1rem;">
                <div style="width: 12px; height: 12px; border-radius: 50%; background-color: ${safeColor};"></div>
                <div>
                  <div style="font-weight: 500; display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap;" dir="auto">${safeTitle} ${sampleBadgeHtml(item)}</div>
                  <div style="font-size: 0.8rem; color: var(--text-secondary);" dir="auto">${safeSubtitle}</div>
                </div>
              </div>
              ${item._itemType === 'event' ? `<button class="btn-icon delete-event-btn" aria-label="${t('common.delete', 'Delete')}" style="background:none;border:none;cursor:pointer;"><i data-lucide="trash-2"></i></button>` : `<button class="btn btn-sm btn-secondary cal-view-item-btn" data-target="${safeItemType}s">${t('common.view', 'View')}</button>`}
            </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    container.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
  }

  return { init, render };
})();
