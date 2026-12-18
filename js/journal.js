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

  function sampleBadgeHtml(item) {
    if (window.StarterContent && typeof window.StarterContent.getSampleBadgeHtml === 'function') {
      return window.StarterContent.getSampleBadgeHtml(item);
    }
    if (!item || (item.isStarter !== true && item.is_starter !== true)) return '';
    return '<span class="tag starter-badge" data-starter-badge="true">' + window.escapeHTML(t('starter.sample_badge', 'Sample')) + '</span>';
  }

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
          relatedContainer.innerHTML = `<span style="font-size: 0.85rem; opacity: 0.7;">${window.escapeHTML(t('journal.searching_vault', 'Searching vault...'))}</span>`;
          const id = entryCard.dataset.id;
          const entry = window.MJStorage.getItem('mj_journal', id);
          window.AINotes.findRelated(entry.content, id, 3).then(related => {
            relatedContainer.dataset.loaded = 'true';
            if (related.length > 0) {
              relatedContainer.innerHTML = `
                <h4 style="margin: 0 0 0.5rem 0; font-size: 0.9rem; opacity: 0.8; display: flex; align-items: center; gap: 0.5rem;"><i data-lucide="link" style="width: 14px; height: 14px;"></i> ${window.escapeHTML(t('braindump.related_notes', 'Related Notes'))}</h4>
                <div style="display: flex; flex-direction: column; gap: 0.5rem;">
                  ${related.map(r => `
                    <div dir="auto" style="background: rgba(255,255,255,0.5); padding: 0.5rem; border-radius: var(--radius-sm); font-size: 0.85rem; border: 1px solid rgba(0,0,0,0.05);">
                      <strong style="display:block; margin-bottom: 2px;">${window.escapeHTML((r.rawItem && r.rawItem.title) || t('braindump.untitled_note', 'Untitled Note'))} <span style="opacity: 0.5; font-size: 0.7rem; font-weight: normal;">(${window.escapeHTML(t('journal.match_pct', 'Match: {pct}%', { pct: Math.round(r.score * 100) }))})</span></strong>
                      <span style="opacity: 0.8; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${window.escapeHTML((r.rawItem && (r.rawItem.content || r.rawItem.text)) || r.text)}</span>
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
      if (e.target.closest('#new-entry-btn') || e.target.closest('.empty-state-cta[data-empty-action="new-entry"]')) {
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
             saveBtn.textContent = t('braindump.saving', 'Saving...');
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
                       if (document.getElementById('section-journal') && document.getElementById('section-journal').classList.contains('active')) {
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
          btn.innerHTML = `<i data-lucide="loader" class="spin"></i> ${window.escapeHTML(t('journal.summarizing', 'Summarizing...'))}`;
          window.AINotes.summarize(entry.content).then(summary => {
            const summaryContainer = entryCard.querySelector('.journal-summary-container');
            summaryContainer.innerHTML = `<div dir="auto" style="background: rgba(255,255,255,0.5); padding: 1rem; border-radius: var(--radius-md); border-inline-start: 4px solid var(--accent-primary); margin-bottom: 1rem;"><strong>${window.escapeHTML(t('journal.ai_summary', 'AI Summary:'))}</strong><br>${window.escapeHTML(summary)}</div>`;
            summaryContainer.style.display = 'block';
            btn.style.display = 'none';
          }).catch(err => {
            window.App.showToast(t('journal.summary_failed', 'Summary failed: {error}', { error: err.message }), 'error');
            btn.disabled = false;
            btn.innerHTML = `<i data-lucide="sparkles"></i> ${window.escapeHTML(t('braindump.summarize', 'Summarize'))}`;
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
            <input type="text" id="journal-title" class="input" dir="auto" placeholder="${t('journal.entry_title_placeholder')}" aria-label="${window.escapeHTML(t('journal.entry_title_placeholder', 'Title'))}" value="${safeTitle}">
            <input type="date" id="journal-date" class="input" aria-label="${window.escapeHTML(t('tasks.due_date', 'Date'))}" value="${safeDate}">
          </div>
          
          <div>
            <label style="display: block; margin-bottom: 0.5rem; color: var(--text-secondary);">${t('journal.feeling_label')}</label>
            <div style="display: flex; gap: 0.75rem; flex-wrap: wrap;" role="radiogroup" aria-label="${window.escapeHTML(t('journal.feeling_label', 'How are you feeling?'))}">
              ${Object.keys(moodIcons).map(m => `
                <button type="button" class="mood-select-btn ${entry.mood === m ? 'selected' : ''}" data-mood="${window.escapeHTML(m)}" role="radio" aria-checked="${entry.mood === m}" aria-label="${window.escapeHTML(t('journal.mood_' + m, m))}" style="background: none; border: none; cursor: pointer; transition: transform 0.2s; color: ${moodColors[m] || 'inherit'}; ${entry.mood === m ? 'transform: scale(1.2);' : ''}">
                  <i data-lucide="${moodIcons[m]}" style="width: 32px; height: 32px;"></i>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="ai-assistant-toolbar" id="journal-ai-toolbar" style="margin-top: 0.5rem;">
            <span class="ai-toolbar-label"><i data-lucide="sparkles"></i> ${t('braindump.ai_assistant', 'AI Assistant:')}</span>
            <button type="button" class="ai-toolbar-btn" data-ai-action="grammar" data-target="journal" title="${window.escapeHTML(t('braindump.fix_grammar', 'Fix Grammar'))}">
              <i data-lucide="check-check"></i> ${t('braindump.fix_grammar', 'Fix Grammar')}
            </button>
            <button type="button" class="ai-toolbar-btn" data-ai-action="refine" data-target="journal" title="${window.escapeHTML(t('braindump.refine_voice', 'Refine Voice'))}">
              <i data-lucide="sparkles"></i> ${t('braindump.refine_voice', 'Refine Voice')}
            </button>
            <button type="button" class="ai-toolbar-btn" data-ai-action="summarize" data-target="journal" title="${window.escapeHTML(t('braindump.summarize', 'Summarize'))}">
              <i data-lucide="file-text"></i> ${t('braindump.summarize', 'Summarize')}
            </button>
            <button type="button" class="ai-toolbar-btn" data-ai-action="tasks" data-target="journal" title="${window.escapeHTML(t('braindump.extract_tasks', 'Extract Tasks'))}">
              <i data-lucide="list-todo"></i> ${t('braindump.extract_tasks', 'Extract Tasks')}
            </button>
          </div>

          <textarea id="journal-content" class="textarea" dir="auto" placeholder="${t('journal.content_placeholder')}" aria-label="${window.escapeHTML(t('journal.content_placeholder', 'Write your thoughts...'))}" style="min-height: 200px;">${safeContent}</textarea>
          <input type="text" id="journal-tags" class="input" dir="auto" placeholder="${t('journal.tags_placeholder')}" aria-label="${window.escapeHTML(t('journal.tags_placeholder', 'Tags (comma separated)'))}" value="${safeTags}">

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
          ${entries.length > 0 ? `
          <button id="export-journal-csv-btn" class="btn btn-secondary btn-sm" title="${window.escapeHTML(t('journal.export_csv', 'Export CSV'))}" style="display: inline-flex; align-items: center; gap: 0.4rem;">
            <i data-lucide="download" style="width: 14px; height: 14px;"></i>
            <span>${t('journal.export_csv')}</span>
          </button>
          ` : ''}
          <button id="new-entry-btn" class="btn btn-primary">${t('journal.new_entry')}</button>
        </div>
      </div>

      <div class="journal-list" style="display: flex; flex-direction: column; gap: 1rem;">
        ${entries.length === 0 ? `
          <div class="empty-state empty-state-block">
            <i data-lucide="book-open" class="empty-state-icon" aria-hidden="true"></i>
            <h3 class="empty-state-title">${window.escapeHTML(t('journal.empty_title', 'No journal entries yet'))}</h3>
            <p class="empty-state-subtitle">${window.escapeHTML(t('journal.empty_subtitle', 'Take a quiet moment to reflect on your day and log your mood.'))}</p>
            <button type="button" class="btn btn-primary empty-state-cta" data-empty-action="new-entry">${window.escapeHTML(t('journal.new_entry', 'New Entry'))}</button>
          </div>
        ` : entries.map(e => {
          const rawClean = (e.content || '').replace(/\\n/g, '\n');
          const previewText = rawClean.length > 150 ? rawClean.substring(0, 150) + '...' : rawClean;
          const formattedPreview = formatContent(previewText);
          const formattedFull = formatContent(e.content);
          const dateObj = new Date(e.date);
          const dateFmtOpts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
          const dateStr = isNaN(dateObj)
            ? e.date
            : ((window.I18n && typeof window.I18n.formatDate === 'function')
                ? window.I18n.formatDate(dateObj, dateFmtOpts)
                : dateObj.toLocaleDateString(undefined, dateFmtOpts));
          
          const entryAriaLabel = window.escapeHTML((e.title || '').trim() || t('journal.title', 'Journal'));
          const exportMdLabel = window.escapeHTML(t('braindump.export_md', 'Export .md'));
          const shareCardLabel = window.escapeHTML(t('braindump.share_card', 'Share as card'));
          const editLabel = window.escapeHTML(t('journal.edit_entry', 'Edit Entry'));
          const deleteLabel = window.escapeHTML(t('common.delete', 'Delete'));
          return `
          <div class="journal-entry card" data-id="${window.escapeHTML(e.id)}" role="button" tabindex="0" aria-label="${entryAriaLabel}" aria-expanded="false" style="padding: 1.5rem; overflow: hidden; view-transition-name: journal-${window.escapeHTML(e.id)};">
            <div class="journal-entry-header" style="display: flex; justify-content: space-between; align-items: flex-start; cursor: pointer;">
              <div style="flex: 1;">
                <div style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 0.5rem;">${window.escapeHTML(dateStr)}</div>
                <h3 style="margin: 0 0 0.5rem 0; display: flex; align-items: center; gap: 0.5rem;" dir="auto">
                  <i data-lucide="${moodIcons[e.mood] || 'meh'}" style="color: ${moodColors[e.mood] || 'inherit'}; width: 24px; height: 24px; flex-shrink: 0;"></i>
                  ${window.escapeHTML(e.title)}
                </h3>
                <div style="display: flex; gap: 0.5rem; margin-bottom: 1rem; flex-wrap: wrap;">
                  ${sampleBadgeHtml(e)}
                  ${(e.tags || []).map(tag => `<span class="tag" style="background: var(--bg-tertiary); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem;" dir="auto">#${window.escapeHTML(tag)}</span>`).join('')}
                </div>
              </div>
              <div style="display: flex; gap: 0.5rem; margin-inline-start: 1rem;">
                <button class="btn-icon export-journal-md-btn" title="${exportMdLabel}" aria-label="${exportMdLabel}" style="background:none;border:none;cursor:pointer;"><i data-lucide="file-down"></i></button>
                <button class="btn-icon share-journal-btn" title="${shareCardLabel}" aria-label="${shareCardLabel}" style="background:none;border:none;cursor:pointer;"><i data-lucide="share-2"></i></button>
                <button class="btn-icon edit-btn" title="${editLabel}" aria-label="${editLabel}" style="background:none;border:none;cursor:pointer;"><i data-lucide="edit-2"></i></button>
                <button class="btn-icon delete-btn" title="${deleteLabel}" aria-label="${deleteLabel}" style="background:none;border:none;cursor:pointer;"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
            
            <div class="content-preview" dir="auto" style="color: var(--text-secondary); white-space: pre-wrap; line-height: 1.6;">${formattedPreview}</div>
            <div class="content-full" dir="auto" style="display: none; margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--border);">
              <div class="journal-summary-container" style="display: none;"></div>
              <div style="white-space: pre-wrap; line-height: 1.6; margin-bottom: 1.5rem;">${formattedFull}</div>
              <div style="display: flex; gap: 0.5rem; margin-bottom: 1.5rem; flex-wrap: wrap;">
                <button class="btn btn-secondary btn-sm journal-summarize-btn"><i data-lucide="sparkles"></i> ${t('braindump.summarize', 'Summarize')}</button>
                <button class="btn btn-secondary btn-sm share-journal-btn"><i data-lucide="share-2"></i> ${t('braindump.share_card', 'Share as card')}</button>
                <button class="btn btn-secondary btn-sm export-journal-md-btn"><i data-lucide="file-down"></i> ${t('braindump.export_md', 'Export .md')}</button>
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

