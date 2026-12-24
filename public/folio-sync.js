/**
 * Daily Folio — Optional PocketBase Cloud Sync & Idea Queue
 * Progressive enhancement: GitHub Pages static mode works 100% offline/unauthenticated.
 * When hosted via PocketBase pb_public (or user enters a PB_URL), enables:
 *   - Private reader login (JWT stored in localStorage)
 *   - Bidirectional reading_states sync (Web <-> Mobile App)
 *   - Dynamic latest-edition check (instant visibility without rebuild)
 *   - Reverse idea_queue (drop parable concepts / URLs / research topics for publisher)
 */
(function () {
  'use strict';

  const URL_KEY = 'folio_pb_url';
  const AUTH_KEY = 'folio_pb_auth';

  let detectedSameOrigin = false;
  let stateRecordCache = {}; // itemKey -> pb record id
  let isSyncing = false;

  function loadAuth() {
    try {
      const raw = localStorage.getItem(AUTH_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.token && parsed.user ? parsed : null;
    } catch {
      return null;
    }
  }

  function saveAuth(auth) {
    try {
      if (auth) localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
      else localStorage.removeItem(AUTH_KEY);
    } catch {}
    updateSyncIndicators();
    window.dispatchEvent(new CustomEvent('folio:sync-auth-change', { detail: auth }));
  }

  function getPbUrl() {
    try {
      const stored = localStorage.getItem(URL_KEY);
      if (stored) return stored.replace(/\/+$/, '');
    } catch {}
    if (detectedSameOrigin) return location.origin.replace(/\/+$/, '');
    return '';
  }

  function setPbUrl(url) {
    const clean = String(url || '').trim().replace(/\/+$/, '');
    try {
      if (clean) localStorage.setItem(URL_KEY, clean);
      else localStorage.removeItem(URL_KEY);
    } catch {}
  }

  async function pbFetch(path, opts = {}) {
    const base = getPbUrl();
    if (!base) throw new Error('未配置 PocketBase 服务器地址');
    const auth = loadAuth();
    const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    if (opts.auth !== false && auth && auth.token) {
      headers.Authorization = `Bearer ${auth.token}`;
    }
    const resp = await fetch(`${base}${path}`, Object.assign({}, opts, { headers }));
    if (resp.status === 204) return null;
    const text = await resp.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {}
    if (!resp.ok) {
      if (resp.status === 401 && opts.auth !== false) {
        saveAuth(null);
      }
      throw new Error((json && json.message) || `HTTP ${resp.status}`);
    }
    return json;
  }

  function updateSyncIndicators() {
    const auth = loadAuth();
    document.querySelectorAll('[data-sync-toggle]').forEach((btn) => {
      btn.classList.toggle('is-synced', Boolean(auth));
      const dot = btn.querySelector('[data-sync-dot]');
      if (dot) dot.classList.toggle('on', Boolean(auth));
      const label = btn.querySelector('[data-sync-label]');
      if (label) label.textContent = auth ? '已同步' : '云同步';
    });
  }

  function openModal() {
    const modal = document.getElementById('folio-sync-modal');
    if (!modal) return;
    const urlInput = document.getElementById('sync-pb-url');
    const emailInput = document.getElementById('sync-email');
    const loginView = document.getElementById('sync-login-view');
    const authedView = document.getElementById('sync-authed-view');
    const errEl = document.getElementById('sync-error');
    if (errEl) errEl.textContent = '';

    const auth = loadAuth();
    if (urlInput) urlInput.value = getPbUrl() || (location.protocol.startsWith('http') ? location.origin : '');
    if (auth) {
      if (loginView) loginView.style.display = 'none';
      if (authedView) authedView.style.display = 'block';
      const who = document.getElementById('sync-user-info');
      if (who) who.textContent = `${auth.user.email} · ${getPbUrl()}`;
    } else {
      if (loginView) loginView.style.display = 'block';
      if (authedView) authedView.style.display = 'none';
      if (emailInput && !emailInput.value) emailInput.focus();
    }
    modal.hidden = false;
  }

  function closeModal() {
    const modal = document.getElementById('folio-sync-modal');
    if (modal) modal.hidden = true;
  }

  async function detectSameOrigin() {
    if (!location.protocol.startsWith('http')) return false;
    try {
      const r = await fetch(`${location.origin}/api/health`, { method: 'GET', cache: 'no-store' });
      if (!r.ok) return false;
      const d = await r.json();
      if (d && (d.code === 200 || d.message)) {
        detectedSameOrigin = true;
        return true;
      }
    } catch {}
    return false;
  }

  async function login(url, identity, password) {
    setPbUrl(url);
    const res = await pbFetch('/api/collections/users/auth-with-password', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ identity, password }),
    });
    saveAuth({ token: res.token, user: res.record });
    await syncReadingStates();
    await checkLatestEdition();
    return res.record;
  }

  function logout() {
    stateRecordCache = {};
    saveAuth(null);
    const banner = document.getElementById('folio-new-edition-banner');
    if (banner) banner.remove();
  }

  async function fetchAllReadingStates() {
    const items = [];
    let page = 1;
    while (true) {
      const res = await pbFetch(`/api/collections/reading_states/records?perPage=200&page=${page}`);
      items.push(...(res.items || []));
      if (page >= (res.totalPages || 1)) break;
      page++;
    }
    return items;
  }

  function inferKind(key) {
    const prefix = String(key || '').split(':')[0];
    if (['article', 'frontier', 'oss', 'research', 'legacy'].includes(prefix)) return prefix;
    return 'article';
  }

  async function upsertRemoteState(itemKey, patch) {
    const auth = loadAuth();
    if (!auth) return;
    const basePayload = {
      user: auth.user.id,
      itemKey,
      itemKind: inferKind(itemKey),
      title: patch.title || '',
      url: patch.url || '',
      meta: patch.meta || '',
      isRead: Boolean(patch.isRead),
      isSaved: Boolean(patch.isSaved),
      readAt: patch.readAt || '',
      savedAt: patch.savedAt || '',
    };

    try {
      let existingId = stateRecordCache[itemKey];
      if (!existingId) {
        const q = encodeURIComponent(`itemKey="${itemKey.replace(/"/g, '\\"')}"`);
        const found = await pbFetch(`/api/collections/reading_states/records?filter=${q}&perPage=1`);
        if (found.items && found.items.length > 0) {
          existingId = found.items[0].id;
          stateRecordCache[itemKey] = existingId;
        }
      }
      if (existingId) {
        await pbFetch(`/api/collections/reading_states/records/${existingId}`, {
          method: 'PATCH',
          body: JSON.stringify(basePayload),
        });
      } else {
        const created = await pbFetch('/api/collections/reading_states/records', {
          method: 'POST',
          body: JSON.stringify(basePayload),
        });
        stateRecordCache[itemKey] = created.id;
      }
    } catch (err) {
      console.warn('Cloud sync push failed:', err.message);
    }
  }

  async function syncReadingStates() {
    const auth = loadAuth();
    if (!auth || isSyncing || !window.FolioState) return;
    isSyncing = true;
    const statusEl = document.getElementById('sync-status-msg');
    if (statusEl) statusEl.textContent = '正在双向同步...';

    try {
      const local = window.FolioState.load();
      const remoteList = await fetchAllReadingStates();
      const remoteByKey = {};
      stateRecordCache = {};

      remoteList.forEach((rec) => {
        stateRecordCache[rec.itemKey] = rec.id;
        remoteByKey[rec.itemKey] = rec;
      });

      const merged = {
        read: Object.assign({}, local.read || {}),
        saved: Object.assign({}, local.saved || {}),
      };

      // Merge remote -> local (cloud wins for known keys)
      remoteList.forEach((rec) => {
        if (rec.isRead) {
          merged.read[rec.itemKey] = rec.readAt || rec.updated?.slice(0, 10) || new Date().toISOString().slice(0, 10);
        } else {
          delete merged.read[rec.itemKey];
        }
        if (rec.isSaved) {
          merged.saved[rec.itemKey] = {
            key: rec.itemKey,
            kind: rec.itemKind || inferKind(rec.itemKey),
            title: rec.title || rec.itemKey,
            url: rec.url || '',
            meta: rec.meta || '',
            savedAt: rec.savedAt || rec.updated?.slice(0, 10) || '',
          };
        } else {
          delete merged.saved[rec.itemKey];
        }
      });

      // Push local-only entries not yet present remotely
      const localOnlyKeys = new Set([
        ...Object.keys(local.read || {}),
        ...Object.keys(local.saved || {}),
      ]);
      for (const k of localOnlyKeys) {
        if (remoteByKey[k]) continue;
        const rAt = local.read?.[k] || '';
        const sObj = local.saved?.[k] || null;
        await upsertRemoteState(k, {
          title: sObj?.title || '',
          url: sObj?.url || '',
          meta: sObj?.meta || '',
          isRead: Boolean(rAt),
          isSaved: Boolean(sObj),
          readAt: rAt,
          savedAt: sObj?.savedAt || '',
        });
      }

      // Persist merged state silently via folio-client.js without echoing back
      localStorage.setItem('folio_state_v1', JSON.stringify(merged));
      window.FolioState.sync();
      const badgeCount = Object.keys(merged.saved).length;
      document.querySelectorAll('[data-saved-badge]').forEach((el) => {
        el.setAttribute('data-count', String(badgeCount));
        el.textContent = badgeCount > 0 ? String(badgeCount) : '';
      });
      window.dispatchEvent(new CustomEvent('folio:state-change', { detail: merged }));

      if (statusEl) statusEl.textContent = `已同步 ${remoteList.length} 条云端记录`;
    } catch (err) {
      if (statusEl) statusEl.textContent = `同步失败：${err.message}`;
    } finally {
      isSyncing = false;
    }
  }

  async function checkLatestEdition() {
    const auth = loadAuth();
    const issuePill = document.querySelector('.edition-strip .issue-pill');
    if (!auth || !issuePill) return;
    try {
      const res = await pbFetch('/api/collections/editions/records?sort=-date&perPage=1&fields=date,issueNumber,editorNote');
      const latest = res.items?.[0];
      if (!latest) return;
      const curMatch = (issuePill.textContent || '').match(/\d+/);
      const curIssue = curMatch ? Number(curMatch[0]) : 0;
      if (latest.issueNumber > curIssue && !document.getElementById('folio-new-edition-banner')) {
        const bar = document.createElement('div');
        bar.id = 'folio-new-edition-banner';
        bar.className = 'sync-banner';
        const base = (document.documentElement.getAttribute('data-base') || '/').replace(/\/+$/, '');
        bar.innerHTML =
          `<span>数据库已收到更新刊期：<strong>No. ${String(latest.issueNumber).padStart(3, '0')} · ${latest.date}</strong></span>` +
          `<a class="pager-link" href="${base}/edition/${latest.date}/">前往查看 →</a>`;
        const main = document.querySelector('main.container');
        if (main) main.prepend(bar);
      }
    } catch {}
  }

  async function listIdeas() {
    const auth = loadAuth();
    if (!auth) return [];
    const res = await pbFetch('/api/collections/idea_queue/records?sort=-created&perPage=50');
    return res.items || [];
  }

  async function addIdea({ kind, title, subtitle = '', url = '' }) {
    const auth = loadAuth();
    if (!auth) throw new Error('请先登录云同步');
    return await pbFetch('/api/collections/idea_queue/records', {
      method: 'POST',
      body: JSON.stringify({
        user: auth.user.id,
        kind,
        title: String(title || '').trim(),
        subtitle: String(subtitle || '').trim(),
        url: String(url || '').trim(),
        status: 'queued',
      }),
    });
  }

  async function deleteIdea(id) {
    return await pbFetch(`/api/collections/idea_queue/records/${id}`, { method: 'DELETE' });
  }

  function bindEvents() {
    // Capture read/save clicks and push to PocketBase after folio-client.js updates localStorage
    document.addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-sync-toggle]');
      if (toggleBtn) {
        openModal();
        return;
      }
      if (e.target.closest('[data-sync-close]') || e.target.id === 'folio-sync-modal') {
        closeModal();
        return;
      }

      const readBtn = e.target.closest('[data-read-key]');
      const saveBtn = e.target.closest('[data-save-key]');
      if ((readBtn || saveBtn) && loadAuth()) {
        const key = (readBtn || saveBtn).getAttribute('data-read-key') || (readBtn || saveBtn).getAttribute('data-save-key');
        setTimeout(() => {
          const st = window.FolioState ? window.FolioState.load() : { read: {}, saved: {} };
          const sObj = st.saved?.[key] || null;
          const rAt = st.read?.[key] || '';
          upsertRemoteState(key, {
            title: sObj?.title || (saveBtn ? saveBtn.getAttribute('data-save-title') : ''),
            url: sObj?.url || (saveBtn ? saveBtn.getAttribute('data-save-url') : ''),
            meta: sObj?.meta || (saveBtn ? saveBtn.getAttribute('data-save-meta') : ''),
            isRead: Boolean(rAt),
            isSaved: Boolean(sObj),
            readAt: rAt,
            savedAt: sObj?.savedAt || '',
          });
        }, 20);
      }
    });

    const form = document.getElementById('sync-login-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('sync-error');
        const submitBtn = form.querySelector('button[type="submit"]');
        const url = document.getElementById('sync-pb-url').value.trim();
        const email = document.getElementById('sync-email').value.trim();
        const password = document.getElementById('sync-password').value;
        errEl.textContent = '';
        submitBtn.disabled = true;
        submitBtn.textContent = '登录中...';
        try {
          await login(url, email, password);
          openModal();
        } catch (err) {
          errEl.textContent = `登录失败：${err.message}`;
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = '登录并同步';
        }
      });
    }

    const syncNowBtn = document.getElementById('sync-now-btn');
    if (syncNowBtn) syncNowBtn.addEventListener('click', () => syncReadingStates());

    const logoutBtn = document.getElementById('sync-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        logout();
        openModal();
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });
  }

  async function init() {
    await detectSameOrigin();
    updateSyncIndicators();
    bindEvents();
    if (loadAuth() && getPbUrl()) {
      await syncReadingStates();
      await checkLatestEdition();
    }
  }

  window.FolioSync = {
    isLoggedIn: () => Boolean(loadAuth()),
    getPbUrl,
    openModal,
    syncNow: syncReadingStates,
    listIdeas,
    addIdea,
    deleteIdea,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
