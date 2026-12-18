/* ============================================
 * Share Module - My Journey
 * Features:
 * 1. Cinematic Aesthetic Banner Card Generator
 *    - Curated Anime/Lofi/Ghibli Scenery Banners
 *    - Personality Archetype Matching
 *    - Custom Header Banner Upload
 *    - Crisp HTML5 Canvas Export & Copy
 * 2. Shareable Habit & Goal Challenges ("Do this with me")
 * ============================================ */

window.Share = (function() {
  const BANNERS = {
    sakura: {
      name: 'Sakura Reverie',
      archetype: 'The Gentle Dreamer',
      url: 'assets/banners/sakura.jpg',
      gradient: ['#f472b6', '#db2777'],
      accent: '#FDE047'
    },
    paperplanes: {
      name: 'Skyward Horizons',
      archetype: 'The Free Spirit',
      url: 'assets/banners/paperplanes.jpg',
      gradient: ['#38bdf8', '#0284c7'],
      accent: '#BAE6FD'
    },
    sunflower: {
      name: 'Sunflower Hills',
      archetype: 'The Warm Optimist',
      url: 'assets/banners/sunflower.jpg',
      gradient: ['#fbbf24', '#d97706'],
      accent: '#FEF08A'
    },
    twilight: {
      name: 'Twilight Flight',
      archetype: 'The Creative Night Owl',
      url: 'assets/banners/twilight.jpg',
      gradient: ['#c084fc', '#4338ca'],
      accent: '#F5D0FE'
    },
    cozycats: {
      name: 'Cozy Window',
      archetype: 'The Mindful Soul',
      url: 'assets/banners/cozycats.jpg',
      gradient: ['#fb923c', '#ea580c'],
      accent: '#FED7AA'
    },
    monomoon: {
      name: 'Celestial Moon',
      archetype: 'The Deep Philosopher',
      url: 'assets/banners/monomoon.jpg',
      gradient: ['#334155', '#0f172a'],
      accent: '#E2E8F0'
    }
  };

  const THEMES = {
    yellow: {
      name: 'Warm Butter',
      bg: '#FFF9C4',
      text: '#1E293B',
      title: '#1E293B',
      meta: 'rgba(30, 41, 59, 0.65)',
      border: '#FDE047',
      divider: 'rgba(30, 41, 59, 0.12)'
    },
    blue: {
      name: 'Sky Serene',
      bg: '#E0F2FE',
      text: '#0F172A',
      title: '#0F172A',
      meta: 'rgba(15, 23, 42, 0.65)',
      border: '#BAE6FD',
      divider: 'rgba(15, 23, 42, 0.12)'
    },
    green: {
      name: 'Mint Crisp',
      bg: '#DCFCE7',
      text: '#064E3B',
      title: '#064E3B',
      meta: 'rgba(6, 78, 59, 0.65)',
      border: '#BBF7D0',
      divider: 'rgba(6, 78, 59, 0.12)'
    },
    pink: {
      name: 'Soft Rose',
      bg: '#FCE7F3',
      text: '#831843',
      title: '#831843',
      meta: 'rgba(131, 24, 67, 0.65)',
      border: '#FBCFE8',
      divider: 'rgba(131, 24, 67, 0.12)'
    },
    dark: {
      name: 'Midnight Black',
      bg: '#1E293B',
      text: '#F8FAFC',
      title: '#FFFFFF', // High-contrast crisp white title on the black card!
      meta: 'rgba(248, 250, 252, 0.65)',
      border: '#334155',
      divider: 'rgba(255, 255, 255, 0.15)'
    }
  };

  let currentCardData = {
    title: '',
    text: '',
    date: '',
    theme: 'yellow', // 'yellow' | 'blue' | 'green' | 'pink' | 'dark' | 'banner'
    bannerKey: 'sakura',
    customBannerUrl: null,
    archetype: 'The Gentle Dreamer',
    userName: 'My'
  };

  function getUserSignature() {
    const user = window.Auth && window.Auth.getUser ? window.Auth.getUser() : null;
    let seed = '';
    let userName = 'My';

    if (user) {
      seed = user.id || user.email || 'user';
      userName = (user.user_metadata && user.user_metadata.full_name) || (user.email ? user.email.split('@')[0] : 'My');
      userName = userName.charAt(0).toUpperCase() + userName.slice(1);
    } else {
      let savedSeed = localStorage.getItem('mj_soul_seed');
      if (!savedSeed) {
        savedSeed = 'soul_' + Math.random().toString(36).substring(2, 9);
        localStorage.setItem('mj_soul_seed', savedSeed);
      }
      seed = savedSeed;
      userName = 'My';
      try {
        const localName = (localStorage.getItem('mj_display_name') || '').trim();
        if (localName) userName = localName;
      } catch (err) {}
    }

    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash << 5) - hash + seed.charCodeAt(i);
      hash |= 0;
    }
    const keys = ['sakura', 'paperplanes', 'sunflower', 'twilight', 'cozycats', 'monomoon'];
    const selectedKey = keys[Math.abs(hash) % keys.length];

    return {
      key: selectedKey,
      banner: BANNERS[selectedKey],
      userName: userName
    };
  }

  function init() {
    setupModalEvents();
    checkIncomingChallenge();
  }

  function setupModalEvents() {
    // Theme and Banner selection
    const themeButtons = document.querySelectorAll('.share-theme-dot');
    themeButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        themeButtons.forEach(b => {
          b.classList.remove('selected');
          if (b.dataset.theme !== 'banner') {
            b.style.border = '1px solid var(--border)';
            b.style.transform = 'scale(1)';
          } else {
            b.classList.remove('btn-primary');
            b.classList.add('btn-secondary');
          }
        });
        btn.classList.add('selected');
        if (btn.dataset.theme !== 'banner') {
          btn.style.border = '2px solid var(--text-primary)';
          btn.style.transform = 'scale(1.1)';
        } else {
          btn.classList.remove('btn-secondary');
          btn.classList.add('btn-primary');
        }

        currentCardData.theme = btn.dataset.theme;
        updatePreview();
      });
    });

    // Custom Banner Upload
    const uploadInput = document.getElementById('share-card-upload-input');
    if (uploadInput) {
      uploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
          currentCardData.customBannerUrl = event.target.result;
          currentCardData.theme = 'banner';

          const resetBtn = document.getElementById('share-card-reset-signature-btn');
          if (resetBtn) resetBtn.style.display = 'inline-flex';

          const bannerBtn = document.getElementById('share-theme-banner-btn');
          if (bannerBtn) {
            themeButtons.forEach(b => {
              b.classList.remove('selected');
              if (b.dataset.theme !== 'banner') {
                b.style.border = '1px solid var(--border)';
                b.style.transform = 'scale(1)';
              }
            });
            bannerBtn.classList.add('selected', 'btn-primary');
            bannerBtn.classList.remove('btn-secondary');
          }

          updatePreview();
          window.App.showToast('Custom artwork applied to your card!', 'success');
        };
        reader.readAsDataURL(file);
      });
    }

    // Reset back to Signature Banner
    const resetBtn = document.getElementById('share-card-reset-signature-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        currentCardData.customBannerUrl = null;
        resetBtn.style.display = 'none';
        updatePreview();
        window.App.showToast('Restored your signature card!', 'info');
      });
    }

    // Copy Image button
    const copyBtn = document.getElementById('share-card-copy-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        try {
          copyBtn.disabled = true;
          copyBtn.innerHTML = '<i data-lucide="loader" class="spin"></i> Copying...';
          const canvas = await generateCardCanvas();
          canvas.toBlob(async (blob) => {
            if (!blob) throw new Error('Could not render image blob');
            if (navigator.clipboard && window.ClipboardItem) {
              await navigator.clipboard.write([
                new ClipboardItem({ 'image/png': blob })
              ]);
              window.App.showToast('Card copied to clipboard! Paste it anywhere.', 'success');
            } else {
              downloadCanvas(canvas);
              window.App.showToast('Card downloaded!', 'success');
            }
            copyBtn.disabled = false;
            copyBtn.innerHTML = '<i data-lucide="copy"></i> Copy Image';
            if (window.lucide) window.lucide.createIcons();
          }, 'image/png');
        } catch (err) {
          console.warn('Direct clipboard copy failed, downloading instead:', err);
          const canvas = await generateCardCanvas();
          downloadCanvas(canvas);
          copyBtn.disabled = false;
          copyBtn.innerHTML = '<i data-lucide="copy"></i> Copy Image';
          if (window.lucide) window.lucide.createIcons();
          window.App.showToast('Card downloaded!', 'success');
        }
      });
    }

    // Download Image button
    const downloadBtn = document.getElementById('share-card-download-btn');
    if (downloadBtn) {
      downloadBtn.addEventListener('click', async () => {
        try {
          downloadBtn.disabled = true;
          downloadBtn.innerHTML = '<i data-lucide="loader" class="spin"></i> Rendering...';
          const canvas = await generateCardCanvas();
          downloadCanvas(canvas);
          window.App.showToast('Card downloaded successfully!', 'success');
        } catch (err) {
          window.App.showToast('Failed to download card: ' + err.message, 'error');
        } finally {
          downloadBtn.disabled = false;
          downloadBtn.innerHTML = '<i data-lucide="download"></i> Download Card';
          if (window.lucide) window.lucide.createIcons();
        }
      });
    }

    // Accept Challenge button
    const acceptBtn = document.getElementById('accept-challenge-btn');
    if (acceptBtn) {
      acceptBtn.addEventListener('click', () => {
        if (!window.pendingChallenge) return;
        const challenge = window.pendingChallenge;

        if (challenge.t === 'habit') {
          window.MJStorage.addItem('mj_habits', {
            name: challenge.n,
            color: challenge.c || '#3B82F6',
            entries: {},
            isChallenge: true,
            partner: 'Friend',
            challengeDays: challenge.d || 30
          });
          window.App.showToast(`Challenge accepted! Added "${challenge.n}" to your habits.`, 'success');
          window.App.closeModal('modal-accept-challenge');
          window.App.navigate('progress');
        } else if (challenge.t === 'goal') {
          window.MJStorage.addItem('mj_goals', {
            title: challenge.n,
            description: `Partner accountability challenge (${challenge.d || 30} days).`,
            category: 'Challenge',
            deadline: getFutureDateString(challenge.d || 30),
            status: 'active',
            milestones: [
              { id: 'm1', text: 'Day 1-7: Momentum build', completed: false },
              { id: 'm2', text: 'Day 8-15: Halfway checkpoint', completed: false },
              { id: 'm3', text: 'Day 16-30: Finish strong', completed: false }
            ]
          });
          window.App.showToast(`Challenge accepted! Added "${challenge.n}" to your goals.`, 'success');
          window.App.closeModal('modal-accept-challenge');
          window.App.navigate('goals');
        }

        window.history.replaceState({}, document.title, window.location.pathname);
        window.pendingChallenge = null;
      });
    }

    // Decline Challenge button
    const declineBtn = document.getElementById('decline-challenge-btn');
    if (declineBtn) {
      declineBtn.addEventListener('click', () => {
        window.App.closeModal('modal-accept-challenge');
        window.history.replaceState({}, document.title, window.location.pathname);
        window.pendingChallenge = null;
      });
    }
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

  function getFutureDateString(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return getLocalDateStr(d);
  }

  function updatePreview() {
    const preview = document.getElementById('share-card-preview');
    const scrim = document.getElementById('share-card-scrim');
    const titleEl = cardTitleElement();
    const textEl = document.getElementById('share-card-text');
    const dateEl = document.getElementById('share-card-date');
    const footerEl = document.getElementById('share-card-footer');
    const brandEl = document.getElementById('share-card-brand');
    const dotEl = document.getElementById('share-card-dot');
    const archetypeEl = document.getElementById('share-card-archetype');
    const urlEl = document.getElementById('share-card-url');
    const uploadLabel = document.getElementById('share-card-upload-label');
    const resetBtn = document.getElementById('share-card-reset-signature-btn');

    if (!preview) return;

    if (currentCardData.theme === 'banner') {
      const sig = getUserSignature();
      const b = BANNERS[currentCardData.bannerKey] || sig.banner;
      const imageUrl = currentCardData.customBannerUrl || b.url;

      preview.style.backgroundColor = 'transparent';
      preview.style.backgroundImage = `url(${imageUrl})`;
      preview.style.color = '#FFFFFF';

      if (scrim) {
        scrim.style.background = 'linear-gradient(180deg, rgba(15, 23, 42, 0.45) 0%, rgba(15, 23, 42, 0.78) 100%)';
        scrim.style.backdropFilter = 'blur(2px)';
        scrim.style.color = '#FFFFFF';
      }

      if (dateEl) {
        dateEl.style.color = 'rgba(255, 255, 255, 0.7)';
        dateEl.style.textShadow = '0 1px 4px rgba(0,0,0,0.5)';
      }
      if (titleEl) {
        titleEl.style.color = '#FFFFFF';
        titleEl.style.textShadow = '0 2px 8px rgba(0,0,0,0.6)';
      }
      if (textEl) {
        textEl.style.color = '#F8FAFC';
        textEl.style.textShadow = '0 1px 6px rgba(0,0,0,0.5)';
      }
      if (footerEl) {
        footerEl.style.borderTopColor = 'rgba(255, 255, 255, 0.18)';
      }
      if (brandEl) {
        brandEl.style.color = '#FFFFFF';
      }
      if (dotEl) dotEl.style.display = 'inline';
      if (archetypeEl) {
        archetypeEl.style.display = 'inline';
        archetypeEl.textContent = currentCardData.customBannerUrl ? 'Custom Artwork' : b.archetype;
        archetypeEl.style.color = currentCardData.customBannerUrl ? '#FDE047' : b.accent;
      }
      if (urlEl) {
        urlEl.style.color = 'rgba(255, 255, 255, 0.6)';
      }
      if (uploadLabel) uploadLabel.style.display = 'inline-flex';
      if (resetBtn) resetBtn.style.display = currentCardData.customBannerUrl ? 'inline-flex' : 'none';
    } else {
      const t = THEMES[currentCardData.theme] || THEMES.yellow;

      preview.style.backgroundImage = 'none';
      preview.style.backgroundColor = t.bg;
      preview.style.color = t.text;

      if (scrim) {
        scrim.style.background = 'transparent';
        scrim.style.backdropFilter = 'none';
        scrim.style.color = t.text;
      }

      if (dateEl) {
        dateEl.style.color = t.meta;
        dateEl.style.textShadow = 'none';
      }
      if (titleEl) {
        // High-contrast title - explicitly pure white on dark theme!
        titleEl.style.color = t.title;
        titleEl.style.textShadow = currentCardData.theme === 'dark' ? '0 1px 4px rgba(0,0,0,0.4)' : 'none';
      }
      if (textEl) {
        textEl.style.color = t.text;
        textEl.style.textShadow = 'none';
      }
      if (footerEl) {
        footerEl.style.borderTopColor = t.divider;
      }
      if (brandEl) {
        brandEl.style.color = t.text;
      }
      if (dotEl) dotEl.style.display = 'none';
      if (archetypeEl) archetypeEl.style.display = 'none';
      if (urlEl) {
        urlEl.style.color = t.meta;
      }
      if (uploadLabel) uploadLabel.style.display = 'none';
      if (resetBtn) resetBtn.style.display = 'none';
    }
  }

  function cardTitleElement() {
    const preview = document.getElementById('share-card-preview');
    if (preview && typeof preview.querySelector === 'function') {
      const cardTitle = preview.querySelector('h4');
      if (cardTitle) return cardTitle;
    }
    return document.getElementById('share-card-title');
  }

  function shareT(key, fallback, params) {
    if (typeof window !== 'undefined' && window.I18n && typeof window.I18n.t === 'function') {
      const val = window.I18n.t(key, params);
      if (val && val !== key) return val;
    }
    let text = fallback || key;
    if (params && typeof params === 'object') {
      text = String(text).replace(/\{(\w+)\}/g, function(match, paramKey) {
        return paramKey in params ? String(params[paramKey]) : match;
      });
    }
    return text;
  }

  function escapeShareText(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function(ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function normalizeCardItems(items) {
    if (!Array.isArray(items)) return [];
    const usable = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item) continue;
      const text = String(item.text || '').trim();
      if (!text) continue;
      usable.push({ text: text, completed: !!item.completed });
    }
    return usable;
  }

  function renderShareChecklistHtml(items, moreCount) {
    const rows = items.map(function(item) {
      const ticked = item.completed ? ' is-ticked' : '';
      return '<div class="share-card-check-row' + ticked + '"><span class="share-card-check-box" aria-hidden="true"></span><span class="share-card-check-text" dir="auto">' + escapeShareText(item.text) + '</span></div>';
    }).join('');
    const more = moreCount > 0
      ? '<div class="share-card-check-more">' + escapeShareText(shareT('braindump.share_more_items', '+ {count} more', { count: moreCount })) + '</div>'
      : '';
    return rows + more;
  }

  function buildCardBlocks(ctx, maxWidth) {
    const items = currentCardData.cardItems;
    if (items && items.length) {
      const textWidth = Math.max(40, maxWidth - 28);
      const blocks = items.map(function(item) {
        const lines = wrapTextLines(ctx, item.text, textWidth);
        return { type: 'item', completed: !!item.completed, lines: lines.length ? lines : [''] };
      });
      if (currentCardData.moreCount > 0) {
        blocks.push({
          type: 'more',
          lines: [shareT('braindump.share_more_items', '+ {count} more', { count: currentCardData.moreCount })]
        });
      }
      return blocks;
    }
    return [{ type: 'text', lines: wrapTextLines(ctx, currentCardData.text || '', maxWidth) }];
  }

  function cardBlockLineCount(blocks) {
    let count = 0;
    (blocks || []).forEach(function(block) {
      count += block.lines ? block.lines.length : 0;
    });
    return count;
  }

  function drawCardBlocks(ctx, blocks, x, y, lineHeight, color) {
    const box = 16;
    const gap = 12;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    (blocks || []).forEach(function(block) {
      if (block.type === 'item') {
        const boxY = y - 13;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, boxY, box, box);
        if (block.completed) {
          ctx.beginPath();
          ctx.moveTo(x + 3, boxY + 8);
          ctx.lineTo(x + 7, boxY + 13);
          ctx.lineTo(x + 13, boxY + 4);
          ctx.stroke();
        }
        block.lines.forEach(function(line, index) {
          const lineY = y + (index * lineHeight);
          ctx.fillText(line, x + box + gap, lineY);
          if (block.completed) {
            const width = ctx.measureText(line).width;
            const strikeY = lineY - 6;
            ctx.beginPath();
            ctx.moveTo(x + box + gap, strikeY);
            ctx.lineTo(x + box + gap + width, strikeY);
            ctx.stroke();
          }
        });
        y += Math.max(1, block.lines.length) * lineHeight;
        return;
      }
      block.lines.forEach(function(line) {
        ctx.fillText(line, x, y);
        y += lineHeight;
      });
    });
    return y;
  }

  /**
   * Open the Share Card modal for any note
   * @param {Object} options - { title, text, date, theme, items }
   */
  function openCardModal(options) {
    const opts = options || {};
    const cleanText = (opts.text || '').replace(/<[^>]*>?/gm, '').trim();
    const usableItems = normalizeCardItems(opts.items);
    const cardItems = usableItems.slice(0, 12);
    const moreCount = Math.max(0, usableItems.length - cardItems.length);
    const sig = getUserSignature();

    let initTheme = 'yellow';
    if (opts.theme && (THEMES[opts.theme] || opts.theme === 'banner')) {
      initTheme = opts.theme;
    }

    currentCardData = {
      title: (opts.title || '').trim(),
      text: cleanText,
      cardItems: cardItems,
      moreCount: moreCount,
      date: opts.date || new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }),
      theme: initTheme,
      bannerKey: sig.key,
      customBannerUrl: currentCardData.customBannerUrl || null,
      archetype: sig.banner.archetype,
      userName: sig.userName
    };

    const titleEl = cardTitleElement();
    const textEl = document.getElementById('share-card-text');
    const dateEl = document.getElementById('share-card-date');

    if (titleEl) {
      titleEl.textContent = currentCardData.title;
      titleEl.style.display = currentCardData.title ? 'block' : 'none';
    }
    if (textEl) {
      if (cardItems.length) {
        textEl.innerHTML = renderShareChecklistHtml(cardItems, moreCount);
      } else {
        textEl.textContent = currentCardData.text;
      }
    }
    if (dateEl) dateEl.textContent = currentCardData.date;

    // Reset theme selection UI
    const themeButtons = document.querySelectorAll('.share-theme-dot');
    themeButtons.forEach(b => {
      const isSel = b.dataset.theme === currentCardData.theme;
      b.classList.toggle('selected', isSel);
      if (b.dataset.theme !== 'banner') {
        b.style.border = isSel ? '2px solid var(--text-primary)' : '1px solid var(--border)';
        b.style.transform = isSel ? 'scale(1.1)' : 'scale(1)';
      } else {
        b.classList.toggle('btn-primary', isSel);
        b.classList.toggle('btn-secondary', !isSel);
      }
    });

    updatePreview();
    window.App.openModal('modal-share-card');
  }

  /**
   * Load an image safely with CORS handling
   */
  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null); // Return null on network or CORS failure
      img.src = src;
    });
  }

  /**
   * Render high-resolution 2D Canvas with scenery banner or solid palette card
   */
  async function generateCardCanvas() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const scale = 2; // Retina sharpness

    const width = 720;
    const padding = 54;
    const contentWidth = width - (padding * 2);

    // Font definitions
    const fontHeading = 'bold 30px "Playfair Display", Georgia, serif';
    const fontBody = '20px "Inter", -apple-system, BlinkMacSystemFont, sans-serif';
    const fontMeta = '600 13px "Inter", -apple-system, sans-serif';

    // Measure text
    ctx.font = fontBody;
    const bodyBlocks = buildCardBlocks(ctx, contentWidth);
    const bodyLineCount = cardBlockLineCount(bodyBlocks);

    ctx.font = fontHeading;
    const titleLines = currentCardData.title ? wrapTextLines(ctx, currentCardData.title, contentWidth) : [];

    const lineHeightBody = 32;
    const lineHeightTitle = 40;
    
    let contentHeight = padding;
    contentHeight += 24; // date meta
    if (titleLines.length > 0) contentHeight += (titleLines.length * lineHeightTitle) + 12;
    contentHeight += (bodyLineCount * lineHeightBody) + 40; // body text
    contentHeight += 64; // footer divider + watermark
    contentHeight += padding;

    const height = Math.max(420, contentHeight);

    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);

    if (currentCardData.theme === 'banner') {
      const bannerInfo = BANNERS[currentCardData.bannerKey] || BANNERS.sakura;
      const imageUrl = currentCardData.customBannerUrl || bannerInfo.url;

      // 1. Draw Background Image (or smooth gradient fallback)
      const img = await loadImage(imageUrl);
      if (img) {
        drawImageCover(ctx, img, 0, 0, width, height, 24);
      } else {
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, bannerInfo.gradient[0]);
        grad.addColorStop(1, bannerInfo.gradient[1]);
        ctx.fillStyle = grad;
        drawRoundedRect(ctx, 0, 0, width, height, 24);
        ctx.fill();
      }

      // 2. Draw Dark Cinematic Overlay Scrim (Frosted Look)
      const scrim = ctx.createLinearGradient(0, 0, 0, height);
      scrim.addColorStop(0, 'rgba(15, 23, 42, 0.45)');
      scrim.addColorStop(0.5, 'rgba(15, 23, 42, 0.65)');
      scrim.addColorStop(1, 'rgba(15, 23, 42, 0.85)');
      ctx.fillStyle = scrim;
      drawRoundedRect(ctx, 0, 0, width, height, 24);
      ctx.fill();

      // Subtle border
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      let curY = padding + 10;

      // 3. Draw Date (Subtitle style)
      ctx.font = fontMeta;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 2;
      ctx.fillText(currentCardData.date.toUpperCase(), padding, curY);
      curY += 32;

      // 4. Draw Title
      if (titleLines.length > 0) {
        ctx.font = fontHeading;
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 10;
        titleLines.forEach(line => {
          ctx.fillText(line, padding, curY);
          curY += lineHeightTitle;
        });
        curY += 12;
      }

      // 5. Draw Body Text
      ctx.font = fontBody;
      ctx.fillStyle = '#F8FAFC';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 1;
      curY = drawCardBlocks(ctx, bodyBlocks, padding, curY, lineHeightBody, '#F8FAFC');

      // Reset shadow for footer
      ctx.shadowColor = 'transparent';

      // 6. Draw Footer Divider
      const footerY = height - padding - 20;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padding, footerY);
      ctx.lineTo(width - padding, footerY);
      ctx.stroke();

      // 7. Draw Footer Watermark & Archetype
      const archetypeText = currentCardData.customBannerUrl ? 'Custom Artwork' : bannerInfo.archetype;

      const brandTitle = shareT('onboarding.app_title', 'My Journey');

      ctx.font = fontMeta;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(brandTitle, padding, footerY + 24);

      const baseWidth = ctx.measureText(brandTitle + ' · ').width;
      ctx.fillStyle = currentCardData.customBannerUrl ? '#FDE047' : (bannerInfo.accent || '#FDE047');
      ctx.fillText(`· ${archetypeText}`, padding + baseWidth - 6, footerY + 24);

      ctx.font = '12px "Inter", sans-serif';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      const urlText = 'my-journey-mu-puce.vercel.app';
      const urlWidth = ctx.measureText(urlText).width;
      ctx.fillText(urlText, width - padding - urlWidth, footerY + 24);

    } else {
      // Solid Color Palette Mode
      const theme = THEMES[currentCardData.theme] || THEMES.yellow;

      // Draw background with rounded corners
      ctx.fillStyle = theme.bg;
      drawRoundedRect(ctx, 0, 0, width, height, 24);
      ctx.fill();

      // Subtle outer border
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      let curY = padding + 10;

      // 3. Draw Date (Subtitle style)
      ctx.font = fontMeta;
      ctx.fillStyle = theme.meta;
      ctx.shadowColor = 'transparent';
      ctx.fillText(currentCardData.date.toUpperCase(), padding, curY);
      curY += 32;

      // 4. Draw Title - specifically theme.title (#FFFFFF on dark!)
      if (titleLines.length > 0) {
        ctx.font = fontHeading;
        ctx.fillStyle = theme.title;
        if (currentCardData.theme === 'dark') {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
          ctx.shadowBlur = 6;
          ctx.shadowOffsetY = 1;
        } else {
          ctx.shadowColor = 'transparent';
        }
        titleLines.forEach(line => {
          ctx.fillText(line, padding, curY);
          curY += lineHeightTitle;
        });
        curY += 12;
      }

      // 5. Draw Body Text
      ctx.font = fontBody;
      ctx.fillStyle = theme.text;
      ctx.shadowColor = 'transparent';
      curY = drawCardBlocks(ctx, bodyBlocks, padding, curY, lineHeightBody, theme.text);

      // Reset shadow for footer
      ctx.shadowColor = 'transparent';

      // 6. Draw Footer Divider
      const footerY = height - padding - 20;
      ctx.strokeStyle = theme.divider;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padding, footerY);
      ctx.lineTo(width - padding, footerY);
      ctx.stroke();

      // 7. Draw Footer Watermark
      const brandTitle = shareT('onboarding.app_title', 'My Journey');
      ctx.font = fontMeta;
      ctx.fillStyle = theme.text;
      ctx.fillText(brandTitle, padding, footerY + 24);

      ctx.font = '12px "Inter", sans-serif';
      ctx.fillStyle = theme.meta;
      const urlText = 'my-journey-mu-puce.vercel.app';
      const urlWidth = ctx.measureText(urlText).width;
      ctx.fillText(urlText, width - padding - urlWidth, footerY + 24);
    }

    return canvas;
  }

  function downloadCanvas(canvas) {
    const link = document.createElement('a');
    link.download = `my-journey-${currentCardData.bannerKey}-card.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  /**
   * Draw image scaled to cover the rounded rectangle area cleanly
   */
  function drawImageCover(ctx, img, x, y, w, h, r) {
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, r);
    ctx.clip();

    const imgRatio = img.width / img.height;
    const targetRatio = w / h;
    let sWidth, sHeight, sx, sy;

    if (imgRatio > targetRatio) {
      sHeight = img.height;
      sWidth = img.height * targetRatio;
      sx = (img.width - sWidth) / 2;
      sy = 0;
    } else {
      sWidth = img.width;
      sHeight = img.width / targetRatio;
      sx = 0;
      sy = (img.height - sHeight) / 2;
    }

    ctx.drawImage(img, sx, sy, sWidth, sHeight, x, y, w, h);
    ctx.restore();
  }

  function drawRoundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function wrapTextLines(ctx, text, maxWidth) {
    const source = text == null ? '' : String(text);
    if (!source) return [];
    const paragraphs = source.split('\n');
    const lines = [];
    paragraphs.forEach(function(para, index) {
      const words = para.split(/\s+/).filter(function(word) { return word.length > 0; });
      if (!words.length) {
        if (index < paragraphs.length - 1 || para.length === 0 && paragraphs.length > 1) {
          lines.push('');
        }
        return;
      }
      let currentLine = '';
      for (let i = 0; i < words.length; i++) {
        const word = words[i];
        const testLine = currentLine ? currentLine + ' ' + word : word;
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && currentLine) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) lines.push(currentLine);
    });
    return lines;
  }

  /**
   * Create and share a Challenge link for a habit or goal
   * @param {Object} challenge - { type: 'habit'|'goal', title, color, days }
   */
  function shareChallenge(challenge) {
    const payload = {
      t: challenge.type,
      n: challenge.title,
      c: challenge.color || '#3B82F6',
      d: challenge.days || 30
    };

    try {
      const encoded = encodeURIComponent(btoa(JSON.stringify(payload)));
      const shareUrl = `${window.location.origin}${window.location.pathname}?challenge=${encoded}`;
      const shareText = `Accept my ${payload.d}-day "${payload.n}" challenge on My Journey!`;

      if (navigator.share) {
        navigator.share({
          title: `Join my "${payload.n}" challenge on My Journey`,
          text: shareText,
          url: shareUrl
        }).catch(() => {});
      } else {
        navigator.clipboard.writeText(shareUrl).then(() => {
          window.App.showToast('Challenge link copied! Send it to your friend.', 'success');
        }).catch(() => {
          window.prompt('Copy this challenge link:', shareUrl);
        });
      }
    } catch (e) {
      console.error('Error generating challenge link', e);
      window.App.showToast('Could not generate link', 'error');
    }
  }

  /**
   * Check if user opened the app with an incoming challenge URL
   */
  function checkIncomingChallenge() {
    const params = new URLSearchParams(window.location.search);
    const challengeRaw = params.get('challenge');
    if (!challengeRaw) return;

    try {
      const decoded = JSON.parse(atob(decodeURIComponent(challengeRaw)));
      if (decoded && decoded.n) {
        window.pendingChallenge = decoded;
        
        setTimeout(() => {
          const titleEl = document.getElementById('incoming-challenge-title');
          const badgeEl = document.getElementById('incoming-challenge-badge');
          if (titleEl) titleEl.textContent = decoded.n;
          if (badgeEl) badgeEl.textContent = `${decoded.d || 30}-Day Challenge`;
          window.App.openModal('modal-accept-challenge');
        }, 500);
      }
    } catch (e) {
      console.warn('Invalid challenge link in URL:', e);
    }
  }

  return {
    init,
    openCardModal,
    shareChallenge,
    wrapTextLines
  };
})();
