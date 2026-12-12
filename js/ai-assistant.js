/**
 * AI Writing Assistant — My Journey
 * Features:
 * 1. Correct Grammar: Fixes spelling, punctuation, capitalization while strictly preserving the author's words, phrasing, and style.
 * 2. Refine Voice: Polishes brain dumps into articulate prose while strictly preserving the author's authentic voice, emotional tone, colloquialisms, and rhythm.
 * 3. Summarize Notes: Produces 1-2 sentence core idea + bulleted key takeaways.
 * 4. Actionable Tasks: Extracts actionable to-dos with priorities, allows interactive editing, and creates them in mj_tasks with 1 click.
 */
window.AIAssistant = (function() {
  let activePreview = null;
  let extractedTasks = [];
  let organizedItems = [];
  let activeOrganizeContext = null;

  function init() {
    setupActionListeners();
    setupPreviewModalListeners();
    setupTasksModalListeners();
    setupOrganizeModalListeners();
  }

  function countWords(str) {
    if (!str) return 0;
    return str.trim().split(/\s+/).filter(Boolean).length;
  }

  /**
   * Discovers the current active text editing context.
   * Priority:
   * 1. View Braindump modal if currently open.
   * 2. Journal content textarea if Journal section is active and visible.
   * 3. Brain Dump quick-add Quill instance if open.
   */
  function getTargetContext(explicitTarget) {
    // 1. Check if Note View Modal is active
    const viewBraindumpModal = document.getElementById('modal-view-braindump');
    if (viewBraindumpModal && viewBraindumpModal.classList.contains('active') && window.modalQuillInstance) {
      const q = window.modalQuillInstance;
      const sel = q.getSelection();
      const hasSel = sel && sel.length > 0;
      const text = hasSel ? q.getText(sel.index, sel.length) : q.getText();
      return {
        target: 'modal-quill',
        instance: q,
        selection: hasSel ? { index: sel.index, length: sel.length } : null,
        text: (text || '').trim(),
        title: (document.getElementById('view-braindump-title')?.value || '').trim()
      };
    }

    // 2. Check if Journal section is active or explicitTarget is journal
    const journalSec = document.getElementById('section-journal');
    const journalTextarea = document.getElementById('journal-content');
    if (explicitTarget === 'journal' || (journalSec && journalSec.classList.contains('active') && journalTextarea)) {
      if (journalTextarea) {
        const hasSel = journalTextarea.selectionStart !== journalTextarea.selectionEnd;
        const text = hasSel
          ? journalTextarea.value.substring(journalTextarea.selectionStart, journalTextarea.selectionEnd)
          : journalTextarea.value;
        return {
          target: 'journal',
          instance: journalTextarea,
          selection: hasSel ? { start: journalTextarea.selectionStart, end: journalTextarea.selectionEnd } : null,
          text: (text || '').trim(),
          title: (document.getElementById('journal-title')?.value || '').trim()
        };
      }
    }

    // 3. Check if Brain Dump quick-add form is active
    if (window.BrainDump && typeof window.BrainDump.getQuillInstance === 'function') {
      const q = window.BrainDump.getQuillInstance();
      if (q) {
        const sel = q.getSelection();
        const hasSel = sel && sel.length > 0;
        const text = hasSel ? q.getText(sel.index, sel.length) : q.getText();
        return {
          target: 'quick-quill',
          instance: q,
          selection: hasSel ? { index: sel.index, length: sel.length } : null,
          text: (text || '').trim(),
          title: (document.getElementById('thought-title')?.value || '').trim()
        };
      }
    }

    return {
      target: 'unknown',
      instance: null,
      selection: null,
      text: '',
      title: ''
    };
  }

  /**
   * Executes one of the four AI writing assistant actions.
   */
  async function runAction(action, explicitTarget) {
    if (!window.AIProvider) {
      window.App.showToast('AI Provider is not loaded.', 'error');
      return;
    }

    const ctx = getTargetContext(explicitTarget);
    if (!ctx.text || !ctx.text.trim()) {
      window.App.showToast('Please type or highlight some text first.', 'warning');
      return;
    }

    window.App.showToast('AI Writing Assistant is processing...', 'info');

    try {
      if (action === 'grammar') {
        const refined = await window.AIProvider.correctGrammar(ctx.text);
        showPreviewModal({
          action: 'grammar',
          title: 'Grammar & Spelling Correction',
          subtitle: 'Spelling, punctuation, and capitalization corrected while strictly preserving your exact phrasing.',
          originalText: ctx.text,
          refinedText: refined,
          context: ctx,
          allowAppend: false
        });
      } else if (action === 'refine') {
        const refined = await window.AIProvider.refineVoice(ctx.text);
        showPreviewModal({
          action: 'refine',
          title: 'Voice-Preserved Refinement',
          subtitle: 'Polished into articulate prose while strictly preserving your authentic voice, tone, and rhythm.',
          originalText: ctx.text,
          refinedText: refined,
          context: ctx,
          allowAppend: false
        });
      } else if (action === 'summarize') {
        const summary = await window.AIProvider.summarize(ctx.text);
        showPreviewModal({
          action: 'summarize',
          title: 'Summary & Key Takeaways',
          subtitle: 'Core idea and bulleted key takeaways extracted from your note.',
          originalText: ctx.text,
          refinedText: summary,
          context: ctx,
          allowAppend: true
        });
      } else if (action === 'expand') {
        const expanded = await window.AIProvider.expand(ctx.text);
        showPreviewModal({
          action: 'expand',
          title: 'Elaborate & Expand Idea',
          subtitle: 'Expands your core thought with practical considerations while preserving your personal voice.',
          originalText: ctx.text,
          refinedText: expanded,
          context: ctx,
          allowAppend: true
        });
      } else if (action === 'tasks') {
        const rawResult = await window.AIProvider.extractTasks(ctx.text);
        let taskItems = [];
        if (typeof rawResult === 'string') {
          try {
            taskItems = JSON.parse(rawResult);
          } catch (e) {
            taskItems = window.AIProvider.extractTasksLocal(ctx.text);
          }
        } else if (Array.isArray(rawResult)) {
          taskItems = rawResult;
        }

        if (!Array.isArray(taskItems) || taskItems.length === 0) {
          // If model returned empty array, try local heuristics as intelligent fallback
          taskItems = window.AIProvider.extractTasksLocal(ctx.text);
        }

        showTasksModal(taskItems, ctx);
      } else if (action === 'organize_dump') {
        const rawResult = await window.AIProvider.organizeBrainDump(ctx.text);
        let parsed = window.AIProvider.safeParseJSON(rawResult, null);
        if (!parsed || (!parsed.tasks && !parsed.goals && !parsed.habits && !parsed.ideas)) {
          parsed = window.AIProvider.organizeBrainDumpLocal(ctx.text);
        }
        showOrganizeModal(parsed, ctx);
      }
    } catch (err) {
      if (err && (err.cancelled || err.fallbackAttempted || err.byokFailed || err.rateLimited || err.idempotentReplay || err.requiresAuth)) {
        return;
      }
      console.error('AIAssistant error:', err);
      window.App.showToast(err.message || 'AI request failed.', 'error');
    }
  }

  /**
   * Opens the shared review dialog. Existing text is not changed here.
   * Returns false when there is nothing to apply.
   */
  function reviewTextChange(opts) {
    const before = opts && opts.before != null ? String(opts.before) : '';
    const after = opts && opts.after != null ? String(opts.after) : '';
    if (before === after) {
      if (window.App && window.App.showToast) {
        window.App.showToast('No changes to review.', 'info');
      }
      return false;
    }
    showPreviewModal({
      action: 'review',
      subtitle: (opts && opts.subtitle) || 'Compare before and after. Nothing changes until you choose Apply.',
      originalText: before,
      refinedText: after,
      context: {
        onApply: (finalText) => {
          if (opts && typeof opts.onApply === 'function') opts.onApply(finalText);
        }
      },
      allowAppend: false
    });
    return true;
  }

  /**
   * Displays the Comparison/Diff Preview Modal.
   */
  function showPreviewModal(opts) {
    const before = opts.originalText == null ? '' : String(opts.originalText);
    const after = opts.refinedText == null ? '' : String(opts.refinedText);
    if (before === after) {
      if (window.App && window.App.showToast) {
        window.App.showToast('No changes to review.', 'info');
      }
      return;
    }

    const modal = document.getElementById('modal-ai-writing-preview');
    if (!modal) return;
    activePreview = opts;

    const titleEl = document.getElementById('ai-preview-title');
    const subEl = document.getElementById('ai-preview-subtitle');
    const origBox = document.getElementById('ai-preview-original');
    const origCount = document.getElementById('ai-preview-original-count');
    const refBox = document.getElementById('ai-preview-refined');
    const refCount = document.getElementById('ai-preview-refined-count');
    const btnAppend = document.getElementById('btn-ai-preview-append');
    const btnApply = document.getElementById('btn-ai-preview-apply');

    if (titleEl) titleEl.textContent = 'Review AI changes';
    if (subEl) subEl.textContent = opts.subtitle || 'Compare before and after. Nothing changes until you choose Apply.';
    if (origBox) origBox.textContent = before;
    if (origCount) origCount.textContent = `${countWords(before)} words, ${before.length} chars`;

    if (refBox) {
      refBox.value = after;
      updateRefinedCount();
    }

    if (btnAppend) {
      btnAppend.style.display = opts.allowAppend ? 'inline-flex' : 'none';
    }

    if (btnApply) {
      const label = btnApply.querySelector('span');
      if (label) label.textContent = 'Apply';
    }

    if (window.App && window.App.openModal) {
      window.App.openModal('modal-ai-writing-preview');
    }
    if (window.lucide) window.lucide.createIcons();
  }

  function updateRefinedCount() {
    const refBox = document.getElementById('ai-preview-refined');
    const refCount = document.getElementById('ai-preview-refined-count');
    if (refBox && refCount) {
      const val = refBox.value;
      refCount.textContent = `${countWords(val)} words, ${val.length} chars`;
    }
  }

  /**
   * Applies the preview changes to the editor.
   */
  function applyPreview(mode) {
    const modal = document.getElementById('modal-ai-writing-preview');
    if (!modal || !modal.classList.contains('active')) return;
    if (!activePreview || !activePreview.context) return;
    const refBox = document.getElementById('ai-preview-refined');
    const newText = refBox ? refBox.value.trim() : '';

    if (!newText) {
      window.App.showToast('Content is empty.', 'warning');
      return;
    }

    const ctx = activePreview.context;

    if (mode === 'append') {
      const appendStr = `\n\n---\nSummary:\n${newText}\n`;
      if (ctx.target === 'modal-quill' && window.modalQuillInstance) {
        const len = window.modalQuillInstance.getLength();
        window.modalQuillInstance.insertText(Math.max(0, len - 1), appendStr);
      } else if (ctx.target === 'quick-quill' && window.BrainDump?.getQuillInstance) {
        const q = window.BrainDump.getQuillInstance();
        if (q) {
          const len = q.getLength();
          q.insertText(Math.max(0, len - 1), appendStr);
        }
      } else if (ctx.target === 'journal') {
        const ta = document.getElementById('journal-content');
        if (ta) ta.value = (ta.value ? ta.value + '\n\n' : '') + `Summary:\n${newText}`;
      }
    } else {
      // Replace mode
      if (ctx.target === 'modal-quill' && window.modalQuillInstance) {
        const q = window.modalQuillInstance;
        if (ctx.selection && ctx.selection.length > 0) {
          q.deleteText(ctx.selection.index, ctx.selection.length);
          q.insertText(ctx.selection.index, newText);
        } else {
          q.setText(newText + '\n');
        }
      } else if (ctx.target === 'quick-quill' && window.BrainDump?.getQuillInstance) {
        const q = window.BrainDump.getQuillInstance();
        if (q) {
          if (ctx.selection && ctx.selection.length > 0) {
            q.deleteText(ctx.selection.index, ctx.selection.length);
            q.insertText(ctx.selection.index, newText);
          } else {
            q.setText(newText + '\n');
          }
        }
      } else if (ctx.target === 'journal') {
        const ta = document.getElementById('journal-content');
        if (ta) {
          if (ctx.selection && ctx.selection.start !== ctx.selection.end) {
            const before = ta.value.substring(0, ctx.selection.start);
            const after = ta.value.substring(ctx.selection.end);
            ta.value = before + newText + after;
          } else {
            ta.value = newText;
          }
        }
      } else if (ctx.onApply) {
        ctx.onApply(newText);
      }
    }

    activePreview = null;
    window.App.closeModal('modal-ai-writing-preview');
    window.App.showToast('Changes applied successfully.', 'success');
  }

  function discardReview() {
    activePreview = null;
  }

  /**
   * Displays the Extracted Actionable Tasks Modal.
   */
  function showTasksModal(tasks, context) {
    const modal = document.getElementById('modal-ai-actionable-tasks');
    if (!modal) return;

    extractedTasks = (tasks || []).map((t, idx) => ({
      id: 'task_' + idx + '_' + Date.now(),
      title: typeof t === 'string' ? t.trim() : (t.title || 'Untitled task').trim(),
      priority: (t.priority && ['high', 'medium', 'low'].includes(t.priority.toLowerCase())) ? t.priority.toLowerCase() : 'medium',
      dueDate: t.dueDate || null,
      category: t.category || 'Personal',
      selected: true
    })).filter(t => t.title.length > 0);

    renderTasksList();
    window.App.openModal('modal-ai-actionable-tasks');
    if (window.lucide) window.lucide.createIcons();
  }

  function renderTasksList() {
    const listEl = document.getElementById('ai-tasks-list');
    const badgeEl = document.getElementById('ai-tasks-count-badge');
    const saveBtn = document.getElementById('btn-save-extracted-tasks');
    if (!listEl) return;

    const selectedCount = extractedTasks.filter(t => t.selected).length;
    if (badgeEl) badgeEl.textContent = `${selectedCount} of ${extractedTasks.length} selected`;
    if (saveBtn) {
      saveBtn.innerHTML = `<i data-lucide="plus" style="width: 14px; height: 14px;"></i> <span>Add ${selectedCount} ${selectedCount === 1 ? 'Task' : 'Tasks'} to To-Do</span>`;
      saveBtn.disabled = selectedCount === 0;
    }

    if (extractedTasks.length === 0) {
      listEl.innerHTML = `
        <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
          <i data-lucide="check-circle-2" style="width: 32px; height: 32px; margin-bottom: 0.5rem; opacity: 0.4;"></i>
          <p style="margin: 0; font-size: 0.9rem;">No actionable tasks were detected in this note.</p>
          <p style="margin: 4px 0 0 0; font-size: 0.775rem; opacity: 0.7;">Try writing to-do items like "Need to call dentist", "Finish report by Friday", or bullet points.</p>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
      return;
    }

    listEl.innerHTML = extractedTasks.map((task, idx) => `
      <div class="ai-task-card ${task.selected ? '' : 'excluded'}" data-index="${idx}" style="display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--bg-secondary); margin-bottom: 0.5rem; transition: all var(--transition-fast);">
        <input type="checkbox" class="ai-task-checkbox" data-index="${idx}" ${task.selected ? 'checked' : ''} style="width: 18px; height: 18px; cursor: pointer; accent-color: var(--accent-primary);">
        <div style="flex: 1; display: flex; flex-direction: column; gap: 0.4rem; min-width: 0;">
          <input type="text" class="ai-task-title-input" data-index="${idx}" value="${window.escapeHTML(task.title)}" placeholder="Task title" style="width: 100%; font-size: 0.875rem; font-weight: 500; border: 1px solid transparent; background: transparent; color: var(--text-primary); padding: 4px 6px; border-radius: 4px; outline: none; transition: all var(--transition-fast);">
          <div style="display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap;">
            <select class="ai-task-priority-select input" data-index="${idx}" style="font-size: 0.75rem; padding: 2px 6px; height: 26px; width: auto; cursor: pointer;">
              <option value="high" ${task.priority === 'high' ? 'selected' : ''}>High Priority</option>
              <option value="medium" ${task.priority === 'medium' ? 'selected' : ''}>Medium Priority</option>
              <option value="low" ${task.priority === 'low' ? 'selected' : ''}>Low Priority</option>
            </select>
            <input type="date" class="ai-task-due-input input" data-index="${idx}" value="${task.dueDate || ''}" style="font-size: 0.75rem; padding: 2px 6px; height: 26px; width: auto;" title="Due Date (optional)">
            <input type="text" class="ai-task-category-input input" data-index="${idx}" value="${window.escapeHTML(task.category || 'Personal')}" placeholder="Category" style="font-size: 0.75rem; padding: 2px 6px; height: 26px; width: 100px;">
          </div>
        </div>
        <button type="button" class="btn-icon ai-task-delete-btn" data-index="${idx}" title="Remove task" style="background: none; border: none; color: var(--text-secondary); cursor: pointer; padding: 4px; border-radius: 4px;">
          <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
        </button>
      </div>
    `).join('');

    if (window.lucide) window.lucide.createIcons();
  }

  /**
   * Saves selected tasks into mj_tasks in Storage.
   */
  function saveExtractedTasks() {
    const selected = extractedTasks.filter(t => t.selected && t.title.trim().length > 0);
    if (selected.length === 0) {
      window.App.showToast('No tasks selected.', 'warning');
      return;
    }

    selected.forEach(t => {
      window.MJStorage.addItem('mj_tasks', {
        title: t.title.trim(),
        description: 'Extracted from notes via Personal AI Writing Assistant',
        category: t.category.trim() || 'Personal',
        dueDate: t.dueDate || null,
        priority: t.priority || 'medium',
        status: 'todo',
        tags: ['ai-extracted']
      });
    });

    if (window.Reminders) {
      window.Reminders.updateRemindersBadge();
    }

    if (window.Tasks && document.getElementById('section-tasks')?.classList.contains('active')) {
      window.Tasks.render();
    }

    window.App.closeModal('modal-ai-actionable-tasks');
    window.App.showToast(`Added ${selected.length} ${selected.length === 1 ? 'task' : 'tasks'} to your to-do list.`, 'success');
  }

  function setupActionListeners() {
    // Delegate clicks on any .ai-toolbar-btn across the app
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.ai-toolbar-btn');
      if (!btn) return;
      e.preventDefault();
      const action = btn.dataset.aiAction;
      const explicitTarget = btn.dataset.target || null;
      if (action) {
        runAction(action, explicitTarget);
      }
    });
  }

  function setupPreviewModalListeners() {
    const modal = document.getElementById('modal-ai-writing-preview');
    if (!modal) return;

    const refBox = document.getElementById('ai-preview-refined');
    if (refBox) {
      refBox.addEventListener('input', updateRefinedCount);
    }

    const btnCopy = document.getElementById('btn-ai-preview-copy');
    if (btnCopy) {
      btnCopy.addEventListener('click', () => {
        const text = refBox ? refBox.value : '';
        if (!text) return;
        navigator.clipboard.writeText(text).then(() => {
          window.App.showToast('Copied to clipboard.', 'success');
        }).catch(() => {
          window.App.showToast('Failed to copy to clipboard.', 'error');
        });
      });
    }

    const btnApply = document.getElementById('btn-ai-preview-apply');
    if (btnApply) {
      btnApply.addEventListener('click', () => applyPreview('replace'));
    }

    const btnAppend = document.getElementById('btn-ai-preview-append');
    if (btnAppend) {
      btnAppend.addEventListener('click', () => applyPreview('append'));
    }
  }

  function setupTasksModalListeners() {
    const modal = document.getElementById('modal-ai-actionable-tasks');
    if (!modal) return;

    // Select all / Deselect all
    const selectAllBtn = document.getElementById('ai-tasks-select-all');
    if (selectAllBtn) {
      selectAllBtn.addEventListener('click', () => {
        extractedTasks.forEach(t => t.selected = true);
        renderTasksList();
      });
    }

    const deselectAllBtn = document.getElementById('ai-tasks-deselect-all');
    if (deselectAllBtn) {
      deselectAllBtn.addEventListener('click', () => {
        extractedTasks.forEach(t => t.selected = false);
        renderTasksList();
      });
    }

    // Task list event delegation (checkbox, text input, select, delete)
    const listEl = document.getElementById('ai-tasks-list');
    if (listEl) {
      listEl.addEventListener('change', (e) => {
        const target = e.target;
        const idx = parseInt(target.dataset.index, 10);
        if (isNaN(idx) || !extractedTasks[idx]) return;

        if (target.classList.contains('ai-task-checkbox')) {
          extractedTasks[idx].selected = target.checked;
          const card = target.closest('.ai-task-card');
          if (card) {
            if (target.checked) card.classList.remove('excluded');
            else card.classList.add('excluded');
          }
          const badgeEl = document.getElementById('ai-tasks-count-badge');
          const saveBtn = document.getElementById('btn-save-extracted-tasks');
          const selCount = extractedTasks.filter(t => t.selected).length;
          if (badgeEl) badgeEl.textContent = `${selCount} of ${extractedTasks.length} selected`;
          if (saveBtn) {
            saveBtn.innerHTML = `<i data-lucide="plus" style="width: 14px; height: 14px;"></i> <span>Add ${selCount} ${selCount === 1 ? 'Task' : 'Tasks'} to To-Do</span>`;
            saveBtn.disabled = selCount === 0;
            if (window.lucide) window.lucide.createIcons();
          }
        } else if (target.classList.contains('ai-task-priority-select')) {
          extractedTasks[idx].priority = target.value;
        } else if (target.classList.contains('ai-task-due-input')) {
          extractedTasks[idx].dueDate = target.value || null;
        } else if (target.classList.contains('ai-task-category-input')) {
          extractedTasks[idx].category = target.value || 'Personal';
        }
      });

      listEl.addEventListener('input', (e) => {
        const target = e.target;
        const idx = parseInt(target.dataset.index, 10);
        if (isNaN(idx) || !extractedTasks[idx]) return;

        if (target.classList.contains('ai-task-title-input')) {
          extractedTasks[idx].title = target.value;
        }
      });

      listEl.addEventListener('click', (e) => {
        const delBtn = e.target.closest('.ai-task-delete-btn');
        if (!delBtn) return;
        const idx = parseInt(delBtn.dataset.index, 10);
        if (isNaN(idx)) return;
        extractedTasks.splice(idx, 1);
        renderTasksList();
      });
    }

    const saveBtn = document.getElementById('btn-save-extracted-tasks');
    if (saveBtn) {
      saveBtn.addEventListener('click', saveExtractedTasks);
    }
  }

  /**
   * Displays the AI Brain Dump Organizer Modal.
   */
  function showOrganizeModal(data, context) {
    const modal = document.getElementById('modal-ai-organize-dump');
    if (!modal) return;
    activeOrganizeContext = context;

    const summaryEl = document.getElementById('ai-organize-summary');
    if (summaryEl) {
      summaryEl.textContent = data.summary || 'Overview of your brain dump.';
    }

    organizedItems = [];
    let counter = 0;

    // 1. Tasks
    (data.tasks || []).forEach(t => {
      const title = typeof t === 'string' ? t.trim() : (t.title || '').trim();
      if (!title) return;
      organizedItems.push({
        id: 'org_item_' + (counter++),
        type: 'task',
        title: title,
        priority: (t.priority && ['high', 'medium', 'low'].includes(t.priority.toLowerCase())) ? t.priority.toLowerCase() : 'medium',
        dueDate: t.dueDate || null,
        category: 'Personal',
        selected: true
      });
    });

    // 2. Goals
    (data.goals || []).forEach(g => {
      const title = typeof g === 'string' ? g.trim() : (g.title || '').trim();
      if (!title) return;
      organizedItems.push({
        id: 'org_item_' + (counter++),
        type: 'goal',
        title: title,
        category: (g.category && ['Personal', 'Career', 'Health'].includes(g.category)) ? g.category : 'Personal',
        selected: true
      });
    });

    // 3. Habits
    (data.habits || []).forEach(h => {
      const name = typeof h === 'string' ? h.trim() : (h.name || '').trim();
      if (!name) return;
      organizedItems.push({
        id: 'org_item_' + (counter++),
        type: 'habit',
        title: name,
        selected: true
      });
    });

    // 4. Ideas
    (data.ideas || []).forEach(idea => {
      const text = typeof idea === 'string' ? idea.trim() : (idea.text || '').trim();
      if (!text) return;
      organizedItems.push({
        id: 'org_item_' + (counter++),
        type: 'idea',
        title: text,
        selected: true
      });
    });

    renderOrganizeItems();
    window.App.openModal('modal-ai-organize-dump');
    if (window.lucide) window.lucide.createIcons();
  }

  function renderOrganizeItems() {
    const container = document.getElementById('ai-organize-items-container');
    const saveBtn = document.getElementById('btn-create-organized-items');
    if (!container) return;

    const selectedCount = organizedItems.filter(item => item.selected).length;
    if (saveBtn) {
      saveBtn.innerHTML = `<i data-lucide="check" style="width: 14px; height: 14px;"></i> <span>Create ${selectedCount} Selected ${selectedCount === 1 ? 'Item' : 'Items'}</span>`;
      saveBtn.disabled = selectedCount === 0;
    }

    if (organizedItems.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 2rem; color: var(--text-secondary);">
          <i data-lucide="check-circle-2" style="width: 32px; height: 32px; margin-bottom: 0.5rem; opacity: 0.4;"></i>
          <p style="margin: 0; font-size: 0.9rem;">No distinct items were identified from this note.</p>
        </div>
      `;
      if (window.lucide) window.lucide.createIcons();
      return;
    }

    const typeBadges = {
      task: { label: 'Task', color: 'var(--accent-primary)', bg: 'var(--accent-subtle)', icon: 'check-square' },
      goal: { label: 'Goal', color: '#10B981', bg: 'rgba(16, 185, 129, 0.1)', icon: 'target' },
      habit: { label: 'Habit', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.1)', icon: 'repeat' },
      idea: { label: 'Idea', color: '#8B5CF6', bg: 'rgba(139, 92, 246, 0.1)', icon: 'lightbulb' }
    };

    container.innerHTML = organizedItems.map((item, idx) => {
      const meta = typeBadges[item.type] || typeBadges.task;
      return `
        <div class="ai-organize-item-card ${item.selected ? '' : 'excluded'}" data-index="${idx}" style="display: flex; align-items: flex-start; gap: 0.75rem; padding: 0.75rem 1rem; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--bg-secondary); margin-bottom: 0.5rem; transition: all var(--transition-fast);">
          <input type="checkbox" class="ai-org-checkbox" data-index="${idx}" ${item.selected ? 'checked' : ''} style="width: 18px; height: 18px; margin-top: 4px; cursor: pointer; accent-color: var(--accent-primary);">
          <div style="flex: 1; display: flex; flex-direction: column; gap: 0.4rem; min-width: 0;">
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <span class="tag" style="background: ${meta.bg}; color: ${meta.color}; font-weight: 600; font-size: 0.75rem; display: inline-flex; align-items: center; gap: 4px;">
                <i data-lucide="${meta.icon}" style="width: 12px; height: 12px;"></i> ${meta.label}
              </span>
              ${item.type === 'task' ? `
                <select class="ai-org-priority-select input" data-index="${idx}" style="font-size: 0.75rem; padding: 2px 6px; height: 24px; width: auto;">
                  <option value="high" ${item.priority === 'high' ? 'selected' : ''}>High</option>
                  <option value="medium" ${item.priority === 'medium' ? 'selected' : ''}>Medium</option>
                  <option value="low" ${item.priority === 'low' ? 'selected' : ''}>Low</option>
                </select>
              ` : ''}
              ${item.type === 'goal' ? `
                <select class="ai-org-category-select input" data-index="${idx}" style="font-size: 0.75rem; padding: 2px 6px; height: 24px; width: auto;">
                  <option value="Personal" ${item.category === 'Personal' ? 'selected' : ''}>Personal</option>
                  <option value="Career" ${item.category === 'Career' ? 'selected' : ''}>Career</option>
                  <option value="Health" ${item.category === 'Health' ? 'selected' : ''}>Health</option>
                </select>
              ` : ''}
            </div>
            <input type="text" class="ai-org-title-input" data-index="${idx}" value="${window.escapeHTML(item.title)}" style="width: 100%; font-size: 0.875rem; font-weight: 500; border: 1px solid transparent; background: transparent; color: var(--text-primary); padding: 2px 4px; border-radius: 4px; outline: none;">
          </div>
          <button type="button" class="btn-icon ai-org-delete-btn" data-index="${idx}" title="Remove item" style="background: none; border: none; color: var(--text-secondary); cursor: pointer; padding: 4px; border-radius: 4px;">
            <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
          </button>
        </div>
      `;
    }).join('');

    if (window.lucide) window.lucide.createIcons();
  }

  function saveOrganizedItems() {
    const selected = organizedItems.filter(item => item.selected && item.title.trim().length > 0);
    if (selected.length === 0) {
      window.App.showToast('No items selected.', 'warning');
      return;
    }

    let createdCount = 0;
    selected.forEach(item => {
      const title = item.title.trim();
      if (item.type === 'task') {
        window.MJStorage.addItem('mj_tasks', {
          title: title,
          description: 'Organized from brain dump',
          category: 'Personal',
          dueDate: item.dueDate || null,
          priority: item.priority || 'medium',
          status: 'todo',
          tags: ['ai-organized']
        });
        createdCount++;
      } else if (item.type === 'goal') {
        window.MJStorage.addItem('mj_goals', {
          title: title,
          description: 'Goal organized from brain dump',
          pitfalls: 'Maintain consistency and focus on initial milestones.',
          category: item.category || 'Personal',
          deadline: '',
          status: 'active',
          milestones: [],
          tags: ['ai-organized']
        });
        createdCount++;
      } else if (item.type === 'habit') {
        window.MJStorage.addItem('mj_habits', {
          name: title,
          color: '#3B82F6',
          entries: {}
        });
        createdCount++;
      } else if (item.type === 'idea') {
        window.MJStorage.addItem('mj_tasks', {
          title: `Idea: ${title}`,
          description: 'Captured idea from brain dump',
          category: 'Personal',
          dueDate: null,
          priority: 'low',
          status: 'todo',
          tags: ['ai-idea']
        });
        createdCount++;
      }
    });

    if (window.Reminders) window.Reminders.updateRemindersBadge();
    if (window.Tasks && document.getElementById('section-tasks')?.classList.contains('active')) window.Tasks.render();
    if (window.Goals && document.getElementById('section-goals')?.classList.contains('active')) window.Goals.render();
    if (window.Progress && document.getElementById('section-progress')?.classList.contains('active')) window.Progress.render();

    window.App.closeModal('modal-ai-organize-dump');
    window.App.showToast(`Created ${createdCount} items. Your original note is preserved.`, 'success');
  }

  function setupOrganizeModalListeners() {
    const modal = document.getElementById('modal-ai-organize-dump');
    if (!modal) return;

    const selectAllBtn = document.getElementById('ai-organize-select-all');
    if (selectAllBtn) {
      selectAllBtn.addEventListener('click', () => {
        organizedItems.forEach(i => i.selected = true);
        renderOrganizeItems();
      });
    }

    const deselectAllBtn = document.getElementById('ai-organize-deselect-all');
    if (deselectAllBtn) {
      deselectAllBtn.addEventListener('click', () => {
        organizedItems.forEach(i => i.selected = false);
        renderOrganizeItems();
      });
    }

    const container = document.getElementById('ai-organize-items-container');
    if (container) {
      container.addEventListener('change', (e) => {
        const target = e.target;
        const idx = parseInt(target.dataset.index, 10);
        if (isNaN(idx) || !organizedItems[idx]) return;

        if (target.classList.contains('ai-org-checkbox')) {
          organizedItems[idx].selected = target.checked;
          const card = target.closest('.ai-organize-item-card');
          if (card) {
            if (target.checked) card.classList.remove('excluded');
            else card.classList.add('excluded');
          }
          const saveBtn = document.getElementById('btn-create-organized-items');
          const selCount = organizedItems.filter(i => i.selected).length;
          if (saveBtn) {
            saveBtn.innerHTML = `<i data-lucide="check" style="width: 14px; height: 14px;"></i> <span>Create ${selCount} Selected ${selCount === 1 ? 'Item' : 'Items'}</span>`;
            saveBtn.disabled = selCount === 0;
            if (window.lucide) window.lucide.createIcons();
          }
        } else if (target.classList.contains('ai-org-priority-select')) {
          organizedItems[idx].priority = target.value;
        } else if (target.classList.contains('ai-org-category-select')) {
          organizedItems[idx].category = target.value;
        }
      });

      container.addEventListener('input', (e) => {
        const target = e.target;
        const idx = parseInt(target.dataset.index, 10);
        if (isNaN(idx) || !organizedItems[idx]) return;

        if (target.classList.contains('ai-org-title-input')) {
          organizedItems[idx].title = target.value;
        }
      });

      container.addEventListener('click', (e) => {
        const delBtn = e.target.closest('.ai-org-delete-btn');
        if (!delBtn) return;
        const idx = parseInt(delBtn.dataset.index, 10);
        if (isNaN(idx)) return;
        organizedItems.splice(idx, 1);
        renderOrganizeItems();
      });
    }

    const createBtn = document.getElementById('btn-create-organized-items');
    if (createBtn) {
      createBtn.addEventListener('click', saveOrganizedItems);
    }
  }

  return {
    init,
    runAction,
    reviewTextChange,
    discardReview,
    getTargetContext,
    correctGrammar: (text, onApply) => {
      if (typeof text === 'string') {
        window.AIProvider.correctGrammar(text).then(res => {
          showPreviewModal({
            action: 'grammar',
            title: 'Grammar & Spelling Correction',
            subtitle: 'Corrected spelling, punctuation, and capitalization while strictly preserving your exact phrasing.',
            originalText: text,
            refinedText: res,
            context: { onApply },
            allowAppend: false
          });
        }).catch(err => {
          if (err && (err.cancelled || err.fallbackAttempted || err.byokFailed || err.rateLimited || err.idempotentReplay)) return;
          if (window.App && window.App.showToast) window.App.showToast(err.message || 'AI request failed.', 'error');
        });
      } else {
        runAction('grammar');
      }
    },
    refineVoice: (text, onApply) => {
      if (typeof text === 'string') {
        window.AIProvider.refineVoice(text).then(res => {
          showPreviewModal({
            action: 'refine',
            title: 'Voice-Preserved Refinement',
            subtitle: 'Polished into articulate prose while strictly preserving your authentic voice, tone, and rhythm.',
            originalText: text,
            refinedText: res,
            context: { onApply },
            allowAppend: false
          });
        }).catch(err => {
          if (err && (err.cancelled || err.fallbackAttempted || err.byokFailed || err.rateLimited || err.idempotentReplay)) return;
          if (window.App && window.App.showToast) window.App.showToast(err.message || 'AI request failed.', 'error');
        });
      } else {
        runAction('refine');
      }
    },
    summarize: (text, onApply) => {
      if (typeof text === 'string') {
        window.AIProvider.summarize(text).then(res => {
          showPreviewModal({
            action: 'summarize',
            title: 'Summary & Key Takeaways',
            subtitle: 'Core idea and bulleted key takeaways extracted from your note.',
            originalText: text,
            refinedText: res,
            context: { onApply },
            allowAppend: true
          });
        }).catch(err => {
          if (err && (err.cancelled || err.fallbackAttempted || err.byokFailed || err.rateLimited || err.idempotentReplay)) return;
          if (window.App && window.App.showToast) window.App.showToast(err.message || 'AI request failed.', 'error');
        });
      } else {
        runAction('summarize');
      }
    },
    expand: (text, onApply) => {
      if (typeof text === 'string') {
        window.AIProvider.expand(text).then(res => {
          showPreviewModal({
            action: 'expand',
            title: 'Elaborate & Expand Idea',
            subtitle: 'Expands your core thought with practical considerations while preserving your personal voice.',
            originalText: text,
            refinedText: res,
            context: { onApply },
            allowAppend: true
          });
        }).catch(err => {
          if (err && (err.cancelled || err.fallbackAttempted || err.byokFailed || err.rateLimited || err.idempotentReplay)) return;
          if (window.App && window.App.showToast) window.App.showToast(err.message || 'AI request failed.', 'error');
        });
      } else {
        runAction('expand');
      }
    },
    extractTasks: (text) => {
      if (typeof text === 'string') {
        window.AIProvider.extractTasks(text).then(res => {
          let list = [];
          try { list = typeof res === 'string' ? JSON.parse(res) : res; } catch (e) { list = window.AIProvider.extractTasksLocal(text); }
          showTasksModal(list, {});
        }).catch(err => {
          if (err && (err.cancelled || err.fallbackAttempted || err.byokFailed || err.rateLimited || err.idempotentReplay)) return;
          if (window.App && window.App.showToast) window.App.showToast(err.message || 'AI request failed.', 'error');
        });
      } else {
        runAction('tasks');
      }
    },
    organizeBrainDump: (text) => {
      if (typeof text === 'string') {
        window.AIProvider.organizeBrainDump(text).then(res => {
          let parsed = window.AIProvider.safeParseJSON(res, null);
          if (!parsed || (!parsed.tasks && !parsed.goals && !parsed.habits && !parsed.ideas)) {
            parsed = window.AIProvider.organizeBrainDumpLocal(text);
          }
          showOrganizeModal(parsed, {});
        }).catch(err => {
          if (err && (err.cancelled || err.fallbackAttempted || err.byokFailed || err.rateLimited || err.idempotentReplay)) return;
          if (window.App && window.App.showToast) window.App.showToast(err.message || 'AI request failed.', 'error');
        });
      } else {
        runAction('organize_dump');
      }
    }
  };
})();
