/* ============================================
 * AI Notes Intelligence Module - My Journey
 * Orchestrates Related Notes, Duplicate Detection,
 * Ask My Notes, Summarize, and Auto-Tag
 * by combining AISearch embeddings with AIProvider LLM
 * ============================================ */
window.AINotes = (function() {

  /**
   * Find notes related to the given text.
   * Uses AISearch semantic embeddings for similarity.
   * @param {string} text - The note content to find relations for
   * @param {string} excludeId - The note's own ID to exclude from results
   * @param {number} limit - Max results to return
   * @returns {Promise<Array>} Array of related note objects with scores
   */
  async function findRelated(text, excludeId, limit) {
    limit = limit || 3;
    if (!window.AISearch || !window.AISearch.isReady || !text.trim()) return [];

    try {
      const results = await window.AISearch.search(text);
      return results
        .filter(r => r.id !== excludeId && r.score > 0.3)
        .slice(0, limit);
    } catch (e) {
      console.warn('findRelated failed:', e);
      return [];
    }
  }

  /**
   * Check if a note is potentially a duplicate of an existing one.
   * Returns the best match if similarity is very high.
   * @param {string} text - The new note text to check
   * @returns {Promise<object|null>} The duplicate candidate or null
   */
  async function checkDuplicate(text) {
    if (!window.AISearch || !window.AISearch.isReady || !text.trim()) return null;

    try {
      const results = await window.AISearch.search(text);
      if (results.length > 0 && results[0].score > 0.85) {
        return results[0];
      }
      return null;
    } catch (e) {
      console.warn('checkDuplicate failed:', e);
      return null;
    }
  }

  /**
   * Ask a question and get an answer based only on the user's own notes.
   * Uses semantic search to find relevant notes, then sends to BYOK LLM.
   * @param {string} question - The user's question
   * @returns {Promise<string>} The AI-generated answer
   */
  async function askMyNotes(question) {
    if (!question.trim()) throw new Error('Please type a question.');

    // Step 1: Find relevant notes via semantic search
    let relevantNotes = [];
    if (window.AISearch && window.AISearch.isReady) {
      relevantNotes = await window.AISearch.search(question);
      relevantNotes = relevantNotes.slice(0, 5);
    }

    if (relevantNotes.length === 0) {
      // Fallback: grab the most recent notes if AI search isn't ready
      const all = window.Storage.getAllItems();
      const recent = [
        ...all.braindump.map(b => ({ type: 'braindump', text: `${b.title || ''}: ${b.text}` })),
        ...all.journal.map(j => ({ type: 'journal', text: `${j.title || ''}: ${j.content}` }))
      ].slice(0, 5);
      relevantNotes = recent;
    }

    // Step 2: Build context from relevant notes
    const context = relevantNotes.map((n, i) => {
      const noteText = n.text || n.rawItem?.text || n.rawItem?.content || '';
      // Strip HTML tags for cleaner context
      const clean = noteText.replace(/<[^>]*>?/gm, '').trim();
      return `[Note ${i + 1} (${n.type || 'note'})]: ${clean}`;
    }).join('\n\n');

    // Step 3: Send to BYOK LLM
    const fullPrompt = `USER'S NOTES:\n${context}\n\nUSER'S QUESTION:\n${question}`;
    return await window.AIProvider.dispatchRequest('asknotes', fullPrompt);
  }

  /**
   * Summarize a long note into a concise version.
   * @param {string} text - The note content to summarize
   * @returns {Promise<string>} The summary
   */
  async function summarize(text) {
    if (!text.trim()) throw new Error('Nothing to summarize.');
    // Strip HTML for cleaner input
    const clean = text.replace(/<[^>]*>?/gm, '').trim();
    return await window.AIProvider.dispatchRequest('summarize', clean);
  }

  /**
   * Auto-generate tags for a note using the BYOK LLM.
   * @param {string} text - The note content
   * @returns {Promise<Array<string>>} Array of tag strings
   */
  async function autoTag(text) {
    if (!text.trim()) return [];
    const clean = text.replace(/<[^>]*>?/gm, '').trim();
    const response = await window.AIProvider.dispatchRequest('autotag', clean);
    
    try {
      // LLM should return a JSON array, but let's be safe
      const parsed = JSON.parse(response);
      if (Array.isArray(parsed)) return parsed.map(t => String(t).trim()).filter(Boolean);
    } catch (e) {
      // If LLM didn't return valid JSON, try to extract tags from text
      return response.split(',').map(t => t.trim().replace(/["\[\]]/g, '')).filter(Boolean);
    }
    return [];
  }

  /**
   * Auto-generate a title for a note using the BYOK LLM.
   * @param {string} text - The note content
   * @returns {Promise<string>} Generated title
   */
  async function autoTitle(text) {
    if (!text.trim()) return "Untitled Note";
    const clean = text.replace(/<[^>]*>?/gm, '').trim();
    const response = await window.AIProvider.dispatchRequest('autotitle', clean);
    return response.trim().replace(/^["']|["']$/g, '');
  }

  let openDialogFn = null;
  let closeDialogFn = null;

  function init() {
    const fab = document.getElementById('ask-notes-fab');
    const modal = document.getElementById('ask-notes-modal');
    const closeBtn = document.getElementById('close-ask-notes');
    const form = document.getElementById('ask-notes-form');
    const input = document.getElementById('ask-notes-input');
    const chat = document.getElementById('ask-notes-chat');

    if (!fab || !modal) return;

    function isModalOpen() {
      if (!modal) return false;
      const display = modal.style.display || (window.getComputedStyle ? window.getComputedStyle(modal).display : '');
      return display !== 'none' && display !== '';
    }

    function openDialog() {
      modal.style.display = 'flex';
      modal.setAttribute('aria-hidden', 'false');
      if (input) input.focus();
    }

    function closeDialog() {
      modal.style.display = 'none';
      modal.setAttribute('aria-hidden', 'true');
      if (fab && typeof fab.focus === 'function') {
        fab.focus();
      }
    }

    openDialogFn = openDialog;
    closeDialogFn = closeDialog;

    function getFocusableElements(root) {
      const selector = [
        'a[href]',
        'button:not([disabled])',
        'textarea:not([disabled])',
        'input:not([disabled]):not([type="hidden"])',
        'select:not([disabled])',
        '[tabindex]:not([tabindex="-1"])'
      ].join(', ');
      return Array.from(root.querySelectorAll(selector)).filter((el) => {
        if (el.disabled || el.getAttribute('aria-hidden') === 'true' || el.tabIndex < 0) return false;
        let node = el;
        while (node && node !== document.body) {
          const style = window.getComputedStyle ? window.getComputedStyle(node) : null;
          if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
          node = node.parentElement;
        }
        return true;
      });
    }

    function trapFocus(e) {
      if (!isModalOpen()) return;
      const focusable = getFocusableElements(modal);
      if (focusable.length === 0) {
        e.preventDefault();
        if (!modal.hasAttribute('tabindex')) {
          modal.setAttribute('tabindex', '-1');
        }
        modal.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;
      const outside = !modal.contains(current);

      if (e.shiftKey) {
        if (current === first || outside) {
          e.preventDefault();
          last.focus();
        }
      } else if (current === last || outside) {
        e.preventDefault();
        first.focus();
      }
    }

    fab.addEventListener('click', () => {
      if (isModalOpen()) {
        closeDialog();
      } else {
        openDialog();
      }
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        closeDialog();
      });
    }

    document.addEventListener('keydown', (e) => {
      if (!isModalOpen()) return;
      if (document.querySelector && document.querySelector('.modal-overlay.active')) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        closeDialog();
        return;
      }

      if (e.key === 'Tab') {
        trapFocus(e);
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const question = input.value.trim();
      if (!question) return;

      // Add user message with safe textContent
      const userBubble = document.createElement('div');
      userBubble.style.cssText = 'background: var(--accent-solid, var(--accent-primary)); color: var(--accent-contrast, #FFFFFF); padding: 0.85rem 1.2rem; border-radius: 16px; border-bottom-right-radius: 4px; align-self: flex-end; max-width: 85%; font-size: 0.95rem; line-height: 1.5; box-shadow: 0 2px 4px rgba(0,0,0,0.05); word-break: break-word;';
      userBubble.textContent = question;
      chat.appendChild(userBubble);
      input.value = '';
      
      // Add loading state
      const loadingBubble = document.createElement('div');
      loadingBubble.style.cssText = 'background: var(--bg-primary); padding: 0.85rem 1.2rem; border-radius: 16px; border-bottom-left-radius: 4px; align-self: flex-start; max-width: 85%; font-size: 0.95rem; line-height: 1.5; color: var(--text-primary); border: 1px solid rgba(0,0,0,0.05); box-shadow: 0 2px 4px rgba(0,0,0,0.02); display: flex; align-items: center; gap: 0.5rem;';
      loadingBubble.innerHTML = '<i data-lucide="loader" class="rotating" style="width: 16px; height: 16px; color: var(--accent-primary);"></i> <span>Thinking...</span>';
      chat.appendChild(loadingBubble);
      if (window.lucide) window.lucide.createIcons({ root: loadingBubble });
      chat.scrollTop = chat.scrollHeight;

      try {
        const answer = await askMyNotes(question);
        loadingBubble.remove();
        const answerBubble = document.createElement('div');
        answerBubble.style.cssText = 'background: var(--bg-primary); padding: 0.85rem 1.2rem; border-radius: 16px; border-bottom-left-radius: 4px; align-self: flex-start; max-width: 85%; font-size: 0.95rem; line-height: 1.5; color: var(--text-primary); border: 1px solid rgba(0,0,0,0.05); box-shadow: 0 2px 4px rgba(0,0,0,0.02); word-break: break-word;';
        const safeFormatted = window.sanitizeHTML ? window.sanitizeHTML(window.escapeHTML(answer).replace(/\n/g, '<br>')) : window.escapeHTML(answer).replace(/\n/g, '<br>');
        answerBubble.innerHTML = safeFormatted;
        chat.appendChild(answerBubble);
      } catch (err) {
        loadingBubble.remove();
        const errBubble = document.createElement('div');
        errBubble.style.cssText = 'background: #FEE2E2; color: #991B1B; padding: 0.85rem 1.2rem; border-radius: 16px; border-bottom-left-radius: 4px; align-self: flex-start; max-width: 85%; font-size: 0.95rem; line-height: 1.5; border: 1px solid rgba(153, 27, 27, 0.2); word-break: break-word;';
        errBubble.textContent = 'Error: ' + err.message;
        chat.appendChild(errBubble);
      }
      chat.scrollTop = chat.scrollHeight;
    });
  }

  return {
    init,
    findRelated,
    checkDuplicate,
    askMyNotes,
    summarize,
    autoTag,
    autoTitle,
    openDialog: () => openDialogFn && openDialogFn(),
    closeDialog: () => closeDialogFn && closeDialogFn()
  };
})();
