window.BrainDump = (function() {
  const container = document.getElementById('section-braindump');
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
  let currentFilter = 'all'; // all, pinned, archived
  let currentFolder = 'all'; // all, or folder name
  let selectedColor = '#FFF9C4';
  let isFormVisible = false;
  let quillInstance = null;

  const colors = ['#FFF9C4', '#B3E5FC', '#C8E6C9', '#F8BBD0', '#E1BEE7', '#FFE0B2'];

  // Single source for Quill toolbar names so they can be translated (Arabic later).
  const QUILL_TOOLBAR_LABELS = {
    bold: 'Bold',
    italic: 'Italic',
    underline: 'Underline',
    strike: 'Strikethrough',
    background: 'Background color',
    bullet: 'Bullet list',
    clean: 'Clear formatting',
    aiAssist: 'AI assist, improve selection',
    voiceDictate: 'Voice dictation'
  };

  function labelQuillToolbar(toolbar) {
    if (!toolbar) return;
    const isAr = window.I18n && window.I18n.getLocale() === 'ar';
    const labels = (isAr && window.I18n) ? {
      bold: window.I18n.t('quill.bold'),
      italic: window.I18n.t('quill.italic'),
      underline: window.I18n.t('quill.underline'),
      strike: window.I18n.t('quill.strike'),
      background: window.I18n.t('quill.background'),
      bullet: window.I18n.t('quill.bullet'),
      clean: window.I18n.t('quill.clean'),
      aiAssist: window.I18n.t('quill.ai_assist'),
      voiceDictate: window.I18n.t('quill.voice_dictate')
    } : QUILL_TOOLBAR_LABELS;
    const named = [
      ['.ql-bold', labels.bold],
      ['.ql-italic', labels.italic],
      ['.ql-underline', labels.underline],
      ['.ql-strike', labels.strike],
      ['.ql-list[value="bullet"], .ql-list[data-value="bullet"]', labels.bullet],
      ['.ql-clean', labels.clean],
      ['.ql-ai-assist', labels.aiAssist],
      ['.ql-voice-dictate', labels.voiceDictate]
    ];
    named.forEach(([selector, label]) => {
      toolbar.querySelectorAll(selector).forEach((el) => {
        el.setAttribute('aria-label', label);
        el.setAttribute('title', label);
      });
    });
    toolbar.querySelectorAll('.ql-background > .ql-picker-label').forEach((el) => {
      el.setAttribute('aria-label', labels.background);
      el.setAttribute('title', labels.background);
    });
    toolbar.querySelectorAll('svg').forEach((svg) => {
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
    });
  }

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
        update(() => {
          isFormVisible = !isFormVisible;
          if (isFormVisible && window.Settings) {
            selectedColor = window.Settings.getNoteSetting('defaultColor') || '#FFF9C4';
          }
        });
        return;
      }
      if (e.target.closest('.color-circle')) {
        const circle = e.target.closest('.color-circle');
        selectedColor = circle.dataset.color;
        const titleInput = container.querySelector('#thought-title');
        const currentTitle = titleInput ? titleInput.value : '';
        const currentHtml = quillInstance ? quillInstance.root.innerHTML : '';
        
        const doRender = () => {
          render();
          if (isFormVisible) {
            container.querySelector('#thought-title').value = currentTitle;
            if (quillInstance && currentHtml !== '<p><br></p>') {
              quillInstance.root.innerHTML = currentHtml;
            }
          }
        };

        if (document.startViewTransition) document.startViewTransition(doRender);
        else doRender();
        return;
      }
      if (e.target.closest('#save-thought')) {
        const title = container.querySelector('#thought-title').value.trim();
        const textHTML = quillInstance ? quillInstance.root.innerHTML : '';
        const plainText = quillInstance ? quillInstance.getText().trim() : '';
        const folder = container.querySelector('#thought-folder') ? container.querySelector('#thought-folder').value : '';
        
        if (plainText) {
          (async () => {
            if (window.AINotes) {
              const saveBtn = e.target.closest('#save-thought');
              const origText = saveBtn.innerHTML;
              saveBtn.innerHTML = t('braindump.saving', 'Saving...');
              saveBtn.disabled = true;
              
              const dupe = await window.AINotes.checkDuplicate(plainText);
              if (dupe) {
                window.App.showToast(t('braindump.note_saved_similar_warning', 'Note saved! Warning: You might already have a similar note.'), 'warning');
              } else {
                window.App.showToast(t('braindump.thought_saved', 'Thought saved!'), 'success');
              }
              
              saveBtn.innerHTML = origText;
              saveBtn.disabled = false;
            } else {
              window.App.showToast(t('braindump.thought_saved', 'Thought saved!'), 'success');
            }

            let savedId = null;
            update(() => {
              const newItem = window.MJStorage.addItem('mj_braindump', {
                title: title || '', text: textHTML, color: selectedColor, pinned: false, archived: false, folder: folder, tags: []
              });
              savedId = newItem.id;
              isFormVisible = false;
              selectedColor = '#FFF9C4';
              quillInstance = null;
            });
            
            // Queue an embeddings update in background
            if (window.AISearch && window.AISearch.isReady) {
              window.AISearch.updateEmbeddings();
            }

            // Auto-tag & Auto-title in background (if enabled in AI settings)
            const aiSettings = window.AIProvider ? window.AIProvider.getSettings() : null;
            if (window.AINotes && savedId && aiSettings && aiSettings.autoMetadata === true) {
              const promises = [];
              promises.push(window.AINotes.autoTag(plainText).catch(() => []));
              if (!title) {
                promises.push(window.AINotes.autoTitle(plainText).catch(() => ''));
              } else {
                promises.push(Promise.resolve(''));
              }
              Promise.all(promises).then(([suggestedTags, suggestedTitle]) => {
                const hasTags = Array.isArray(suggestedTags) && suggestedTags.length > 0;
                const hasTitle = Boolean(suggestedTitle && String(suggestedTitle).trim());
                if (!hasTags && !hasTitle) return;

                if (window.AINotes && typeof window.AINotes.previewMetadata === 'function') {
                  window.AINotes.previewMetadata({
                    collection: 'mj_braindump',
                    id: savedId,
                    title: hasTitle ? String(suggestedTitle).trim() : null,
                    tags: hasTags ? suggestedTags : null,
                    onApply: () => {
                      if (document.getElementById('section-braindump')?.classList.contains('active')) {
                        render();
                      }
                      if (document.getElementById('section-dashboard')?.classList.contains('active')) {
                        if (window.Dashboard && typeof window.Dashboard.render === 'function') {
                          window.Dashboard.render();
                        }
                      }
                    }
                  });
                }
              }).catch(err => console.warn('Auto-metadata failed for braindump', err));
            }
          })();
        }
      }
      if (e.target.closest('#open-add-folder-btn')) {
        const titleEl = document.getElementById('folder-form-modal-title');
        if (titleEl) titleEl.textContent = t('braindump.new_folder');
        const badgeIcon = document.getElementById('folder-form-modal-icon');
        if (badgeIcon) badgeIcon.setAttribute('data-lucide', 'folder-plus');
        document.getElementById('folder-name-input').value = '';
        document.getElementById('folder-old-name').value = '';
        window.App.openModal('modal-folder-form');
        setTimeout(() => document.getElementById('folder-name-input').focus(), 150);
        if (window.lucide) window.lucide.createIcons();
        return;
      }
      if (e.target.closest('.rename-folder-btn')) {
        e.stopPropagation();
        const fName = e.target.closest('.rename-folder-btn').dataset.folder;
        const titleEl = document.getElementById('folder-form-modal-title');
        if (titleEl) titleEl.textContent = t('braindump.rename_folder', 'Rename Folder');
        const badgeIcon = document.getElementById('folder-form-modal-icon');
        if (badgeIcon) badgeIcon.setAttribute('data-lucide', 'edit-2');
        document.getElementById('folder-name-input').value = fName;
        document.getElementById('folder-old-name').value = fName;
        window.App.openModal('modal-folder-form');
        setTimeout(() => document.getElementById('folder-name-input').focus(), 150);
        if (window.lucide) window.lucide.createIcons();
        return;
      }
      if (e.target.closest('.delete-folder-btn')) {
        e.stopPropagation();
        const fName = e.target.closest('.delete-folder-btn').dataset.folder;
        window.App.confirmDelete(() => {
          window.Folders.deleteFolder(fName);
          window.App.showToast(t('braindump.folder_deleted', 'Folder "{name}" deleted. Notes moved to General.', { name: fName }), 'info');
          currentFolder = 'all';
          render();
        });
        return;
      }
      if (e.target.closest('.folder-tab-pill')) {
        const pill = e.target.closest('.folder-tab-pill');
        update(() => {
          currentFolder = pill.dataset.folder;
        });
        return;
      }
      if (e.target.closest('.filter-btn')) {
        update(() => {
          currentFilter = e.target.closest('.filter-btn').dataset.filter;
        });
        return;
      }
      if (e.target.closest('.view-toggle-btn')) {
        const vBtn = e.target.closest('.view-toggle-btn');
        const view = vBtn.dataset.view;
        if (window.Settings && window.Settings.setNoteSetting) {
          window.Settings.setNoteSetting('defaultView', view);
        }
        update(() => render());
        return;
      }
      if (e.target.closest('.share-card-btn')) {
        e.stopPropagation();
        const id = e.target.closest('.braindump-card').dataset.id;
        const item = window.MJStorage.getItem('mj_braindump', id);
        if (item && window.Share) {
          window.Share.openCardModal({
            title: item.title || '',
            text: item.text,
            date: new Date(item.createdAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }),
            theme: 'yellow'
          });
        }
        return;
      }
      if (e.target.closest('.pin-btn')) {
        e.stopPropagation();
        update(() => {
          const id = e.target.closest('.braindump-card').dataset.id;
          const item = window.MJStorage.getItem('mj_braindump', id);
          window.MJStorage.updateItem('mj_braindump', id, { pinned: !item.pinned });
        });
        return;
      }
      if (e.target.closest('.archive-btn')) {
        e.stopPropagation();
        update(() => {
          const id = e.target.closest('.braindump-card').dataset.id;
          const item = window.MJStorage.getItem('mj_braindump', id);
          window.MJStorage.updateItem('mj_braindump', id, { archived: !item.archived });
        });
        return;
      }
      if (e.target.closest('.delete-btn')) {
        e.stopPropagation();
        const id = e.target.closest('.braindump-card').dataset.id;
        const shouldConfirm = window.Settings ? (window.Settings.getNoteSetting('confirmDelete') !== false) : true;
        if (shouldConfirm) {
          window.App.confirmDelete(() => {
            update(() => {
              window.MJStorage.deleteItem('mj_braindump', id);
            });
          });
        } else {
          update(() => {
            window.MJStorage.deleteItem('mj_braindump', id);
          });
          window.App.showToast(t('braindump.note_deleted', 'Note deleted'), 'info');
        }
        return;
      }
            if (e.target.closest('#quick-folder-trigger')) {
        e.stopPropagation();
        const menu = document.getElementById('quick-folder-dropdown-menu');
        if (menu) menu.classList.toggle('open');
        return;
      }
      if (e.target.closest('#quick-folder-dropdown-menu .custom-folder-option')) {
        e.stopPropagation();
        const opt = e.target.closest('.custom-folder-option');
        const selected = opt.dataset.folder;
        const hiddenInput = document.getElementById('thought-folder');
        const labelEl = document.getElementById('quick-folder-selected-name');
        if (hiddenInput) hiddenInput.value = selected;
        if (labelEl) labelEl.textContent = selected || t('braindump.general_folder', 'General');
        populateFolderDropdownMenu(document.getElementById('quick-folder-dropdown-menu'), selected);
        document.getElementById('quick-folder-dropdown-menu').classList.remove('open');
        return;
      }
      if (e.target.closest('#quick-folder-dropdown-menu #dropdown-new-folder-action')) {
        e.stopPropagation();
        document.getElementById('quick-folder-dropdown-menu').classList.remove('open');
        document.getElementById('open-add-folder-btn').click();
        return;
      }
      if (!e.target.closest('#quick-folder-dropdown-container')) {
        const qMenu = document.getElementById('quick-folder-dropdown-menu');
        if (qMenu && qMenu.classList.contains('open')) {
          qMenu.classList.remove('open');
        }
      }
      if (e.target.closest('.braindump-card')) {
        const id = e.target.closest('.braindump-card').dataset.id;
        openThoughtModal(id);
      }
    });

    const viewModal = document.getElementById('modal-view-braindump');
    if (viewModal) {
      viewModal.addEventListener('click', function(e) {
        if (e.target.closest('#view-folder-dropdown-trigger')) {
          e.stopPropagation();
          const menu = document.getElementById('view-folder-dropdown-menu');
          if (menu) menu.classList.toggle('open');
          return;
        }
        if (e.target.closest('#view-folder-dropdown-menu .custom-folder-option')) {
          e.stopPropagation();
          const opt = e.target.closest('.custom-folder-option');
          const selected = opt.dataset.folder;
          const hiddenInput = document.getElementById('view-braindump-folder');
          const labelEl = document.getElementById('view-folder-selected-name');
          if (hiddenInput) hiddenInput.value = selected;
          if (labelEl) labelEl.textContent = selected || t('braindump.general_folder', 'General');
          populateFolderDropdownMenu(document.getElementById('view-folder-dropdown-menu'), selected);
          document.getElementById('view-folder-dropdown-menu').classList.remove('open');
          return;
        }
        if (e.target.closest('#view-folder-dropdown-menu #dropdown-new-folder-action')) {
          e.stopPropagation();
          document.getElementById('view-folder-dropdown-menu').classList.remove('open');
          const titleEl = document.getElementById('folder-form-modal-title');
          if (titleEl) titleEl.textContent = t('braindump.new_folder', 'New Folder');
          const badgeIcon = document.getElementById('folder-form-modal-icon');
          if (badgeIcon) badgeIcon.setAttribute('data-lucide', 'folder-plus');
          document.getElementById('folder-name-input').value = '';
          document.getElementById('folder-old-name').value = '';
          window.App.openModal('modal-folder-form');
          setTimeout(() => document.getElementById('folder-name-input').focus(), 150);
          if (window.lucide) window.lucide.createIcons();
          return;
        }
        if (!e.target.closest('#view-folder-dropdown-container')) {
          const menu = document.getElementById('view-folder-dropdown-menu');
          if (menu) menu.classList.remove('open');
        }
      });
    }
  }

  async function replaceSelectionWithReview(quill, triggerEl) {
    if (!quill) return;
    const range = quill.getSelection();
    if (!range || range.length === 0) {
      window.App.showToast(t('braindump.highlight_text_ai', 'Highlight some text first to use AI assist.'), 'warning');
      return;
    }

    const textToImprove = quill.getText(range.index, range.length);
    if (!textToImprove.trim()) return;
    const index = range.index;
    const length = range.length;

    if (!window.AIProvider || typeof window.AIProvider.improve !== 'function') {
      window.App.showToast(t('braindump.ai_unavailable', 'AI is unavailable. The text was not changed.'), 'error');
      return;
    }

    window.App.showToast(t('braindump.ai_improving', 'AI is improving text...'), 'success');

    try {
      const improvedText = await window.AIProvider.improve(textToImprove);
      if (!window.AIAssistant || typeof window.AIAssistant.reviewTextChange !== 'function') {
        window.App.showToast(t('braindump.review_open_failed', 'Could not open review. The text was not changed.'), 'error');
        return;
      }
      if (triggerEl && typeof triggerEl.focus === 'function') triggerEl.focus();
      window.AIAssistant.reviewTextChange({
        before: textToImprove,
        after: improvedText,
        subtitle: 'Highlighted text stays as it is until you choose Apply.',
        onApply(finalText) {
          quill.deleteText(index, length);
          quill.insertText(index, finalText, { 'background': '#FFF9C4' });
        }
      });
    } catch (err) {
      if (err && (err.cancelled || err.fallbackAttempted || err.byokFailed || err.rateLimited)) {
        return;
      }
      window.App.showToast(err.message, 'error');
    }
  }

  async function handleAIAssist(e) {
    e.preventDefault();
    await replaceSelectionWithReview(quillInstance, e.currentTarget);
  }

  function populateFolderDropdownMenu(menuEl, activeFolder) {
    if (!menuEl) return;
    const folders = window.Folders ? window.Folders.getFolders() : ['Ideas', 'Work', 'Personal'];
    const active = activeFolder || '';

    menuEl.innerHTML = `
      <button type="button" class="custom-folder-option ${!active ? 'active' : ''}" data-folder="">
        <span class="opt-left"><i data-lucide="inbox"></i> General</span>
        ${!active ? '<i data-lucide="check" class="opt-check"></i>' : ''}
      </button>
      ${folders.map(f => `
        <button type="button" class="custom-folder-option ${active === f ? 'active' : ''}" data-folder="${window.escapeHTML(f)}">
          <span class="opt-left"><i data-lucide="folder"></i> ${window.escapeHTML(f)}</span>
          ${active === f ? '<i data-lucide="check" class="opt-check"></i>' : ''}
        </button>
      `).join('')}
      <div class="custom-folder-divider"></div>
      <button type="button" class="custom-folder-new-action" id="dropdown-new-folder-action">
        <i data-lucide="plus"></i> New Folder...
      </button>
    `;

    if (window.lucide) window.lucide.createIcons({ root: menuEl });
  }

  function openThoughtModal(id) {
    const item = window.MJStorage.getItem('mj_braindump', id);
    if (!item) return;
    
    const modal = document.getElementById('modal-view-braindump');
    modal.dataset.id = id;
    modal.querySelector('#view-braindump-title').value = item.title || '';
    
    if (window.Quill && !window.modalQuillInstance) {
      window.modalQuillInstance = new Quill('#view-braindump-editor', {
        theme: 'snow',
        modules: {
          toolbar: [
            ['bold', 'italic', 'underline', 'strike'],
            [{ 'background': [] }],
            [{ 'list': 'bullet' }],
            ['clean'],
            ['ai-assist', 'voice-dictate']
          ]
        }
      });
        window.modalQuillInstance.root.setAttribute('dir', 'auto');

      
      const toolbar = modal.querySelector('.ql-toolbar');
      if(toolbar) {
        toolbar.style.border = 'none';
        toolbar.style.borderBottom = 'none';
      }
      const container = modal.querySelector('.ql-container');
      if(container) container.style.border = 'none';

      const aiBtn = modal.querySelector('.ql-ai-assist');
      if (aiBtn) {
         aiBtn.innerHTML = '<i data-lucide="sparkles" style="width: 14px; height: 14px; pointer-events: none; color: inherit;"></i>';
         aiBtn.style.display = 'flex';
         aiBtn.style.alignItems = 'center';
         aiBtn.style.justifyContent = 'center';
         aiBtn.addEventListener('click', (evt) => {
           evt.preventDefault();
           replaceSelectionWithReview(window.modalQuillInstance, aiBtn);
         });
      }

      const voiceBtn = modal.querySelector('.ql-voice-dictate');
      if (voiceBtn && window.Voice && window.Voice.isSupported) {
         voiceBtn.innerHTML = '<i data-lucide="mic" style="width: 14px; height: 14px; pointer-events: none; color: inherit;"></i>';
         voiceBtn.style.display = 'flex';
         voiceBtn.style.alignItems = 'center';
         voiceBtn.style.justifyContent = 'center';
         voiceBtn.addEventListener('click', (evt) => {
           evt.preventDefault();
           if (window.Voice.isRecording) {
             window.Voice.stop();
             voiceBtn.classList.remove('recording');
             voiceBtn.style.color = '';
           } else {
             voiceBtn.classList.add('recording');
             voiceBtn.style.color = 'red';
             window.App.showToast(t('braindump.listening', 'Listening...'), 'info');
             window.Voice.start((final, interim) => {
               if (final && !interim) {
                 const range = window.modalQuillInstance.getSelection(true);
                 window.modalQuillInstance.insertText(range.index, final + ' ');
               }
             }, () => {
               voiceBtn.classList.remove('recording');
               voiceBtn.style.color = '';
             });
           }
         });
      }

      if (window.lucide) window.lucide.createIcons({ root: toolbar });
      labelQuillToolbar(toolbar);
    }
    
    if (window.modalQuillInstance) {
       window.modalQuillInstance.root.innerHTML = window.sanitizeHTML(item.text);
    } else {
       document.getElementById('view-braindump-editor').innerHTML = window.sanitizeHTML(item.text);
    }

    document.getElementById('view-braindump-date').textContent = new Date(item.createdAt).toLocaleDateString();
    
    // Populate and sync custom folder dropdown in modal
    const modalMenu = document.getElementById('view-folder-dropdown-menu');
    const modalHidden = document.getElementById('view-braindump-folder');
    const modalLabel = document.getElementById('view-folder-selected-name');
    if (modalHidden && modalLabel) {
      modalHidden.value = item.folder || '';
      modalLabel.textContent = item.folder || t('braindump.general_folder', 'General');
      populateFolderDropdownMenu(modalMenu, item.folder || '');
    }
    
    const modalContent = modal.querySelector('.modal-content');
    const isDark = document.body.dataset.theme === 'dark';
    if (isDark) {
      modalContent.style.backgroundColor = 'var(--bg-secondary)';
      modalContent.style.color = 'var(--text-primary)';
      modalContent.style.borderLeft = '6px solid ' + (item.color || 'var(--accent-primary)');
    } else {
      modalContent.style.backgroundColor = item.color || '#FFF9C4';
      modalContent.style.color = '#1a1a1a';
      modalContent.style.borderLeft = 'none';
    }
    
    // Render related notes
    const relatedContainer = document.getElementById('view-braindump-related');
    const relatedList = document.getElementById('view-braindump-related-list');
    if (relatedContainer && relatedList) {
      relatedContainer.style.display = 'none'; // hide until loaded
      relatedList.innerHTML = '<span style="font-size: 0.85rem; opacity: 0.7;">Searching vault...</span>';
      
      if (window.AINotes) {
        window.AINotes.findRelated(item.text, id, 3).then(related => {
          if (related.length > 0) {
            relatedContainer.style.display = 'block';
            relatedList.innerHTML = related.map(r => `
              <div class="related-thought-item" data-id="${window.escapeHTML(r.id)}" style="background: var(--bg-tertiary); padding: 0.5rem; border-radius: var(--radius-sm); font-size: 0.85rem; cursor: pointer; border: 1px solid var(--border); color: var(--text-primary);">
                <strong style="display:block; margin-bottom: 2px;">${window.escapeHTML(r.rawItem?.title || 'Thought')} <span style="opacity: 0.5; font-size: 0.7rem; font-weight: normal;">(Match: ${Math.round(r.score * 100)}%)</span></strong>
                <span style="opacity: 0.8; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${window.escapeHTML(r.rawItem?.text ? r.rawItem.text.replace(/<[^>]*>?/gm, '') : r.text)}</span>
              </div>
            `).join('');
            relatedList.onclick = (evt) => {
              const itemEl = evt.target.closest('.related-thought-item');
              if (itemEl && itemEl.dataset.id) {
                const targetId = itemEl.dataset.id;
                window.App.closeModal('modal-view-braindump');
                setTimeout(() => window.BrainDump.openThoughtModal(targetId), 300);
              }
            };
          } else {
            relatedContainer.style.display = 'none';
          }
        });
      }
    }

    window.App.openModal('modal-view-braindump');
  }

  function render() {
    const folders = window.Folders ? window.Folders.getFolders() : ['Ideas', 'Work', 'Personal'];
    const allThoughts = window.MJStorage.getData('mj_braindump');
    
    // Preserve draft if form is open before rebuilding HTML
    const draftTitle = isFormVisible && container.querySelector('#thought-title') ? container.querySelector('#thought-title').value : '';
    const draftHtml = isFormVisible && quillInstance ? quillInstance.root.innerHTML : '';
    const draftFolder = isFormVisible && container.querySelector('#thought-folder') ? container.querySelector('#thought-folder').value : '';

    // Folder filtering
    let filtered = allThoughts;
    if (currentFolder !== 'all') {
      filtered = filtered.filter(t => (t.folder || '') === currentFolder);
    }

    // Status filtering (all, pinned, archived)
    if (currentFilter === 'all') filtered = filtered.filter(t => !t.archived);
    if (currentFilter === 'pinned') filtered = filtered.filter(t => t.pinned && !t.archived);
    if (currentFilter === 'archived') filtered = filtered.filter(t => t.archived);

    const sortMode = window.Settings ? (window.Settings.getNoteSetting('defaultSort') || 'created_desc') : 'created_desc';
    const viewMode = window.Settings ? (window.Settings.getNoteSetting('defaultView') || 'grid') : 'grid';
    const showPreview = window.Settings ? (window.Settings.getNoteSetting('showPreview') !== false) : true;
    const showTimestamps = window.Settings ? (window.Settings.getNoteSetting('showTimestamps') !== false) : true;

    filtered.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sortMode === 'edited_desc') {
        const timeA = new Date(a.updatedAt || a.createdAt);
        const timeB = new Date(b.updatedAt || b.createdAt);
        return timeB - timeA;
      }
      if (sortMode === 'alpha_asc') {
        const titleA = (a.title || a.text || '').replace(/<[^>]*>?/gm, '').toLowerCase();
        const titleB = (b.title || b.text || '').replace(/<[^>]*>?/gm, '').toLowerCase();
        return titleA.localeCompare(titleB);
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    const activeThoughts = allThoughts.filter(t => !t.archived);
    const allCount = activeThoughts.length;

    let html = `
      <div class="section-header" style="align-items: flex-start;">
        <div>
          <h2 class="section-title">${t('braindump.title')}</h2>
          <p style="color: var(--text-secondary); margin-top: 0.5rem; max-width: 600px; font-size: 0.95rem;">${t('braindump.subtitle')}</p>
        </div>
        <button id="toggle-form-btn" class="btn btn-primary" style="flex-shrink: 0;">
          ${isFormVisible ? '<i data-lucide="x"></i> ' + t('braindump.close_form') : '<i data-lucide="plus"></i> ' + t('braindump.add_thought')}
        </button>
      </div>

      <!-- Folder Bar -->
      <div class="folder-bar-container">
        <div class="folder-tabs-strip">
          <button class="folder-tab-pill ${currentFolder === 'all' ? 'active' : ''}" data-folder="all">
            <i data-lucide="layout-grid" style="width: 14px; height: 14px;"></i>
            ${t('braindump.all_notes')}
            <span class="folder-count">${allCount}</span>
          </button>
          ${folders.map(f => {
            const count = activeThoughts.filter(t => t.folder === f).length;
            const isActive = currentFolder === f;
            return `
              <button class="folder-tab-pill ${isActive ? 'active' : ''}" data-folder="${f}">
                <i data-lucide="folder" style="width: 14px; height: 14px;"></i>
                ${f}
                <span class="folder-count">${count}</span>
                ${isActive ? `
                  <span class="folder-tab-action rename-folder-btn" data-folder="${f}" title="Rename folder">
                    <i data-lucide="edit-2" style="width: 12px; height: 12px;"></i>
                  </span>
                  <span class="folder-tab-action delete-folder-btn" data-folder="${f}" title="Delete folder">
                    <i data-lucide="trash-2" style="width: 12px; height: 12px;"></i>
                  </span>
                ` : ''}
              </button>
            `;
          }).join('')}
          <button id="open-add-folder-btn" class="add-folder-pill" title="Create new folder">
            <i data-lucide="plus" style="width: 13px; height: 13px;"></i>
            New Folder
          </button>
        </div>
      </div>

      ${isFormVisible ? `
      <div class="card braindump-quick-add-card" style="padding: 1.5rem; margin-bottom: 2rem; position: relative; z-index: 50; animation: fadeIn var(--transition-fast);">
        <input type="text" id="thought-title" class="input" dir="auto" placeholder="${t('braindump.thought_title_placeholder')}" style="margin-bottom: 1rem;">
        <div class="ai-assistant-toolbar" id="quick-braindump-ai-toolbar" style="margin-bottom: 0.75rem;">
          <span class="ai-toolbar-label"><i data-lucide="sparkles"></i> ${t('braindump.ai_assistant')}</span>
          <button type="button" class="ai-toolbar-btn" data-ai-action="grammar" data-target="quick-add" title="Correct grammar and spelling while strictly preserving your voice">
            <i data-lucide="check-check"></i> ${t('braindump.fix_grammar')}
          </button>
          <button type="button" class="ai-toolbar-btn" data-ai-action="refine" data-target="quick-add" title="Refine into articulate prose while strictly preserving your voice">
            <i data-lucide="sparkles"></i> ${t('braindump.refine_voice')}
          </button>
          <button type="button" class="ai-toolbar-btn" data-ai-action="summarize" data-target="quick-add" title="Summarize into core idea and key takeaways">
            <i data-lucide="file-text"></i> ${t('braindump.summarize')}
          </button>
          <button type="button" class="ai-toolbar-btn" data-ai-action="tasks" data-target="quick-add" title="Extract actionable to-dos into your task manager">
            <i data-lucide="list-todo"></i> ${t('braindump.extract_tasks')}
          </button>
        </div>
        <div id="thought-input-container" style="margin-bottom: 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border); overflow: hidden; background: var(--bg-secondary);">
           <div id="thought-input" style="min-height: 120px; font-family: var(--font-body); font-size: 1rem;" dir="auto"></div>
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 1rem; flex-wrap: wrap; gap: 1rem;">
          <div style="display: flex; align-items: center; gap: 1.25rem; flex-wrap: wrap;">
            <div style="display: flex; gap: 0.5rem;">
              <div role="radiogroup" aria-label="Note card color" style="display: flex; gap: 0.5rem;">
              ${colors.map(c => `
                <button type="button" class="color-circle ${c === selectedColor ? 'selected' : ''}" data-color="${c}" role="radio" aria-checked="${c === selectedColor}" aria-label="Card color ${c}" style="width: 24px; height: 24px; border-radius: 50%; background-color: ${c}; cursor: pointer; border: ${c === selectedColor ? '2px solid var(--text-primary)' : '1px solid var(--border)'}; padding: 0;"></button>
              `).join('')}
            </div>
            </div>
            <div class="custom-folder-dropdown" id="quick-folder-dropdown-container">
              <button type="button" class="custom-folder-trigger" id="quick-folder-trigger" title="Select folder">
                <i data-lucide="folder"></i>
                <span id="quick-folder-selected-name">${window.escapeHTML(currentFolder === 'all' ? 'General' : currentFolder)}</span>
                <i data-lucide="chevron-down" id="quick-folder-chevron"></i>
              </button>
              <div class="custom-folder-menu open-up" id="quick-folder-dropdown-menu"></div>
              <input type="hidden" id="thought-folder" value="${window.escapeHTML(currentFolder === 'all' ? '' : currentFolder)}">
            </div>
          </div>
          <button id="save-thought" class="btn btn-primary">${t('braindump.save_thought')}</button>
        </div>
      </div>
      ` : ''}

      <div class="filter-bar" style="margin-bottom: 1.5rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
        <div style="display: flex; gap: 0.5rem;" role="tablist" aria-label="Note status filters">
          <button type="button" class="btn filter-btn ${currentFilter === 'all' ? 'btn-primary' : 'btn-secondary'}" data-filter="all" role="tab" aria-selected="${currentFilter === 'all'}">All</button>
          <button type="button" class="btn filter-btn ${currentFilter === 'pinned' ? 'btn-primary' : 'btn-secondary'}" data-filter="pinned" role="tab" aria-selected="${currentFilter === 'pinned'}">${t('braindump.filter_pinned')}</button>
          <button type="button" class="btn filter-btn ${currentFilter === 'archived' ? 'btn-primary' : 'btn-secondary'}" data-filter="archived" role="tab" aria-selected="${currentFilter === 'archived'}">${t('braindump.filter_archived')}</button>
        </div>
        <div class="view-toggle-container" role="tablist" aria-label="View layout" style="display: flex; align-items: center; gap: 4px; background: var(--bg-tertiary); padding: 3px; border-radius: var(--radius-sm); border: 1px solid var(--border);">
          <button type="button" class="view-toggle-btn ${viewMode === 'grid' ? 'active' : ''}" data-view="grid" title="Grid View" role="tab" aria-selected="${viewMode === 'grid'}" aria-label="Grid layout" style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: 4px; border: none; font-size: 0.8rem; font-weight: 500; cursor: pointer; background: ${viewMode === 'grid' ? 'var(--bg-secondary)' : 'transparent'}; color: var(--text-primary); box-shadow: ${viewMode === 'grid' ? 'var(--shadow-sm)' : 'none'};">
            <i data-lucide="layout-grid" style="width: 14px; height: 14px;"></i>
            <span>${t('braindump.view_grid')}</span>
          </button>
          <button type="button" class="view-toggle-btn ${viewMode === 'list' ? 'active' : ''}" data-view="list" title="List View" role="tab" aria-selected="${viewMode === 'list'}" aria-label="List layout" style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: 4px; border: none; font-size: 0.8rem; font-weight: 500; cursor: pointer; background: ${viewMode === 'list' ? 'var(--bg-secondary)' : 'transparent'}; color: var(--text-primary); box-shadow: ${viewMode === 'list' ? 'var(--shadow-sm)' : 'none'};">
            <i data-lucide="list" style="width: 14px; height: 14px;"></i>
            <span>${t('braindump.view_list')}</span>
          </button>
        </div>
      </div>

      <div class="braindump-grid ${viewMode === 'list' ? 'braindump-list-view' : ''}">
        ${filtered.length === 0 ? `<p class="empty-state" style="grid-column: 1 / -1; text-align: center;">${t('braindump.no_thoughts_found')}</p>` : filtered.map(thought => {
          if (viewMode === 'list') {
            const cleanSnippet = (thought.text || '').replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim();
            const displayTitle = thought.title ? window.escapeHTML(thought.title) : (cleanSnippet ? window.escapeHTML(cleanSnippet.slice(0, 45)) : 'Untitled Note');
            const snippetText = thought.title ? cleanSnippet : cleanSnippet.slice(45);
            return `
            <div class="braindump-card braindump-list-item card" data-id="${window.escapeHTML(thought.id)}" style="border-left-color: ${window.escapeHTML(thought.color || '#FFF9C4')}; cursor: pointer; position: relative; view-transition-name: braindump-${window.escapeHTML(thought.id)};">
              <div class="list-item-left">
                ${thought.pinned ? `<span class="list-pin-indicator" title="Pinned note"><i data-lucide="pin" style="width: 13px; height: 13px; fill: currentColor;"></i></span>` : ''}
                <span class="list-item-title" dir="auto">${displayTitle}</span>
                ${snippetText ? `
                  <span class="list-item-separator">—</span>
                  <span class="list-item-snippet" dir="auto">${window.escapeHTML(snippetText)}</span>
                ` : ''}
              </div>
              <div class="list-item-right">
                ${thought.folder ? `<span class="thought-folder-tag"><i data-lucide="folder" style="width: 11px; height: 11px;"></i> ${window.escapeHTML(thought.folder)}</span>` : ''}
                ${showTimestamps ? `<span class="list-item-date">${new Date(thought.createdAt).toLocaleDateString()}</span>` : ''}
                <div class="list-item-actions">
                  <button class="btn-icon share-card-btn" title="Share as card" aria-label="Share note as card" style="background:none;border:none;cursor:pointer;"><i data-lucide="share-2"></i></button>
                  <button class="btn-icon pin-btn ${thought.pinned ? 'is-pinned' : ''}" title="${thought.pinned ? 'Unpin' : 'Pin'}" aria-label="${thought.pinned ? 'Unpin note' : 'Pin note'}" aria-pressed="${!!thought.pinned}" style="background:none;border:none;cursor:pointer;"><i data-lucide="pin" style="${thought.pinned ? 'fill: currentColor;' : ''}"></i></button>
                  <button class="btn-icon archive-btn ${thought.archived ? 'is-archived' : ''}" title="Archive note" aria-label="${thought.archived ? 'Unarchive note' : 'Archive note'}" aria-pressed="${!!thought.archived}" style="background:none;border:none;cursor:pointer;"><i data-lucide="archive" style="color: ${thought.archived ? 'var(--accent-primary)' : 'inherit'}"></i></button>
                  <button class="btn-icon delete-btn" title="Delete note" aria-label="Delete note" style="background:none;border:none;cursor:pointer;"><i data-lucide="trash-2"></i></button>
                </div>
              </div>
            </div>
            `;
          }

          return `
          <div class="braindump-card card" data-id="${window.escapeHTML(thought.id)}" style="background-color: ${window.escapeHTML(thought.color)}; cursor: pointer; position: relative; view-transition-name: braindump-${window.escapeHTML(thought.id)};">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.5rem;">
              <div>
                ${thought.pinned ? `<div style="display: inline-flex; align-items: center; gap: 4px; background: rgba(0,0,0,0.08); padding: 4px 8px; border-radius: 12px; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); margin-bottom: 0.5rem;"><i data-lucide="pin" style="width: 12px; height: 12px; fill: currentColor;"></i> Pinned</div>` : ''}
              </div>
              <div style="display: flex; gap: 0.5rem;">
                <button class="btn-icon share-card-btn" title="Share as card" style="background:none;border:none;cursor:pointer;"><i data-lucide="share-2"></i></button>
                <button class="btn-icon pin-btn" title="${thought.pinned ? 'Unpin' : 'Pin'}" style="${thought.pinned ? 'background: var(--text-primary); color: var(--bg-primary);' : ''}"><i data-lucide="pin" style="${thought.pinned ? 'fill: currentColor;' : ''}"></i></button>
                <button class="btn-icon archive-btn" title="Archive note"><i data-lucide="archive" style="color: ${thought.archived ? 'var(--accent-primary)' : 'inherit'}"></i></button>
                <button class="btn-icon delete-btn" title="Delete note"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
            ${thought.title ? `<h3 style="margin-top: 0; margin-bottom: 0.5rem; font-size: 1.2rem;" dir="auto">${window.escapeHTML(thought.title)}</h3>` : ''}
            ${showPreview ? `<div class="braindump-content quill-content" style="margin-bottom: 1rem;" dir="auto">${window.sanitizeHTML(thought.text)}</div>` : ''}
            <div style="display: flex; justify-content: space-between; align-items: center; opacity: 0.8; font-size: 0.8rem; flex-wrap: wrap; gap: 0.5rem;">
              ${showTimestamps ? `<span style="opacity: 0.7;">${new Date(thought.createdAt).toLocaleDateString()}</span>` : '<span></span>'}
              ${thought.folder ? `<span class="thought-folder-tag"><i data-lucide="folder" style="width: 11px; height: 11px;"></i> ${window.escapeHTML(thought.folder)}</span>` : ''}
            </div>
          </div>
        `}).join('')}
      </div>
    `;

    container.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();

    if (isFormVisible) {
      if (draftTitle) {
        const titleInput = container.querySelector('#thought-title');
        if (titleInput) titleInput.value = draftTitle;
      }
      const activeFolder = draftFolder !== undefined && draftFolder !== '' ? draftFolder : (currentFolder === 'all' ? '' : currentFolder);
      if (draftFolder) {
        const folderInput = document.getElementById('thought-folder');
        const folderLabel = document.getElementById('quick-folder-selected-name');
        if (folderInput) folderInput.value = draftFolder;
        if (folderLabel) folderLabel.textContent = draftFolder || t('braindump.general_folder', 'General');
      }
      populateFolderDropdownMenu(
        document.getElementById('quick-folder-dropdown-menu'),
        activeFolder
      );

      if (window.Quill) {
        quillInstance = new Quill('#thought-input', {
          theme: 'snow',
          placeholder: t('braindump.quill_placeholder', "What's on your mind?"),
          modules: {
            toolbar: [
              ['bold', 'italic', 'underline', 'strike'],
              [{ 'background': [] }],
              [{ 'list': 'bullet' }],
              ['clean'],
              ['ai-assist', 'voice-dictate'] // Custom buttons
            ]
          }
        });
        quillInstance.root.setAttribute('dir', 'auto');


        if (draftHtml && draftHtml !== '<p><br></p>') {
          quillInstance.root.innerHTML = draftHtml;
        }
        
        // Remove Quill's default borders for clean distraction-free typing
        const qlToolbar = container.querySelector('.ql-toolbar');
        if (qlToolbar) {
          qlToolbar.style.border = 'none';
          qlToolbar.style.borderBottom = 'none';
        }
        const qlContainer = container.querySelector('.ql-container');
        if (qlContainer) qlContainer.style.border = 'none';
        
        // Set the custom AI button icon
        const aiBtn = document.querySelector('.ql-ai-assist');
        if (aiBtn) {
           aiBtn.innerHTML = '<i data-lucide="sparkles" style="width: 14px; height: 14px; pointer-events: none; color: inherit;"></i>';
           aiBtn.style.display = 'flex';
           aiBtn.style.alignItems = 'center';
           aiBtn.style.justifyContent = 'center';
           aiBtn.addEventListener('click', handleAIAssist);
        }

        // Set the custom Voice button icon
        const voiceBtn = document.querySelector('.ql-voice-dictate');
        if (voiceBtn && window.Voice && window.Voice.isSupported) {
           voiceBtn.innerHTML = '<i data-lucide="mic" style="width: 14px; height: 14px; pointer-events: none; color: inherit;"></i>';
           voiceBtn.style.display = 'flex';
           voiceBtn.style.alignItems = 'center';
           voiceBtn.style.justifyContent = 'center';
           voiceBtn.addEventListener('click', (evt) => {
             evt.preventDefault();
             if (window.Voice.isRecording) {
               window.Voice.stop();
               voiceBtn.classList.remove('recording');
               voiceBtn.style.color = '';
             } else {
               voiceBtn.classList.add('recording');
               voiceBtn.style.color = 'red';
               window.App.showToast(t('braindump.listening', 'Listening...'), 'info');
               window.Voice.start((final, interim) => {
                 // On final transcript, insert it
                 if (final && !interim) {
                   const range = quillInstance.getSelection(true);
                   quillInstance.insertText(range.index, final + ' ');
                 }
               }, () => {
                 // On end
                 voiceBtn.classList.remove('recording');
                 voiceBtn.style.color = '';
               });
             }
           });
        }
        
        if (window.lucide) window.lucide.createIcons({ root: qlToolbar || document.querySelector('.ql-toolbar') });
        labelQuillToolbar(qlToolbar);
      }
    } else {
      quillInstance = null;
    }
  }

  function openForm() {
    if (!isFormVisible) {
      isFormVisible = true;
      render();
    }
    setTimeout(() => {
      if (quillInstance) quillInstance.focus();
    }, 100);
  }

  return { init, render, openThoughtModal, openForm, getQuillInstance: () => quillInstance };
})();



