/**
 * Daily Folio — Unified Client State & Reader Controls
 * Manages theme, read/saved status (localStorage), bilingual preference,
 * font size, reading progress, and PWA service worker registration.
 */
(function () {
  'use strict';

  const THEME_KEY = 'folio_theme';
  const STATE_KEY = 'folio_state_v1';
  const BILINGUAL_KEY = 'folio_bilingual';
  const FONTSIZE_KEY = 'folio_fontsize';

  function loadState() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            read: parsed.read && typeof parsed.read === 'object' ? parsed.read : {},
            saved: parsed.saved && typeof parsed.saved === 'object' ? parsed.saved : {},
          };
        }
      }
    } catch {}
    return { read: {}, saved: {} };
  }

  function saveState(st) {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(st));
    } catch {}
    updateSavedBadge(st);
    window.dispatchEvent(new CustomEvent('folio:state-change', { detail: st }));
  }

  function updateSavedBadge(st) {
    const count = Object.keys(st.saved || {}).length;
    document.querySelectorAll('[data-saved-badge]').forEach((el) => {
      el.setAttribute('data-count', String(count));
      el.textContent = count > 0 ? String(count) : '';
    });
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }

  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme') || 'light';
    const next = cur === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
  }

  function syncActionButtons(st) {
    document.querySelectorAll('[data-read-key]').forEach((btn) => {
      const key = btn.getAttribute('data-read-key');
      const isRead = Boolean(st.read[key]);
      btn.setAttribute('aria-pressed', isRead ? 'true' : 'false');
      const label = btn.querySelector('[data-label]');
      if (label) label.textContent = isRead ? '已读' : '标记已读';
      const targetId = btn.getAttribute('data-target-card');
      if (targetId) {
        const card = document.getElementById(targetId);
        if (card) card.classList.toggle('is-read', isRead);
      } else {
        const card = btn.closest('[data-item-card]');
        if (card) card.classList.toggle('is-read', isRead);
      }
    });

    document.querySelectorAll('[data-save-key]').forEach((btn) => {
      const key = btn.getAttribute('data-save-key');
      const isSaved = Boolean(st.saved[key]);
      btn.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
      btn.classList.toggle('is-active', isSaved);
      const label = btn.querySelector('[data-label]');
      if (label) label.textContent = isSaved ? '已收藏' : '收藏';
      const outlineIcon = btn.querySelector('[data-icon="outline"]');
      const filledIcon = btn.querySelector('[data-icon="filled"]');
      if (outlineIcon && filledIcon) {
        outlineIcon.style.display = isSaved ? 'none' : 'inline-flex';
        filledIcon.style.display = isSaved ? 'inline-flex' : 'none';
      }
    });
  }

  function applyBilingual(mode) {
    const body = document.body;
    const hasEn = body.getAttribute('data-has-en') !== 'false';
    const active = hasEn && mode === 'bilingual';
    body.classList.toggle('mode-bilingual', active);
    document.querySelectorAll('[data-lang-mode]').forEach((btn) => {
      const m = btn.getAttribute('data-lang-mode');
      const on = (active && m === 'bilingual') || (!active && m === 'cn');
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.classList.toggle('active', on);
    });
  }

  function applyFontSize(size) {
    document.body.classList.toggle('font-large', size === 'large');
    document.querySelectorAll('[data-font-size]').forEach((btn) => {
      const on = btn.getAttribute('data-font-size') === size;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.classList.toggle('active', on);
    });
  }

  function applyReaderPrefs(hasEn) {
    const body = document.body;
    if (typeof hasEn === 'boolean') {
      body.setAttribute('data-has-en', hasEn ? 'true' : 'false');
      const langGroup = document.getElementById('reader-lang-group');
      if (langGroup) langGroup.style.display = hasEn ? '' : 'none';
    }
    let savedLang = 'cn';
    try {
      savedLang = localStorage.getItem(BILINGUAL_KEY) || 'cn';
    } catch {}
    applyBilingual(savedLang);

    let savedSize = 'std';
    try {
      savedSize = localStorage.getItem(FONTSIZE_KEY) || 'std';
    } catch {}
    applyFontSize(savedSize);
  }

  function initDelegatedActions() {
    document.addEventListener('click', (e) => {
      const themeBtn = e.target.closest('[data-theme-toggle]');
      if (themeBtn) {
        toggleTheme();
        return;
      }

      const langBtn = e.target.closest('[data-lang-mode]');
      if (langBtn) {
        const mode = langBtn.getAttribute('data-lang-mode') || 'cn';
        try {
          localStorage.setItem(BILINGUAL_KEY, mode);
        } catch {}
        applyBilingual(mode);
        return;
      }

      const sizeBtn = e.target.closest('[data-font-size]');
      if (sizeBtn) {
        const size = sizeBtn.getAttribute('data-font-size') || 'std';
        try {
          localStorage.setItem(FONTSIZE_KEY, size);
        } catch {}
        applyFontSize(size);
        return;
      }

      const readBtn = e.target.closest('[data-read-key]');
      if (readBtn) {
        const key = readBtn.getAttribute('data-read-key');
        const st = loadState();
        if (st.read[key]) delete st.read[key];
        else st.read[key] = new Date().toISOString().slice(0, 10);
        saveState(st);
        syncActionButtons(st);
        return;
      }

      const saveBtn = e.target.closest('[data-save-key]');
      if (saveBtn) {
        const key = saveBtn.getAttribute('data-save-key');
        const st = loadState();
        if (st.saved[key]) {
          delete st.saved[key];
        } else {
          st.saved[key] = {
            key,
            kind: saveBtn.getAttribute('data-save-kind') || 'article',
            title: saveBtn.getAttribute('data-save-title') || '',
            url: saveBtn.getAttribute('data-save-url') || '',
            meta: saveBtn.getAttribute('data-save-meta') || '',
            savedAt: new Date().toISOString().slice(0, 10),
          };
        }
        saveState(st);
        syncActionButtons(st);
        return;
      }

      const revealBtn = e.target.closest('[data-reveal-toggle]');
      if (revealBtn) {
        const box = revealBtn.closest('.parable-reveal');
        if (box) {
          box.classList.add('is-open');
          revealBtn.setAttribute('aria-expanded', 'true');
        }
      }
    });
  }

  function initReadingProgress() {
    if (!document.body.hasAttribute('data-reader')) return;
    const bar = document.getElementById('reading-progress');
    if (!bar) return;
    let ticking = false;
    const update = () => {
      const top = window.scrollY || document.documentElement.scrollTop;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(100, Math.max(0, (top / max) * 100)) : 0;
      bar.style.width = `${pct}%`;
      ticking = false;
    };
    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          requestAnimationFrame(update);
          ticking = true;
        }
      },
      { passive: true }
    );
    update();
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') return;
    const base = document.documentElement.getAttribute('data-base') || '/';
    const swUrl = base.replace(/\/+$/, '') + '/sw.js';
    navigator.serviceWorker.register(swUrl).catch(() => {});
  }

  function init() {
    const st = loadState();
    updateSavedBadge(st);
    syncActionButtons(st);
    initDelegatedActions();
    initReadingProgress();
    if (document.body.hasAttribute('data-reader')) {
      applyReaderPrefs();
    }
    registerSW();

    window.FolioState = {
      load: loadState,
      save: saveState,
      sync: () => syncActionButtons(loadState()),
    };
    window.FolioReader = {
      apply: applyReaderPrefs,
    };
  }

  window.FolioState = {
    load: loadState,
    save: saveState,
    sync: () => syncActionButtons(loadState()),
  };
  window.FolioReader = {
    apply: applyReaderPrefs,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
