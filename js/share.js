/* ============================================
 * Share Module - My Journey
 * Features:
 * 1. Aesthetic Note Card Generator (Canvas Export / Copy)
 * 2. Shareable Habit & Goal Challenges ("Do this with me")
 * ============================================ */

window.Share = (function() {
  let currentCardData = {
    title: '',
    text: '',
    date: '',
    theme: 'yellow'
  };

  const THEMES = {
    yellow: {
      bg: '#FFF9C4',
      text: '#1E293B',
      border: '#FDE047',
      accent: '#B45309'
    },
    blue: {
      bg: '#E0F2FE',
      text: '#0F172A',
      border: '#BAE6FD',
      accent: '#0369A1'
    },
    green: {
      bg: '#DCFCE7',
      text: '#064E3B',
      border: '#BBF7D0',
      accent: '#15803D'
    },
    pink: {
      bg: '#FCE7F3',
      text: '#831843',
      border: '#FBCFE8',
      accent: '#BE185D'
    },
    dark: {
      bg: '#1E293B',
      text: '#F8FAFC',
      border: '#334155',
      accent: '#818CF8'
    }
  };

  function init() {
    setupModalEvents();
    checkIncomingChallenge();
  }

  function setupModalEvents() {
    // Theme picker in share card modal
    const themeButtons = document.querySelectorAll('.share-theme-dot');
    themeButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        themeButtons.forEach(b => {
          b.classList.remove('selected');
          b.style.border = '1px solid var(--border)';
        });
        btn.classList.add('selected');
        btn.style.border = '2px solid var(--text-primary)';
        
        currentCardData.theme = btn.dataset.theme;
        updatePreviewStyles();
      });
    });

    // Copy Image button
    const copyBtn = document.getElementById('share-card-copy-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        try {
          copyBtn.disabled = true;
          copyBtn.innerHTML = '<i data-lucide="loader" class="spin"></i> Copying...';
          const canvas = await generateCardCanvas();
          canvas.toBlob(async (blob) => {
            if (!blob) throw new Error('Could not create image');
            if (navigator.clipboard && window.ClipboardItem) {
              await navigator.clipboard.write([
                new ClipboardItem({ 'image/png': blob })
              ]);
              window.App.showToast('Card copied to clipboard! Paste it anywhere ✨', 'success');
            } else {
              // Fallback to download
              downloadCanvas(canvas);
              window.App.showToast('Card downloaded!', 'success');
            }
            copyBtn.disabled = false;
            copyBtn.innerHTML = '<i data-lucide="copy"></i> Copy Image';
            if (window.lucide) window.lucide.createIcons();
          }, 'image/png');
        } catch (err) {
          copyBtn.disabled = false;
          copyBtn.innerHTML = '<i data-lucide="copy"></i> Copy Image';
          if (window.lucide) window.lucide.createIcons();
          window.App.showToast('Clipboard copy not supported. Downloading instead.', 'info');
          const canvas = await generateCardCanvas();
          downloadCanvas(canvas);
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
          window.Storage.addItem('mj_habits', {
            name: challenge.n,
            color: challenge.c || '#3B82F6',
            entries: {},
            isChallenge: true,
            partner: 'Friend',
            challengeDays: challenge.d || 30
          });
          window.App.showToast(`Challenge accepted! Added "${challenge.n}" to your habits 🔥`, 'success');
          window.App.closeModal('modal-accept-challenge');
          window.App.navigate('progress');
        } else if (challenge.t === 'goal') {
          window.Storage.addItem('mj_goals', {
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
          window.App.showToast(`Challenge accepted! Added "${challenge.n}" to your goals 🎯`, 'success');
          window.App.closeModal('modal-accept-challenge');
          window.App.navigate('goals');
        }

        // Clean query string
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

  function getFutureDateString(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  }

  function updatePreviewStyles() {
    const preview = document.getElementById('share-card-preview');
    if (!preview) return;
    const t = THEMES[currentCardData.theme] || THEMES.yellow;
    preview.style.backgroundColor = t.bg;
    preview.style.color = t.text;
  }

  /**
   * Open the Share Card modal for any note
   * @param {Object} options - { title, text, date, theme }
   */
  function openCardModal(options) {
    const cleanText = (options.text || '').replace(/<[^>]*>?/gm, '').trim();
    currentCardData = {
      title: (options.title || '').trim(),
      text: cleanText,
      date: options.date || new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }),
      theme: options.theme || 'yellow'
    };

    const titleEl = document.getElementById('share-card-title');
    const textEl = document.getElementById('share-card-text');
    const dateEl = document.getElementById('share-card-date');

    if (titleEl) {
      titleEl.textContent = currentCardData.title;
      titleEl.style.display = currentCardData.title ? 'block' : 'none';
    }
    if (textEl) textEl.textContent = currentCardData.text;
    if (dateEl) dateEl.textContent = currentCardData.date;

    // Reset theme selection
    const themeButtons = document.querySelectorAll('.share-theme-dot');
    themeButtons.forEach(b => {
      const isSel = b.dataset.theme === currentCardData.theme;
      b.classList.toggle('selected', isSel);
      b.style.border = isSel ? '2px solid var(--text-primary)' : '1px solid var(--border)';
    });

    updatePreviewStyles();
    window.App.openModal('modal-share-card');
  }

  /**
   * Render high-resolution 2D Canvas matching the card preview
   */
  async function generateCardCanvas() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const scale = 2; // Retina sharpness

    const width = 640;
    // Calculate required height based on wrapped text
    const padding = 48;
    const contentWidth = width - (padding * 2);

    // Font definitions
    const fontHeading = 'bold 28px "Playfair Display", Georgia, serif';
    const fontBody = '18px "Inter", -apple-system, BlinkMacSystemFont, sans-serif';
    const fontMeta = '600 13px "Inter", -apple-system, sans-serif';

    // Measure text
    ctx.font = fontBody;
    const bodyLines = wrapTextLines(ctx, currentCardData.text, contentWidth);
    
    ctx.font = fontHeading;
    const titleLines = currentCardData.title ? wrapTextLines(ctx, currentCardData.title, contentWidth) : [];

    const lineHeightBody = 28;
    const lineHeightTitle = 36;
    
    let contentHeight = padding; // top padding
    contentHeight += 24; // date meta
    if (titleLines.length > 0) contentHeight += (titleLines.length * lineHeightTitle) + 12;
    contentHeight += (bodyLines.length * lineHeightBody) + 40; // text + spacing
    contentHeight += 60; // footer divider + watermark
    contentHeight += padding; // bottom padding

    const height = Math.max(380, contentHeight);

    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);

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

    // Draw Date
    ctx.font = fontMeta;
    ctx.fillStyle = theme.text;
    ctx.globalAlpha = 0.55;
    ctx.fillText(currentCardData.date.toUpperCase(), padding, curY);
    ctx.globalAlpha = 1.0;
    curY += 28;

    // Draw Title
    if (titleLines.length > 0) {
      ctx.font = fontHeading;
      ctx.fillStyle = theme.text;
      titleLines.forEach(line => {
        ctx.fillText(line, padding, curY);
        curY += lineHeightTitle;
      });
      curY += 10;
    }

    // Draw Body Text
    ctx.font = fontBody;
    ctx.fillStyle = theme.text;
    ctx.globalAlpha = 0.9;
    bodyLines.forEach(line => {
      ctx.fillText(line, padding, curY);
      curY += lineHeightBody;
    });
    ctx.globalAlpha = 1.0;

    // Draw Footer Divider
    const footerY = height - padding - 20;
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    if (currentCardData.theme === 'dark') ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding, footerY);
    ctx.lineTo(width - padding, footerY);
    ctx.stroke();

    // Draw Footer Watermark
    ctx.font = fontMeta;
    ctx.fillStyle = theme.text;
    ctx.globalAlpha = 0.75;
    ctx.fillText('✦ My Journey', padding, footerY + 24);

    ctx.font = '12px "Inter", sans-serif';
    ctx.globalAlpha = 0.45;
    const urlText = 'my-journey-mu-puce.vercel.app';
    const urlWidth = ctx.measureText(urlText).width;
    ctx.fillText(urlText, width - padding - urlWidth, footerY + 24);
    ctx.globalAlpha = 1.0;

    return canvas;
  }

  function downloadCanvas(canvas) {
    const link = document.createElement('a');
    link.download = `my-journey-card-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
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
    const words = text.split(/\s+/);
    const lines = [];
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
      const shareText = `Accept my ${payload.d}-day "${payload.n}" challenge on My Journey! 🔥`;

      if (navigator.share) {
        navigator.share({
          title: `Join my "${payload.n}" challenge on My Journey`,
          text: shareText,
          url: shareUrl
        }).catch(() => {});
      } else {
        navigator.clipboard.writeText(shareUrl).then(() => {
          window.App.showToast('Challenge link copied! Send it to your friend 🚀', 'success');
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
    shareChallenge
  };
})();
