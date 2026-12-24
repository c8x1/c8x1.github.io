/**
 * Daily Folio — Thin Frontend Shell Renderer
 * Dynamically renders all private views from PocketBase REST API behind a
 * warm paper-ink Lock Gate. Static research HTML & study sub-sites remain on
 * GitHub Pages to minimize cloud server bandwidth.
 */
(function () {
  'use strict';

  const BASE = (document.documentElement.getAttribute('data-base') || '/').replace(/\/+$/, '');
  const RESEARCH_ORIGIN = 'https://c8x1.github.io';

  function withBase(p) {
    if (!p) return BASE || '/';
    if (/^https?:\/\//i.test(p) || p.startsWith('mailto:') || p.startsWith('#')) return p;
    const clean = p.startsWith('/') ? p : `/${p}`;
    return `${BASE}${clean}` || '/';
  }

  function resolveResearchHref(file) {
    const raw = String(file || '');
    if (/^https?:\/\//i.test(raw)) return raw;
    const h = location.hostname;
    if (h === 'c8x1.github.io' || h === 'localhost' || h === '127.0.0.1') {
      return withBase(raw);
    }
    return `${RESEARCH_ORIGIN}/${raw.replace(/^\/+/, '')}`;
  }

  function editionHref(date) {
    return withBase(`/edition/?date=${encodeURIComponent(date)}`);
  }

  function articleHref(slug) {
    return withBase(`/read/?slug=${encodeURIComponent(slug)}`);
  }

  function legacyReadHref(slug) {
    return withBase(`/archive/read/?slug=${encodeURIComponent(slug)}`);
  }

  function formatDateCN(dateStr) {
    if (!dateStr) return '';
    const parts = String(dateStr).split('-');
    if (parts.length === 3) return `${parts[0]}年${Number(parts[1])}月${Number(parts[2])}日`;
    if (parts.length === 2) return `${parts[0]}年${Number(parts[1])}月`;
    return String(dateStr);
  }

  function formatIssueNo(num) {
    return `No. ${String(num || 0).padStart(3, '0')}`;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(url) {
    const trimmed = String(url || '').trim();
    if (/^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed) || trimmed.startsWith('/')) {
      return trimmed;
    }
    return '#';
  }

  function renderInline(raw) {
    const codeSpans = [];
    let text = String(raw || '').replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = codeSpans.length;
      codeSpans.push(`<code>${esc(code)}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });
    text = esc(text);
    text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
      const safe = esc(sanitizeUrl(url.replace(/&amp;/g, '&')));
      const isExt = /^https?:\/\//i.test(safe);
      return `<a href="${safe}"${isExt ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
    });
    text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    text = text.replace(/(^|[\s(「『“])\*([^*\n]+)\*(?=$|[\s).,，。；：！？」』”])/g, '$1<em>$2</em>');
    text = text.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeSpans[Number(idx)] ?? '');
    return text;
  }

  function renderMarkdownBlock(raw) {
    if (!raw || !String(raw).trim()) return '';
    const trimmed = String(raw).trim();
    if (/^---+$/.test(trimmed)) return '<hr class="ornament-rule" />';
    const lines = trimmed.split('\n');
    if (lines.length === 1) {
      const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        const level = Math.min(4, Math.max(2, hMatch[1].length));
        return `<h${level}>${renderInline(hMatch[2])}</h${level}>`;
      }
    }
    if (lines.every((l) => /^\s*>\s?/.test(l) || l.trim() === '')) {
      const inner = lines
        .map((l) => l.replace(/^\s*>\s?/, ''))
        .filter((l) => l.trim().length > 0)
        .map((l) => `<p>${renderInline(l)}</p>`)
        .join('');
      return `<blockquote>${inner}</blockquote>`;
    }
    const nonEmpty = lines.filter((l) => l.trim().length > 0);
    if (nonEmpty.length > 0 && nonEmpty.every((l) => /^\s*[-*•]\s+/.test(l))) {
      return `<ul>${nonEmpty.map((l) => `<li>${renderInline(l.replace(/^\s*[-*•]\s+/, ''))}</li>`).join('')}</ul>`;
    }
    if (nonEmpty.length > 0 && nonEmpty.every((l) => /^\s*\d+[.)]\s+/.test(l))) {
      return `<ol>${nonEmpty.map((l) => `<li>${renderInline(l.replace(/^\s*\d+[.)]\s+/, ''))}</li>`).join('')}</ol>`;
    }
    return `<p>${lines.map((l) => renderInline(l)).join('<br />')}</p>`;
  }

  function icon(name, size = 14) {
    const base = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
    switch (name) {
      case 'arrow-right':
        return `<svg ${base}><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;
      case 'arrow-left':
        return `<svg ${base}><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`;
      case 'external':
        return `<svg ${base}><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
      case 'bookmark':
        return `<svg ${base}><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
      case 'bookmark-filled':
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
      case 'check':
        return `<svg ${base} stroke-width="1.8"><polyline points="20 6 9 17 4 12"/></svg>`;
      case 'lock':
        return `<svg ${base}><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
      case 'unlock':
        return `<svg ${base}><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/></svg>`;
      case 'search':
        return `<svg ${base}><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
      case 'star':
        return `<svg ${base}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
      default:
        return '';
    }
  }

  function renderActionButtons({ itemKey, saveKind, title, url, meta, targetCardId = '', compact = false }) {
    const cls = `chip-btn${compact ? ' chip-compact' : ''}`;
    const targetAttr = targetCardId ? ` data-target-card="${esc(targetCardId)}"` : '';
    return `
      <div class="action-group${compact ? ' compact' : ''}">
        <button type="button" class="${cls} read-btn" data-read-key="${esc(itemKey)}"${targetAttr} aria-pressed="false" title="标记已读">
          ${icon('check', compact ? 12 : 13)}
          <span data-label>标记已读</span>
        </button>
        <button type="button" class="${cls} save-btn"
          data-save-key="${esc(itemKey)}"
          data-save-kind="${esc(saveKind)}"
          data-save-title="${esc(title)}"
          data-save-url="${esc(url)}"
          data-save-meta="${esc(meta)}"
          aria-pressed="false" title="收藏">
          <span data-icon="outline" style="display:inline-flex;">${icon('bookmark', compact ? 12 : 13)}</span>
          <span data-icon="filled" style="display:none;">${icon('bookmark-filled', compact ? 12 : 13)}</span>
          <span data-label>收藏</span>
        </button>
      </div>`;
  }

  function renderBriefBox(brief, label = '1 分钟导读卡') {
    if (!brief) return '';
    const takeaways = Array.isArray(brief.takeaways) ? brief.takeaways : [];
    return `
      <aside class="brief-box">
        <div class="brief-label">${esc(label)}</div>
        <h2 class="brief-thesis">${esc(brief.thesis || '')}</h2>
        <ul class="brief-takeaways">
          ${takeaways.map((t) => `<li>${esc(t)}</li>`).join('')}
        </ul>
        <p class="brief-why"><strong>为何值得一读：</strong>${esc(brief.whyRead || '')}</p>
      </aside>`;
  }

  function renderParableReveal(meta) {
    if (!meta) return '';
    return `
      <section class="parable-reveal">
        <div class="reveal-sealed">
          <div class="kicker muted" style="justify-content:center;">谜底已密封 · 读完故事再揭晓</div>
          <p class="reveal-prompt">这篇寓言背后对应一个跨学科核心概念。你猜到它是什么了吗？</p>
          <button type="button" class="reveal-btn" data-reveal-toggle aria-expanded="false">
            ${icon('unlock', 15)}
            <span>揭晓概念谜底</span>
          </button>
        </div>
        <div class="reveal-content">
          <div class="kicker">${esc(meta.domainCn || '')} · ${esc(meta.domain || '')}</div>
          <h2 class="reveal-concept-cn">${esc(meta.conceptCn || '')}</h2>
          <p class="reveal-concept-en">${esc(meta.concept || '')}</p>
          <p class="reveal-note-cn">${esc(meta.noteCn || '')}</p>
          ${meta.noteEn ? `<p class="reveal-note-en">${esc(meta.noteEn)}</p>` : ''}
          <div class="reveal-meta-row">
            ${meta.perspective ? `<span class="meta-pill">视角：${esc(meta.perspective)}</span>` : ''}
            ${meta.worldSetting ? `<span class="meta-pill">世界观：${esc(meta.worldSetting)}</span>` : ''}
            ${meta.model ? `<span class="meta-pill">生成：${esc(meta.model)}</span>` : ''}
          </div>
        </div>
      </section>`;
  }

  function setDateline(text) {
    const el = document.getElementById('masthead-dateline');
    if (el) el.textContent = text;
  }

  function showLoading(root, text = '正在从私人 PocketBase 加载内容...') {
    root.innerHTML = `<div class="shell-loading">${esc(text)}</div>`;
  }

  function showError(root, message, onRetry) {
    root.innerHTML = `
      <div class="shell-error">
        <div>${esc(message)}</div>
        <div class="shell-error-actions">
          <button type="button" class="cta-primary" id="shell-retry-btn">重新加载</button>
          <button type="button" class="pager-link" data-sync-toggle>后端设置</button>
        </div>
      </div>`;
    const btn = document.getElementById('shell-retry-btn');
    if (btn && onRetry) btn.addEventListener('click', onRetry);
  }

  function renderLockGate(root) {
    const prefill = window.FolioSync ? window.FolioSync.getPrefillUrl() : '';
    const isHttpsPage = location.protocol === 'https:';
    const showHttpWarn = isHttpsPage && /^http:\/\//i.test(prefill);
    const navRoot = document.getElementById('reader-nav-root');
    if (navRoot) navRoot.innerHTML = '';
    const toolbar = document.getElementById('reader-toolbar');
    if (toolbar) toolbar.style.display = 'none';

    root.innerHTML = `
      <div class="lock-gate-wrap">
        <div class="lock-gate">
          <div class="lock-gate-kicker">${icon('lock', 12)}<span>PRIVATE READING ROOM</span></div>
          <h1 class="lock-gate-title">晨纸 · 私人阅览室</h1>
          <p class="lock-gate-desc">
            此站点为纯前端壳，公开仓库不包含任何刊期、文章或历史归档。请连接你的私人 PocketBase 后端并验证读者身份。
          </p>
          <div id="gate-mixed-warn" class="lock-gate-warn" style="display:${showHttpWarn ? 'block' : 'none'};">
            当前页面通过 HTTPS 访问，浏览器会拦截 <code>http://</code> 后端请求，请填写 <code>https://</code> 地址。
          </div>
          <form id="gate-login-form" class="sync-form">
            <label>
              <span>PocketBase 服务器地址</span>
              <input type="url" id="gate-pb-url" class="search-input" value="${esc(prefill)}" placeholder="https://your-pocketbase-host" required />
            </label>
            <label>
              <span>读者邮箱</span>
              <input type="email" id="gate-email" class="search-input" placeholder="reader@folio.local" autocomplete="username" required />
            </label>
            <label>
              <span>密码</span>
              <input type="password" id="gate-password" class="search-input" placeholder="••••••••" autocomplete="current-password" required />
            </label>
            <div id="gate-error" class="sync-error"></div>
            <button type="submit" class="cta-primary" style="width:100%;justify-content:center;">进入阅览室</button>
          </form>
          <div class="lock-gate-foot">
            首次配置后地址仅保存在当前浏览器。快捷跳转支持在网址末尾附加 <code>#pb=https://你的后端</code>（读取后自动清除）。
          </div>
        </div>
      </div>`;

    const urlInput = document.getElementById('gate-pb-url');
    const warnEl = document.getElementById('gate-mixed-warn');
    if (urlInput && warnEl) {
      urlInput.addEventListener('input', () => {
        const v = urlInput.value.trim();
        warnEl.style.display = isHttpsPage && /^http:\/\//i.test(v) ? 'block' : 'none';
      });
    }

    const form = document.getElementById('gate-login-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('gate-error');
        const btn = form.querySelector('button[type="submit"]');
        errEl.textContent = '';
        btn.disabled = true;
        btn.textContent = '正在验证...';
        try {
          await window.FolioSync.login(
            document.getElementById('gate-pb-url').value.trim(),
            document.getElementById('gate-email').value.trim(),
            document.getElementById('gate-password').value
          );
        } catch (err) {
          errEl.textContent = `登录失败：${err.message}`;
          btn.disabled = false;
          btn.textContent = '进入阅览室';
        }
      });
    }
  }

  function cadenceLabel(type) {
    if (type === 'essay') return '双语精选 · 长文导读';
    if (type === 'parable') return '概念寓言 · 谜底待揭晓';
    return '周日复盘 · 一周精粹';
  }

  function cadenceShort(type) {
    if (type === 'essay') return '双语精选';
    if (type === 'parable') return '概念寓言';
    return '周日复盘';
  }

  /* ── Page 1: Today / Specific Edition ── */
  async function renderEditionPage(root) {
    const params = new URLSearchParams(location.search);
    const targetDate = params.get('date') || '';
    const isHome = !targetDate && (location.pathname === withBase('/') || location.pathname === `${BASE}/index.html` || location.pathname === BASE);
    showLoading(root);

    const listRes = await window.FolioSync.pbFetch(
      '/api/collections/editions/records?sort=-date&perPage=100&fields=id,date,issueNumber,weekday,cadenceType,estimatedMinutes,editorNote,featured',
      { auth: false }
    );
    const list = listRes.items || [];
    if (!list.length) {
      root.innerHTML = '<div class="empty-state" style="margin:48px 0;">数据库中尚未发布任何刊期。</div>';
      return;
    }

    const idx = targetDate ? list.findIndex((e) => e.date === targetDate) : 0;
    if (idx === -1) {
      root.innerHTML = `<div class="empty-state" style="margin:48px 0;">未找到 ${esc(targetDate)} 的刊期。<br/><a href="${withBase('/')}" class="inline-ext" style="margin-top:12px;">返回今日刊 →</a></div>`;
      return;
    }

    const meta = list[idx];
    const older = idx + 1 < list.length ? list[idx + 1] : null;
    const newer = idx - 1 >= 0 ? list[idx - 1] : null;
    const isSunday = meta.featured && meta.featured.kind === 'sunday-digest';

    const [edition, researchRes] = await Promise.all([
      window.FolioSync.pbFetch(`/api/collections/editions/records/${meta.id}?expand=featuredArticle`, { auth: false }),
      window.FolioSync.pbFetch(`/api/collections/research/records?sort=-date&perPage=${isSunday ? 200 : 3}`, { auth: false }),
    ]);

    const featuredArticle = edition.expand && edition.expand.featuredArticle ? edition.expand.featuredArticle : null;
    const research = researchRes.items || [];
    const recommendedResearch = isSunday
      ? research.find((r) => r.slug === edition.featured.recommendedResearchId) || research[0] || null
      : null;

    document.title = isHome
      ? `晨纸 · Daily Folio | ${formatIssueNo(edition.issueNumber)}`
      : `${formatIssueNo(edition.issueNumber)} · ${edition.date} | 晨纸`;
    setDateline(`${formatIssueNo(edition.issueNumber)} · ${formatDateCN(edition.date)}${edition.weekday ? ` · ${edition.weekday}` : ''}`);

    let leadHtml = '';
    if (isSunday) {
      const refs = Array.isArray(edition.featured.topRadarRefs) ? edition.featured.topRadarRefs : [];
      leadHtml = `
        <div class="feature-grid">
          <div>
            <div class="kicker">周日复盘 · 一周精粹</div>
            <h1 class="feature-title">${esc(edition.featured.title || '')}</h1>
            <p class="feature-summary">${esc(edition.featured.summary || '')}</p>
            <div class="digest-radar-list">
              ${refs
                .map(
                  (ref, i) => `
                <div class="digest-radar-item">
                  <span class="frontier-num" style="margin-right:8px;">0${i + 1}</span>
                  <span>${esc(ref)}</span>
                </div>`
                )
                .join('')}
            </div>
          </div>
          ${
            recommendedResearch
              ? (() => {
                  const href = resolveResearchHref(recommendedResearch.file);
                  const isExt = /^https?:\/\//i.test(href);
                  return `
              <aside class="brief-box">
                <div class="brief-label">周日深读 · 案头推荐</div>
                <h2 class="brief-thesis">${esc(recommendedResearch.title)}</h2>
                <p class="feature-summary" style="font-size:14.5px;margin-bottom:16px;">${esc(recommendedResearch.description)}</p>
                <a href="${esc(href)}" class="cta-primary"${isExt ? ' target="_blank" rel="noopener noreferrer"' : ''}>
                  <span>打开研报</span>
                  ${icon('arrow-right', 15)}
                </a>
              </aside>`;
                })()
              : ''
          }
        </div>`;
    } else if (featuredArticle) {
      const aHref = articleHref(featuredArticle.slug);
      const isParable = featuredArticle.type === 'parable';
      // Spoiler guard: NEVER render concept, conceptCn, domain, domainCn, noteCn, or noteEn here!
      const pMeta = featuredArticle.parableMeta || null;
      const rightPanel =
        !isParable && featuredArticle.brief
          ? renderBriefBox(featuredArticle.brief)
          : `
            <aside class="parable-teaser-box">
              <div class="parable-teaser-title">${icon('lock', 15)}<span>先读故事，再拆概念盲盒</span></div>
              <p class="parable-teaser-text">
                首页刻意隐藏了本篇对应的学科与概念名称。花 ${esc(featuredArticle.readMinutes)} 分钟读完故事后，正文末尾可以一键揭晓概念中英名、核心机制与映射边界。
              </p>
              ${
                pMeta
                  ? `<div class="parable-meta-tags">
                      ${pMeta.perspective ? `<span class="meta-pill">视角：${esc(pMeta.perspective)}</span>` : ''}
                      ${pMeta.worldSetting ? `<span class="meta-pill">世界观：${esc(pMeta.worldSetting)}</span>` : ''}
                      <span class="meta-pill">双语对照</span>
                    </div>`
                  : ''
              }
            </aside>`;

      leadHtml = `
        <div class="feature-grid" id="feature-${esc(featuredArticle.slug)}" data-item-card>
          <div>
            <div class="kicker">
              <span>${isParable ? '概念寓言' : '双语精选'}</span>
              <span>·</span>
              <span>约 ${esc(featuredArticle.readMinutes)} 分钟</span>
              ${isParable ? '<span>·</span><span>谜底待揭晓</span>' : ''}
            </div>
            <h1 class="feature-title"><a href="${esc(aHref)}">${esc(featuredArticle.title)}</a></h1>
            ${!isParable && featuredArticle.titleEn ? `<p class="feature-title-en">${esc(featuredArticle.titleEn)}</p>` : ''}
            <div class="feature-byline">
              <span>${esc(featuredArticle.author)}</span>
              <span class="dot">/</span>
              <span>${esc(featuredArticle.source)}</span>
              ${!isParable ? `<span class="dot">/</span><span>${esc(featuredArticle.category)}</span>` : ''}
            </div>
            <p class="feature-summary">${esc(featuredArticle.summary)}</p>
            <div class="feature-cta-row">
              <a href="${esc(aHref)}" class="cta-primary">
                <span>${isParable ? '开始阅读 · 读后揭晓' : '展开双语全文'}</span>
                ${icon('arrow-right', 15)}
              </a>
              ${renderActionButtons({
                itemKey: `article:${featuredArticle.slug}`,
                saveKind: 'article',
                title: featuredArticle.title,
                url: aHref,
                meta: `${isParable ? '概念寓言' : featuredArticle.source} · ${featuredArticle.date}`,
                targetCardId: `feature-${featuredArticle.slug}`,
              })}
            </div>
          </div>
          <div>${rightPanel}</div>
        </div>`;
    }

    const frontier = Array.isArray(edition.frontierRadar) ? edition.frontierRadar : [];
    const oss = Array.isArray(edition.ossRadar) ? edition.ossRadar : [];

    root.innerHTML = `
      <div class="edition-strip">
        <div>
          <div class="edition-meta-row">
            <span class="issue-pill">${formatIssueNo(edition.issueNumber)}</span>
            <span>${formatDateCN(edition.date)} · ${esc(edition.weekday)}</span>
            <span>·</span>
            <span>${cadenceLabel(edition.cadenceType)}</span>
            <span>·</span>
            <span>约 ${esc(edition.estimatedMinutes)} 分钟扫完</span>
          </div>
          <p class="editor-note">${esc(edition.editorNote)}</p>
        </div>
        <div class="edition-pager" aria-label="刊期切换">
          <a href="${older ? editionHref(older.date) : '#'}" class="pager-link${older ? '' : ' disabled'}">
            ${icon('arrow-left', 13)}<span>上一期</span>
          </a>
          <a href="${newer ? editionHref(newer.date) : '#'}" class="pager-link${newer ? '' : ' disabled'}">
            <span>下一期</span>${icon('arrow-right', 13)}
          </a>
        </div>
      </div>

      <section class="feature-section" aria-label="今日主菜">${leadHtml}</section>

      <section class="radar-section" aria-label="前沿与开源雷达">
        <div class="radar-grid">
          <div class="radar-col-left">
            <div class="section-bar">
              <h2 class="section-heading"><span>前沿雷达</span><span class="sub">Audio AI &amp; Agent</span></h2>
              <span class="kicker tech">${frontier.length} 条 · 1 分钟</span>
            </div>
            <div class="frontier-list">
              ${frontier
                .map(
                  (item, i) => `
                <article class="frontier-item" id="frontier-${esc(item.id)}" data-item-card>
                  <div class="frontier-head">
                    <div class="frontier-meta">
                      <span class="frontier-num">${String(i + 1).padStart(2, '0')}</span>
                      <span class="domain-tag">${esc(item.domain)}</span>
                      ${item.worthDeepDive === 'high' ? '<span class="dive-badge">值得深挖</span>' : ''}
                    </div>
                    ${renderActionButtons({
                      itemKey: `frontier:${item.id}`,
                      saveKind: 'frontier',
                      title: item.title,
                      url: item.url,
                      meta: `${item.domain} · ${item.date}`,
                      targetCardId: `frontier-${item.id}`,
                      compact: true,
                    })}
                  </div>
                  <h3 class="frontier-title"><a href="${esc(sanitizeUrl(item.url))}" target="_blank" rel="noopener noreferrer">${esc(item.title)}</a></h3>
                  <div class="frontier-lines">
                    <p><span class="lbl">问题</span>${esc(item.problem)}</p>
                    <p><span class="lbl">亮点</span>${esc(item.highlight)}</p>
                    <p class="verdict"><span class="lbl">判断</span>${esc(item.verdict)}</p>
                  </div>
                  <div class="frontier-footer">
                    <span>${esc(item.source)}</span>
                    <a href="${esc(sanitizeUrl(item.url))}" target="_blank" rel="noopener noreferrer" class="inline-ext">
                      <span>直达来源</span>${icon('external', 12)}
                    </a>
                  </div>
                </article>`
                )
                .join('')}
            </div>
          </div>

          <div class="radar-col-right">
            <div class="section-bar">
              <h2 class="section-heading"><span>开源雷达</span><span class="sub">GitHub 精选去重</span></h2>
              <span class="kicker muted">${oss.length} 个项目</span>
            </div>
            <div class="oss-list">
              ${oss
                .map((repo) => {
                  const safeId = String(repo.repo || '').replace(/[^a-zA-Z0-9-]/g, '-');
                  return `
                  <article class="oss-item" id="oss-${esc(safeId)}" data-item-card>
                    <div class="oss-top">
                      <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                        <a href="${esc(sanitizeUrl(repo.url))}" target="_blank" rel="noopener noreferrer" class="oss-repo">${esc(repo.repo)}</a>
                        ${repo.isNew ? '<span class="new-badge">新上榜</span>' : ''}
                      </div>
                      ${renderActionButtons({
                        itemKey: `oss:${repo.repo}`,
                        saveKind: 'oss',
                        title: repo.repo,
                        url: repo.url,
                        meta: `${repo.lang} · ${repo.stars} · ${edition.date}`,
                        targetCardId: `oss-${safeId}`,
                        compact: true,
                      })}
                    </div>
                    <p class="oss-desc">${esc(repo.desc)}</p>
                    <div class="oss-stats">
                      <div class="oss-metrics">
                        <span class="lang-chip"><span class="lang-dot" style="background:${esc(repo.langColor || '#64748B')}"></span>${esc(repo.lang)}</span>
                        <span style="display:inline-flex;align-items:center;gap:3px;">${icon('star', 11)}${esc(repo.stars)}</span>
                        <span class="today-delta">${esc(repo.todayStars)}</span>
                      </div>
                    </div>
                  </article>`;
                })
                .join('')}
            </div>
          </div>
        </div>
      </section>

      <section class="desk-section" aria-label="案头研报">
        <div class="section-bar">
          <h2 class="section-heading"><span>案头研报</span><span class="sub">Deep Research 最新归档</span></h2>
          <a href="${withBase('/research/')}" class="section-more"><span>查看全部研报</span>${icon('arrow-right', 13)}</a>
        </div>
        <div class="desk-grid">
          ${research
            .slice(0, 3)
            .map((r) => {
              const href = resolveResearchHref(r.file);
              const isExt = /^https?:\/\//i.test(href);
              return `
              <a href="${esc(href)}" class="desk-card"${isExt ? ' target="_blank" rel="noopener noreferrer"' : ''}>
                <div class="desk-card-meta"><span>${r.kind === 'study' ? '学习专题' : '深度调研'}</span><span>${esc(r.date)}</span></div>
                <h3 class="desk-card-title">${esc(r.title)}</h3>
                <p class="desk-card-desc">${esc(r.description)}</p>
              </a>`;
            })
            .join('')}
        </div>
      </section>`;

    if (window.FolioState) window.FolioState.sync();
  }

  /* ── Page 2: Article / Parable Reader ── */
  async function renderReadPage(root) {
    const params = new URLSearchParams(location.search);
    const slug = params.get('slug') || '';
    const toolbar = document.getElementById('reader-toolbar');
    const navRoot = document.getElementById('reader-nav-root');
    if (toolbar) toolbar.style.display = 'flex';
    if (navRoot) navRoot.innerHTML = '';

    if (!slug) {
      root.innerHTML = '<div class="empty-state">缺少文章参数，请从今日刊或往期目录点击进入。</div>';
      return;
    }

    showLoading(root, '正在加载文章正文...');
    const safeFilter = encodeURIComponent(`slug="${slug.replace(/"/g, '\\"')}"`);
    const [artRes, listRes] = await Promise.all([
      window.FolioSync.pbFetch(`/api/collections/articles/records?filter=${safeFilter}&perPage=1`, { auth: false }),
      window.FolioSync.pbFetch('/api/collections/articles/records?sort=-date&perPage=200&fields=slug,date,title', { auth: false }),
    ]);

    const article = artRes.items && artRes.items[0];
    if (!article) {
      root.innerHTML = `<div class="empty-state">未找到文章「${esc(slug)}」。</div>`;
      return;
    }

    const list = listRes.items || [];
    const idx = list.findIndex((x) => x.slug === article.slug);
    const newer = idx > 0 ? list[idx - 1] : null;
    const older = idx !== -1 && idx + 1 < list.length ? list[idx + 1] : null;

    const paras = Array.isArray(article.paragraphs) ? article.paragraphs : [];
    const hasEn = paras.some((p) => (p.en || '').trim().length > 0);
    const isParable = article.type === 'parable';
    const backHref = article.editionDate ? editionHref(article.editionDate) : withBase('/');

    document.title = `${article.title} | 晨纸 · Daily Folio`;

    const backLink = document.getElementById('reader-back-link');
    if (backLink) {
      backLink.href = backHref;
      const lbl = backLink.querySelector('span');
      if (lbl) lbl.textContent = `返回 ${article.editionDate || '今日刊'}`;
    }

    const slot = document.getElementById('reader-action-slot');
    if (slot) {
      slot.innerHTML = renderActionButtons({
        itemKey: `article:${article.slug}`,
        saveKind: 'article',
        title: article.title,
        url: articleHref(article.slug),
        meta: `${isParable ? '概念寓言' : article.source} · ${article.date}`,
      });
    }

    root.innerHTML = `
      <header class="article-head">
        <div class="kicker">
          <span>${isParable ? '概念寓言' : esc(article.category)}</span>
          <span>·</span>
          <span>${esc(article.readMinutes)} 分钟阅读</span>
          ${isParable ? '<span>·</span><span>读后揭晓谜底</span>' : ''}
        </div>
        <h1 class="article-title">${esc(article.title)}</h1>
        ${!isParable && article.titleEn ? `<p class="article-title-en">${esc(article.titleEn)}</p>` : ''}
        ${article.subtitle ? `<p class="article-subtitle">${esc(article.subtitle)}</p>` : ''}
        <div class="article-byline">
          <span>${esc(article.author)}</span>
          <span>·</span>
          <span>${esc(article.source)}</span>
          <span>·</span>
          <time datetime="${esc(article.date)}">${formatDateCN(article.date)}</time>
          ${
            article.originalUrl
              ? `<span>·</span><a href="${esc(sanitizeUrl(article.originalUrl))}" target="_blank" rel="noopener noreferrer" class="inline-ext"><span>原文链接</span>${icon('external', 12)}</a>`
              : ''
          }
        </div>
      </header>
      ${
        !isParable && article.brief
          ? `<details class="article-brief-collapse" open>
              <summary><span>1 分钟导读 · 点击折叠/展开</span><span style="font-size:11px;color:var(--ink-muted);font-weight:400;">CORE BRIEF</span></summary>
              ${renderBriefBox(article.brief, '核心论点与要点')}
            </details>`
          : ''
      }
      <div class="article-body">
        ${paras
          .map(
            (p) => `
          <div class="para-pair">
            <div class="para-cn">${renderMarkdownBlock(p.cn)}</div>
            ${hasEn ? `<div class="para-en">${renderMarkdownBlock(p.en)}</div>` : ''}
          </div>`
          )
          .join('')}
      </div>
      ${isParable && article.parableMeta ? renderParableReveal(article.parableMeta) : ''}
      ${
        article.originalUrl
          ? `<div class="source-callout"><strong>原始出处：</strong><a href="${esc(sanitizeUrl(article.originalUrl))}" target="_blank" rel="noopener noreferrer" class="inline-ext">${esc(article.originalUrl)}</a></div>`
          : ''
      }`;

    if (navRoot) {
      navRoot.innerHTML = `
        <div>
          ${
            older
              ? `<a href="${articleHref(older.slug)}" class="reader-nav-link prev"><span class="nav-dir">← 较早一篇 · ${esc(older.date)}</span><span class="nav-title">${esc(older.title)}</span></a>`
              : ''
          }
        </div>
        <a href="${withBase('/')}" class="pager-link">返回今日刊</a>
        <div style="text-align:right;">
          ${
            newer
              ? `<a href="${articleHref(newer.slug)}" class="reader-nav-link next"><span class="nav-dir">较新一篇 · ${esc(newer.date)} →</span><span class="nav-title">${esc(newer.title)}</span></a>`
              : ''
          }
        </div>`;
    }

    if (window.FolioReader) window.FolioReader.apply(hasEn);
    if (window.FolioState) window.FolioState.sync();
  }

  let activeEditionsSyncHandler = null;

  /* ── Page 3: Editions Directory ── */
  async function renderEditionsPage(root) {
    showLoading(root);
    const res = await window.FolioSync.pbFetch(
      '/api/collections/editions/records?sort=-date&perPage=200&expand=featuredArticle&fields=id,date,issueNumber,weekday,cadenceType,featured,frontierRadar,ossRadar,expand.featuredArticle.title',
      { auth: false }
    );
    const editions = res.items || [];
    const byMonth = new Map();
    editions.forEach((ed) => {
      const m = String(ed.date || '').slice(0, 7);
      if (!byMonth.has(m)) byMonth.set(m, []);
      byMonth.get(m).push(ed);
    });

    const getTitle = (ed) => {
      if (ed.featured && ed.featured.kind === 'sunday-digest') return ed.featured.title || ed.date;
      if (ed.expand && ed.expand.featuredArticle && ed.expand.featuredArticle.title) {
        return ed.expand.featuredArticle.title;
      }
      return (ed.featured && ed.featured.articleSlug) || ed.date;
    };

    root.innerHTML = `
      <div class="page-hero">
        <div class="kicker">EDITIONS INDEX</div>
        <h1 class="page-title">往期目录</h1>
        <p class="page-lead">重启后的轻装每日刊归档（共 ${editions.length} 期）。每期控制在 5 分钟内扫完，已读状态与云端同步。</p>
      </div>
      ${
        !editions.length
          ? '<div class="empty-state">暂无往期内容。</div>'
          : [...byMonth.entries()]
              .map(
                ([month, items]) => `
            <section class="month-group">
              <h2 class="month-heading">${esc(month)} · ${items.length} 期</h2>
              <div>
                ${items
                  .map((ed) => {
                    const isDigest = ed.featured && ed.featured.kind === 'sunday-digest';
                    const readKey = isDigest ? `edition:${ed.date}` : `article:${ed.featured.articleSlug}`;
                    const fLen = Array.isArray(ed.frontierRadar) ? ed.frontierRadar.length : 0;
                    const oLen = Array.isArray(ed.ossRadar) ? ed.ossRadar.length : 0;
                    return `
                    <a href="${editionHref(ed.date)}" class="edition-row" data-edition-read-key="${esc(readKey)}" data-cadence-label="${esc(cadenceShort(ed.cadenceType))}">
                      <span class="edition-row-no">${formatIssueNo(ed.issueNumber)}</span>
                      <span class="edition-row-date">${esc(ed.date)}</span>
                      <div class="edition-row-main">
                        <div class="edition-row-title">${esc(getTitle(ed))}</div>
                        <div class="edition-row-sub">${cadenceShort(ed.cadenceType)} · ${fLen} 条前沿雷达 · ${oLen} 个开源项目</div>
                      </div>
                      <span class="tag-mini" data-status-pill>${cadenceShort(ed.cadenceType)}</span>
                    </a>`;
                  })
                  .join('')}
              </div>
            </section>`
              )
              .join('')
      }`;

    function syncReadMarks() {
      if (!window.FolioState) return;
      const st = window.FolioState.load();
      root.querySelectorAll('[data-edition-read-key]').forEach((row) => {
        const key = row.getAttribute('data-edition-read-key');
        const isRead = Boolean(st.read[key]);
        row.classList.toggle('is-read', isRead);
        const pill = row.querySelector('[data-status-pill]');
        if (pill) pill.textContent = isRead ? '已读' : row.getAttribute('data-cadence-label');
      });
    }
    syncReadMarks();
    if (activeEditionsSyncHandler) {
      window.removeEventListener('folio:state-change', activeEditionsSyncHandler);
    }
    activeEditionsSyncHandler = syncReadMarks;
    window.addEventListener('folio:state-change', activeEditionsSyncHandler);
  }

  /* ── Page 4: Deep Research & Study Desk ── */
  async function renderResearchPage(root) {
    showLoading(root);
    const res = await window.FolioSync.pbFetch('/api/collections/research/records?sort=-date&perPage=200', { auth: false });
    const items = res.items || [];
    const tagCounts = new Map();
    items.forEach((it) => {
      (it.tags || []).forEach((t) => tagCounts.set(t, (tagCounts.get(t) || 0) + 1));
    });
    const topTags = [...tagCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tag]) => tag);

    root.innerHTML = `
      <div class="page-hero">
        <div class="kicker tech">DEEP RESEARCH &amp; STUDY DESK</div>
        <h1 class="page-title">案头研报</h1>
        <p class="page-lead">私人深度调研与专题学习站（共 ${items.length} 份），严格按时间倒序排列。静态 HTML 由 GitHub Pages 托管以节省服务器流量。</p>
      </div>
      <div class="toolbar">
        <div class="search-wrap">
          <span class="search-icon">${icon('search', 14)}</span>
          <input type="search" id="research-search" class="search-input" placeholder="搜索标题、描述或技术标签..." />
        </div>
        <div class="filter-pills" id="kind-filters">
          <button type="button" class="filter-pill active" data-kind="all">全部</button>
          <button type="button" class="filter-pill" data-kind="research">深度调研</button>
          <button type="button" class="filter-pill" data-kind="study">学习专题</button>
        </div>
        <span class="result-count" id="research-count">${items.length} / ${items.length}</span>
      </div>
      <div class="filter-pills" id="tag-filters" style="margin-bottom:22px;">
        <button type="button" class="filter-pill active" data-tag="all">全部标签</button>
        ${topTags.map((tag) => `<button type="button" class="filter-pill" data-tag="${esc(tag)}">${esc(tag)}</button>`).join('')}
      </div>
      <div class="research-grid" id="research-grid">
        ${items
          .map((r) => {
            const href = resolveResearchHref(r.file);
            const isExt = /^https?:\/\//i.test(href);
            const tags = Array.isArray(r.tags) ? r.tags : [];
            return `
            <article class="research-card${r.kind === 'study' ? ' is-study' : ''}"
              id="research-${esc(r.slug)}" data-item-card
              data-kind="${esc(r.kind)}"
              data-tags="${esc(tags.join('|'))}"
              data-search="${esc(`${r.title} ${r.description} ${tags.join(' ')}`.toLowerCase())}">
              <div class="research-card-head">
                <span class="domain-tag"${r.kind === 'study' ? ' style="color:var(--ok);background:var(--ok-soft);"' : ''}>${r.kind === 'study' ? '学习专题' : '深度调研'}</span>
                <span style="font-family:var(--font-mono);">${esc(r.date)}</span>
              </div>
              <h2 class="research-card-title">
                <a href="${esc(href)}"${isExt ? ' target="_blank" rel="noopener noreferrer"' : ''}>${esc(r.title)}</a>
              </h2>
              <p class="research-card-desc">${esc(r.description)}</p>
              <div class="research-card-foot">
                <div class="tag-row">${tags.slice(0, 4).map((t) => `<span class="tag-mini">${esc(t)}</span>`).join('')}</div>
                ${renderActionButtons({
                  itemKey: `research:${r.slug}`,
                  saveKind: 'research',
                  title: r.title,
                  url: href,
                  meta: `${r.kind === 'study' ? '学习专题' : '深度调研'} · ${r.date}`,
                  targetCardId: `research-${r.slug}`,
                  compact: true,
                })}
              </div>
            </article>`;
          })
          .join('')}
      </div>
      <div class="empty-state" id="research-empty" style="display:none;margin-top:20px;">没有匹配的研报或学习专题。</div>`;

    let activeKind = 'all';
    let activeTag = 'all';
    let query = '';
    const cards = Array.from(root.querySelectorAll('#research-grid .research-card'));
    const countEl = document.getElementById('research-count');
    const emptyEl = document.getElementById('research-empty');

    function applyFilters() {
      let visible = 0;
      cards.forEach((card) => {
        const okKind = activeKind === 'all' || card.getAttribute('data-kind') === activeKind;
        const tags = (card.getAttribute('data-tags') || '').split('|');
        const okTag = activeTag === 'all' || tags.indexOf(activeTag) !== -1;
        const okQuery = !query || (card.getAttribute('data-search') || '').indexOf(query) !== -1;
        const show = okKind && okTag && okQuery;
        card.style.display = show ? '' : 'none';
        if (show) visible++;
      });
      countEl.textContent = `${visible} / ${cards.length}`;
      emptyEl.style.display = visible === 0 ? 'block' : 'none';
    }

    document.getElementById('research-search').addEventListener('input', (e) => {
      query = (e.target.value || '').trim().toLowerCase();
      applyFilters();
    });
    document.getElementById('kind-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-kind]');
      if (!btn) return;
      activeKind = btn.getAttribute('data-kind');
      root.querySelectorAll('#kind-filters .filter-pill').forEach((b) => b.classList.toggle('active', b === btn));
      applyFilters();
    });
    document.getElementById('tag-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tag]');
      if (!btn) return;
      activeTag = btn.getAttribute('data-tag');
      root.querySelectorAll('#tag-filters .filter-pill').forEach((b) => b.classList.toggle('active', b === btn));
      applyFilters();
    });

    if (window.FolioState) window.FolioState.sync();
  }

  /* ── Page 5: Legacy Archive & Trending ── */
  async function renderArchivePage(root) {
    showLoading(root, '正在从 PocketBase 加载历史资料库索引...');
    const allArticles = [];
    let page = 1;
    const trendingPromise = window.FolioSync.pbFetch(
      '/api/collections/legacy_trending/records?sort=-month&perPage=50&fields=id,month,daysCount,reposCount',
      { auth: false }
    );
    while (true) {
      const res = await window.FolioSync.pbFetch(
        `/api/collections/legacy_articles/records?sort=-date&perPage=500&page=${page}&fields=id,slug,title,author,source,date,month,category,summary,readMinutes,isParable,hasEnglish,aligned`,
        { auth: false }
      );
      allArticles.push(...(res.items || []));
      if (page >= (res.totalPages || 1)) break;
      page++;
    }
    const trendingRes = await trendingPromise;
    const trendingMonths = trendingRes.items || [];
    const totalTrendingDays = trendingMonths.reduce((s, m) => s + (m.daysCount || 0), 0);

    root.innerHTML = `
      <div class="page-hero">
        <div class="kicker muted">ISOLATED LEGACY ARCHIVE</div>
        <h1 class="page-title">历史资料库</h1>
        <p class="page-lead">与新版每日刊完全隔离的历史归档（2026 年初至 2026-12）。全部从私人 PocketBase 按需读取，不存储在公开仓库。</p>
      </div>
      <div class="legacy-notice">
        当前云端库共收录历史文章 <strong>${allArticles.length} 篇</strong>、历史 Trending <strong>${trendingMonths.length} 个月 / ${totalTrendingDays} 天</strong>。
      </div>
      <div class="tab-bar" role="tablist">
        <button type="button" class="tab-btn active" data-tab="articles" role="tab" aria-selected="true">历史文章</button>
        <button type="button" class="tab-btn" data-tab="trending" role="tab" aria-selected="false">历史 Trending</button>
      </div>
      <section class="tab-panel active" id="panel-articles">
        <div class="toolbar">
          <div class="search-wrap">
            <span class="search-icon">${icon('search', 14)}</span>
            <input type="search" id="arch-search" class="search-input" placeholder="搜索标题、作者、摘要..." />
          </div>
          <div class="filter-pills" id="arch-cats"></div>
          <span class="result-count" id="arch-count"></span>
        </div>
        <div class="archive-grid" id="arch-grid"></div>
        <div class="pagination" id="arch-pagination"></div>
      </section>
      <section class="tab-panel" id="panel-trending">
        <div class="toolbar">
          <span style="font-size:13px;color:var(--ink-secondary);">按月份按需加载：</span>
          <select id="trending-month-select" class="search-input" style="max-width:190px;padding-left:12px;">
            ${trendingMonths.map((m) => `<option value="${esc(m.id)}">${esc(m.month)}（${m.daysCount} 天）</option>`).join('')}
          </select>
          <span class="result-count" id="trending-status"></span>
        </div>
        <div id="trending-root"></div>
      </section>`;

    let activeCat = '全部';
    let searchQuery = '';
    let currentPage = 1;
    const PAGE_SIZE = 24;
    let trendingLoaded = false;

    function getFiltered() {
      return allArticles.filter((a) => {
        if (activeCat !== '全部' && a.category !== activeCat) return false;
        if (searchQuery) {
          const hit =
            (a.title || '').toLowerCase().indexOf(searchQuery) !== -1 ||
            (a.author || '').toLowerCase().indexOf(searchQuery) !== -1 ||
            (a.summary || '').toLowerCase().indexOf(searchQuery) !== -1 ||
            (a.source || '').toLowerCase().indexOf(searchQuery) !== -1;
          if (!hit) return false;
        }
        return true;
      });
    }

    function renderPagination(total) {
      const totalPages = Math.ceil(total / PAGE_SIZE);
      const el = document.getElementById('arch-pagination');
      el.innerHTML = '';
      if (totalPages <= 1) return;
      const addBtn = (label, p, active, disabled) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `page-btn${active ? ' active' : ''}`;
        btn.textContent = label;
        btn.disabled = Boolean(disabled);
        if (!disabled && !active) {
          btn.addEventListener('click', () => {
            currentPage = p;
            renderArticles();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          });
        }
        el.appendChild(btn);
      };
      addBtn('←', currentPage - 1, false, currentPage <= 1);
      const start = Math.max(1, currentPage - 2);
      const end = Math.min(totalPages, currentPage + 2);
      if (start > 1) addBtn('1', 1, false, false);
      for (let p = start; p <= end; p++) addBtn(String(p), p, p === currentPage, false);
      if (end < totalPages) addBtn(String(totalPages), totalPages, false, false);
      addBtn('→', currentPage + 1, false, currentPage >= totalPages);
    }

    function renderArticles() {
      const filtered = getFiltered();
      const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;
      const slice = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
      document.getElementById('arch-count').textContent = `${filtered.length} / ${allArticles.length} 篇`;
      const grid = document.getElementById('arch-grid');
      if (!slice.length) {
        grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">没有匹配的历史文章。</div>';
        document.getElementById('arch-pagination').innerHTML = '';
        return;
      }
      grid.innerHTML = slice
        .map(
          (a) => `
        <a class="archive-card" href="${legacyReadHref(a.slug)}">
          <div class="archive-card-meta">
            <span class="tag-mini">${esc(a.category)}</span>
            <span>${esc(a.date)}</span>
            ${a.hasEnglish && a.aligned ? '<span>双语</span>' : !a.aligned && a.hasEnglish ? '<span>段数待核</span>' : ''}
          </div>
          <h3 class="archive-card-title">${esc(a.title)}</h3>
          <p class="archive-card-summary">${esc(a.summary || '')}</p>
          <div class="archive-card-foot">
            <span>${esc(a.author || '')}</span>
            <span>${esc(a.source || '')} · ${esc(a.readMinutes || 3)} 分钟</span>
          </div>
        </a>`
        )
        .join('');
      renderPagination(filtered.length);
    }

    const counts = {};
    allArticles.forEach((a) => {
      counts[a.category] = (counts[a.category] || 0) + 1;
    });
    const cats = ['全部'].concat(Object.keys(counts).sort((a, b) => counts[b] - counts[a]));
    const catWrap = document.getElementById('arch-cats');
    cats.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-pill${cat === '全部' ? ' active' : ''}`;
      btn.textContent = cat === '全部' ? '全部' : `${cat} ${counts[cat]}`;
      btn.addEventListener('click', () => {
        activeCat = cat;
        currentPage = 1;
        catWrap.querySelectorAll('.filter-pill').forEach((b) => b.classList.toggle('active', b === btn));
        renderArticles();
      });
      catWrap.appendChild(btn);
    });

    async function loadTrendingRecord(recId) {
      const tRoot = document.getElementById('trending-root');
      const status = document.getElementById('trending-status');
      if (!recId) {
        tRoot.innerHTML = '<div class="empty-state">暂无历史 Trending 数据。</div>';
        return;
      }
      status.textContent = '加载中...';
      try {
        const rec = await window.FolioSync.pbFetch(`/api/collections/legacy_trending/records/${recId}`, { auth: false });
        trendingLoaded = true;
        const days = Array.isArray(rec.days) ? rec.days : [];
        status.textContent = `${days.length} 天快照`;
        if (!days.length) {
          tRoot.innerHTML = '<div class="empty-state">该月无数据。</div>';
          return;
        }
        tRoot.innerHTML = days
          .map(
            (d) => `
          <div class="trending-day">
            <div class="trending-day-head"><span>${esc(d.date)}</span><span class="tag-mini">${(d.trending || []).length} 个仓库</span></div>
            <div class="trending-day-grid">
              ${(d.trending || [])
                .map(
                  (t) => `
                <a class="trending-mini" href="${esc(sanitizeUrl(t.url))}" target="_blank" rel="noopener noreferrer">
                  <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                    <span class="oss-repo" style="font-size:12.5px;">${esc(t.repo)}</span>
                    <span class="today-delta" style="font-family:var(--font-mono);font-size:11px;">${esc(t.todayStars)}</span>
                  </div>
                  <p class="oss-desc" style="font-size:12px;margin-bottom:0;">${esc(t.desc)}</p>
                </a>`
                )
                .join('')}
            </div>
          </div>`
          )
          .join('');
      } catch (err) {
        status.textContent = '加载失败';
        tRoot.innerHTML = `<div class="empty-state">无法读取该月 Trending 快照：${esc(err.message)}</div>`;
      }
    }

    const tabBtns = root.querySelectorAll('.tab-btn');
    function switchTab(tab) {
      tabBtns.forEach((b) => {
        const on = b.getAttribute('data-tab') === tab;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      root.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `panel-${tab}`));
      if (tab === 'trending' && !trendingLoaded) {
        const sel = document.getElementById('trending-month-select');
        if (sel && sel.value) loadTrendingRecord(sel.value);
      }
    }

    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.getAttribute('data-tab');
        history.replaceState(null, '', `#${t}`);
        switchTab(t);
      });
    });

    document.getElementById('trending-month-select').addEventListener('change', (e) => {
      loadTrendingRecord(e.target.value);
    });
    document.getElementById('arch-search').addEventListener('input', (e) => {
      searchQuery = (e.target.value || '').trim().toLowerCase();
      currentPage = 1;
      renderArticles();
    });

    renderArticles();
    if (location.hash === '#trending') switchTab('trending');
  }

  /* ── Page 6: Legacy Article Reader ── */
  async function renderArchiveReadPage(root) {
    const params = new URLSearchParams(location.search);
    const slug = params.get('slug') || params.get('id') || '';
    const toolbar = document.getElementById('reader-toolbar');
    if (toolbar) toolbar.style.display = 'flex';
    if (!slug) {
      root.innerHTML = '<div class="empty-state">缺少文章参数，请从历史资料库点击进入。</div>';
      return;
    }

    showLoading(root, '正在加载历史文章正文...');
    const safeFilter = encodeURIComponent(`slug="${slug.replace(/"/g, '\\"')}"`);
    const res = await window.FolioSync.pbFetch(`/api/collections/legacy_articles/records?filter=${safeFilter}&perPage=1`, { auth: false });
    const art = res.items && res.items[0];
    if (!art) {
      root.innerHTML = '<div class="empty-state">未找到该历史文章。</div>';
      return;
    }

    document.title = `${art.title} | 历史资料库 · 晨纸`;
    const paras = Array.isArray(art.paragraphs) ? art.paragraphs : [];
    const hasEn = paras.some((p) => (p.en || '').trim().length > 0);

    let bodyParas = paras;
    let notePara = null;
    if (art.isParable && paras.length >= 2) {
      const last = paras[paras.length - 1];
      if (/^\s*注解[：:]/.test(last.cn || '') || /^\s*Note:/i.test(last.en || '')) {
        notePara = last;
        bodyParas = paras.slice(0, -1);
      }
    }

    root.innerHTML = `
      <header class="article-head">
        <div class="kicker muted"><span>历史归档 · ${esc(art.category)}</span><span>·</span><span>${esc(art.readMinutes || 3)} 分钟阅读</span></div>
        <h1 class="article-title">${esc(art.title)}</h1>
        ${art.subtitle && !art.isParable ? `<p class="article-subtitle">${esc(art.subtitle)}</p>` : ''}
        <div class="article-byline">
          <span>${esc(art.author)}</span><span>·</span><span>${esc(art.source)}</span><span>·</span><span>${esc(art.date)}</span>
          ${
            art.originalUrl
              ? `<span>·</span><a class="inline-ext" href="${esc(sanitizeUrl(art.originalUrl))}" target="_blank" rel="noopener noreferrer">原文链接 ↗</a>`
              : ''
          }
        </div>
      </header>
      ${hasEn && !art.aligned ? '<div class="legacy-notice">提示：这篇旧库文章的中英段落数不完全一致，已保留原始数据供查阅。</div>' : ''}
      <div class="article-body">
        ${bodyParas
          .map(
            (p) => `
          <div class="para-pair">
            <div class="para-cn"><p>${esc(p.cn || '').replace(/\n/g, '<br />')}</p></div>
            ${hasEn ? `<div class="para-en"><p>${esc(p.en || '').replace(/\n/g, '<br />')}</p></div>` : ''}
          </div>`
          )
          .join('')}
      </div>
      ${
        notePara
          ? `<section class="parable-reveal">
              <div class="reveal-sealed">
                <div class="kicker muted" style="justify-content:center;">谜底已密封</div>
                <p class="reveal-prompt">历史寓言：读完故事后点击揭晓注解与概念。</p>
                <button type="button" class="reveal-btn" data-reveal-toggle aria-expanded="false">揭晓注解</button>
              </div>
              <div class="reveal-content">
                <p class="reveal-note-cn">${esc(notePara.cn || '')}</p>
                ${notePara.en ? `<p class="reveal-note-en">${esc(notePara.en)}</p>` : ''}
              </div>
            </section>`
          : ''
      }`;

    const slot = document.getElementById('legacy-save-slot');
    if (slot) {
      slot.innerHTML = renderActionButtons({
        itemKey: `legacy:${art.slug}`,
        saveKind: 'legacy',
        title: art.title,
        url: legacyReadHref(art.slug),
        meta: `历史归档 · ${art.date}`,
        compact: true,
      });
    }

    if (window.FolioReader) window.FolioReader.apply(hasEn);
    if (window.FolioState) window.FolioState.sync();
  }

  async function bootCurrentPage() {
    const root = document.querySelector('[data-folio-page]');
    if (!root) return;
    const pageType = root.getAttribute('data-folio-page');
    if (window.FolioSync && window.FolioSync.ready) {
      await window.FolioSync.ready;
    }

    const run = async () => {
      try {
        if (pageType === 'edition') await renderEditionPage(root);
        else if (pageType === 'read') await renderReadPage(root);
        else if (pageType === 'editions') await renderEditionsPage(root);
        else if (pageType === 'research') await renderResearchPage(root);
        else if (pageType === 'archive') await renderArchivePage(root);
        else if (pageType === 'archive-read') await renderArchiveReadPage(root);
      } catch (err) {
        showError(root, `数据加载失败：${err.message}`, run);
      }
    };
    await run();
  }

  function init() {
    bootCurrentPage();
    window.addEventListener('folio:sync-auth-change', () => {
      const root = document.querySelector('[data-folio-page]');
      if (root && root.querySelector('.shell-error')) {
        bootCurrentPage();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
