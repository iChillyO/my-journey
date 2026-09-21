window.BrainDump = (function() {
  const container = document.getElementById('section-braindump');
  let currentFilter = 'all'; // all, pinned, archived
  let selectedColor = '#FFF9C4';

  const colors = ['#FFF9C4', '#B3E5FC', '#C8E6C9', '#F8BBD0', '#E1BEE7', '#FFE0B2'];

  function init() {
    container.addEventListener('click', function(e) {
      if (e.target.closest('.color-circle')) {
        const circle = e.target.closest('.color-circle');
        selectedColor = circle.dataset.color;
        render(); // re-render to update selected circle
      }
      if (e.target.closest('#save-thought')) {
        const text = container.querySelector('#thought-input').value.trim();
        if (text) {
          window.Storage.addItem('mj_braindump', {
            text, color: selectedColor, pinned: false, archived: false, tags: []
          });
          window.App.showToast('Thought saved!', 'success');
          render();
        }
      }
      if (e.target.closest('.filter-btn')) {
        currentFilter = e.target.closest('.filter-btn').dataset.filter;
        render();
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

    let html = `
      <div class="section-header">
        <h2 class="section-title">Brain Dump</h2>
      </div>

      <div class="card" style="padding: 1rem; margin-bottom: 2rem;">
        <textarea id="thought-input" class="textarea" placeholder="What's on your mind?" style="width: 100%; height: 80px; margin-bottom: 1rem;"></textarea>
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div style="display: flex; gap: 0.5rem;">
            ${colors.map(c => `
              <div class="color-circle ${c === selectedColor ? 'selected' : ''}" data-color="${c}" style="width: 24px; height: 24px; border-radius: 50%; background-color: ${c}; cursor: pointer; border: ${c === selectedColor ? '2px solid var(--text-primary)' : '1px solid var(--border)'};"></div>
            `).join('')}
          </div>
          <button id="save-thought" class="btn btn-primary">Save Thought</button>
        </div>
      </div>

      <div class="filter-bar" style="margin-bottom: 1rem; display: flex; gap: 1rem;">
        <button class="btn filter-btn ${currentFilter === 'all' ? 'btn-primary' : 'btn-secondary'}" data-filter="all">All</button>
        <button class="btn filter-btn ${currentFilter === 'pinned' ? 'btn-primary' : 'btn-secondary'}" data-filter="pinned">Pinned</button>
        <button class="btn filter-btn ${currentFilter === 'archived' ? 'btn-primary' : 'btn-secondary'}" data-filter="archived">Archived</button>
      </div>

      <div class="braindump-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem;">
        ${filtered.length === 0 ? '<p class="empty-state" style="grid-column: 1 / -1; text-align: center;">No thoughts found.</p>' : filtered.map(t => `
          <div class="braindump-card card" data-id="${t.id}" style="background-color: ${t.color}; padding: 1rem; border-radius: var(--radius-md); position: relative; color: #2D2B28;">
            <div style="display: flex; justify-content: flex-end; gap: 0.5rem; margin-bottom: 0.5rem;">
              <button class="btn-icon pin-btn" style="background: none; border: none; cursor: pointer;"><i data-lucide="pin" style="color: ${t.pinned ? 'var(--accent-primary)' : 'inherit'}"></i></button>
              <button class="btn-icon archive-btn" style="background: none; border: none; cursor: pointer;"><i data-lucide="archive" style="color: ${t.archived ? 'var(--accent-primary)' : 'inherit'}"></i></button>
              <button class="btn-icon delete-btn" style="background: none; border: none; cursor: pointer;"><i data-lucide="trash-2"></i></button>
            </div>
            <p style="white-space: pre-wrap; margin: 0 0 1rem 0;">${t.text}</p>
            <small style="opacity: 0.6;">${new Date(t.createdAt).toLocaleDateString()}</small>
          </div>
        `).join('')}
      </div>
    `;

    container.innerHTML = html;
    // Retain textarea text if rerendering due to color change
    if (window.lucide) window.lucide.createIcons();
  }

  return { init, render };
})();
