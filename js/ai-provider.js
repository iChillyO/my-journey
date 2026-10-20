/* ============================================
 * AI Provider Module - My Journey
 * Abstraction layer for AI Writing Assistant
 * Supports BYOK (OpenAI, Groq, Anthropic), Local NLP, and Cloud
 * ============================================ */
window.AIProvider = (function() {
  const SETTINGS_KEY = 'mj_ai_settings';
  
  let settings = {
    mode: 'byok', // 'cloud', 'local', 'byok'
    provider: 'openai', // 'openai', 'groq', 'anthropic'
    apiKey: '',
    wordingMode: 'clearer', // 'clearer', 'grammar_only'
    preserveStyle: true,
    confirmApply: false,
    autoMetadata: true,
    allowRemote: true
  };

  function loadSettings() {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) {
        settings = { ...settings, ...JSON.parse(saved) };
      }
    } catch (e) {
      console.error('Failed to load AI settings', e);
    }
  }

  function saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    if (window.App && window.App.showToast) {
      window.App.showToast('AI Settings saved locally in browser.', 'success');
    }
  }

  function syncUIFromSettings() {
    const modeEl = document.getElementById('ai-mode-select');
    if (modeEl) modeEl.value = settings.mode || 'byok';

    const provEl = document.getElementById('ai-provider-select');
    if (provEl) provEl.value = settings.provider || 'openai';

    const keyEl = document.getElementById('ai-api-key');
    if (keyEl) keyEl.value = settings.apiKey || '';

    const wordingEl = document.getElementById('ai-wording-mode');
    if (wordingEl) wordingEl.value = settings.wordingMode || 'clearer';

    const styleEl = document.getElementById('ai-preserve-style');
    if (styleEl) styleEl.checked = settings.preserveStyle !== false;

    const confirmEl = document.getElementById('ai-confirm-apply');
    if (confirmEl) confirmEl.checked = settings.confirmApply === true;

    const metaEl = document.getElementById('ai-auto-metadata');
    if (metaEl) metaEl.checked = settings.autoMetadata !== false;

    const remoteEl = document.getElementById('ai-allow-remote');
    if (remoteEl) remoteEl.checked = settings.allowRemote !== false;

    toggleBYOKPanel((settings.mode || 'byok') === 'byok');
  }

  function readSettingsFromUI() {
    const modeEl = document.getElementById('ai-mode-select');
    if (modeEl) settings.mode = modeEl.value;

    const provEl = document.getElementById('ai-provider-select');
    if (provEl) settings.provider = provEl.value;

    const keyEl = document.getElementById('ai-api-key');
    if (keyEl) settings.apiKey = keyEl.value.trim();

    const wordingEl = document.getElementById('ai-wording-mode');
    if (wordingEl) settings.wordingMode = wordingEl.value;

    const styleEl = document.getElementById('ai-preserve-style');
    if (styleEl) settings.preserveStyle = styleEl.checked;

    const confirmEl = document.getElementById('ai-confirm-apply');
    if (confirmEl) settings.confirmApply = confirmEl.checked;

    const metaEl = document.getElementById('ai-auto-metadata');
    if (metaEl) settings.autoMetadata = metaEl.checked;

    const remoteEl = document.getElementById('ai-allow-remote');
    if (remoteEl) settings.allowRemote = remoteEl.checked;
  }

  function initUI() {
    loadSettings();

    const settingsBtn = document.getElementById('settings-btn');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        syncUIFromSettings();
      });
    }

    const modeSelect = document.getElementById('ai-mode-select');
    if (modeSelect) {
      modeSelect.addEventListener('change', (e) => {
        settings.mode = e.target.value;
        toggleBYOKPanel(e.target.value === 'byok');
        saveSettings();
      });
    }

    const provSelect = document.getElementById('ai-provider-select');
    if (provSelect) {
      provSelect.addEventListener('change', (e) => {
        settings.provider = e.target.value;
        saveSettings();
      });
    }

    const wordingSelect = document.getElementById('ai-wording-mode');
    if (wordingSelect) {
      wordingSelect.addEventListener('change', (e) => {
        settings.wordingMode = e.target.value;
        saveSettings();
      });
    }

    const styleToggle = document.getElementById('ai-preserve-style');
    if (styleToggle) {
      styleToggle.addEventListener('change', (e) => {
        settings.preserveStyle = e.target.checked;
        saveSettings();
      });
    }

    const confirmToggle = document.getElementById('ai-confirm-apply');
    if (confirmToggle) {
      confirmToggle.addEventListener('change', (e) => {
        settings.confirmApply = e.target.checked;
        saveSettings();
      });
    }

    const metaToggle = document.getElementById('ai-auto-metadata');
    if (metaToggle) {
      metaToggle.addEventListener('change', (e) => {
        settings.autoMetadata = e.target.checked;
        saveSettings();
      });
    }

    const remoteToggle = document.getElementById('ai-allow-remote');
    if (remoteToggle) {
      remoteToggle.addEventListener('change', (e) => {
        settings.allowRemote = e.target.checked;
        saveSettings();
      });
    }

    const saveBtn = document.getElementById('save-settings-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        readSettingsFromUI();
        saveSettings();
      });
    }
  }

  function toggleBYOKPanel(show) {
    const panel = document.getElementById('byok-settings-panel');
    if (panel) panel.style.display = show ? 'block' : 'none';
  }

  // ---- Providers ----

  async function callOpenAICompatible(url, model, systemPrompt, userText, apiKey) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userText }
        ],
        temperature: 0.7
      })
    });
    
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `API Error: ${res.status}`);
    }
    
    const data = await res.json();
    return data.choices[0].message.content;
  }

  async function callAnthropic(systemPrompt, userText, apiKey) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerously-allow-browser': 'true'
      },
      body: JSON.stringify({
        model: 'claude-3-haiku-20240307',
        max_tokens: 1024,
        system: systemPrompt,
        messages: [{ role: 'user', content: userText }]
      })
    });
    
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `API Error: ${res.status}`);
    }
    
    const data = await res.json();
    return data.content[0].text;
  }

  // ---- Public Abstraction ----

  async function dispatchRequest(intent, text, context) {
    if (settings.allowRemote === false) {
      throw new Error('Remote AI processing is disabled in Settings > AI & Writing.');
    }
    if (settings.mode === 'local') {
      throw new Error('Local-only mode is active. Configure BYOK in Settings to use cloud LLM features.');
    }
    if (settings.mode === 'cloud') {
      throw new Error('Smart Cloud Edge Function is not yet configured. Please use BYOK for now.');
    }
    if (settings.mode === 'byok' && !settings.apiKey) {
      throw new Error('API Key is missing. Please add it in Settings > AI & Writing.');
    }

    // Explicit consent before first remote transmission
    const consentKey = 'mj_ai_remote_consent';
    if (!localStorage.getItem(consentKey)) {
      const providerName = settings.provider === 'openai' ? 'OpenAI' : (settings.provider === 'groq' ? 'Groq' : 'Anthropic');
      const confirmed = window.confirm(
        `Privacy Notice:\n\nYou are about to send note text to ${providerName} for processing. Your prompt and note excerpts will be transmitted directly from your browser to ${providerName}'s servers.\n\nDo you want to proceed?`
      );
      if (!confirmed) {
        throw new Error('Remote AI request cancelled by user.');
      }
      localStorage.setItem(consentKey, 'true');
    }

    let systemPrompt = "You are a personalized writing assistant. Follow the user's intent precisely.";
    
    if (intent === 'improve') {
      if (settings.wordingMode === 'grammar_only') {
        systemPrompt = "Fix spelling, grammar, and punctuation mistakes only. Do not alter phrasing or word choices. Output only the corrected text.";
      } else {
        systemPrompt = "Improve clarity, flow, and grammatical correctness while keeping the core meaning intact. Output only the improved text.";
      }
      if (settings.preserveStyle) {
        systemPrompt += " Maintain the author's original voice, colloquial style, tone, and rhythm.";
      }
    } else if (intent === 'rewrite') {
      systemPrompt = "Rewrite the text to make it clearer and more natural while preserving the core meaning. Output only the rewritten text.";
      if (settings.preserveStyle) {
        systemPrompt += " Maintain the author's personal voice and vocabulary.";
      }
    } else if (intent === 'mystyle') {
      systemPrompt = "Rewrite the text using the user's personal writing style profile.\n" + 
                     (context ? `Context Style: ${JSON.stringify(context)}\n` : '') +
                     "Output only the rewritten text.";
    } else if (intent === 'structured') {
      systemPrompt = "Convert the following brain dump into a clearly structured note with bullet points. Output only the formatted markdown.";
    } else if (intent === 'summarize') {
      systemPrompt = "Summarize the following note concisely. Keep the core ideas and key points. Output only the summary, nothing else.";
    } else if (intent === 'autotag') {
      systemPrompt = "Extract 3-5 short, relevant tags from the following note. Return ONLY a valid JSON array of lowercase strings. Example: [\"productivity\", \"backend\", \"deadline\"]. No explanation, no markdown.";
    } else if (intent === 'autotitle') {
      systemPrompt = "Read the following note and generate a short, catchy, and highly relevant title for it (maximum 5 words). Return ONLY the title text, no quotes, no explanation.";
    } else if (intent === 'asknotes') {
      systemPrompt = "You are a personal knowledge assistant. Answer the user's question based ONLY on the provided notes. If the answer is not in the notes, say 'I couldn't find anything about that in your notes.' Be concise and direct.";
    }

    try {
      if (settings.provider === 'openai') {
        return await callOpenAICompatible('https://api.openai.com/v1/chat/completions', 'gpt-4o-mini', systemPrompt, text, settings.apiKey);
      } else if (settings.provider === 'groq') {
        return await callOpenAICompatible('https://api.groq.com/openai/v1/chat/completions', 'llama3-8b-8192', systemPrompt, text, settings.apiKey);
      } else if (settings.provider === 'anthropic') {
        return await callAnthropic(systemPrompt, text, settings.apiKey);
      }
    } catch (e) {
      console.error('AI Request failed:', e);
      throw e;
    }
  }

  return {
    initUI,
    dispatchRequest,
    improve: (text, ctx) => dispatchRequest('improve', text, ctx),
    rewrite: (text, ctx) => dispatchRequest('rewrite', text, ctx),
    myStyle: (text, ctx) => dispatchRequest('mystyle', text, ctx),
    structure: (text, ctx) => dispatchRequest('structured', text, ctx),
    summarize: (text) => dispatchRequest('summarize', text),
    autoTag: (text) => dispatchRequest('autotag', text),
    askNotes: (text) => dispatchRequest('asknotes', text),
    getSettings: () => settings
  };
})();
