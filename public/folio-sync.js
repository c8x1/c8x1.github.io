/**
 * Daily Folio — PocketBase Client, Auth Session & Bidirectional Sync
 * Thin-shell mode: all content collections and reading state live on PocketBase.
 * Never hardcodes private server addresses or credentials in the public repo.
 * Supports one-time hash bootstrap: https://c8x1.github.io/#pb=https://your-host
 */
(function () {
  'use strict';

  const URL_KEY = 'folio_pb_url';
  const AUTH_KEY = 'folio_pb_auth';
  const EMAIL_KEY = 'folio_pb_email';
  const DEFAULT_EMAIL = 'reader@folio.local';

  let detectedSameOrigin = false;
  let stateRecordCache = {}; // itemKey -> pb record id
  let reactionCache = {}; // `${targetType}:${targetId}` -> signal_reactions record
  let isSyncing = false;
  let resolveReady;
  const readyPromise = new Promise((resolve) => {
    resolveReady = resolve;
  });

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

  function getDefaultPbUrl() {
    const attr = document.documentElement.getAttribute('data-default-pb') || '';
    return attr.trim().replace(/\/+$/, '');
  }

  function getPbUrl() {
    try {
      const stored = localStorage.getItem(URL_KEY);
      if (stored) return stored.replace(/\/+$/, '');
    } catch {}
    if (detectedSameOrigin) return location.origin.replace(/\/+$/, '');
    const def = getDefaultPbUrl();
    if (def) return def;
    return '';
  }

  function getPrefillUrl() {
    const cur = getPbUrl();
    if (cur) return cur;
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

  function applyHashBootstrap() {
    try {
      const m = (location.hash || '').match(/^#pb=(.+)$/);
      if (!m) return;
      const decoded = decodeURIComponent(m[1]).trim().replace(/\/+$/, '');
      if (/^https?:\/\/[^/\s]+/i.test(decoded)) {
        setPbUrl(decoded);
      }
      history.replaceState(null, '', location.pathname + location.search);
    } catch {}
  }

  function assertAllowedOrigin(base) {
    if (!base) throw new Error('请先填写 PocketBase 服务器地址');
    if (location.protocol === 'https:' && /^http:\/\//i.test(base)) {
      throw new Error('当前页面为 HTTPS，浏览器禁止请求 http:// 后端，请填写 https:// 地址。');
    }
  }

  async function pbFetch(apiPath, opts = {}) {
    const base = String(opts.baseUrl || getPbUrl()).replace(/\/+$/, '');
    assertAllowedOrigin(base);
    const auth = loadAuth();
    const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    if (opts.auth !== false && auth && auth.token) {
      headers.Authorization = `Bearer ${auth.token}`;
    }
    const fetchOpts = Object.assign({}, opts, { headers });
    delete fetchOpts.baseUrl;
    delete fetchOpts.auth;

    const resp = await fetch(`${base}${apiPath}`, fetchOpts);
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

  function getSavedEmail() {
    try {
      const stored = localStorage.getItem(EMAIL_KEY);
      if (stored) return stored.trim();
    } catch {}
    return DEFAULT_EMAIL;
  }

  function openModal() {
    const modal = document.getElementById('folio-sync-modal');
    if (!modal) return;
    const urlInput = document.getElementById('sync-pb-url');
    const emailInput = document.getElementById('sync-email');
    const passwordInput = document.getElementById('sync-password');
    const loginView = document.getElementById('sync-login-view');
    const authedView = document.getElementById('sync-authed-view');
    const errEl = document.getElementById('sync-error');
    if (errEl) errEl.textContent = '';

    const auth = loadAuth();
    if (urlInput) urlInput.value = getPrefillUrl();
    if (emailInput) emailInput.value = getSavedEmail();
    if (auth) {
      if (loginView) loginView.style.display = 'none';
      if (authedView) authedView.style.display = 'block';
      const who = document.getElementById('sync-user-info');
      if (who) who.textContent = `${auth.user.email} · ${getPbUrl()}`;
    } else {
      if (loginView) loginView.style.display = 'block';
      if (authedView) authedView.style.display = 'none';
      if (passwordInput) {
        passwordInput.value = '';
        passwordInput.focus();
      }
    }
    modal.hidden = false;
  }

  function closeModal() {
    const modal = document.getElementById('folio-sync-modal');
    if (modal) modal.hidden = true;
  }

  async function detectSameOrigin() {
    if (!location.protocol.startsWith('http')) return false;
    if (/\.github\.io$/i.test(location.hostname)) return false;
    try {
      if (localStorage.getItem(URL_KEY)) return false;
    } catch {}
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

  async function refreshAuthIfNeeded() {
    const auth = loadAuth();
    if (!auth || !getPbUrl()) return;
    const oneDayMs = 24 * 3600 * 1000;
    if (auth.refreshedAt && Date.now() - auth.refreshedAt < oneDayMs) return;
    try {
      const res = await pbFetch('/api/collections/users/auth-refresh', { method: 'POST' });
      if (res && res.token && res.record) {
        try {
          localStorage.setItem(
            AUTH_KEY,
            JSON.stringify({ token: res.token, user: res.record, refreshedAt: Date.now() })
          );
        } catch {}
      }
    } catch {}
  }

  async function login(url, identity, password) {
    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    assertAllowedOrigin(cleanUrl);
    const res = await pbFetch('/api/collections/users/auth-with-password', {
      method: 'POST',
      auth: false,
      baseUrl: cleanUrl,
      body: JSON.stringify({ identity, password }),
    });
    setPbUrl(cleanUrl);
    try {
      localStorage.setItem(EMAIL_KEY, String(identity || DEFAULT_EMAIL).trim());
    } catch {}
    saveAuth({ token: res.token, user: res.record, refreshedAt: Date.now() });
    await syncReadingStates();
    return res.record;
  }

  function logout() {
    stateRecordCache = {};
    reactionCache = {};
    saveAuth(null);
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
    if (['article', 'frontier', 'oss', 'research', 'legacy', 'paper', 'oss_dive'].includes(prefix)) return prefix;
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

  async function removeSavedRemote(itemKey) {
    const auth = loadAuth();
    if (!auth) return;
    const st = window.FolioState ? window.FolioState.load() : { read: {}, saved: {} };
    const rAt = st.read?.[itemKey] || '';
    await upsertRemoteState(itemKey, {
      title: '',
      url: '',
      meta: '',
      isRead: Boolean(rAt),
      isSaved: false,
      readAt: rAt,
      savedAt: '',
    });
  }

  async function clearSavedRemote() {
    const auth = loadAuth();
    if (!auth) return;
    try {
      const remoteList = await fetchAllReadingStates();
      for (const rec of remoteList) {
        if (!rec.isSaved) continue;
        stateRecordCache[rec.itemKey] = rec.id;
        await pbFetch(`/api/collections/reading_states/records/${rec.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ isSaved: false, savedAt: '' }),
        });
      }
    } catch (err) {
      console.warn('Cloud clear saved failed:', err.message);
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

  function randomEligibleAfter(baseDate) {
    const d = baseDate ? new Date(`${baseDate}T00:00:00Z`) : new Date();
    const offset = 7 + Math.floor(Math.random() * 9); // 7..15 days inclusive
    d.setUTCDate(d.getUTCDate() + offset);
    return d.toISOString().slice(0, 10);
  }

  async function listIdeas() {
    const auth = loadAuth();
    if (!auth) return [];
    const res = await pbFetch('/api/collections/idea_queue/records?sort=-created&perPage=100');
    return res.items || [];
  }

  async function addIdea({ kind, title, subtitle = '', url = '', domain = '', eligibleAfter = '', selectedFromDate = '' }) {
    const auth = loadAuth();
    if (!auth) throw new Error('请先登录云同步');
    const today = selectedFromDate || new Date().toISOString().slice(0, 10);
    const body = {
      user: auth.user.id,
      kind,
      title: String(title || '').trim(),
      subtitle: String(subtitle || '').trim(),
      url: String(url || '').trim(),
      status: 'queued',
    };
    if (kind === 'parable_concept') {
      body.eligibleAfter = eligibleAfter || randomEligibleAfter(today);
      body.selectedFromDate = today;
      if (domain) body.domain = String(domain).trim();
    }
    return await pbFetch('/api/collections/idea_queue/records', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async function enqueueParableCandidate({ concept, conceptCn = '', domain = '', selectedFromDate = '' }) {
    return await addIdea({
      kind: 'parable_concept',
      title: concept,
      subtitle: conceptCn,
      domain,
      selectedFromDate,
      eligibleAfter: randomEligibleAfter(selectedFromDate),
    });
  }

  async function deleteIdea(id) {
    return await pbFetch(`/api/collections/idea_queue/records/${id}`, { method: 'DELETE' });
  }

  function reactionKey(targetType, targetId) {
    return `${targetType}:${String(targetId || '').trim()}`;
  }

  async function listSignalReactions() {
    const auth = loadAuth();
    if (!auth) {
      reactionCache = {};
      return [];
    }
    const items = [];
    let page = 1;
    while (true) {
      const res = await pbFetch(`/api/collections/signal_reactions/records?sort=-created&perPage=200&page=${page}`);
      items.push(...(res.items || []));
      if (page >= (res.totalPages || 1)) break;
      page++;
    }
    const nextCache = {};
    items.forEach((rec) => {
      nextCache[reactionKey(rec.targetType, rec.targetId)] = rec;
    });
    reactionCache = nextCache;
    return items;
  }

  function getCachedReaction(targetType, targetId) {
    return reactionCache[reactionKey(targetType, targetId)] || null;
  }

  async function setSignalReaction({ targetType, targetId, title, url = '', metaJson = null, reaction }) {
    const auth = loadAuth();
    if (!auth) throw new Error('请先登录云同步');
    const rk = reactionKey(targetType, targetId);
    let existing = reactionCache[rk] || null;
    if (!existing) {
      const q = encodeURIComponent(
        `targetType="${String(targetType).replace(/"/g, '\\"')}" && targetId="${String(targetId).replace(/"/g, '\\"')}"`
      );
      const found = await pbFetch(`/api/collections/signal_reactions/records?filter=${q}&perPage=1`);
      existing = found?.items?.[0] || null;
    }
    const payload = {
      user: auth.user.id,
      targetType,
      targetId: String(targetId || '').trim(),
      title: String(title || targetId).trim(),
      url: String(url || '').trim(),
      metaJson: metaJson || null,
      reaction,
      queueStatus: reaction === 'interested' ? 'pending' : 'skipped',
      consumedDate: '',
      distilled: false,
    };
    const saved = existing
      ? await pbFetch(`/api/collections/signal_reactions/records/${existing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      : await pbFetch('/api/collections/signal_reactions/records', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
    reactionCache[rk] = saved;
    return saved;
  }

  async function removeSignalReaction(targetType, targetId) {
    const auth = loadAuth();
    if (!auth) throw new Error('请先登录云同步');
    const rk = reactionKey(targetType, targetId);
    let existing = reactionCache[rk] || null;
    if (!existing) {
      const q = encodeURIComponent(
        `targetType="${String(targetType).replace(/"/g, '\\"')}" && targetId="${String(targetId).replace(/"/g, '\\"')}"`
      );
      const found = await pbFetch(`/api/collections/signal_reactions/records?filter=${q}&perPage=1`);
      existing = found?.items?.[0] || null;
    }
    if (!existing) return null;
    await pbFetch(`/api/collections/signal_reactions/records/${existing.id}`, { method: 'DELETE' });
    delete reactionCache[rk];
    return true;
  }

  async function submitDailyFeedback({ category, text, targetRef = '', date = '' }) {
    const auth = loadAuth();
    if (!auth) throw new Error('请先登录云同步');
    const body = {
      user: auth.user.id,
      date: date || new Date().toISOString().slice(0, 10),
      category: String(category || '主菜'),
      targetRef: String(targetRef || '').trim(),
      text: String(text || '').trim(),
      distilled: false,
      distilledNote: '',
    };
    if (!body.text) throw new Error('反馈内容不能为空');
    return await pbFetch('/api/collections/daily_feedback/records', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async function listDailyFeedback() {
    const auth = loadAuth();
    if (!auth) return [];
    const res = await pbFetch('/api/collections/daily_feedback/records?sort=-created&perPage=100');
    return res.items || [];
  }

  async function fetchTasteProfile() {
    const auth = loadAuth();
    if (!auth) return null;
    const res = await pbFetch('/api/collections/taste_profile/records?perPage=1');
    return res?.items?.[0] || null;
  }

  async function updateTasteProfile(patch) {
    const auth = loadAuth();
    if (!auth) throw new Error('请先登录云同步');
    const existing = await fetchTasteProfile();
    if (existing) {
      return await pbFetch(`/api/collections/taste_profile/records/${existing.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    }
    return await pbFetch('/api/collections/taste_profile/records', {
      method: 'POST',
      body: JSON.stringify(Object.assign({ user: auth.user.id, version: 1 }, patch)),
    });
  }

  function bindEvents() {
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
        const url = document.getElementById('sync-pb-url').value.trim() || getPrefillUrl();
        const email = document.getElementById('sync-email').value.trim() || DEFAULT_EMAIL;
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

    window.addEventListener('hashchange', () => {
      applyHashBootstrap();
      const gateUrl = document.getElementById('gate-pb-url');
      if (gateUrl) gateUrl.value = getPrefillUrl();
      const modalUrl = document.getElementById('sync-pb-url');
      if (modalUrl) modalUrl.value = getPrefillUrl();
    });
  }

  async function init() {
    applyHashBootstrap();
    await detectSameOrigin();
    updateSyncIndicators();
    bindEvents();
    resolveReady();
    if (loadAuth() && getPbUrl()) {
      await refreshAuthIfNeeded();
      await syncReadingStates();
    }
  }

  window.FolioSync = {
    ready: readyPromise,
    isLoggedIn: () => Boolean(loadAuth()),
    getUser: () => (loadAuth() ? loadAuth().user : null),
    getPbUrl,
    getPrefillUrl,
    pbFetch,
    login,
    logout,
    openModal,
    syncNow: syncReadingStates,
    removeSavedRemote,
    clearSavedRemote,
    randomEligibleAfter,
    listIdeas,
    addIdea,
    enqueueParableCandidate,
    deleteIdea,
    listSignalReactions,
    getCachedReaction,
    setSignalReaction,
    removeSignalReaction,
    submitDailyFeedback,
    listDailyFeedback,
    fetchTasteProfile,
    updateTasteProfile,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
