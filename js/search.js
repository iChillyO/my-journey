window.Search = (function() {
  let debounceTimeout;

  function init() {
    const searchBtn = document.getElementById('search-btn');
    const searchClose = document.getElementById('search-close');
    const searchOverlay = document.getElementById('search-overlay');
    const searchInput = document.getElementById('search-input');

    if (searchBtn) searchBtn.addEventListener('click', open);
    if (searchClose) searchClose.addEventListener('click', close);
    
    if (searchOverlay) {
      searchOverlay.addEventListener('click', (e) => {
        if (e.target === searchOverlay) close();
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        open();
      }
    });

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimeout);
        debounceTimeout = setTimeout(() => {
          performSearch(e.target.value);
        }, 300);
      });
    }
  }

  function open() {
    const searchOverlay = document.getElementById('search-overlay');
    const searchInput = document.getElementById('search-input');
    const searchResults = document.getElementById('search-results');
    
    if (searchOverlay) searchOverlay.classList.add('active');
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }
    if (searchResults) searchResults.innerHTML = '';
  }

  function close() {
    const searchOverlay = document.getElementById('search-overlay');
    if (searchOverlay) searchOverlay.classList.remove('active');
  }

  function search(query) {
    if (!query.trim()) return [];
    
    const lowerQuery = query.toLowerCase();
    const allData = window.Storage.getAllItems();
    const results = [];

    // BrainDump
    const braindumpMatches = allData.braindump.filter(item => 
      (item.text && item.text.toLowerCase().includes(lowerQuery)) || 
      (item.tags && item.tags.some(tag => tag.toLowerCase().includes(lowerQuery)))
    );
    if (braindumpMatches.length > 0) results.push({ type: 'braindump', items: braindumpMatches });

    // Goals
    const goalMatches = allData.goals.filter(item => 
      (item.title && item.title.toLowerCase().includes(lowerQuery)) || 
      (item.description && item.description.toLowerCase().includes(lowerQuery))
    );
    if (goalMatches.length > 0) results.push({ type: 'goal', items: goalMatches });

    // Tasks
    const taskMatches = allData.tasks.filter(item => 
      (item.title && item.title.toLowerCase().includes(lowerQuery)) || 
      (item.description && item.description.toLowerCase().includes(lowerQuery))
    );
    if (taskMatches.length > 0) results.push({ type: 'task', items: taskMatches });

    // Events
    const eventMatches = allData.events.filter(item => 
      (item.title && item.title.toLowerCase().includes(lowerQuery)) ||
      (item.notes && item.notes.toLowerCase().includes(lowerQuery))
    );
    if (eventMatches.length > 0) results.push({ type: 'event', items: eventMatches });

    // Journal
    const journalMatches = allData.journal.filter(item => 
      (item.title && item.title.toLowerCase().includes(lowerQuery)) || 
      (item.content && item.content.toLowerCase().includes(lowerQuery))
    );
    if (journalMatches.length > 0) results.push({ type: 'journal', items: journalMatches });

    return results;
  }

  function performSearch(query) {
    const searchResults = document.getElementById('search-results');
    if (!searchResults) return;

    if (!query.trim()) {
      searchResults.innerHTML = '';
      return;
    }

    const results = search(query);
    
    if (results.length === 0) {
      searchResults.innerHTML = '<div class="empty-state">No results found.</div>';
      return;
    }

    let html = '';
    results.forEach(group => {
      html += `<div class="search-result-group">
                 <h4>${group.type.toUpperCase()}</h4>`;
      group.items.forEach(item => {
        const title = item.title || item.text || 'Untitled';
        html += `<div class="search-result-item" data-type="${group.type}" data-id="${item.id}">
                   ${title}
                 </div>`;
      });
      html += `</div>`;
    });

    searchResults.innerHTML = html;

    // Add click listeners to results
    const items = searchResults.querySelectorAll('.search-result-item');
    items.forEach(item => {
      item.addEventListener('click', () => {
        close();
        const type = item.getAttribute('data-type');
        let section = type;
        if (type === 'goal') section = 'goals';
        if (type === 'task') section = 'tasks';
        if (type === 'event') section = 'calendar';
        window.App.navigate(section);
      });
    });
  }

  return {
    init,
    open,
    close,
    search
  };
})();
