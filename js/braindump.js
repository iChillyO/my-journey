window.BrainDump = (function() {
  const container = document.getElementById('section-braindump');
  let currentFilter = 'all'; // all, pinned, archived
  let selectedColor = '#FFF9C4';
  let isFormVisible = false;

  const colors = ['#FFF9C4', '#B3E5FC', '#C8E6C9', '#F8BBD0', '#E1BEE7', '#FFE0B2'];

  function init() {
    function update(actionFn) {
      if (actionFn) actionFn();
      if (document.startViewTransition) {
        document.startViewTransition(() => render());
      } else {
        render();
      }
    }

    container.addEventListener('click', function(e) {
      if (e.target.closest('#toggle-form-btn')) {
        update(() => { isFormVisible = !isFormVisible; });
        return;
      }
      if (e.target.closest('.color-circle')) {
        const circle = e.target.closest('.color-circle');
        selectedColor = circle.dataset.color;
        const titleInput = container.querySelector('#thought-title');
        const textInput = container.querySelector('#thought-input');
        const currentTitle = titleInput ? titleInput.value : '';
        const currentText = textInput ? textInput.value : '';
        
        const doRender = () => {
          render();
          if (isFormVisible) {
            container.querySelector('#thought-title').value = currentTitle;
            container.querySelector('#thought-input').value = currentText;
          }
        };

        if (document.startViewTransition) document.startViewTransition(doRender);
        else doRender();
        return;
      }
      if (e.target.closest('#save-thought')) {
        const title = container.querySelector('#thought-title').value.trim();
        const text = container.querySelector('#thought-input').value.trim();
        if (text) {
          update(() => {
            window.Storage.addItem('mj_braindump', {
              title: title || '', text, color: selectedColor, pinned: false, archived: false, tags: []
            });
            isFormVisible = false;
            selectedColor = '#FFF9C4';
          });
          window.App.showToast('Thought saved!', 'success');
        }
      }
      if (e.target.closest('.filter-btn')) {
        update(() => {
          currentFilter = e.target.closest('.filter-btn').dataset.filter;
        });
      }
      if (e.target.closest('.pin-btn')) {
        e.stopPropagation();
        update(() => {
          const id = e.target.closest('.braindump-card').dataset.id;
          const item = window.Storage.getItem('mj_braindump', id);
          window.Storage.updateItem('mj_braindump', id, { pinned: !item.pinned });
        });
        return;
      }
      if (e.target.closest('.archive-btn')) {
        e.stopPropagation();
        update(() => {
          const id = e.target.closest('.braindump-card').dataset.id;
          const item = window.Storage.getItem('mj_braindump', id);
          window.Storage.updateItem('mj_braindump', id, { archived: !item.archived });
        });
        return;
      }
      if (e.target.closest('.delete-btn')) {
        e.stopPropagation();
        const id = e.target.closest('.braindump-card').dataset.id;
        window.App.confirmDelete(() => {
          update(() => {
            window.Storage.deleteItem('mj_braindump', id);
          });
        });
        return;
      }
      if (e.target.closest('.braindump-card')) {
        const card = e.target.closest('.braindump-card');
        const id = card.dataset.id;
        const item = window.Storage.getItem('mj_braindump', id);
        
        const modal = document.getElementById('modal-view-braindump');
        modal.dataset.id = id;
        modal.querySelector('#view-braindump-title').value = item.title || '';
        modal.querySelector('#view-braindump-text').value = item.text;
        document.getElementById('view-braindump-date').textContent = new Date(item.createdAt).toLocaleDateString();
        
        const modalContent = modal.querySelector('.modal-content');
        modalContent.style.backgroundColor = item.color;
        modalContent.style.color = '#1a1a1a';
        
        window.App.openModal('modal-view-braindump');
      }
    });
  }

  function render() {
    const allThoughts = window.Storage.getData('mj_braindump');
    let filtered = allThoughts;

    if (currentFilter === 'all') filtered = allThoughts.filter(t => !t.archived);
    if (currentFilter === 'pinned') filtered = allThoughts.filter(t => t.pinned && !t.archived);
    if (currentFilter === 'archived') filtered = allThoughts.filter(t => t.archived);

    filtered.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    let html = `
      <div class="section-header" style="align-items: flex-start;">
        <div>
          <h2 class="section-title">Brain Dump</h2>
          <p style="color: var(--text-secondary); margin-top: 0.5rem; max-width: 600px; font-size: 0.95rem;">Unload your spontaneous ideas, chaotic thoughts, and loose reminders here.</p>
        </div>
        <button id="toggle-form-btn" class="btn btn-primary" style="flex-shrink: 0;">
          ${isFormVisible ? '<i data-lucide="x"></i> Close' : '<i data-lucide="plus"></i> Add Thought'}
        </button>
      </div>

      ${isFormVisible ? `
      <div class="card" style="padding: 1.5rem; margin-bottom: 2rem; animation: fadeIn var(--transition-fast);">
        <input type="text" id="thought-title" class="input" dir="auto" placeholder="Title (optional)" style="margin-bottom: 1rem;">
        <textarea id="thought-input" class="textarea" dir="auto" placeholder="What's on your mind?" style="width: 100%; height: 100px; margin-bottom: 1rem;"></textarea>
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div style="display: flex; gap: 0.5rem;">
            ${colors.map(c => `
              <div class="color-circle ${c === selectedColor ? 'selected' : ''}" data-color="${c}" style="width: 24px; height: 24px; border-radius: 50%; background-color: ${c}; cursor: pointer; border: ${c === selectedColor ? '2px solid var(--text-primary)' : '1px solid var(--border)'};"></div>
            `).join('')}
          </div>
          <button id="save-thought" class="btn btn-primary">Save Thought</button>
        </div>
      </div>
      ` : ''}

      <div class="filter-bar" style="margin-bottom: 1.5rem; display: flex; gap: 1rem;">
        <button class="btn filter-btn ${currentFilter === 'all' ? 'btn-primary' : 'btn-secondary'}" data-filter="all">All</button>
        <button class="btn filter-btn ${currentFilter === 'pinned' ? 'btn-primary' : 'btn-secondary'}" data-filter="pinned">Pinned</button>
        <button class="btn filter-btn ${currentFilter === 'archived' ? 'btn-primary' : 'btn-secondary'}" data-filter="archived">Archived</button>
      </div>

      <div class="braindump-grid">
        ${filtered.length === 0 ? '<p class="empty-state" style="grid-column: 1 / -1; text-align: center;">No thoughts found.</p>' : filtered.map(t => {
          return `
          <div class="braindump-card card" data-id="${t.id}" style="background-color: ${t.color}; cursor: pointer; position: relative; view-transition-name: braindump-${t.id};">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.5rem;">
              <div>
                ${t.pinned ? `<div style="display: inline-flex; align-items: center; gap: 4px; background: rgba(0,0,0,0.08); padding: 4px 8px; border-radius: 12px; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); margin-bottom: 0.5rem;"><i data-lucide="pin" style="width: 12px; height: 12px; fill: currentColor;"></i> Pinned</div>` : ''}
              </div>
              <div style="display: flex; gap: 0.5rem;">
                <button class="btn-icon pin-btn" title="${t.pinned ? 'Unpin' : 'Pin'}" style="${t.pinned ? 'background: var(--text-primary); color: var(--bg-primary);' : ''}"><i data-lucide="pin" style="${t.pinned ? 'fill: currentColor;' : ''}"></i></button>
                <button class="btn-icon archive-btn" title="Archive note"><i data-lucide="archive" style="color: ${t.archived ? 'var(--accent-primary)' : 'inherit'}"></i></button>
                <button class="btn-icon delete-btn" title="Delete note"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
            ${t.title ? `<h3 style="margin-top: 0; margin-bottom: 0.5rem; font-size: 1.2rem;" dir="auto">${t.title}</h3>` : ''}
            <div class="braindump-content" style="white-space: pre-wrap; margin-bottom: 1rem;" dir="auto">${t.text}</div>
            <div style="opacity: 0.6; font-size: 0.8rem;">${new Date(t.createdAt).toLocaleDateString()}</div>
          </div>
        `}).join('')}
      </div>
    `;

    container.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
  }

  return { init, render };
})();
