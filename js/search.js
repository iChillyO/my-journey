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

  function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag])
    );
  }

  function highlightSnippet(text, query) {
    if (!text) return '';
    
    // Create snippet first using raw text
    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const idx = lowerText.indexOf(lowerQuery);
    
    let snippet = text;
    if (idx > -1) {
       const start = Math.max(0, idx - 50);
       const end = Math.min(text.length, idx + query.length + 120);
       snippet = (start > 0 ? '... ' : '') + text.substring(start, end) + (end < text.length ? ' ...' : '');
    } else {
       snippet = text.length > 150 ? text.substring(0, 150) + '...' : text;
    }
    
    if (!query) return escapeHTML(snippet);

    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')})`, 'gi');
    const parts = snippet.split(regex);
    
    return parts.map((part, i) => {
      if (i % 2 === 1) {
        return `<mark style="background: var(--accent-primary); color: white; padding: 0 4px; border-radius: 4px; font-weight: 500;">${escapeHTML(part)}</mark>`;
      } else {
        return escapeHTML(part);
      }
    }).join('');
  }

  function highlightTitle(titleRaw, query) {
     if (!titleRaw) return '';
     if (!query) return escapeHTML(titleRaw);
     const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')})`, 'gi');
     const parts = titleRaw.split(regex);
     return parts.map((part, i) => {
       if (i % 2 === 1) {
         return `<mark style="background: var(--accent-primary); color: white; padding: 0 4px; border-radius: 4px; font-weight: 500;">${escapeHTML(part)}</mark>`;
       } else {
         return escapeHTML(part);
       }
     }).join('');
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
      searchResults.innerHTML = '<div class="empty-state" style="text-align: center; padding: 2rem;">No results found.</div>';
      return;
    }

    let html = '';
    results.forEach(group => {
      html += `<div class="search-result-group" style="margin-bottom: 2rem;">
                 <h4 style="margin: 0 0 1rem 0; color: var(--text-secondary); border-bottom: 1px solid var(--border); padding-bottom: 0.5rem; letter-spacing: 0.05em;">${group.type.toUpperCase()}</h4>
                 <div style="display: flex; flex-direction: column; gap: 0.75rem;">`;
                 
      group.items.forEach(item => {
        let titleRaw = '';
        let bodyRaw = '';
        
        if (group.type === 'braindump') {
           titleRaw = item.title || 'Thought';
           bodyRaw = item.text;
        } else if (group.type === 'goal' || group.type === 'task') {
           titleRaw = item.title;
           bodyRaw = item.description;
        } else if (group.type === 'event') {
           titleRaw = item.title;
           bodyRaw = item.notes;
        } else if (group.type === 'journal') {
           titleRaw = item.title;
           bodyRaw = item.content;
        }

        const highlightedTitle = highlightTitle(titleRaw, query);
        const highlightedBody = bodyRaw ? highlightSnippet(bodyRaw, query) : '';

        html += `<div class="search-result-item card" data-type="${group.type}" data-id="${item.id}" style="padding: 1.25rem; cursor: pointer; transition: transform 0.2s, box-shadow 0.2s; border-left: 4px solid var(--accent-primary);">
                   <div style="font-weight: 600; font-size: 1.1rem; color: var(--text-primary); margin-bottom: ${highlightedBody ? '0.5rem' : '0'};">${highlightedTitle}</div>
                   ${highlightedBody ? `<div style="font-size: 0.95rem; color: var(--text-secondary); line-height: 1.5; word-wrap: break-word;">${highlightedBody}</div>` : ''}
                 </div>`;
      });
      html += `  </div>
               </div>`;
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
