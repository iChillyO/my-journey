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
    apiKey: ''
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
    window.App.showToast('AI Settings saved securely.', 'success');
  }

  function initUI() {
    loadSettings();

    const settingsBtn = document.getElementById('settings-btn');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        // Populate modal
        document.getElementById('ai-mode-select').value = settings.mode;
        document.getElementById('ai-provider-select').value = settings.provider;
        document.getElementById('ai-api-key').value = settings.apiKey;
        toggleBYOKPanel(settings.mode === 'byok');
        
        window.App.openModal('modal-settings');
      });
    }

    const modeSelect = document.getElementById('ai-mode-select');
    if (modeSelect) {
      modeSelect.addEventListener('change', (e) => {
        toggleBYOKPanel(e.target.value === 'byok');
      });
    }

    const saveBtn = document.getElementById('save-settings-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        settings.mode = document.getElementById('ai-mode-select').value;
        settings.provider = document.getElementById('ai-provider-select').value;
        settings.apiKey = document.getElementById('ai-api-key').value.trim();
        saveSettings();
        window.App.closeModal('modal-settings');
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
    // Anthropic requires a proxy if called from browser due to strict CORS.
    // Assuming standard API for now, but will likely error locally without a proxy.
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerously-allow-browser': 'true' // For local dev only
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
    if (settings.mode === 'local') {
      throw new Error('Local-only NLP is too basic for this feature. Please go to Settings > App Settings and select "Bring Your Own Key (BYOK)".');
    }
    if (settings.mode === 'cloud') {
      throw new Error('Smart Cloud Edge Function is not yet configured. Please use BYOK for now.');
    }
    if (settings.mode === 'byok' && !settings.apiKey) {
      throw new Error('API Key is missing. Please add it in Settings.');
    }

    let systemPrompt = "You are a personalized writing assistant. Follow the user's intent precisely.";
    
    if (intent === 'improve') {
      systemPrompt = "Fix spelling, grammar, and punctuation. Do not rewrite the sentence structure unnecessarily. Output only the corrected text.";
    } else if (intent === 'rewrite') {
      systemPrompt = "Rewrite the following text to make it clearer and more professional while preserving the core meaning. Output only the rewritten text.";
    } else if (intent === 'mystyle') {
      systemPrompt = "Rewrite the text using the user's personal writing style profile.\\n" + 
                     (context ? `Context Style: ${JSON.stringify(context)}\\n` : '') +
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
