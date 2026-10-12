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
      name: 'Sakura Dusk',
      archetype: 'The Reflective Dreamer',
      url: 'https://images.unsplash.com/photo-1522383225653-ed111181a951?w=1200&auto=format&fit=crop&q=80',
      gradient: ['#f472b6', '#7c3aed'],
      accent: '#FDE047'
    },
    ghibli: {
      name: 'Ghibli Sky',
      archetype: 'The Peaceful Mind',
      url: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=1200&auto=format&fit=crop&q=80',
      gradient: ['#38bdf8', '#1e40af'],
      accent: '#93C5FD'
    },
    sunflower: {
      name: 'Sunflowers',
      archetype: 'The Vibrant Optimist',
      url: 'https://images.unsplash.com/photo-1597848212624-a19eb35e2651?w=1200&auto=format&fit=crop&q=80',
      gradient: ['#f59e0b', '#b45309'],
      accent: '#FDE68A'
    },
    lofi: {
      name: 'Lofi Twilight',
      archetype: 'The Creative Night Owl',
      url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop&q=80',
      gradient: ['#c084fc', '#312e81'],
      accent: '#E9D5FF'
    },
    midnight: {
      name: 'Midnight Moon',
      archetype: 'The Deep Thinker',
      url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1200&auto=format&fit=crop&q=80',
      gradient: ['#0f172a', '#1e1b4b'],
      accent: '#CBD5E1'
    },
    forest: {
      name: 'Emerald Forest',
      archetype: 'The Mindful Soul',
      url: 'https://images.unsplash.com/photo-1511497584788-87676104235f?w=1200&auto=format&fit=crop&q=80',
      gradient: ['#10b981', '#064e3b'],
      accent: '#A7F3D0'
    }
  };

  let currentCardData = {
    title: '',
    text: '',
    date: '',
    bannerKey: 'sakura',
    customBannerUrl: null,
    archetype: 'The Reflective Dreamer'
  };

  function init() {
    setupModalEvents();
    checkIncomingChallenge();
  }

  function setupModalEvents() {
    // Banner pill selection
    const bannerPills = document.querySelectorAll('.share-banner-pill');
    bannerPills.forEach(pill => {
      pill.addEventListener('click', () => {
        bannerPills.forEach(p => {
          p.classList.remove('selected');
          p.style.border = '1px solid var(--border)';
          p.style.color = 'var(--text-secondary)';
        });
        pill.classList.add('selected');
        pill.style.border = '2px solid var(--text-primary)';
        pill.style.color = 'var(--text-primary)';
        
        currentCardData.bannerKey = pill.dataset.banner;
        currentCardData.customBannerUrl = null;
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
          currentCardData.bannerKey = 'custom';

          // Deselect standard pills
          document.querySelectorAll('.share-banner-pill').forEach(p => {
            p.classList.remove('selected');
            p.style.border = '1px solid var(--border)';
            p.style.color = 'var(--text-secondary)';
          });

          updatePreview();
          window.App.showToast('Custom banner applied! ✨', 'success');
        };
        reader.readAsDataURL(file);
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
              window.App.showToast('Card copied to clipboard! Paste it anywhere ✨', 'success');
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

  function updatePreview() {
    const preview = document.getElementById('share-card-preview');
    const archetypeEl = document.getElementById('share-card-archetype');
    if (!preview) return;

    if (currentCardData.customBannerUrl) {
      preview.style.backgroundImage = `url(${currentCardData.customBannerUrl})`;
      if (archetypeEl) {
        archetypeEl.textContent = 'Custom Aesthetic';
        archetypeEl.style.color = '#FDE047';
      }
    } else {
      const b = BANNERS[currentCardData.bannerKey] || BANNERS.sakura;
      preview.style.backgroundImage = `url(${b.url})`;
      if (archetypeEl) {
        archetypeEl.textContent = b.archetype;
        archetypeEl.style.color = b.accent;
      }
    }
  }

  /**
   * Open the Share Card modal for any note
   * @param {Object} options - { title, text, date, mood }
   */
  function openCardModal(options) {
    const cleanText = (options.text || '').replace(/<[^>]*>?/gm, '').trim();
    
    // Auto-match banner and archetype based on mood/context
    let defaultBanner = 'sakura';
    if (options.mood === 'great') defaultBanner = 'sunflower';
    else if (options.mood === 'good') defaultBanner = 'ghibli';
    else if (options.mood === 'okay') defaultBanner = 'sakura';
    else if (options.mood === 'bad') defaultBanner = 'lofi';
    else if (options.mood === 'awful') defaultBanner = 'midnight';

    const b = BANNERS[defaultBanner] || BANNERS.sakura;

    currentCardData = {
      title: (options.title || '').trim(),
      text: cleanText,
      date: options.date || new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }),
      bannerKey: defaultBanner,
      customBannerUrl: null,
      archetype: b.archetype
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

    // Highlight the selected banner pill
    document.querySelectorAll('.share-banner-pill').forEach(pill => {
      const isSel = pill.dataset.banner === defaultBanner;
      pill.classList.toggle('selected', isSel);
      pill.style.border = isSel ? '2px solid var(--text-primary)' : '1px solid var(--border)';
      pill.style.color = isSel ? 'var(--text-primary)' : 'var(--text-secondary)';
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
   * Render high-resolution 2D Canvas with scenery banner and cinema text overlay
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
    const bodyLines = wrapTextLines(ctx, currentCardData.text, contentWidth);
    
    ctx.font = fontHeading;
    const titleLines = currentCardData.title ? wrapTextLines(ctx, currentCardData.title, contentWidth) : [];

    const lineHeightBody = 32;
    const lineHeightTitle = 40;
    
    let contentHeight = padding;
    contentHeight += 24; // date meta
    if (titleLines.length > 0) contentHeight += (titleLines.length * lineHeightTitle) + 12;
    contentHeight += (bodyLines.length * lineHeightBody) + 40; // body text
    contentHeight += 64; // footer divider + watermark
    contentHeight += padding;

    const height = Math.max(420, contentHeight);

    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);

    const bannerInfo = BANNERS[currentCardData.bannerKey] || BANNERS.sakura;
    const imageUrl = currentCardData.customBannerUrl || bannerInfo.url;

    // 1. Draw Background Image (or smooth gradient fallback)
    const img = await loadImage(imageUrl);
    if (img) {
      drawImageCover(ctx, img, 0, 0, width, height, 24);
    } else {
      // Atmospheric gradient fallback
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
    bodyLines.forEach(line => {
      ctx.fillText(line, padding, curY);
      curY += lineHeightBody;
    });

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
    const archetypeText = currentCardData.customBannerUrl ? 'Custom Aesthetic' : bannerInfo.archetype;
    ctx.font = fontMeta;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('✦ My Journey', padding, footerY + 24);

    const baseWidth = ctx.measureText('✦ My Journey · ').width;
    ctx.fillStyle = bannerInfo.accent || '#FDE047';
    ctx.fillText(`· ${archetypeText}`, padding + baseWidth - 6, footerY + 24);

    ctx.font = '12px "Inter", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    const urlText = 'my-journey-mu-puce.vercel.app';
    const urlWidth = ctx.measureText(urlText).width;
    ctx.fillText(urlText, width - padding - urlWidth, footerY + 24);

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
