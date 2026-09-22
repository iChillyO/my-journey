window.BrainDump = (function() {
  const container = document.getElementById('section-braindump');
  let currentFilter = 'all'; // all, pinned, archived
  let selectedColor = '#FFF9C4';
  let editingId = null;

  const colors = ['#FFF9C4', '#B3E5FC', '#C8E6C9', '#F8BBD0', '#E1BEE7', '#FFE0B2'];

  function init() {
    container.addEventListener('click', function(e) {
      if (e.target.closest('.color-circle')) {
        const circle = e.target.closest('.color-circle');
        selectedColor = circle.dataset.color;
        // Keep input values when re-rendering for color change
        const currentTitle = container.querySelector('#thought-title').value;
        const currentText = container.querySelector('#thought-input').value;
        render();
        container.querySelector('#thought-title').value = currentTitle;
        container.querySelector('#thought-input').value = currentText;
      }
      if (e.target.closest('.toggle-more-btn')) {
        const btn = e.target.closest('.toggle-more-btn');
        const id = btn.closest('.braindump-card').dataset.id;
        const item = window.Storage.getItem('mj_braindump', id);
        
        document.getElementById('view-braindump-title').textContent = item.title || 'Thought';
        document.getElementById('view-braindump-text').textContent = item.text;
        document.getElementById('view-braindump-date').textContent = new Date(item.createdAt).toLocaleDateString();
        
        const modalContent = document.getElementById('modal-view-braindump').querySelector('.modal-content');
        modalContent.style.backgroundColor = item.color;
        modalContent.style.color = '#1a1a1a'; // Force dark text
        
        window.App.openModal('modal-view-braindump');
      }
      if (e.target.closest('#cancel-edit')) {
        editingId = null;
        selectedColor = '#FFF9C4';
        render();
      }
      if (e.target.closest('#save-thought')) {
        const title = container.querySelector('#thought-title').value.trim();
        const text = container.querySelector('#thought-input').value.trim();
        if (text) {
          if (editingId) {
            window.Storage.updateItem('mj_braindump', editingId, {
              title: title || '', text, color: selectedColor
            });
            window.App.showToast('Thought updated!', 'success');
            editingId = null;
            selectedColor = '#FFF9C4';
          } else {
            window.Storage.addItem('mj_braindump', {
              title: title || '', text, color: selectedColor, pinned: false, archived: false, tags: []
            });
            window.App.showToast('Thought saved!', 'success');
          }
          render();
        }
      }
      if (e.target.closest('.filter-btn')) {
        currentFilter = e.target.closest('.filter-btn').dataset.filter;
        render();
      }
      if (e.target.closest('.edit-btn')) {
        const id = e.target.closest('.braindump-card').dataset.id;
        const item = window.Storage.getItem('mj_braindump', id);
        editingId = id;
        selectedColor = item.color;
        render();
        container.querySelector('#thought-input').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      if (e.target.closest('.pin-btn')) {
        const id = e.target.closest('.braindump-card').dataset.id;
        const item = window.Storage.getItem('mj_braindump', id);
        window.Storage.updateItem('mj_braindump', id, { pinned: !item.pinned });
        render();
      }
      if (e.target.closest('.archive-btn')) {
        const id = e.target.closest('.braindump-card').dataset.id;
        const item = window.Storage.getItem('mj_braindump', id);
        window.Storage.updateItem('mj_braindump', id, { archived: !item.archived });
        render();
      }
      if (e.target.closest('.delete-btn')) {
        const id = e.target.closest('.braindump-card').dataset.id;
        window.App.confirmDelete(() => {
          window.Storage.deleteItem('mj_braindump', id);
          if (editingId === id) { editingId = null; selectedColor = '#FFF9C4'; }
          render();
        });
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

    const editingItem = editingId ? window.Storage.getItem('mj_braindump', editingId) : null;

    let html = `
      <div class="section-header">
        <h2 class="section-title">Brain Dump</h2>
      </div>

      <div class="card" style="padding: 1.5rem; margin-bottom: 2rem;">
        <input type="text" id="thought-title" class="input" placeholder="Title (optional)" style="margin-bottom: 1rem;" value="${editingItem ? editingItem.title : ''}">
        <textarea id="thought-input" class="textarea" placeholder="What's on your mind?" style="width: 100%; height: 100px; margin-bottom: 1rem;">${editingItem ? editingItem.text : ''}</textarea>
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div style="display: flex; gap: 0.5rem;">
            ${colors.map(c => `
              <div class="color-circle ${c === selectedColor ? 'selected' : ''}" data-color="${c}" style="width: 24px; height: 24px; border-radius: 50%; background-color: ${c}; cursor: pointer; border: ${c === selectedColor ? '2px solid var(--text-primary)' : '1px solid var(--border)'};"></div>
            `).join('')}
          </div>
          <div style="display: flex; gap: 0.5rem;">
            ${editingId ? '<button id="cancel-edit" class="btn btn-secondary">Cancel</button>' : ''}
            <button id="save-thought" class="btn btn-primary">${editingId ? 'Update Thought' : 'Save Thought'}</button>
          </div>
        </div>
      </div>

      <div class="filter-bar" style="margin-bottom: 1.5rem; display: flex; gap: 1rem;">
        <button class="btn filter-btn ${currentFilter === 'all' ? 'btn-primary' : 'btn-secondary'}" data-filter="all">All</button>
        <button class="btn filter-btn ${currentFilter === 'pinned' ? 'btn-primary' : 'btn-secondary'}" data-filter="pinned">Pinned</button>
        <button class="btn filter-btn ${currentFilter === 'archived' ? 'btn-primary' : 'btn-secondary'}" data-filter="archived">Archived</button>
      </div>

      <div class="braindump-grid">
        ${filtered.length === 0 ? '<p class="empty-state" style="grid-column: 1 / -1; text-align: center;">No thoughts found.</p>' : filtered.map(t => {
          const isLong = t.text.length > 300 || (t.text.match(/\n/g) || []).length > 5;
          return `
          <div class="braindump-card card" data-id="${t.id}" style="background-color: ${t.color};">
            <div style="display: flex; justify-content: flex-end; gap: 0.5rem; margin-bottom: 0.5rem;">
              <button class="btn-icon edit-btn" title="Edit note"><i data-lucide="edit-2"></i></button>
              <button class="btn-icon pin-btn" title="Pin note"><i data-lucide="pin" style="color: ${t.pinned ? 'var(--accent-primary)' : 'inherit'}"></i></button>
              <button class="btn-icon archive-btn" title="Archive note"><i data-lucide="archive" style="color: ${t.archived ? 'var(--accent-primary)' : 'inherit'}"></i></button>
              <button class="btn-icon delete-btn" title="Delete note"><i data-lucide="trash-2"></i></button>
            </div>
            ${t.title ? `<h3 style="margin-top: 0; margin-bottom: 0.5rem; font-size: 1.2rem;">${t.title}</h3>` : ''}
            <div class="braindump-content" style="white-space: pre-wrap; margin-bottom: 1rem;">${t.text}</div>
            ${isLong ? `<button class="btn btn-sm btn-secondary toggle-more-btn" style="background: rgba(0,0,0,0.05); border: none; color: inherit; margin-bottom: 1rem; width: 100%;">Show more</button>` : ''}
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
