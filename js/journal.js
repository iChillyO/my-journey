window.Journal = (function() {
  const container = document.getElementById('section-journal');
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
    if (!container) return;

    function withTransition(renderFn) {
      if (document.startViewTransition) {
        document.startViewTransition(renderFn);
      } else {
        renderFn();
      }
    }

    function toggleJournalEntry(entryCard) {
      if (!entryCard) return;
      const contentPreview = entryCard.querySelector('.content-preview');
      const contentFull = entryCard.querySelector('.content-full');
      if (!contentPreview || !contentFull) return;
      if (contentPreview.style.display !== 'none') {
        contentPreview.style.display = 'none';
        contentFull.style.display = 'block';
        if (typeof entryCard.setAttribute === 'function') {
          entryCard.setAttribute('aria-expanded', 'true');
        }

        // Load related notes
        const relatedContainer = entryCard.querySelector('.journal-related-container');
        if (relatedContainer && relatedContainer.dataset.loaded !== 'true' && window.AINotes) {
          relatedContainer.innerHTML = '<span style="font-size: 0.85rem; opacity: 0.7;">Searching vault...</span>';
          const id = entryCard.dataset.id;
          const entry = window.MJStorage.getItem('mj_journal', id);
          window.AINotes.findRelated(entry.content, id, 3).then(related => {
            relatedContainer.dataset.loaded = 'true';
            if (related.length > 0) {
              relatedContainer.innerHTML = `
                <h4 style="margin: 0 0 0.5rem 0; font-size: 0.9rem; opacity: 0.8; display: flex; align-items: center; gap: 0.5rem;"><i data-lucide="link" style="width: 14px; height: 14px;"></i> Related Notes</h4>
                <div style="display: flex; flex-direction: column; gap: 0.5rem;">
                  ${related.map(r => `
                    <div style="background: rgba(255,255,255,0.5); padding: 0.5rem; border-radius: var(--radius-sm); font-size: 0.85rem; border: 1px solid rgba(0,0,0,0.05);">
                      <strong style="display:block; margin-bottom: 2px;">${window.escapeHTML(r.rawItem?.title || 'Thought')} <span style="opacity: 0.5; font-size: 0.7rem; font-weight: normal;">(Match: ${Math.round(r.score * 100)}%)</span></strong>
                      <span style="opacity: 0.8; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${window.escapeHTML(r.rawItem?.content || r.rawItem?.text || r.text)}</span>
                    </div>
                  `).join('')}
                </div>`;
              if (window.lucide) window.lucide.createIcons();
            } else {
              relatedContainer.style.display = 'none';
            }
          });
        }
      } else {
        contentPreview.style.display = 'block';
        contentFull.style.display = 'none';
        if (typeof entryCard.setAttribute === 'function') {
          entryCard.setAttribute('aria-expanded', 'false');
        }
      }
    }

    container.addEventListener('click', function(e) {
      if (e.target.closest('#export-journal-csv-btn')) {
        if (window.Backup) window.Backup.exportJournalCSV();
      }
      if (e.target.closest('.export-journal-md-btn')) {
        e.stopPropagation();
        const entryCard = e.target.closest('.journal-entry');
        if (entryCard && entryCard.dataset.id && window.Backup) {
          window.Backup.exportSingleJournalMarkdown(entryCard.dataset.id);
        }
      }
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
        
        if (!title || !content) return window.App.showToast(t('journal.title_and_content_required'), 'error');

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

          let savedId = editingId;
          if (editingId) {
              window.MJStorage.updateItem('mj_journal', editingId, { title, date, content, mood, tags });
              window.App.showToast(t('journal.entry_updated'), 'success');
          } else {
              const newItem = window.MJStorage.addItem('mj_journal', { title, date, content, mood, tags });
              savedId = newItem.id;
              window.App.showToast(t('journal.entry_saved'), 'success');
          }
          editingId = null;
          withTransition(render);

          // Auto-tagging in background if no tags provided and autoMetadata enabled
          const aiSettings = window.AIProvider ? window.AIProvider.getSettings() : null;
          if (tags.length === 0 && window.AINotes && savedId && aiSettings && aiSettings.autoMetadata === true) {
             window.AINotes.autoTag(content).then(newTags => {
               if (newTags && newTags.length > 0) {
                 if (window.AINotes && typeof window.AINotes.previewMetadata === 'function') {
                   window.AINotes.previewMetadata({
                     collection: 'mj_journal',
                     id: savedId,
                     tags: newTags,
                     onApply: () => {
                       if (document.getElementById('section-journal')?.classList.contains('active')) {
                         render();
                       }
                     }
                   });
                 }
               }
             }).catch(err => console.warn('Auto-tagging failed for journal', err));
          }
        })();
      }
      if (e.target.closest('.journal-summarize-btn')) {
        const btn = e.target.closest('.journal-summarize-btn');
        const entryCard = btn.closest('.journal-entry');
        const id = entryCard.dataset.id;
        const entry = window.MJStorage.getItem('mj_journal', id);
        if (entry && window.AINotes) {
          btn.disabled = true;
          btn.innerHTML = '<i data-lucide="loader" class="spin"></i> Summarizing...';
          window.AINotes.summarize(entry.content).then(summary => {
            const summaryContainer = entryCard.querySelector('.journal-summary-container');
            summaryContainer.innerHTML = `<div style="background: rgba(255,255,255,0.5); padding: 1rem; border-radius: var(--radius-md); border-left: 4px solid var(--accent-primary); margin-bottom: 1rem;"><strong>AI Summary:</strong><br>${window.escapeHTML(summary)}</div>`;
            summaryContainer.style.display = 'block';
            btn.style.display = 'none';
          }).catch(err => {
            window.App.showToast('Summary failed: ' + err.message, 'error');
            btn.disabled = false;
            btn.innerHTML = '<i data-lucide="sparkles"></i> Summarize';
            if (window.lucide) window.lucide.createIcons();
          });
        }
      }
      
      if (e.target.closest('.journal-entry-header') && !e.target.closest('button, a, input')) {
        toggleJournalEntry(e.target.closest('.journal-entry'));
      }
      if (e.target.closest('.share-journal-btn')) {
        e.stopPropagation();
        const id = e.target.closest('.journal-entry').dataset.id;
        const entry = window.MJStorage.getItem('mj_journal', id);
        if (entry && window.Share) {
          const dateObj = new Date(entry.date);
          const dateStr = isNaN(dateObj) ? entry.date : dateObj.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
          window.Share.openCardModal({
            title: entry.title,
            text: entry.content,
            date: dateStr,
            mood: entry.mood
          });
        }
        return;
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
          window.MJStorage.deleteItem('mj_journal', id);
          withTransition(render);
        });
      }
    });

    container.addEventListener('keydown', function(e) {
      if ((e.key === 'Enter' || e.key === ' ') &&
          e.target &&
          e.target.classList &&
          e.target.classList.contains('journal-entry') &&
          typeof e.target.closest === 'function' &&
          !e.target.closest('button, a, input')) {
        if (e.preventDefault) e.preventDefault();
        toggleJournalEntry(e.target);
      }
    });
  }

  function renderForm() {
    let entry = editingId ? window.MJStorage.getItem('mj_journal', editingId) : { title: '', content: '', mood: 'okay', date: getLocalDateStr(), tags: [] };
    
    const safeTitle = window.escapeHTML(entry.title || '');
    const safeDate = window.escapeHTML(entry.date || '');
    const safeContent = window.escapeHTML(entry.content || '');
    const safeTags = window.escapeHTML((entry.tags || []).join(', '));

    let html = `
      <div class="section-header">
        <h2 class="section-title">${editingId ? t('journal.edit_entry') : t('journal.new_entry')}</h2>
      </div>
      <div class="card" style="padding: 1.5rem; margin-bottom: 2rem;">
        <div style="display: grid; gap: 1rem;">
          <div class="journal-form-row">
            <input type="text" id="journal-title" class="input" dir="auto" placeholder="${t('journal.entry_title_placeholder')}" aria-label="Journal entry title" value="${safeTitle}">
            <input type="date" id="journal-date" class="input" aria-label="Journal entry date" value="${safeDate}">
          </div>
          
          <div>
            <label style="display: block; margin-bottom: 0.5rem; color: var(--text-secondary);">${t('journal.feeling_label')}</label>
            <div style="display: flex; gap: 0.75rem; flex-wrap: wrap;" role="radiogroup" aria-label="How are you feeling?">
              ${Object.keys(moodIcons).map(m => `
                <button type="button" class="mood-select-btn ${entry.mood === m ? 'selected' : ''}" data-mood="${window.escapeHTML(m)}" role="radio" aria-checked="${entry.mood === m}" aria-label="Mood: ${window.escapeHTML(m)}" style="background: none; border: none; cursor: pointer; transition: transform 0.2s; color: ${moodColors[m] || 'inherit'}; ${entry.mood === m ? 'transform: scale(1.2);' : ''}">
                  <i data-lucide="${moodIcons[m]}" style="width: 32px; height: 32px;"></i>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="ai-assistant-toolbar" id="journal-ai-toolbar" style="margin-top: 0.5rem;">
            <span class="ai-toolbar-label"><i data-lucide="sparkles"></i> AI Assistant:</span>
            <button type="button" class="ai-toolbar-btn" data-ai-action="grammar" data-target="journal" title="Correct grammar and spelling while strictly preserving your voice">
              <i data-lucide="check-check"></i> Fix Grammar
            </button>
            <button type="button" class="ai-toolbar-btn" data-ai-action="refine" data-target="journal" title="Refine into articulate prose while strictly preserving your voice">
              <i data-lucide="sparkles"></i> Refine Voice
            </button>
            <button type="button" class="ai-toolbar-btn" data-ai-action="summarize" data-target="journal" title="Summarize into core idea and key takeaways">
              <i data-lucide="file-text"></i> Summarize
            </button>
            <button type="button" class="ai-toolbar-btn" data-ai-action="tasks" data-target="journal" title="Extract actionable to-dos into your task manager">
              <i data-lucide="list-todo"></i> Extract Tasks
            </button>
          </div>

          <textarea id="journal-content" class="textarea" dir="auto" placeholder="${t('journal.content_placeholder')}" aria-label="Journal entry thoughts" style="min-height: 200px;">${safeContent}</textarea>
          <input type="text" id="journal-tags" class="input" dir="auto" placeholder="${t('journal.tags_placeholder')}" aria-label="Journal tags, comma separated" value="${safeTags}">

          <div style="display: flex; gap: 1rem; justify-content: flex-end; margin-top: 1rem;">
            <button id="cancel-entry" class="btn btn-secondary">${t('common.cancel')}</button>
            <button id="save-entry" class="btn btn-primary">${t('journal.save_entry')}</button>
          </div>
        </div>
      </div>
    `;
    container.innerHTML = html;

    // Defense-in-depth: assign DOM properties directly to ensure values are exact
    const titleInput = container.querySelector('#journal-title');
    if (titleInput) titleInput.value = entry.title || '';
    const dateInput = container.querySelector('#journal-date');
    if (dateInput) dateInput.value = entry.date || '';
    const contentInput = container.querySelector('#journal-content');
    if (contentInput) contentInput.value = entry.content || '';
    const tagsInput = container.querySelector('#journal-tags');
    if (tagsInput) tagsInput.value = (entry.tags || []).join(', ');

    if (window.lucide) window.lucide.createIcons();
  }

  function formatContent(raw) {
    if (!raw) return '';
    let str = raw.replace(/\\n/g, '\n');
    const div = document.createElement('div');
    div.textContent = str;
    let safe = div.innerHTML;
    safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    safe = safe.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return safe;
  }

  function render() {
    const entries = window.MJStorage.getData('mj_journal');
    
    entries.sort((a, b) => new Date(b.date) - new Date(a.date));

    let html = `
      <div class="section-header">
        <h2 class="section-title">${t('journal.title')}</h2>
        <div style="display: flex; gap: 0.5rem; align-items: center;">
          <button id="export-journal-csv-btn" class="btn btn-secondary btn-sm" title="Export journal index to CSV" style="display: inline-flex; align-items: center; gap: 0.4rem;">
            <i data-lucide="download" style="width: 14px; height: 14px;"></i>
            <span>${t('journal.export_csv')}</span>
          </button>
          <button id="new-entry-btn" class="btn btn-primary">${t('journal.new_entry')}</button>
        </div>
      </div>

      <div class="journal-list" style="display: flex; flex-direction: column; gap: 1rem;">
        ${entries.length === 0 ? `<p class="empty-state" style="text-align: center; padding: 2rem;">${t('journal.no_entries_yet')}</p>` : entries.map(e => {
          const rawClean = (e.content || '').replace(/\\n/g, '\n');
          const previewText = rawClean.length > 150 ? rawClean.substring(0, 150) + '...' : rawClean;
          const formattedPreview = formatContent(previewText);
          const formattedFull = formatContent(e.content);
          const dateObj = new Date(e.date);
          const dateStr = isNaN(dateObj) ? e.date : dateObj.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
          
          const entryAriaLabel = window.escapeHTML((e.title || '').trim() || t('journal.title', 'Journal'));
          return `
          <div class="journal-entry card" data-id="${window.escapeHTML(e.id)}" role="button" tabindex="0" aria-label="${entryAriaLabel}" aria-expanded="false" style="padding: 1.5rem; overflow: hidden; view-transition-name: journal-${window.escapeHTML(e.id)};">
            <div class="journal-entry-header" style="display: flex; justify-content: space-between; align-items: flex-start; cursor: pointer;">
              <div style="flex: 1;">
                <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">${dateStr}</div>
                <h3 style="margin: 0 0 0.5rem 0; display: flex; align-items: center; gap: 0.5rem;" dir="auto">
                  <i data-lucide="${moodIcons[e.mood] || 'meh'}" style="color: ${moodColors[e.mood] || 'inherit'}; width: 24px; height: 24px; flex-shrink: 0;"></i>
                  ${window.escapeHTML(e.title)}
                </h3>
                <div style="display: flex; gap: 0.5rem; margin-bottom: 1rem; flex-wrap: wrap;">
                  ${(e.tags || []).map(t => `<span class="tag" style="background: var(--bg-tertiary); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem;" dir="auto">#${window.escapeHTML(t)}</span>`).join('')}
                </div>
              </div>
              <div style="display: flex; gap: 0.5rem; margin-left: 1rem;">
                <button class="btn-icon export-journal-md-btn" title="Export as Markdown" style="background:none;border:none;cursor:pointer;"><i data-lucide="file-down"></i></button>
                <button class="btn-icon share-journal-btn" title="Share as card" style="background:none;border:none;cursor:pointer;"><i data-lucide="share-2"></i></button>
                <button class="btn-icon edit-btn" title="Edit entry" style="background:none;border:none;cursor:pointer;"><i data-lucide="edit-2"></i></button>
                <button class="btn-icon delete-btn" title="Delete entry" style="background:none;border:none;cursor:pointer;"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
            
            <div class="content-preview" dir="auto" style="color: var(--text-secondary); white-space: pre-wrap; line-height: 1.6;">${formattedPreview}</div>
            <div class="content-full" dir="auto" style="display: none; margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--border);">
              <div class="journal-summary-container" style="display: none;"></div>
              <div style="white-space: pre-wrap; line-height: 1.6; margin-bottom: 1.5rem;">${formattedFull}</div>
              <div style="display: flex; gap: 0.5rem; margin-bottom: 1.5rem; flex-wrap: wrap;">
                <button class="btn btn-secondary btn-sm journal-summarize-btn"><i data-lucide="sparkles"></i> Summarize</button>
                <button class="btn btn-secondary btn-sm share-journal-btn"><i data-lucide="share-2"></i> Share Card</button>
                <button class="btn btn-secondary btn-sm export-journal-md-btn"><i data-lucide="file-down"></i> Export .md</button>
              </div>
              <div class="journal-related-container" style="padding-top: 1rem; border-top: 1px solid rgba(0,0,0,0.05);"></div>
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

