/* ============================================
 * Settings Module - Data & Backup / Storage
 * ============================================ */
window.SettingsBackup = (function() {
  function decodeHtmlEntities(str) {
    if (!str) return '';
    return str
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ');
  }

  function htmlToMarkdown(html) {
    if (!html) return '';
    let md = html
      .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n')
      .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n')
      .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n')
      .replace(/<blockquote[^>]*>(.*?)<\/blockquote>/gi, '> $1\n\n')
      .replace(/<pre[^>]*><code[^>]*>(.*?)<\/code><\/pre>/gis, '```\n$1\n```\n\n')
      .replace(/<code[^>]*>(.*?)<\/code>/gi, '`$1`')
      .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
      .replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**')
      .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
      .replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*')
      .replace(/<u[^>]*>(.*?)<\/u>/gi, '_$1_')
      .replace(/<s[^>]*>(.*?)<\/s>/gi, '~~$1~~')
      .replace(/<strike[^>]*>(.*?)<\/strike>/gi, '~~$1~~')
      .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
      .replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n')
      .replace(/<br\s*[\/]?>/gi, '\n')
      .replace(/<[^>]+>/g, '');

    md = decodeHtmlEntities(md);
    return md.replace(/\n{3,}/g, '\n\n').trim();
  }

  function exportNotesToMarkdown() {
    const thoughts = (window.Storage && window.Storage.getData('mj_braindump')) || [];
    const journals = (window.Storage && window.Storage.getData('mj_journal')) || [];
    const goals = (window.Storage && window.Storage.getData('mj_goals')) || [];
    const tasks = (window.Storage && window.Storage.getData('mj_tasks')) || [];

    const dateStr = new Date().toISOString().split('T')[0];
    let md = `# My Journey Workspace Export\n\n`;
    md += `*Exported on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}*\n\n`;
    md += `---\n\n`;

    // Notes
    md += `## Brain Dump & Notes (${thoughts.length})\n\n`;
    if (thoughts.length === 0) {
      md += `*No notes found in workspace.*\n\n`;
    } else {
      thoughts.forEach((item, idx) => {
        const title = item.title ? item.title.trim() : `Note ${idx + 1}`;
        const created = item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '';
        const folder = item.folder ? `Folder: ${item.folder}` : '';
        const tags = (item.tags && item.tags.length > 0) ? `Tags: ${item.tags.map(t => '#' + t).join(' ')}` : '';
        const meta = [created, folder, tags].filter(Boolean).join(' | ');

        md += `### ${title}\n`;
        if (meta) md += `*${meta}*\n\n`;
        md += `${htmlToMarkdown(item.text || '')}\n\n`;
        md += `---\n\n`;
      });
    }

    // Journal
    md += `## Journal Entries (${journals.length})\n\n`;
    if (journals.length === 0) {
      md += `*No journal entries found in workspace.*\n\n`;
    } else {
      journals.forEach(entry => {
        const title = entry.title ? entry.title.trim() : 'Journal Entry';
        const date = entry.date || (entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : '');
        const mood = entry.mood ? `Mood: ${entry.mood}` : '';
        const tags = (entry.tags && entry.tags.length > 0) ? `Tags: ${entry.tags.map(t => '#' + t).join(' ')}` : '';
        const meta = [date, mood, tags].filter(Boolean).join(' | ');

        md += `### ${date} - ${title}\n`;
        if (meta) md += `*${meta}*\n\n`;
        md += `${entry.content || ''}\n\n`;
        md += `---\n\n`;
      });
    }

    // Goals
    md += `## Goals (${goals.length})\n\n`;
    if (goals.length === 0) {
      md += `*No goals recorded.*\n\n`;
    } else {
      goals.forEach(goal => {
        md += `### ${goal.title || 'Untitled Goal'} [Status: ${goal.status || 'active'}]\n`;
        if (goal.description) md += `${goal.description}\n\n`;
        if (goal.deadline) md += `*Deadline: ${goal.deadline}*\n\n`;
        if (goal.milestones && goal.milestones.length > 0) {
          md += `Milestones:\n`;
          goal.milestones.forEach(m => {
            md += `- [${m.completed ? 'x' : ' '}] ${m.text}\n`;
          });
          md += `\n`;
        }
        md += `---\n\n`;
      });
    }

    // Tasks
    md += `## Tasks (${tasks.length})\n\n`;
    if (tasks.length === 0) {
      md += `*No tasks recorded.*\n\n`;
    } else {
      tasks.forEach(t => {
        const check = t.status === 'done' ? 'x' : ' ';
        const priority = t.priority ? ` [Priority: ${t.priority}]` : '';
        const due = t.dueDate ? ` (Due: ${t.dueDate})` : '';
        md += `- [${check}] ${t.title}${priority}${due}\n`;
        if (t.description) md += `  ${t.description}\n`;
      });
      md += `\n`;
    }

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-journey-notes-${dateStr}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    localStorage.setItem('mj_last_export', new Date().toISOString());
    if (window.App && window.App.showToast) {
      window.App.showToast('Markdown notes exported successfully', 'success');
    }
  }

  function exportNotesToTxt() {
    const thoughts = (window.Storage && window.Storage.getData('mj_braindump')) || [];
    const journals = (window.Storage && window.Storage.getData('mj_journal')) || [];
    const tasks = (window.Storage && window.Storage.getData('mj_tasks')) || [];

    const dateStr = new Date().toISOString().split('T')[0];
    let txt = `MY JOURNEY - WORKSPACE ARCHIVE\n`;
    txt += `Exported: ${new Date().toLocaleString()}\n`;
    txt += `============================================================\n\n`;

    txt += `1. BRAIN DUMP & NOTES (${thoughts.length})\n`;
    txt += `------------------------------------------------------------\n\n`;
    thoughts.forEach((item, idx) => {
      txt += `[${idx + 1}] ${item.title || 'Untitled Note'}\n`;
      if (item.createdAt) txt += `Date: ${new Date(item.createdAt).toLocaleString()}\n`;
      if (item.folder) txt += `Folder: ${item.folder}\n`;
      if (item.tags && item.tags.length > 0) txt += `Tags: ${item.tags.join(', ')}\n`;
      txt += `\n${htmlToMarkdown(item.text || '')}\n\n`;
      txt += `--------------------\n\n`;
    });

    txt += `\n2. JOURNAL ENTRIES (${journals.length})\n`;
    txt += `------------------------------------------------------------\n\n`;
    journals.forEach((entry, idx) => {
      txt += `[${idx + 1}] ${entry.date || 'No Date'} - ${entry.title || 'Untitled'}\n`;
      if (entry.mood) txt += `Mood: ${entry.mood}\n`;
      if (entry.tags && entry.tags.length > 0) txt += `Tags: ${entry.tags.join(', ')}\n`;
      txt += `\n${entry.content || ''}\n\n`;
      txt += `--------------------\n\n`;
    });

    txt += `\n3. TASKS\n`;
    txt += `------------------------------------------------------------\n\n`;
    tasks.forEach(t => {
      txt += `[${t.status === 'done' ? 'X' : ' '}] ${t.title}${t.dueDate ? ' (Due: ' + t.dueDate + ')' : ''}\n`;
    });

    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-journey-archive-${dateStr}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    if (window.App && window.App.showToast) {
      window.App.showToast('Text archive exported successfully', 'success');
    }
  }

  function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  function calculateStorageBreakdown() {
    let notesBytes = 0;
    let cacheBytes = 0;
    let settingsBytes = 0;
    let totalBytes = 0;

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      const val = localStorage.getItem(key) || '';
      const size = (key.length + val.length) * 2; // Approximate UTF-16 byte size
      totalBytes += size;

      if (['mj_braindump', 'mj_journal', 'mj_goals', 'mj_tasks', 'mj_events', 'mj_habits'].includes(key)) {
        notesBytes += size;
      } else if (['mj_search_cache', 'mj_ai_cache', 'mj_notes_cache', 'mj_cached_results'].includes(key)) {
        cacheBytes += size;
      } else {
        settingsBytes += size;
      }
    }

    return { notesBytes, cacheBytes, settingsBytes, totalBytes };
  }

  async function updateStorageDisplay() {
    const { notesBytes, cacheBytes, settingsBytes, totalBytes } = calculateStorageBreakdown();

    const usedEl = document.getElementById('storage-used-val');
    const barEl = document.getElementById('storage-bar-fill');
    const notesEl = document.getElementById('storage-notes-badge');
    const cacheEl = document.getElementById('storage-cache-badge');
    const settingsEl = document.getElementById('storage-settings-badge');

    if (usedEl) usedEl.textContent = formatBytes(totalBytes);
    if (notesEl) notesEl.textContent = formatBytes(notesBytes);
    if (cacheEl) cacheEl.textContent = formatBytes(cacheBytes);
    if (settingsEl) settingsEl.textContent = formatBytes(settingsBytes);

    // Approximate browser quota: 5MB for localStorage standard
    const maxQuota = 5 * 1024 * 1024;
    const percentage = Math.min(100, Math.round((totalBytes / maxQuota) * 100));
    if (barEl) {
      barEl.style.width = percentage + '%';
      if (percentage > 85) barEl.style.background = 'var(--accent-danger, #EF4444)';
      else if (percentage > 60) barEl.style.background = 'var(--accent-warning, #F59E0B)';
      else barEl.style.background = 'var(--accent-primary, #2A59FF)';
    }

    // Modern browser StorageManager API if available
    if (navigator.storage && navigator.storage.estimate) {
      try {
        const estimate = await navigator.storage.estimate();
        if (estimate.usage !== undefined && estimate.quota !== undefined) {
          const quotaPercent = Math.round((estimate.usage / estimate.quota) * 100);
          const quotaHint = document.getElementById('storage-quota-hint');
          if (quotaHint) {
            quotaHint.textContent = `Overall Browser Quota: ${formatBytes(estimate.usage)} used of ${formatBytes(estimate.quota)} (${quotaPercent}%)`;
          }
        }
      } catch (e) {
        // Fallback silently
      }
    }
  }

  async function clearAppCache() {
    try {
      localStorage.removeItem('mj_search_cache');
      localStorage.removeItem('mj_ai_cache');

      if ('caches' in window) {
        const keys = await caches.keys();
        for (const key of keys) {
          await caches.delete(key);
        }
      }

      updateStorageDisplay();
      if (window.App && window.App.showToast) {
        window.App.showToast('Temporary cache purged successfully', 'success');
      }
    } catch (err) {
      console.error('Clear cache error:', err);
      if (window.App && window.App.showToast) {
        window.App.showToast('Failed to clear cache', 'error');
      }
    }
  }

  function resetWorkspace() {
    const confirmed = window.confirm(
      'WARNING: This will permanently delete all your notes, thoughts, journal entries, goals, and habits stored in this browser.\n\nAre you sure you want to completely reset your workspace?'
    );

    if (!confirmed) return;

    const doubleConfirm = window.prompt(
      'To confirm irreversible deletion, type RESET in capital letters below:'
    );

    if (doubleConfirm !== 'RESET') {
      if (window.App && window.App.showToast) {
        window.App.showToast('Reset cancelled', 'info');
      }
      return;
    }

    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('mj_') || key.startsWith('app_pin_'))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k));

    if (window.App && window.App.showToast) {
      window.App.showToast('Workspace reset. Reloading app...', 'info');
    }

    setTimeout(() => {
      window.location.reload();
    }, 1200);
  }

  function setupEventListeners() {
    const exportNotesBtn = document.getElementById('btn-export-notes-md');
    if (exportNotesBtn) {
      exportNotesBtn.addEventListener('click', exportNotesToMarkdown);
    }

    const exportTxtBtn = document.getElementById('btn-export-notes-txt');
    if (exportTxtBtn) {
      exportTxtBtn.addEventListener('click', exportNotesToTxt);
    }

    const exportJsonBtn = document.getElementById('btn-export-all-json');
    if (exportJsonBtn) {
      exportJsonBtn.addEventListener('click', () => {
        if (window.Backup) window.Backup.exportAllJSON();
      });
    }

    const importJsonInput = document.getElementById('input-import-json');
    const importJsonBtn = document.getElementById('btn-import-json');
    if (importJsonBtn && importJsonInput) {
      importJsonBtn.addEventListener('click', () => importJsonInput.click());
      importJsonInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (file && window.Backup) {
          window.Backup.importJSONFile(file, () => {
            updateStorageDisplay();
            if (window.Settings && window.Settings.syncControlsWithState) {
              window.Settings.syncControlsWithState();
            }
          });
        }
      });
    }

    const exportTasksCsvBtn = document.getElementById('btn-export-tasks-csv');
    if (exportTasksCsvBtn) {
      exportTasksCsvBtn.addEventListener('click', () => {
        if (window.Backup) window.Backup.exportTasksCSV();
      });
    }

    const exportJournalCsvBtn = document.getElementById('btn-export-journal-csv');
    if (exportJournalCsvBtn) {
      exportJournalCsvBtn.addEventListener('click', () => {
        if (window.Backup) window.Backup.exportJournalCSV();
      });
    }

    const exportAllCsvZipBtn = document.getElementById('btn-export-all-csv-zip');
    if (exportAllCsvZipBtn) {
      exportAllCsvZipBtn.addEventListener('click', () => {
        if (window.Backup) window.Backup.exportAllCSVZip();
      });
    }

    const clearAppCacheBtn = document.getElementById('btn-clear-app-cache');
    if (clearAppCacheBtn) {
      clearAppCacheBtn.addEventListener('click', clearAppCache);
    }

    const wipeWorkspaceBtn = document.getElementById('btn-wipe-workspace');
    if (wipeWorkspaceBtn) {
      wipeWorkspaceBtn.addEventListener('click', resetWorkspace);
    }
  }

  const module = {
    decodeHtmlEntities,
    htmlToMarkdown,
    exportNotesToMarkdown,
    exportNotesToTxt,
    formatBytes,
    calculateStorageBreakdown,
    updateStorageDisplay,
    clearAppCache,
    resetWorkspace,
    setupEventListeners
  };

  if (window.Settings) {
    window.Settings.backup = module;
    window.Settings.updateStorageDisplay = updateStorageDisplay;
    window.Settings.exportNotesToMarkdown = exportNotesToMarkdown;
    window.Settings.exportNotesToTxt = exportNotesToTxt;
  }

  return module;
})();
