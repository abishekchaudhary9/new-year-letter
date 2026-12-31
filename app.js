/* =====================================================================
   NEW YEAR LETTER — Interactive Wax-Sealed Wish (Silent, Open Anytime)
   Features: Prompts, Mood Tags, Polaroid Attachment, Press & Hold Seal,
             Gold Foil Scratch-Off P.S., Offline QR, Keepsake PNG Export
   ===================================================================== */
(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const els = {
    body: document.body,
    hudHomeBtn: $('#hud-home-btn'),
    hudStatusText: $('#hud-status-text'),
    hudClock: $('#hud-clock'),
    soundToggle: $('#sound-toggle'),

    viewComposer: $('#view-composer'),
    viewShare: $('#view-share'),
    viewRecipient: $('#view-recipient'),

    letterForm: $('#letter-form'),
    paperShell: $('.paper-shell', $('#view-composer')),
    inputTo: $('#input-to'),
    inputFrom: $('#input-from'),
    inputMessage: $('#input-message'),
    inputPs: $('#input-ps'),
    promptSparkBtn: $('#prompt-spark-btn'),
    charCount: $('#char-count'),
    formError: $('#form-error'),

    inputPhoto: $('#input-photo'),
    photoBtnLabel: $('#photo-btn-label'),
    composerPhotoPreview: $('#composer-photo-preview'),
    composerPhotoImg: $('#composer-photo-img'),
    inputPhotoCaption: $('#input-photo-caption'),
    removePhotoBtn: $('#remove-photo-btn'),

    toggleOptionsBtn: $('#toggle-options-btn'),
    optionsSummary: $('#options-summary'),
    composerOptions: $('#composer-options'),

    shareToName: $('#share-to-name'),
    shareToHeading: $('#share-to-heading'),
    shareLinkInput: $('#share-link-input'),
    copyLinkBtn: $('#copy-link-btn'),
    nativeShareBtn: $('#native-share-btn'),
    previewRecipientBtn: $('#preview-recipient-btn'),
    showQrBtn: $('#show-qr-btn'),
    qrDrawer: $('#qr-drawer'),
    qrCanvas: $('#qr-canvas'),
    writeAnotherBtn: $('#write-another-btn'),

    recipientLayout: $('#recipient-layout'),
    recipientEnvelope: $('#recipient-envelope'),
    recipientName: $('#recipient-name'),
    recipientYearTag: $('#recipient-year-tag'),
    holdRingProgress: $('#hold-ring-progress'),
    sealWhisper: $('#seal-whisper'),
    breakSealBtn: $('#break-seal-btn'),
    recipientWriteOwnBtn: $('#recipient-write-own-btn'),

    openedLetterWrap: $('#opened-letter-wrap'),
    openedDate: $('#opened-date'),
    openedMoodBadge: $('#opened-mood-badge'),
    openedTo: $('#opened-to'),
    openedMessage: $('#opened-message'),
    openedPolaroid: $('#opened-polaroid'),
    openedPolaroidImg: $('#opened-polaroid-img'),
    openedPolaroidCaption: $('#opened-polaroid-caption'),
    openedFrom: $('#opened-from'),
    openedFromName: $('#opened-from-name'),

    scratchPsWrap: $('#scratch-ps-wrap'),
    scratchPsText: $('#scratch-ps-text'),
    scratchCanvas: $('#scratch-canvas'),
    revealPsBtn: $('#reveal-ps-btn'),

    saveKeepsakeBtn: $('#save-keepsake-btn'),
    replayFireworksBtn: $('#replay-fireworks-btn'),
    replyLetterBtn: $('#reply-letter-btn'),

    ambientCanvas: $('#ambient-canvas'),
    fireworksCanvas: $('#fireworks-canvas'),
    toast: $('#toast')
  };

  // ---------------- State ----------------
  const state = {
    theme: 'crimson',
    emblem: 'clock',
    mood: '',
    photoDataUrl: '',
    photoCaption: '',
    soundOn: true,
    activePayload: null,
    activeShareUrl: '',
    isOpened: false,
    promptIdx: 0
  };

  const THEME_NAMES = {
    crimson: 'Crimson',
    gold: 'Gold',
    rose: 'Rose',
    emerald: 'Emerald'
  };

  const EMBLEM_NAMES = {
    clock: 'Clock stamp',
    star: 'Star stamp',
    heart: 'Heart stamp',
    spark: 'Spark stamp',
    initial: 'Initial stamp'
  };

  const WRITING_PROMPTS = [
    'My favorite memory with you in 2026 was ',
    'Thank you for always being there when ',
    'If I could wish one thing for you in 2027, it would be ',
    'I hope this new year brings you quiet mornings, loud laughter, and ',
    'One moment from this year I never want to forget is '
  ];

  const RING_CIRCUMFERENCE = 2 * Math.PI * 52; // ~326.73

  function targetYear() {
    const now = new Date();
    return now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
  }

  // ---------------- Delicate Unwrap Sound Engine (Web Audio) ----------------
  let audioCtx = null;
  function getAudioCtx() {
    if (!state.soundOn) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playHoldShimmer() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(392, now + 0.8);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.88);
  }

  function playUnwrapSound() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Soft wax snap & paper slide rustle
    const len = Math.floor(ctx.sampleRate * 0.22);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI) * Math.pow(1 - i / len, 0.9);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(750, now + 0.22);
    filter.Q.value = 1.2;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.16, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);

    // 2. Warm delicate sparkle chord (gentle bell shimmer)
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 1.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.5);
    });
  }

  // ---------------- Toast Notification ----------------
  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('is-visible');
    }, 2600);
  }

  // ---------------- SVG Botanicals & Wax Seal Artwork ----------------
  function renderBotanicals() {
    const svg = `
      <svg viewBox="0 0 360 150" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M178 78 C138 78, 92 86, 46 66" stroke="#244739" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M126 79 C112 62, 92 56, 78 58 C86 72, 102 80, 126 79Z" fill="var(--leaf-dark)"/>
        <path d="M98 76 C84 94, 62 100, 48 94 C58 78, 78 72, 98 76Z" fill="var(--leaf-mid)"/>
        <path d="M150 79 C136 96, 114 108, 98 106 C108 90, 126 80, 150 79Z" fill="var(--leaf-dark)"/>
        <path d="M72 70 C58 54, 42 50, 32 54 C40 66, 54 72, 72 70Z" fill="var(--leaf-mid)"/>
        <path d="M182 76 C224 74, 272 62, 316 74" stroke="#244739" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M236 70 C252 50, 274 44, 290 48 C278 64, 260 72, 236 70Z" fill="var(--leaf-dark)"/>
        <path d="M262 72 C276 90, 298 96, 314 90 C302 74, 282 68, 262 72Z" fill="var(--leaf-mid)"/>
        <path d="M214 74 C228 94, 248 104, 264 100 C252 84, 234 76, 214 74Z" fill="var(--leaf-dark)"/>
        <path d="M286 68 C298 54, 316 52, 326 58 C316 68, 300 72, 286 68Z" fill="var(--leaf-mid)"/>
        ${blossomSVG(118, 94, 1.0)}
        ${blossomSVG(136, 78, 0.85)}
        ${blossomSVG(238, 60, 0.95)}
        ${blossomSVG(256, 84, 0.82)}
        ${blossomSVG(96, 62, 0.72)}
      </svg>`;
    $$('.envelope-botanicals').forEach((node) => { node.innerHTML = svg; });
  }

  function blossomSVG(cx, cy, s) {
    return `
      <g transform="translate(${cx},${cy}) scale(${s})">
        <ellipse cx="0" cy="-7" rx="4.2" ry="6.2" fill="var(--blossom)" />
        <ellipse cx="6.5" cy="-2" rx="4.2" ry="6.2" transform="rotate(72 6.5 -2)" fill="var(--blossom)" />
        <ellipse cx="4" cy="5.8" rx="4.2" ry="6.2" transform="rotate(144 4 5.8)" fill="#f2e7d0" />
        <ellipse cx="-4" cy="5.8" rx="4.2" ry="6.2" transform="rotate(216 -4 5.8)" fill="#f2e7d0" />
        <ellipse cx="-6.5" cy="-2" rx="4.2" ry="6.2" transform="rotate(288 -6.5 -2)" fill="var(--blossom)" />
        <circle cx="0" cy="0" r="2.7" fill="#d9a441" />
      </g>`;
  }

  function getEmblemSVG(emblem, fromName) {
    switch (emblem) {
      case 'star':
        return `<path d="M50 28 L54.6 43.2 L70.5 43.2 L57.7 52.6 L62.4 67.8 L50 58.2 L37.6 67.8 L42.3 52.6 L29.5 43.2 L45.4 43.2 Z" fill="rgba(255,242,226,0.9)" />`;
      case 'heart':
        return `<path d="M50 67 C34 55 29 45 29 38 C29 32 34 28 40 28 C44.5 28 48.2 30.8 50 34.4 C51.8 30.8 55.5 28 60 28 C66 28 71 32 71 38 C71 45 66 55 50 67 Z" fill="rgba(255,242,226,0.88)" />`;
      case 'spark':
        return `<path d="M50 26 C51.8 40 58 46.2 72 48 C58 49.8 51.8 56 50 70 C48.2 56 42 49.8 28 48 C42 46.2 48.2 40 50 26 Z" fill="rgba(255,242,226,0.92)" />
                <circle cx="64" cy="34" r="2.4" fill="rgba(255,242,226,0.8)" />
                <circle cx="35" cy="63" r="1.9" fill="rgba(255,242,226,0.75)" />`;
      case 'initial': {
        const letter = ((fromName || '').trim()[0] || 'N').toUpperCase().replace(/[^A-Z0-9]/, '★');
        return `<text x="50" y="61" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-style="italic" font-weight="600" font-size="38" fill="rgba(255,244,228,0.92)">${letter}</text>`;
      }
      case 'clock':
      default:
        return `
          <circle cx="50" cy="50" r="18" fill="none" stroke="rgba(255,240,224,0.84)" stroke-width="2.1" stroke-dasharray="1.5 4.2" />
          <path d="M50 36 L50 51" stroke="rgba(255,245,232,0.94)" stroke-width="2.8" stroke-linecap="round" />
          <path d="M50 51 L55.5 46" stroke="rgba(255,245,232,0.9)" stroke-width="2.3" stroke-linecap="round" />
          <circle cx="50" cy="51" r="2.4" fill="rgba(255,245,232,0.95)" />`;
    }
  }

  function renderWaxSeals(emblem, fromName) {
    const uid = Math.random().toString(36).slice(2, 7);
    const svg = `
      <svg class="wax-seal-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="waxGrad-${uid}" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="var(--wax-light)" />
            <stop offset="48%" stop-color="var(--wax-main)" />
            <stop offset="100%" stop-color="var(--wax-dark)" />
          </radialGradient>
        </defs>
        <g filter="url(#wax-edge)">
          <circle cx="50" cy="50" r="42" fill="url(#waxGrad-${uid})" />
        </g>
        <circle cx="50" cy="50" r="30.5" fill="none" stroke="rgba(45,6,5,0.42)" stroke-width="3.2" />
        <circle cx="50" cy="50" r="28.5" fill="none" stroke="rgba(255,220,206,0.28)" stroke-width="1.2" />
        <path d="M27 33 C33 22 46 18 58 21" fill="none" stroke="rgba(255,238,228,0.42)" stroke-width="3.5" stroke-linecap="round" />
        <ellipse cx="32" cy="40" rx="2.8" ry="5" transform="rotate(-24 32 40)" fill="rgba(255,238,228,0.25)" />
        ${getEmblemSVG(emblem, fromName)}
      </svg>`;
    $$('[data-emblem-slot]').forEach((slot) => { slot.innerHTML = svg; });
  }

  function applyTheme(theme) {
    state.theme = THEME_NAMES[theme] ? theme : 'crimson';
    els.body.className = els.body.className.replace(/\btheme-\w+\b/g, '').trim();
    els.body.classList.add(`theme-${state.theme}`);
  }

  // ---------------- Compact Polaroid Image Compression ----------------
  function compressPhotoFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read photo'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image'));
        img.onload = () => {
          const maxW = 240;
          const maxH = 180;
          let w = img.width;
          let h = img.height;
          const ratio = Math.min(maxW / w, maxH / h, 1);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.56));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ---------------- Compact URL-Hash Encoding (Zero Server!) ----------------
  const OBF_KEY = 'midnight-2027-seal';

  function xorBytes(bytes) {
    const out = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) {
      out[i] = bytes[i] ^ OBF_KEY.charCodeAt(i % OBF_KEY.length);
    }
    return out;
  }

  function bytesToBase64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToBytes(str) {
    let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function encodePayload(payload) {
    const compact = {
      t: payload.to,
      f: payload.from || '',
      m: payload.message,
      y: payload.year || targetYear(),
      th: payload.theme,
      e: payload.emblem
    };
    if (payload.ps) compact.ps = payload.ps;
    if (payload.mood) compact.md = payload.mood;
    if (payload.photo) compact.ph = payload.photo;
    if (payload.photoCaption) compact.pc = payload.photoCaption;

    const rawBytes = new TextEncoder().encode(JSON.stringify(compact));

    if (typeof CompressionStream === 'function') {
      try {
        const cs = new CompressionStream('deflate-raw');
        const writer = cs.writable.getWriter();
        writer.write(rawBytes);
        writer.close();
        const buf = await new Response(cs.readable).arrayBuffer();
        return 'z.' + bytesToBase64Url(xorBytes(new Uint8Array(buf)));
      } catch (_) {
        // fallback below
      }
    }
    return 'r.' + bytesToBase64Url(xorBytes(rawBytes));
  }

  async function decodePayload(token) {
    const parts = token.split('.');
    if (parts.length !== 2) throw new Error('Invalid token');
    const [mode, b64] = parts;
    const xored = base64UrlToBytes(b64);
    const bytes = xorBytes(xored);

    let jsonStr;
    if (mode === 'z' && typeof DecompressionStream === 'function') {
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const buf = await new Response(ds.readable).arrayBuffer();
      jsonStr = new TextDecoder().decode(buf);
    } else if (mode === 'r') {
      jsonStr = new TextDecoder().decode(bytes);
    } else {
      throw new Error('Unsupported format');
    }

    const c = JSON.parse(jsonStr);
    if (!c || typeof c.t !== 'string' || typeof c.m !== 'string') {
      throw new Error('Malformed letter');
    }
    return {
      to: c.t,
      from: c.f || '',
      message: c.m,
      year: Number(c.y) || targetYear(),
      theme: c.th || 'crimson',
      emblem: c.e || 'clock',
      ps: c.ps || '',
      mood: c.md || '',
      photo: c.ph || '',
      photoCaption: c.pc || ''
    };
  }

  // ---------------- HUD Clock ----------------
  function updateHudClock() {
    const now = new Date();
    const text = now.toLocaleString(undefined, {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).replace(',', '');
    els.hudClock.textContent = text;
  }

  // ---------------- View Switching ----------------
  function showView(name) {
    els.body.dataset.view = name;
    els.viewComposer.hidden = name !== 'composer';
    els.viewShare.hidden = name !== 'share';
    els.viewRecipient.hidden = name !== 'recipient';

    if (name === 'composer') {
      els.hudStatusText.textContent = 'write a letter';
    } else if (name === 'share') {
      els.hudStatusText.textContent = state.activePayload
        ? `sealed for ${state.activePayload.to}`
        : 'sealed letter';
    } else if (name === 'recipient') {
      els.hudStatusText.textContent = state.activePayload
        ? `a letter for ${state.activePayload.to}`
        : 'a letter for you';
    }
  }

  function updateOptionsSummary() {
    els.optionsSummary.textContent = `${THEME_NAMES[state.theme]} seal · ${EMBLEM_NAMES[state.emblem] || 'Clock stamp'}`;
  }

  // ---------------- Sealing Ceremony ----------------
  async function handleSealSubmit(e) {
    e.preventDefault();
    const to = els.inputTo.value.trim();
    const from = els.inputFrom.value.trim();
    const message = els.inputMessage.value.trim();
    const ps = els.inputPs.value.trim();

    if (!to) {
      els.formError.textContent = 'Please add who this letter is for.';
      els.inputTo.focus();
      return;
    }
    if (!message) {
      els.formError.textContent = 'Write at least a short note before sealing.';
      els.inputMessage.focus();
      return;
    }

    els.formError.textContent = '';

    const payload = {
      to,
      from,
      message,
      ps,
      mood: state.mood,
      photo: state.photoDataUrl,
      photoCaption: els.inputPhotoCaption.value.trim(),
      year: targetYear(),
      theme: state.theme,
      emblem: state.emblem
    };

    const token = await encodePayload(payload);
    const base = window.location.href.split('#')[0].split('?')[0];
    const url = `${base}#l=${token}`;

    state.activePayload = payload;
    state.activeShareUrl = url;

    els.paperShell.classList.add('is-folding');

    setTimeout(() => {
      els.paperShell.classList.remove('is-folding');
      renderWaxSeals(payload.emblem, payload.from);
      els.shareToName.textContent = payload.to;
      els.shareToHeading.textContent = payload.to;
      els.shareLinkInput.value = url;
      els.qrDrawer.hidden = true;
      els.showQrBtn.setAttribute('aria-expanded', 'false');
      showView('share');
    }, 620);
  }

  // ---------------- Interactive Press & Hold Wax Seal ----------------
  let holdRaf = null;
  let holdStart = 0;
  const HOLD_DURATION_MS = 850;

  function setHoldProgress(p) {
    const clamped = Math.max(0, Math.min(1, p));
    els.holdRingProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - clamped));
  }

  function startHold(e) {
    if (state.isOpened || !state.activePayload) return;
    if (e.button && e.button !== 0) return;
    cancelHold(false);
    holdStart = performance.now();
    els.recipientEnvelope.classList.add('is-holding');
    els.sealWhisper.textContent = 'keep holding…';
    playHoldShimmer();

    const step = (now) => {
      const p = (now - holdStart) / HOLD_DURATION_MS;
      setHoldProgress(p);
      if (p >= 1) {
        cancelHold(false);
        openEnvelope();
        return;
      }
      holdRaf = requestAnimationFrame(step);
    };
    holdRaf = requestAnimationFrame(step);
  }

  function cancelHold(showHint = true) {
    if (holdRaf) {
      cancelAnimationFrame(holdRaf);
      holdRaf = null;
    }
    els.recipientEnvelope.classList.remove('is-holding');
    setHoldProgress(0);
    if (showHint && !state.isOpened) {
      els.sealWhisper.textContent = 'hold just a moment longer to break the seal ✨';
    }
  }

  // ---------------- Recipient Envelope & Open Anytime Reveal ----------------
  function enterRecipientView(payload) {
    state.activePayload = payload;
    state.isOpened = false;

    applyTheme(payload.theme);
    renderWaxSeals(payload.emblem, payload.from);

    els.recipientName.textContent = payload.to;
    els.recipientYearTag.textContent = `Happy New Year ${payload.year}`;
    els.recipientLayout.hidden = false;
    els.openedLetterWrap.hidden = true;
    els.breakSealBtn.hidden = false;
    els.sealWhisper.textContent = 'press & hold the wax seal to open';
    els.recipientEnvelope.classList.remove('is-opening', 'is-holding');
    els.recipientEnvelope.classList.add('is-ready-to-open');
    setHoldProgress(0);

    showView('recipient');
  }

  function openEnvelope() {
    if (!state.activePayload || state.isOpened) return;
    state.isOpened = true;

    els.recipientEnvelope.classList.remove('is-ready-to-open', 'is-holding');
    els.recipientEnvelope.classList.add('is-opening');
    els.breakSealBtn.hidden = true;
    els.sealWhisper.textContent = '';

    // Instant wax snap + gentle shimmer + fireworks!
    playUnwrapSound();
    const sealRect = els.recipientEnvelope.getBoundingClientRect();
    const originX = sealRect.left + sealRect.width * 0.5;
    const originY = sealRect.top + sealRect.height * 0.52;
    launchFireworkBurst(7, { x: originX, y: originY, immediate: true });
    setTimeout(() => launchFireworkBurst(4), 650);

    setTimeout(() => {
      const p = state.activePayload;
      els.openedDate.textContent = `Happy New Year · ${p.year}`;
      els.openedTo.textContent = p.to;
      els.openedMessage.textContent = p.message;

      // Mood badge
      if (p.mood) {
        els.openedMoodBadge.textContent = p.mood;
        els.openedMoodBadge.hidden = false;
      } else {
        els.openedMoodBadge.hidden = true;
      }

      // Polaroid memory
      if (p.photo) {
        els.openedPolaroidImg.src = p.photo;
        els.openedPolaroidCaption.textContent = p.photoCaption || '';
        els.openedPolaroid.hidden = false;
      } else {
        els.openedPolaroid.hidden = true;
      }

      // Signature
      if (p.from) {
        els.openedFrom.hidden = false;
        els.openedFromName.textContent = p.from;
      } else {
        els.openedFrom.hidden = true;
      }

      // Gold Foil Scratch-Off P.S.
      if (p.ps) {
        els.scratchPsText.textContent = p.ps;
        els.scratchPsWrap.hidden = false;
        initScratchFoil();
      } else {
        els.scratchPsWrap.hidden = true;
      }

      els.recipientLayout.hidden = true;
      els.openedLetterWrap.hidden = false;
    }, 820);
  }

  // ---------------- Gold Foil Scratch-Off Canvas ----------------
  function initScratchFoil() {
    const canvas = els.scratchCanvas;
    canvas.classList.remove('is-revealed');
    els.revealPsBtn.hidden = false;

    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.globalCompositeOperation = 'source-over';

    // Shimmering metallic gold foil gradient
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#c89b3c');
    g.addColorStop(0.28, '#f0d484');
    g.addColorStop(0.55, '#b8862b');
    g.addColorStop(0.82, '#e8c76d');
    g.addColorStop(1, '#a97924');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Subtle foil sparkles & stipple
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,220,0.35)' : 'rgba(110,74,16,0.22)';
      ctx.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 4, 2);
    }

    ctx.fillStyle = 'rgba(72,46,8,0.68)';
    ctx.font = 'italic 600 22px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦ scratch gently to reveal ✦', W / 2, H / 2);

    let scratching = false;
    let strokes = 0;

    const getPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H
      };
    };

    const scratchAt = (e) => {
      const { x, y } = getPos(e);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(x, y, 26, 0, Math.PI * 2);
      ctx.fill();
      strokes++;
      if (strokes > 22) {
        revealAll();
      }
    };

    const revealAll = () => {
      canvas.classList.add('is-revealed');
      els.revealPsBtn.hidden = true;
    };

    canvas.onpointerdown = (e) => {
      scratching = true;
      canvas.setPointerCapture(e.pointerId);
      scratchAt(e);
    };
    canvas.onpointermove = (e) => {
      if (!scratching) return;
      scratchAt(e);
    };
    canvas.onpointerup = () => { scratching = false; };
    canvas.onpointercancel = () => { scratching = false; };
    els.revealPsBtn.onclick = revealAll;
  }

  // ---------------- Upgraded Keepsake Card PNG Export (1080 x 1350) ----------------
  function wrapCanvasText(ctx, text, maxWidth) {
    const paragraphs = text.split('\n');
    const lines = [];
    for (const para of paragraphs) {
      const words = para.split(/\s+/);
      let line = '';
      for (const word of words) {
        const test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width > maxWidth && line) {
          lines.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  function drawCanvasWaxEmblem(ctx, cx, cy, r, theme, emblem, fromName) {
    const colors = {
      crimson: ['#e4695b', '#b42a22', '#791712'],
      gold: ['#ecc56c', '#be8925', '#7f5712'],
      rose: ['#dc7e93', '#a84259', '#6e2334'],
      emerald: ['#4a9684', '#1d5d4e', '#103930']
    };
    const [light, main, dark] = colors[theme] || colors.crimson;

    // Subtle botanical leaves behind seal
    ctx.save();
    ctx.fillStyle = '#2f5b4a';
    ctx.beginPath();
    ctx.ellipse(cx - r * 1.35, cy + 4, r * 0.65, r * 0.24, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + r * 1.35, cy - 2, r * 0.65, r * 0.24, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f9f3e6';
    ctx.beginPath();
    ctx.arc(cx - r * 1.05, cy - r * 0.55, 6, 0, Math.PI * 2);
    ctx.arc(cx + r * 1.15, cy + r * 0.55, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Wax circle gradient
    const wg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
    wg.addColorStop(0, light);
    wg.addColorStop(0.55, main);
    wg.addColorStop(1, dark);
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Embossed ring
    ctx.strokeStyle = 'rgba(255,240,224,0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    // Emblem
    ctx.fillStyle = 'rgba(255,244,228,0.92)';
    ctx.strokeStyle = 'rgba(255,244,228,0.92)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    if (emblem === 'heart') {
      ctx.beginPath();
      ctx.moveTo(cx, cy + 12);
      ctx.bezierCurveTo(cx - 22, cy - 2, cx - 18, cy - 20, cx, cy - 6);
      ctx.bezierCurveTo(cx + 18, cy - 20, cx + 22, cy - 2, cx, cy + 12);
      ctx.fill();
    } else if (emblem === 'star' || emblem === 'spark') {
      ctx.font = 'bold 34px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emblem === 'star' ? '★' : '✦', cx, cy + 2);
    } else if (emblem === 'initial') {
      const ch = ((fromName || '').trim()[0] || 'N').toUpperCase();
      ctx.font = 'italic 600 36px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch, cx, cy + 2);
    } else {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 13);
      ctx.lineTo(cx, cy + 2);
      ctx.lineTo(cx + 9, cy - 4);
      ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function downloadKeepsakeCard() {
    const p = state.activePayload;
    if (!p) return;

    const finalize = (photoImg) => {
      const W = 1080, H = 1350;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      const bg = ctx.createRadialGradient(W * 0.88, H * 0.08, 40, W * 0.5, H * 0.5, H * 0.8);
      bg.addColorStop(0, '#2c2519');
      bg.addColorStop(0.45, '#131917');
      bg.addColorStop(1, '#090c0b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const padX = 88, padY = 112;
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-0.012);
      ctx.translate(-W / 2, -H / 2);
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 46;
      ctx.shadowOffsetY = 24;
      const paperGrad = ctx.createLinearGradient(padX, padY, W - padX, H - padY);
      paperGrad.addColorStop(0, '#fbf3e2');
      paperGrad.addColorStop(1, '#eadbc0');
      ctx.fillStyle = paperGrad;
      ctx.beginPath();
      ctx.roundRect(padX, padY, W - padX * 2, H - padY * 2, 12);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = 'rgba(118,97,68,0.16)';
      ctx.lineWidth = 2;
      for (let y = 360; y < 1020; y += 62) {
        ctx.beginPath();
        ctx.moveTo(padX + 64, y);
        ctx.lineTo(W - padX - 64, y);
        ctx.stroke();
      }

      // Header + optional mood stamp
      ctx.fillStyle = '#76654f';
      ctx.font = '500 21px Inter, sans-serif';
      ctx.fillText(`HAPPY NEW YEAR  ·  ${p.year}`, padX + 64, 212);

      if (p.mood) {
        ctx.textAlign = 'right';
        ctx.font = 'italic 600 26px "Cormorant Garamond", Georgia, serif';
        ctx.fillStyle = '#8b241d';
        ctx.fillText(`✦ ${p.mood}`, W - padX - 64, 214);
        ctx.textAlign = 'left';
      }

      ctx.fillStyle = '#2f2418';
      ctx.font = 'italic 500 62px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(`Dear ${p.to},`, padX + 64, 304);

      ctx.fillStyle = '#2c2720';
      ctx.font = '500 46px Caveat, cursive';
      const maxTextLines = photoImg ? 5 : 8;
      const lines = wrapCanvasText(ctx, p.message, W - (padX + 64) * 2);
      let cursorY = 408;
      lines.slice(0, maxTextLines).forEach((line) => {
        ctx.fillText(line, padX + 64, cursorY);
        cursorY += 62;
      });

      // Optional Polaroid in keepsake
      if (photoImg) {
        const pw = 320, ph = 250;
        const px = W / 2 - pw / 2;
        const py = Math.max(cursorY + 22, 680);
        ctx.save();
        ctx.translate(W / 2, py + ph / 2);
        ctx.rotate(0.032);
        ctx.shadowColor = 'rgba(0,0,0,0.22)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#fffdf8';
        ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
        ctx.shadowBlur = 0;
        ctx.drawImage(photoImg, -pw / 2 + 16, -ph / 2 + 16, pw - 32, ph - 72);
        if (p.photoCaption) {
          ctx.fillStyle = '#3c3125';
          ctx.textAlign = 'center';
          ctx.font = '500 28px Caveat, cursive';
          ctx.fillText(p.photoCaption, 0, ph / 2 - 18);
        }
        ctx.restore();
      }

      // Optional P.S. line
      if (p.ps) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#6a5332';
        ctx.font = 'italic 500 32px "Cormorant Garamond", Georgia, serif';
        ctx.fillText(`P.S. ${p.ps}`, W / 2, 1020);
        ctx.textAlign = 'left';
      }

      // Signature
      if (p.from) {
        ctx.textAlign = 'right';
        ctx.font = '500 54px Caveat, cursive';
        ctx.fillStyle = '#473827';
        ctx.fillText(`— ${p.from}`, W - padX - 64, 1126);
        ctx.textAlign = 'left';
      }

      // Authentic wax seal + botanicals
      drawCanvasWaxEmblem(ctx, padX + 128, 1112, 42, p.theme, p.emblem, p.from);

      ctx.fillStyle = 'rgba(244,232,210,0.5)';
      ctx.textAlign = 'center';
      ctx.font = 'italic 28px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('a wax-sealed wish for the new year', W / 2, H - 52);

      const a = document.createElement('a');
      a.download = `new-year-letter-for-${p.to.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'you'}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
      showToast('Keepsake card saved!');
    };

    if (p.photo) {
      const img = new Image();
      img.onload = () => finalize(img);
      img.onerror = () => finalize(null);
      img.src = p.photo;
    } else {
      finalize(null);
    }
  }

  // ---------------- Ambient Golden Dust Motes ----------------
  function initAmbientMotes() {
    const canvas = els.ambientCanvas;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0;
    const motes = [];

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    const isMobile = window.innerWidth <= 768;
    const moteCount = isMobile ? 14 : 34;
    for (let i = 0; i < moteCount; i++) {
      motes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.9 + 0.6,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -Math.random() * 0.25 - 0.06,
        a: Math.random() * 0.45 + 0.12
      });
    }

    function loop() {
      if (document.hidden) {
        requestAnimationFrame(loop);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -10) { m.y = h + 10; m.x = Math.random() * w; }
        if (m.x < -10) m.x = w + 10;
        if (m.x > w + 10) m.x = -10;

        const dx = w - m.x;
        const dy = m.y;
        const dist = Math.hypot(dx, dy);
        const warm = Math.max(0.25, 1 - dist / (Math.max(w, h) * 0.85));

        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 224, 156, ${m.a * warm})`;
        ctx.fill();
      }
      requestAnimationFrame(loop);
    }
    loop();
  }

  // ---------------- Silent Tasteful Fireworks ----------------
  const fireworks = [];
  let fwRunning = false;

  function spawnBurstAt(cx, cy, sparks, colors, speedScale = 1) {
    for (let i = 0; i < sparks; i++) {
      const ang = (Math.PI * 2 * i) / sparks + (Math.random() - 0.5) * 0.16;
      const spd = (1.8 + Math.random() * 4.4) * speedScale;
      fireworks.push({
        x: cx, y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        decay: 0.011 + Math.random() * 0.012,
        size: 1.8 + Math.random() * 2.6,
        color: colors[i % colors.length]
      });
    }
  }

  function launchFireworkBurst(count = 3, opts = {}) {
    const canvas = els.fireworksCanvas;
    const w = canvas.width = window.innerWidth;
    const h = canvas.height = window.innerHeight;
    const palettes = [
      ['#ffe5a0', '#ffbe55', '#fff6dc'],
      ['#f2846f', '#ffe0a3', '#d6453a'],
      ['#7cd6c9', '#ffe8b5', '#ffffff']
    ];

    if (opts.immediate) {
      // Instant hero burst centered right on the wax seal
      const ox = opts.x ?? w * 0.5;
      const oy = opts.y ?? h * 0.5;
      spawnBurstAt(ox, oy, 56, palettes[0], 1.25);
      spawnBurstAt(ox, oy, 32, palettes[1], 0.85);
      // Two instant flanking bursts for a fuller celebration
      spawnBurstAt(w * 0.24, h * 0.28, 36, palettes[2], 1.0);
      spawnBurstAt(w * 0.78, h * 0.24, 36, palettes[0], 1.0);
      if (!fwRunning) runFireworks();
    }

    const startIdx = opts.immediate ? 1 : 0;
    for (let b = startIdx; b < count; b++) {
      const delay = opts.immediate ? (b * 180) : (b * 240);
      setTimeout(() => {
        const cx = w * (0.16 + Math.random() * 0.68);
        const cy = h * (0.14 + Math.random() * 0.44);
        const colors = palettes[Math.floor(Math.random() * palettes.length)];
        spawnBurstAt(cx, cy, 42, colors, 1.0);
        if (!fwRunning) runFireworks();
      }, delay);
    }
  }

  function runFireworks() {
    fwRunning = true;
    const canvas = els.fireworksCanvas;
    const ctx = canvas.getContext('2d');
    function frame() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = fireworks.length - 1; i >= 0; i--) {
        const p = fireworks[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.045;
        p.vx *= 0.985;
        p.life -= p.decay;
        if (p.life <= 0) {
          fireworks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (fireworks.length > 0) {
        requestAnimationFrame(frame);
      } else {
        fwRunning = false;
      }
    }
    requestAnimationFrame(frame);
  }

  // ---------------- Interactive Envelope Tilt Parallax ----------------
  function initEnvelopeTilt() {
    $$('[data-tilt]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const rect = el.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        el.style.transform = `rotate(${-3.2 + nx * 3}deg) rotateY(${nx * 10}deg) rotateX(${-ny * 8}deg)`;
      });
      el.addEventListener('pointerleave', () => {
        el.style.transform = '';
      });
    });
  }

  // ---------------- Event Wiring ----------------
  function bindEvents() {
    updateHudClock();
    setInterval(updateHudClock, 10000);

    // Sound mute toggle
    if (els.soundToggle) {
      els.soundToggle.addEventListener('click', () => {
        state.soundOn = !state.soundOn;
        els.soundToggle.setAttribute('aria-pressed', String(state.soundOn));
        showToast(state.soundOn ? 'Unwrap sound on' : 'Sound muted');
      });
    }

    // Live writing prompt spark button
    els.promptSparkBtn.addEventListener('click', () => {
      const prompt = WRITING_PROMPTS[state.promptIdx % WRITING_PROMPTS.length];
      state.promptIdx++;
      const current = els.inputMessage.value;
      els.inputMessage.value = current.trim() ? `${current.trimEnd()}\n${prompt}` : prompt;
      els.inputMessage.dispatchEvent(new Event('input'));
      els.inputMessage.focus();
    });

    // Character counter + auto-grow
    els.inputMessage.addEventListener('input', () => {
      els.charCount.textContent = `${els.inputMessage.value.length} / 1200`;
      els.inputMessage.style.height = 'auto';
      els.inputMessage.style.height = `${Math.min(els.inputMessage.scrollHeight, 340)}px`;
    });

    // Mood chips
    $$('.mood-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        $$('.mood-chip').forEach((c) => { c.classList.remove('is-selected'); c.setAttribute('aria-checked', 'false'); });
        chip.classList.add('is-selected');
        chip.setAttribute('aria-checked', 'true');
        state.mood = chip.dataset.mood || '';
      });
    });

    // Polaroid upload
    els.inputPhoto.addEventListener('change', async () => {
      const file = els.inputPhoto.files && els.inputPhoto.files[0];
      if (!file) return;
      try {
        const dataUrl = await compressPhotoFile(file);
        state.photoDataUrl = dataUrl;
        els.composerPhotoImg.src = dataUrl;
        els.composerPhotoPreview.hidden = false;
        els.photoBtnLabel.textContent = 'Change Polaroid photo';
        showToast('Polaroid photo attached!');
      } catch (_) {
        showToast('Could not attach that photo.');
      }
    });

    els.removePhotoBtn.addEventListener('click', () => {
      state.photoDataUrl = '';
      els.inputPhoto.value = '';
      els.inputPhotoCaption.value = '';
      els.composerPhotoPreview.hidden = true;
      els.photoBtnLabel.textContent = 'Attach a Polaroid photo (optional)';
    });

    // Customize drawer
    els.toggleOptionsBtn.addEventListener('click', () => {
      const expanded = els.toggleOptionsBtn.getAttribute('aria-expanded') === 'true';
      els.toggleOptionsBtn.setAttribute('aria-expanded', String(!expanded));
      els.composerOptions.hidden = expanded;
    });

    $$('.swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('.swatch').forEach((b) => { b.classList.remove('is-selected'); b.setAttribute('aria-checked', 'false'); });
        btn.classList.add('is-selected');
        btn.setAttribute('aria-checked', 'true');
        applyTheme(btn.dataset.theme);
        updateOptionsSummary();
      });
    });

    $$('.emblem-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('.emblem-btn').forEach((b) => { b.classList.remove('is-selected'); b.setAttribute('aria-checked', 'false'); });
        btn.classList.add('is-selected');
        btn.setAttribute('aria-checked', 'true');
        state.emblem = btn.dataset.emblem;
        updateOptionsSummary();
      });
    });

    els.letterForm.addEventListener('submit', handleSealSubmit);

    els.copyLinkBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(state.activeShareUrl);
      } catch (_) {
        els.shareLinkInput.select();
        document.execCommand('copy');
      }
      showToast('Sealed link copied!');
      els.copyLinkBtn.textContent = 'Copied!';
      setTimeout(() => { els.copyLinkBtn.textContent = 'Copy link'; }, 1800);
    });

    els.nativeShareBtn.addEventListener('click', async () => {
      const to = state.activePayload ? state.activePayload.to : 'you';
      const data = {
        title: `A New Year's letter for ${to}`,
        text: `I wrote you a wax-sealed New Year's letter, ${to}. Open it whenever you're ready!`,
        url: state.activeShareUrl
      };
      if (navigator.share) {
        try { await navigator.share(data); } catch (_) { /* cancelled */ }
      } else {
        try { await navigator.clipboard.writeText(state.activeShareUrl); } catch (_) {}
        showToast('Link copied — paste it anywhere to share!');
      }
    });

    els.previewRecipientBtn.addEventListener('click', () => {
      if (state.activePayload) enterRecipientView(state.activePayload);
    });

    els.showQrBtn.addEventListener('click', () => {
      const open = els.qrDrawer.hidden;
      els.qrDrawer.hidden = !open;
      els.showQrBtn.setAttribute('aria-expanded', String(open));
      if (open && window.renderQR) {
        try {
          window.renderQR(els.qrCanvas, state.activeShareUrl);
        } catch (_) {
          els.qrDrawer.hidden = true;
          showToast('Letter with photo is too large for a QR — share the link instead!');
        }
      }
    });

    const goToComposer = (prefillTo = '') => {
      history.replaceState(null, '', window.location.href.split('#')[0]);
      if (prefillTo) {
        els.inputTo.value = prefillTo;
        els.inputMessage.value = '';
        els.inputPs.value = '';
        els.charCount.textContent = '0 / 1200';
      }
      showView('composer');
    };

    els.hudHomeBtn.addEventListener('click', () => goToComposer());
    els.writeAnotherBtn.addEventListener('click', () => goToComposer());
    els.recipientWriteOwnBtn.addEventListener('click', () => goToComposer());
    els.replyLetterBtn.addEventListener('click', () => {
      const replyTo = state.activePayload && state.activePayload.from ? state.activePayload.from : '';
      goToComposer(replyTo);
    });

    // Press & hold BOTH envelope wax seal and button (suppress mobile context menu!)
    [els.recipientEnvelope, els.breakSealBtn].forEach((target) => {
      target.addEventListener('contextmenu', (e) => e.preventDefault());
      target.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        startHold(e);
      });
      target.addEventListener('pointerup', () => cancelHold(true));
      target.addEventListener('pointerleave', () => cancelHold(false));
      target.addEventListener('pointercancel', () => cancelHold(false));
    });

    // Keyboard accessibility for envelope
    els.recipientEnvelope.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openEnvelope();
      }
    });

    els.saveKeepsakeBtn.addEventListener('click', downloadKeepsakeCard);
    els.replayFireworksBtn.addEventListener('click', () => launchFireworkBurst(5));

    // Fun One-Tap Wish Reaction Shower
    $$('.reaction-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const emoji = btn.dataset.emoji || '✨';
        const rect = btn.getBoundingClientRect();
        const originX = rect.left + rect.width / 2;
        const originY = rect.top;
        for (let i = 0; i < 7; i++) {
          const el = document.createElement('span');
          el.className = 'floating-emoji';
          el.textContent = emoji;
          el.style.left = `${originX + (Math.random() - 0.5) * 34}px`;
          el.style.top = `${originY}px`;
          el.style.setProperty('--dx-a', `${(Math.random() - 0.5) * 40}px`);
          el.style.setProperty('--dx-b', `${(Math.random() - 0.5) * 140}px`);
          el.style.setProperty('--rot-a', `${(Math.random() - 0.5) * 24}deg`);
          el.style.setProperty('--rot-b', `${(Math.random() - 0.5) * 40}deg`);
          el.style.animationDelay = `${i * 55}ms`;
          document.body.appendChild(el);
          setTimeout(() => el.remove(), 1850);
        }
        launchFireworkBurst(1, { x: originX, y: Math.max(120, originY - 80), immediate: false });
        showToast(`${emoji} Sent a spark!`);
      });
    });

    window.addEventListener('hashchange', routeFromHash);
  }

  async function routeFromHash() {
    const hash = window.location.hash || '';
    const match = hash.match(/#l=([^&]+)/);
    if (match) {
      try {
        const payload = await decodePayload(decodeURIComponent(match[1]));
        enterRecipientView(payload);
        return;
      } catch (_) {
        showToast('Could not read that sealed link.');
      }
    }
    showView('composer');
  }

  renderBotanicals();
  renderWaxSeals(state.emblem, '');
  updateOptionsSummary();
  initAmbientMotes();
  initEnvelopeTilt();
  bindEvents();
  routeFromHash();
})();
