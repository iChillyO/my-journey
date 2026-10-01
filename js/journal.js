window.Journal = (function() {
  const container = document.getElementById('section-journal');
  let editingId = null;

  const moodIcons = {
    'great': 'smile-plus',
    'good': 'smile',
    'okay': 'meh',
    'bad': 'frown',
    'awful': 'cloud-rain'
  };

  const moodColors = {
    'great': 'var(--mood-great)',
    'good': 'var(--mood-good)',
    'okay': 'var(--mood-okay)',
    'bad': 'var(--mood-bad)',
    'awful': 'var(--mood-awful)'
  };

  function init() {
    function withTransition(renderFn) {
      if (document.startViewTransition) {
        document.startViewTransition(renderFn);
      } else {
        renderFn();
      }
    }

    container.addEventListener('click', function(e) {
      if (e.target.closest('#new-entry-btn')) {
        editingId = null;
        withTransition(renderForm);
      }
      if (e.target.closest('#cancel-entry')) {
        withTransition(render);
      }
      if (e.target.closest('.mood-select-btn')) {
        container.querySelectorAll('.mood-select-btn').forEach(b => b.style.transform = 'scale(1)');
        container.querySelectorAll('.mood-select-btn').forEach(b => b.classList.remove('selected'));
        const btn = e.target.closest('.mood-select-btn');
        btn.classList.add('selected');
        btn.style.transform = 'scale(1.2)';
      }
      if (e.target.closest('#save-entry')) {
        const title = container.querySelector('#journal-title').value.trim();
        const date = container.querySelector('#journal-date').value;
        let content = container.querySelector('#journal-content').value.trim();
        const tagsInput = container.querySelector('#journal-tags').value.trim();
        const selectedMoodBtn = container.querySelector('.mood-select-btn.selected');
        
        if (!title || !content) return window.App.showToast('Title and content required', 'error');

        const mood = selectedMoodBtn ? selectedMoodBtn.dataset.mood : 'okay';
        const tags = tagsInput ? tagsInput.split(',').map(t => t.trim()).filter(t => t) : [];

        // Make async call to append plugin context
        (async () => {
          if (!editingId && window.Plugins) {
             const saveBtn = container.querySelector('#save-entry');
             const originalText = saveBtn.textContent;
             saveBtn.textContent = 'Saving...';
             saveBtn.disabled = true;
             content = await window.Plugins.appendContextToNote(content);
             saveBtn.textContent = originalText;
             saveBtn.disabled = false;
          }

          if (editingId) {
              window.Storage.updateItem('mj_journal', editingId, { title, date, content, mood, tags });
              window.App.showToast('Entry updated', 'success');
          } else {
              window.Storage.addItem('mj_journal', { title, date, content, mood, tags });
              window.App.showToast('Entry saved', 'success');
          }
          editingId = null;
          withTransition(render);
        })();
      }
      if (e.target.closest('.journal-entry-header')) {
        const entryCard = e.target.closest('.journal-entry');
        const contentPreview = entryCard.querySelector('.content-preview');
        const contentFull = entryCard.querySelector('.content-full');
        if (contentPreview.style.display !== 'none') {
          contentPreview.style.display = 'none';
          contentFull.style.display = 'block';
        } else {
          contentPreview.style.display = 'block';
          contentFull.style.display = 'none';
        }
      }
      if (e.target.closest('.edit-btn')) {
        e.stopPropagation();
        editingId = e.target.closest('.journal-entry').dataset.id;
        withTransition(renderForm);
      }
      if (e.target.closest('.delete-btn')) {
        e.stopPropagation();
        const id = e.target.closest('.journal-entry').dataset.id;
        window.App.confirmDelete(() => {
          window.Storage.deleteItem('mj_journal', id);
          withTransition(render);
        });
      }
    });
  }

  function renderForm() {
    let entry = editingId ? window.Storage.getItem('mj_journal', editingId) : { title: '', content: '', mood: 'okay', date: new Date().toISOString().split('T')[0], tags: [] };
    
    let html = `
      <div class="section-header">
        <h2 class="section-title">${editingId ? 'Edit Entry' : 'New Journal Entry'}</h2>
      </div>
      <div class="card" style="padding: 1.5rem; margin-bottom: 2rem;">
        <div style="display: grid; gap: 1rem;">
          <div style="display: flex; gap: 1rem;">
            <input type="text" id="journal-title" class="input" dir="auto" placeholder="Title" value="${entry.title}" style="flex: 2;">
            <input type="date" id="journal-date" class="input" value="${entry.date}" style="flex: 1;">
          </div>
          
          <div>
            <label style="display: block; margin-bottom: 0.5rem; color: var(--text-secondary);">How are you feeling?</label>
            <div style="display: flex; gap: 1rem;">
              ${Object.keys(moodIcons).map(m => `
                <button type="button" class="mood-select-btn ${entry.mood === m ? 'selected' : ''}" data-mood="${m}" style="background: none; border: none; cursor: pointer; transition: transform 0.2s; color: ${moodColors[m]}; ${entry.mood === m ? 'transform: scale(1.2);' : ''}">
                  <i data-lucide="${moodIcons[m]}" style="width: 32px; height: 32px;"></i>
                </button>
              `).join('')}
            </div>
          </div>

          <textarea id="journal-content" class="textarea" dir="auto" placeholder="Write your thoughts..." style="min-height: 200px;">${entry.content}</textarea>
          <input type="text" id="journal-tags" class="input" dir="auto" placeholder="Tags (comma separated)" value="${entry.tags.join(', ')}">

          <div style="display: flex; gap: 1rem; justify-content: flex-end; margin-top: 1rem;">
            <button id="cancel-entry" class="btn btn-secondary">Cancel</button>
            <button id="save-entry" class="btn btn-primary">Save Entry</button>
          </div>
        </div>
      </div>
    `;
    container.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
  }

  function render() {
    const entries = window.Storage.getData('mj_journal');
    
    entries.sort((a, b) => new Date(b.date) - new Date(a.date));

    let html = `
      <div class="section-header">
        <h2 class="section-title">Journal</h2>
        <button id="new-entry-btn" class="btn btn-primary">New Entry</button>
      </div>

      <div class="journal-list" style="display: flex; flex-direction: column; gap: 1rem;">
        ${entries.length === 0 ? '<p class="empty-state" style="text-align: center; padding: 2rem;">No journal entries yet.</p>' : entries.map(e => {
          const previewText = e.content.length > 150 ? e.content.substring(0, 150) + '...' : e.content;
          const dateObj = new Date(e.date);
          const dateStr = isNaN(dateObj) ? e.date : dateObj.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
          
          return `
          <div class="journal-entry card" data-id="${e.id}" style="padding: 1.5rem; overflow: hidden; view-transition-name: journal-${e.id};">
            <div class="journal-entry-header" style="display: flex; justify-content: space-between; align-items: flex-start; cursor: pointer;">
              <div style="flex: 1;">
                <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">${dateStr}</div>
                <h3 style="margin: 0 0 0.5rem 0; display: flex; align-items: center; gap: 0.5rem;" dir="auto">
                  <i data-lucide="${moodIcons[e.mood] || 'meh'}" style="color: ${moodColors[e.mood] || 'inherit'}; width: 24px; height: 24px; flex-shrink: 0;"></i>
                  ${e.title}
                </h3>
                <div style="display: flex; gap: 0.5rem; margin-bottom: 1rem; flex-wrap: wrap;">
                  ${e.tags.map(t => `<span class="tag" style="background: var(--bg-tertiary); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem;" dir="auto">#${t}</span>`).join('')}
                </div>
              </div>
              <div style="display: flex; gap: 0.5rem; margin-left: 1rem;">
                <button class="btn-icon edit-btn" title="Edit entry" style="background:none;border:none;cursor:pointer;"><i data-lucide="edit-2"></i></button>
                <button class="btn-icon delete-btn" title="Delete entry" style="background:none;border:none;cursor:pointer;"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
            
            <div class="content-preview" dir="auto" style="color: var(--text-secondary); white-space: pre-wrap;">${previewText}</div>
            <div class="content-full" dir="auto" style="display: none; white-space: pre-wrap; margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--border);">${e.content}</div>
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

