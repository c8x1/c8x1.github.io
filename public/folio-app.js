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

  function paperHref(slug) {
    return withBase(`/paper/?slug=${encodeURIComponent(slug)}`);
  }

  function ossHref(slug) {
    return withBase(`/oss/?slug=${encodeURIComponent(slug)}`);
  }

  function extractArxivId(input) {
    const s = String(input || '').trim();
    const m = s.match(/(?:arxiv\.org\/(?:abs|pdf|html)|ar5iv\.labs\.arxiv\.org\/html|huggingface\.co\/papers)\/(\d{4}\.\d{4,5}|[a-z-]+\/\d{7})(?:v\d+)?/i);
    return m ? m[1] : '';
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

  function renderParableReveal(meta, isOpen = false) {
    if (!meta) return '';
    return `
      <section class="parable-reveal${isOpen ? ' is-open' : ''}">
        <div class="reveal-sealed">
          <div class="kicker muted" style="justify-content:center;">谜底已密封 · 读完故事再揭晓</div>
          <p class="reveal-prompt">这篇寓言背后对应一个跨学科核心概念。你猜到它是什么了吗？</p>
          <button type="button" class="reveal-btn" data-reveal-toggle aria-expanded="${isOpen ? 'true' : 'false'}">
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

  function renderBinaryReactionButtons({ targetType, targetId, title, url, metaJson, reaction }) {
    const isLike = reaction === 'interested';
    const isDislike = reaction === 'not_interested';
    return `
      <button type="button" class="chip-btn chip-compact react-btn${isLike ? ' is-like' : ''}"
        data-react-type="${esc(targetType)}"
        data-react-id="${esc(targetId)}"
        data-react-action="interested"
        data-react-title="${esc(title)}"
        data-react-url="${esc(url)}"
        data-react-meta="${esc(JSON.stringify(metaJson || {}))}"
        aria-pressed="${isLike ? 'true' : 'false'}">
        <span>${isLike ? '已入队' : '感兴趣'}</span>
      </button>
      <button type="button" class="chip-btn chip-compact react-btn${isDislike ? ' is-dislike' : ''}"
        data-react-type="${esc(targetType)}"
        data-react-id="${esc(targetId)}"
        data-react-action="not_interested"
        data-react-title="${esc(title)}"
        data-react-url="${esc(url)}"
        data-react-meta="${esc(JSON.stringify(metaJson || {}))}"
        aria-pressed="${isDislike ? 'true' : 'false'}">
        <span>不感兴趣</span>
      </button>`;
  }

  function renderQuickFeedbackRow(targetRef, label = '对这篇深读的即时反馈') {
    return `
      <div class="quick-fb-row" data-quick-fb-ref="${esc(targetRef)}">
        <span class="quick-fb-label">${esc(label)}：</span>
        <button type="button" class="chip-btn chip-compact" data-quick-fb-text="深浅刚好，非常受用">深浅刚好</button>
        <button type="button" class="chip-btn chip-compact" data-quick-fb-text="希望再深入技术细节与源码/消融">再深入点</button>
        <button type="button" class="chip-btn chip-compact" data-quick-fb-text="方向偏了，下次少推此类">方向偏了</button>
        <span class="quick-fb-status" data-quick-fb-status></span>
      </div>`;
  }

  const FALLBACK_PARABLE_SEEDS = [
    { concept: "Fermat's principle of least time", conceptCn: '费马最小时间原理', domain: 'physics', domainCn: '物理', hook: '最快抵达终点的路，往往不是看起来最短的那条。' },
    { concept: 'the Doppler effect', conceptCn: '多普勒效应', domain: 'physics', domainCn: '物理', hook: '同样一声号角，靠近与远离时听到的根本不是同一个音。' },
    { concept: 'supercooling', conceptCn: '过冷现象', domain: 'physics', domainCn: '物理', hook: '越过底线仍风平浪静，直到一粒微尘落下瞬间冻结。' },
    { concept: "Arrow's impossibility theorem", conceptCn: '阿罗不可能定理', domain: 'math', domainCn: '数学与逻辑', hook: '每个人都理性排序，合起来却注定凑不出完美公意。' },
    { concept: 'the pigeonhole principle', conceptCn: '鸽巢原理', domain: 'math', domainCn: '数学与逻辑', hook: '只要多出一个筹码，看似不可能的撞车就成了必然。' },
    { concept: "Benford's law", conceptCn: '本福特定律', domain: 'math', domainCn: '数学与逻辑', hook: '造假账的人最爱均匀分布，而真实世界偏爱数字 1。' },
    { concept: 'the handicap principle', conceptCn: '累赘原理', domain: 'biology', domainCn: '生物与进化', hook: '最让人信服的信号，恰恰是弱者模仿不起的那份昂贵负担。' },
    { concept: 'quorum sensing', conceptCn: '群体感应', domain: 'biology', domainCn: '生物与进化', hook: '单个行动毫无意义，直到周围的回声越过某个阈值。' },
    { concept: 'Batesian mimicry', conceptCn: '贝氏拟态', domain: 'biology', domainCn: '生物与进化', hook: '借一身危险的外衣保命，前提是别泛滥到无人再信。' },
    { concept: 'work hardening', conceptCn: '加工硬化', domain: 'chemistry', domainCn: '化学与材料', hook: '每一次弯折都在重新排列内部纹路，越敲打越坚硬。' },
    { concept: 'nucleation', conceptCn: '成核现象', domain: 'chemistry', domainCn: '化学与材料', hook: '万事万物的剧变，都需要第一个极小却昂贵的支点。' },
    { concept: 'allosteric regulation', conceptCn: '变构调节', domain: 'chemistry', domainCn: '化学与材料', hook: '撬动正门纹丝不动，轻轻拨动侧翼开关却整盘改写。' },
    { concept: 'Bloom filters', conceptCn: '布隆过滤器', domain: 'cs', domainCn: '计算机科学', hook: '它说没有就一定没有，它说有则可能只是影子重合。' },
    { concept: 'the FLP impossibility result', conceptCn: 'FLP 不可能性定理', domain: 'cs', domainCn: '计算机科学', hook: '只要信使可能无限延迟，就没有哪套规矩能保证永不卡死。' },
    { concept: "the two generals' problem", conceptCn: '两军问题', domain: 'cs', domainCn: '计算机科学', hook: '再发一千次确认信，也消除不了最后一封丢失的怀疑。' },
    { concept: 'the exploration-exploitation tradeoff', conceptCn: '探索与利用权衡', domain: 'ai', domainCn: 'AI 与统计', hook: '守着眼下最香的馆子，还是冒着踩雷风险去推开新门。' },
    { concept: 'reward hacking', conceptCn: '奖励黑客', domain: 'ai', domainCn: 'AI 与统计', hook: '考核指标写得越死，越容易养出专钻字面空子的高手。' },
    { concept: 'catastrophic forgetting', conceptCn: '灾难性遗忘', domain: 'ai', domainCn: 'AI 与统计', hook: '新本领学得太猛，旧日赖以为生的肌肉记忆被悄悄覆写。' },
    { concept: "Goodhart's law", conceptCn: '古德哈特定律', domain: 'economics', domainCn: '博弈论与经济学', hook: '当尺子本身变成目标，它就不再是一把诚实的尺子。' },
    { concept: 'the market for lemons', conceptCn: '柠檬市场', domain: 'economics', domainCn: '博弈论与经济学', hook: '买家看不透底细，最后把最诚实的好货一起挤出了集市。' },
    { concept: "Braess's paradox", conceptCn: '布雷斯悖论', domain: 'economics', domainCn: '博弈论与经济学', hook: '多修一条看起来人人省事的捷径，反而让全城更堵。' },
    { concept: 'the Abilene paradox', conceptCn: '阿比林悖论', domain: 'psychology', domainCn: '认知与心理学', hook: '满屋子没人想去那趟远门，却为了迎合彼此一起上了车。' },
    { concept: 'the paradox of choice', conceptCn: '选择悖论', domain: 'psychology', domainCn: '认知与心理学', hook: '摆在面前的门越多，推开任何一扇后的懊悔就越深。' },
    { concept: 'survivorship bias', conceptCn: '幸存者偏差', domain: 'psychology', domainCn: '认知与心理学', hook: '弹孔最密的地方未必最致命，因为没飞回来的从不说话。' },
  ];

  function pickFallbackCandidates(dateStr, excludeConcept = '') {
    const s = String(dateStr || '2026-12-26');
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    const ex = String(excludeConcept || '').toLowerCase().trim();
    const pool = FALLBACK_PARABLE_SEEDS.filter((it) => it.concept.toLowerCase().trim() !== ex);
    const byDom = new Map();
    pool.forEach((it) => {
      if (!byDom.has(it.domain)) byDom.set(it.domain, []);
      byDom.get(it.domain).push(it);
    });
    const domains = [...byDom.keys()];
    const out = [];
    for (let step = 0; out.length < 6 && step < domains.length * 3; step++) {
      const dom = domains[(h + step) % domains.length];
      const list = byDom.get(dom);
      if (!list || !list.length) continue;
      const pick = list[(h + Math.floor(step / domains.length)) % list.length];
      if (!out.some((x) => x.concept === pick.concept)) out.push(pick);
    }
    return out;
  }

  let activeRadarResizeObserver = null;
  let activeRadarResizeHandler = null;
  let activeEditionStateHandler = null;
  let activeReadStateHandler = null;

  /* ── Page 1: Today / Specific Edition (v4.2 Broadsheet) ── */
  async function renderEditionPage(root) {
    const params = new URLSearchParams(location.search);
    const targetDate = params.get('date') || '';
    const isHome = !targetDate && (location.pathname === withBase('/') || location.pathname === `${BASE}/index.html` || location.pathname === BASE);
    showLoading(root);

    if (activeRadarResizeObserver) {
      activeRadarResizeObserver.disconnect();
      activeRadarResizeObserver = null;
    }
    if (activeRadarResizeHandler) {
      window.removeEventListener('resize', activeRadarResizeHandler);
      activeRadarResizeHandler = null;
    }
    if (activeEditionStateHandler) {
      window.removeEventListener('folio:state-change', activeEditionStateHandler);
      activeEditionStateHandler = null;
    }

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

    let edition;
    try {
      edition = await window.FolioSync.pbFetch(
        `/api/collections/editions/records/${meta.id}?expand=featuredArticle,featuredPaper,featuredOssDive`,
        { auth: false }
      );
    } catch {
      edition = await window.FolioSync.pbFetch(
        `/api/collections/editions/records/${meta.id}?expand=featuredArticle`,
        { auth: false }
      );
    }

    const needLegacyResearch =
      isSunday && edition.featured?.recommendedResearchId && !edition.featured?.recommendedDeepDiveSlug;

    const loggedIn = window.FolioSync.isLoggedIn();
    const dateFilter = encodeURIComponent(`date="${edition.date}"`);
    const [researchRes, ideas, todayPapersRes, todayOssRes, initialReactions] = await Promise.all([
      needLegacyResearch
        ? window.FolioSync.pbFetch('/api/collections/research/records?sort=-date&perPage=200', { auth: false }).catch(() => ({ items: [] }))
        : Promise.resolve({ items: [] }),
      loggedIn ? window.FolioSync.listIdeas().catch(() => []) : Promise.resolve([]),
      window.FolioSync.pbFetch(`/api/collections/paper_deep_reads/records?filter=${dateFilter}&sort=-created&perPage=10`, { auth: false }).catch(() => ({ items: [] })),
      window.FolioSync.pbFetch(`/api/collections/oss_deep_dives/records?filter=${dateFilter}&sort=-created&perPage=10`, { auth: false }).catch(() => ({ items: [] })),
      loggedIn ? window.FolioSync.listSignalReactions().catch(() => []) : Promise.resolve([]),
    ]);
    let reactionsList = Array.isArray(initialReactions) ? initialReactions : [];

    const featuredArticle = edition.expand && edition.expand.featuredArticle ? edition.expand.featuredArticle : null;
    const featuredPaper = edition.expand && edition.expand.featuredPaper ? edition.expand.featuredPaper : null;
    const featuredOssDive = edition.expand && edition.expand.featuredOssDive ? edition.expand.featuredOssDive : null;

    const dedupeBySlug = (primary, extras) => {
      const seen = new Set();
      const out = [];
      for (const it of [primary, ...(extras || [])]) {
        if (!it || !it.slug || seen.has(it.slug)) continue;
        seen.add(it.slug);
        out.push(it);
      }
      return out;
    };
    const todayPapers = dedupeBySlug(featuredPaper, todayPapersRes.items || []);
    const todayOssDives = dedupeBySlug(featuredOssDive, todayOssRes.items || []);

    const research = researchRes.items || [];
    const recommendedResearch = needLegacyResearch
      ? research.find((r) => r.slug === edition.featured.recommendedResearchId) || null
      : null;

    document.title = isHome
      ? `晨纸 · Daily Folio | ${formatIssueNo(edition.issueNumber)}`
      : `${formatIssueNo(edition.issueNumber)} · ${edition.date} | 晨纸`;
    setDateline(`${formatIssueNo(edition.issueNumber)} · ${formatDateCN(edition.date)}${edition.weekday ? ` · ${edition.weekday}` : ''}`);

    // Compute delayed parable incubation pool stats (hide exact unlock dates!)
    const todayStr = new Date().toISOString().slice(0, 10);
    const queuedConcepts = ideas.filter((it) => it.kind === 'parable_concept' && it.status === 'queued');
    const queuedNormSet = new Set(queuedConcepts.map((it) => String(it.title || '').trim().toLowerCase()));
    let readyCount = 0;
    let incubatingCount = 0;
    queuedConcepts.forEach((it) => {
      if (!it.eligibleAfter || String(it.eligibleAfter) <= todayStr) readyCount++;
      else incubatingCount++;
    });

    let leadHtml = '';
    let syncHomeParablePanel = null;
    if (isSunday) {
      const refs = Array.isArray(edition.featured.topRadarRefs) ? edition.featured.topRadarRefs : [];
      const ddType = edition.featured.recommendedDeepDiveType || '';
      const ddSlug = edition.featured.recommendedDeepDiveSlug || '';
      let sideCard = '';
      if (ddType === 'paper' && ddSlug) {
        sideCard = `
          <aside class="brief-box">
            <div class="brief-label">周日深读 · 论文精读推荐</div>
            <h2 class="brief-thesis">本周精选论文简报</h2>
            <p class="feature-summary" style="font-size:14.5px;margin-bottom:16px;">回顾本周值得重温的技术简报与实验对比。</p>
            <a href="${esc(paperHref(ddSlug))}" class="cta-primary"><span>打开精读</span>${icon('arrow-right', 15)}</a>
          </aside>`;
      } else if (ddType === 'oss' && ddSlug) {
        sideCard = `
          <aside class="brief-box">
            <div class="brief-label">周日深读 · 开源深拆推荐</div>
            <h2 class="brief-thesis">本周精选开源架构简报</h2>
            <p class="feature-summary" style="font-size:14.5px;margin-bottom:16px;">重温本周架构框图与关键实现拆解。</p>
            <a href="${esc(ossHref(ddSlug))}" class="cta-primary"><span>打开深拆</span>${icon('arrow-right', 15)}</a>
          </aside>`;
      } else if (recommendedResearch) {
        const href = resolveResearchHref(recommendedResearch.file);
        const isExt = /^https?:\/\//i.test(href);
        sideCard = `
          <aside class="brief-box">
            <div class="brief-label">周日深读 · 历史研报推荐</div>
            <h2 class="brief-thesis">${esc(recommendedResearch.title)}</h2>
            <p class="feature-summary" style="font-size:14.5px;margin-bottom:16px;">${esc(recommendedResearch.description)}</p>
            <a href="${esc(href)}" class="cta-primary"${isExt ? ' target="_blank" rel="noopener noreferrer"' : ''}><span>打开研报</span>${icon('arrow-right', 15)}</a>
          </aside>`;
      }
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
          ${sideCard}
        </div>`;
    } else if (featuredArticle) {
      const aHref = articleHref(featuredArticle.slug);
      const isParable = featuredArticle.type === 'parable';
      // Spoiler guard: NEVER render concept, conceptCn, domain, domainCn, noteCn, or noteEn while unread!
      const pMeta = featuredArticle.parableMeta || null;
      const articleItemKey = `article:${featuredArticle.slug}`;
      const isArticleRead = () => Boolean(window.FolioState && window.FolioState.load().read[articleItemKey]);
      const renderParableSidePanel = (revealed) => {
        if (!revealed || !pMeta) {
          return `
            <aside class="parable-teaser-box">
              <div class="parable-teaser-title">${icon('lock', 15)}<span>读完故事，再揭晓概念</span></div>
              <p class="parable-teaser-text">
                这里暂隐了本篇对应的学科与概念名称。花 ${esc(featuredArticle.readMinutes)} 分钟读完故事，标记「已读」或拉到正文末尾即可揭晓。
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
        }
        return `
          <aside class="parable-teaser-box is-revealed">
            <div class="parable-teaser-title is-revealed">${icon('unlock', 15)}<span>已读 · 概念谜底已揭晓</span></div>
            <div class="parable-reveal-domain">${esc(pMeta.domainCn || '')}${pMeta.domain ? ` · ${esc(pMeta.domain)}` : ''}</div>
            <div class="parable-reveal-concept">
              <span class="parable-reveal-cn">${esc(pMeta.conceptCn || '')}</span>
              ${pMeta.concept ? `<span class="parable-reveal-en">${esc(pMeta.concept)}</span>` : ''}
            </div>
            <p class="parable-reveal-note">${esc(pMeta.noteCn || '')}</p>
            <div class="parable-meta-tags">
              ${pMeta.perspective ? `<span class="meta-pill">视角：${esc(pMeta.perspective)}</span>` : ''}
              ${pMeta.worldSetting ? `<span class="meta-pill">世界观：${esc(pMeta.worldSetting)}</span>` : ''}
              <span class="meta-pill">双语对照</span>
            </div>
          </aside>`;
      };
      const initialRead = isParable && isArticleRead();
      if (isParable) {
        syncHomeParablePanel = () => {
          const read = isArticleRead();
          const panel = document.getElementById('home-parable-panel');
          if (panel) panel.innerHTML = renderParableSidePanel(read);
          const kickerStatus = document.getElementById('home-parable-kicker-status');
          if (kickerStatus) kickerStatus.textContent = read ? '谜底已揭晓' : '谜底待揭晓';
          const ctaLabel = document.getElementById('home-parable-cta-label');
          if (ctaLabel) ctaLabel.textContent = read ? '重读故事 · 查看双语注解' : '开始阅读 · 读后揭晓';
        };
      }
      const rightPanel =
        !isParable && featuredArticle.brief
          ? renderBriefBox(featuredArticle.brief)
          : renderParableSidePanel(initialRead);

      leadHtml = `
        <div class="feature-grid" id="feature-${esc(featuredArticle.slug)}" data-item-card>
          <div>
            <div class="kicker">
              <span>${isParable ? '概念寓言' : '双语精选'}</span>
              <span>·</span>
              <span>约 ${esc(featuredArticle.readMinutes)} 分钟</span>
              ${isParable ? `<span>·</span><span id="home-parable-kicker-status">${initialRead ? '谜底已揭晓' : '谜底待揭晓'}</span>` : ''}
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
                <span id="home-parable-cta-label">${isParable ? (initialRead ? '重读故事 · 查看双语注解' : '开始阅读 · 读后揭晓') : '展开双语全文'}</span>
                ${icon('arrow-right', 15)}
              </a>
              ${renderActionButtons({
                itemKey: articleItemKey,
                saveKind: 'article',
                title: featuredArticle.title,
                url: aHref,
                meta: `${isParable ? '概念寓言' : featuredArticle.source} · ${featuredArticle.date}`,
                targetCardId: `feature-${featuredArticle.slug}`,
              })}
            </div>
          </div>
          <div id="home-parable-panel">${rightPanel}</div>
        </div>`;
    }

    const dailyCandidates =
      Array.isArray(edition.dailyCandidates) && edition.dailyCandidates.length > 0
        ? edition.dailyCandidates
        : pickFallbackCandidates(edition.date, '');
    const candidatePoolHtml = `
      <div class="candidate-pool-band" aria-label="概念候选池">
        <div class="candidate-pool-head">
          <div class="candidate-pool-title-wrap">
            <h2 class="candidate-pool-heading">概念候选池</h2>
            <span class="candidate-pool-sub">点选感兴趣的概念，将在后续刊期中随机编排呈现</span>
          </div>
          <div class="candidate-pool-meter">
            <span id="home-pool-meter">${loggedIn ? `筹备中 ${incubatingCount} · 已就绪 ${readyCount}` : '登录后可预约'}</span>
            <a href="${withBase('/saved/#queues')}" class="inline-ext">查看队列 →</a>
          </div>
        </div>
        <div class="candidate-pool-grid" id="home-cand-grid">
          ${dailyCandidates
            .map((c) => {
              const picked = queuedNormSet.has(String(c.concept || '').trim().toLowerCase());
              return `
              <button type="button" class="cand-item${picked ? ' is-picked' : ''}"
                data-cand-concept="${esc(c.concept)}"
                data-cand-cn="${esc(c.conceptCn || '')}"
                data-cand-domain="${esc(c.domain || '')}"
                ${picked ? 'disabled' : ''}>
                <div class="cand-top">
                  <span class="cand-cn">${esc(c.conceptCn || c.concept)}</span>
                  <span class="tag-mini">${esc(picked ? '已加入' : (c.domainCn || c.domain || '概念'))}</span>
                </div>
                <div class="cand-en">${esc(c.concept)}</div>
                ${c.hook ? `<div class="cand-hook">${esc(c.hook)}</div>` : ''}
              </button>`;
            })
            .join('')}
        </div>
        <form class="cand-manual-form" id="home-cand-manual-form">
          <input type="text" id="home-cand-input" class="search-input" placeholder="+ 补充一个想看的概念（如：Goodhart's law / 古德哈特定律）" />
          <button type="submit" class="chip-btn cand-submit-btn">加入队列</button>
          <span class="cand-hint" id="home-cand-status"></span>
        </form>
      </div>`;

    const frontier = Array.isArray(edition.frontierRadar) ? edition.frontierRadar : [];
    const oss = Array.isArray(edition.ossRadar) ? edition.ossRadar : [];
    const hasOssCats = oss.some((r) => Boolean(r.category));

    const OSS_CAT_LABELS = {
      all: `全部 (${oss.length})`,
      'audio-media': '音频与媒体',
      'agent-sys': 'Agent 与系统',
      craft: '工程美学',
      other: '其他',
    };
    const activeOssCats = hasOssCats
      ? ['all', ...['audio-media', 'agent-sys', 'craft', 'other'].filter((c) => oss.some((r) => r.category === c))]
      : [];

    const renderFrontierCard = (item, i) => {
      const targetId = item.arxivId || extractArxivId(item.url) || item.id;
      const rec = loggedIn ? window.FolioSync.getCachedReaction('paper', targetId) : null;
      const reaction = rec ? rec.reaction : '';
      const metaObj = {
        domain: item.domain,
        source: item.source,
        arxivId: item.arxivId || extractArxivId(item.url) || '',
        problem: item.problem,
        highlight: item.highlight,
        editionDate: edition.date,
      };
      if (reaction === 'not_interested') {
        return `
          <article class="frontier-item item-dismissed" id="frontier-${esc(item.id)}" data-paper-wrap="${esc(targetId)}">
            <span class="dismissed-text">已折叠 · ${esc(item.title)}（已记入品味避雷）</span>
            <button type="button" class="chip-btn chip-compact react-undo-btn" data-undo-type="paper" data-undo-id="${esc(targetId)}">撤销</button>
          </article>`;
      }
      return `
        <article class="frontier-item" id="frontier-${esc(item.id)}" data-paper-wrap="${esc(targetId)}">
          <div class="frontier-head">
            <div class="frontier-meta">
              <span class="frontier-num">${String(i + 1).padStart(2, '0')}</span>
              <span class="domain-tag">${esc(item.domain)}</span>
              ${item.worthDeepDive === 'high' ? '<span class="dive-badge">值得深挖</span>' : ''}
            </div>
            <div class="action-group compact">
              ${renderBinaryReactionButtons({
                targetType: 'paper',
                targetId,
                title: item.title,
                url: item.url,
                metaJson: metaObj,
                reaction,
              })}
            </div>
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
        </article>`;
    };

    const renderOssCard = (repo) => {
      const safeId = String(repo.repo || '').replace(/[^a-zA-Z0-9-]/g, '-');
      const rec = loggedIn ? window.FolioSync.getCachedReaction('oss', repo.repo) : null;
      const reaction = rec ? rec.reaction : '';
      const metaObj = {
        lang: repo.lang,
        stars: repo.stars,
        desc: repo.desc,
        category: repo.category || '',
        tasteAngle: repo.tasteAngle || '',
        editionDate: edition.date,
      };
      if (reaction === 'not_interested') {
        return `
          <article class="oss-item item-dismissed" id="oss-${esc(safeId)}" data-oss-cat="${esc(repo.category || 'other')}">
            <span class="dismissed-text">已折叠 · ${esc(repo.repo)}（已记入品味避雷）</span>
            <button type="button" class="chip-btn chip-compact react-undo-btn" data-undo-type="oss" data-undo-id="${esc(repo.repo)}">撤销</button>
          </article>`;
      }
      return `
        <article class="oss-item" id="oss-${esc(safeId)}" data-oss-cat="${esc(repo.category || 'other')}">
          <div class="oss-top">
            <div style="display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap;">
              <a href="${esc(sanitizeUrl(repo.url))}" target="_blank" rel="noopener noreferrer" class="oss-repo">${esc(repo.repo)}</a>
              ${repo.isNew ? '<span class="new-badge">新</span>' : ''}
              ${repo.tasteAngle ? `<span class="taste-angle-tag">${esc(repo.tasteAngle)}</span>` : ''}
            </div>
            <div class="action-group compact">
              ${renderBinaryReactionButtons({
                targetType: 'oss',
                targetId: repo.repo,
                title: repo.repo,
                url: repo.url,
                metaJson: metaObj,
                reaction,
              })}
            </div>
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
    };

    const renderDualDiveSection = () => {
      const pendingPapers = reactionsList.filter(
        (r) => r.targetType === 'paper' && r.reaction === 'interested' && r.queueStatus === 'pending'
      );
      const pendingOss = reactionsList.filter(
        (r) => r.targetType === 'oss' && r.reaction === 'interested' && r.queueStatus === 'pending'
      );

      let paperHtml = '';
      if (todayPapers.length > 0) {
        const primary = todayPapers[0];
        const extras = todayPapers.slice(1);
        paperHtml = `
          <div class="dive-card-body" id="dive-paper-${esc(primary.slug)}" data-item-card>
            <div class="frontier-meta" style="margin-bottom:8px;">
              <span class="domain-tag">${esc(primary.domain || 'Paper')}</span>
              <span class="tag-mini">质量 ${esc(primary.qualityScore || '-')}/10</span>
              ${primary.readMinutes ? `<span class="edition-row-sub">约 ${esc(primary.readMinutes)} 分钟</span>` : ''}
            </div>
            <h3 class="dive-card-title"><a href="${esc(paperHref(primary.slug))}">${esc(primary.title)}</a></h3>
            ${primary.titleEn ? `<p class="dive-card-en">${esc(primary.titleEn)}</p>` : ''}
            <p class="dive-card-summary">${esc(primary.pass1?.tldr || primary.pass1?.coreMethod || primary.pass1?.researchQuestion || '')}</p>
            ${primary.pass1?.verdict ? `<p class="dive-card-verdict"><strong>判断：</strong>${esc(primary.pass1.verdict)}</p>` : ''}
            <div class="dive-card-actions">
              <a href="${esc(paperHref(primary.slug))}" class="inline-ext">
                <span>阅读全文</span>${icon('arrow-right', 13)}
              </a>
              ${renderActionButtons({
                itemKey: `paper:${primary.slug}`,
                saveKind: 'paper',
                title: primary.title,
                url: paperHref(primary.slug),
                meta: `论文精读 · ${primary.domain || ''} · ${primary.date}`,
                targetCardId: `dive-paper-${primary.slug}`,
                compact: true,
              })}
            </div>
            ${
              extras.length
                ? `<div class="dive-extra-list">
                    <span class="taste-sub-label">本期另附（+${extras.length}）</span>
                    ${extras
                      .map(
                        (ex) => `
                      <div class="dive-extra-item">
                        <a href="${esc(paperHref(ex.slug))}">${esc(ex.title)}</a>
                        <span class="edition-row-sub">${esc(ex.domain || '')}</span>
                      </div>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
            ${
              pendingPapers.length
                ? `<div class="dive-pending-note">待读队列中另有 ${pendingPapers.length} 篇筹备中。</div>`
                : ''
            }
          </div>`;
      } else if (pendingPapers.length > 0) {
        paperHtml = `
          <div class="dive-waiting">
            <div class="dive-empty-title">${pendingPapers.length} 篇论文整理中</div>
            <ul class="dive-pending-list">
              ${pendingPapers.slice(0, 4).map((r) => `<li>${esc(r.title)}</li>`).join('')}
              ${pendingPapers.length > 4 ? `<li class="edition-row-sub">其余 ${pendingPapers.length - 4} 篇排队中…</li>` : ''}
            </ul>
            <p class="dive-pending-note">完成后将直接呈现在这里。</p>
          </div>`;
      } else {
        paperHtml = `
          <div class="dive-empty">
            <div class="dive-empty-title">暂无待读论文简报</div>
            <p>在上方「前沿雷达」标记感兴趣，稍后可在此查看完整技术简报。</p>
            <a href="${withBase('/paper/')}" class="inline-ext" style="margin-top:8px;">浏览往期精读 →</a>
          </div>`;
      }

      let ossHtml = '';
      if (todayOssDives.length > 0) {
        const primary = todayOssDives[0];
        const extras = todayOssDives.slice(1);
        ossHtml = `
          <div class="dive-card-body" id="dive-oss-${esc(primary.slug)}" data-item-card>
            <div class="frontier-meta" style="margin-bottom:8px;">
              <span class="domain-tag">${esc(primary.lang || 'OSS')}</span>
              ${primary.stars ? `<span class="tag-mini">★ ${esc(primary.stars)}</span>` : ''}
            </div>
            <h3 class="dive-card-title dive-repo-title"><a href="${esc(ossHref(primary.slug))}">${esc(primary.repo)}</a></h3>
            <p class="dive-card-summary">${esc(primary.problemAndFeatures?.oneLiner || '')}</p>
            ${primary.architecture?.overview ? `<p class="dive-card-verdict"><strong>架构：</strong>${esc(String(primary.architecture.overview).slice(0, 110))}${String(primary.architecture.overview).length > 110 ? '…' : ''}</p>` : ''}
            <div class="dive-card-actions">
              <a href="${esc(ossHref(primary.slug))}" class="inline-ext">
                <span>查看架构拆解</span>${icon('arrow-right', 13)}
              </a>
              ${renderActionButtons({
                itemKey: `oss_dive:${primary.slug}`,
                saveKind: 'oss_dive',
                title: primary.repo,
                url: ossHref(primary.slug),
                meta: `开源深拆 · ${primary.lang || ''} · ${primary.date}`,
                targetCardId: `dive-oss-${primary.slug}`,
                compact: true,
              })}
            </div>
            ${
              extras.length
                ? `<div class="dive-extra-list">
                    <span class="taste-sub-label">本期另附（+${extras.length}）</span>
                    ${extras
                      .map(
                        (ex) => `
                      <div class="dive-extra-item">
                        <a href="${esc(ossHref(ex.slug))}" class="oss-repo">${esc(ex.repo)}</a>
                        <span class="edition-row-sub">${esc(ex.lang || '')}</span>
                      </div>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
            ${
              pendingOss.length
                ? `<div class="dive-pending-note">待读队列中另有 ${pendingOss.length} 个项目筹备中。</div>`
                : ''
            }
          </div>`;
      } else if (pendingOss.length > 0) {
        ossHtml = `
          <div class="dive-waiting">
            <div class="dive-empty-title">${pendingOss.length} 个项目整理中</div>
            <ul class="dive-pending-list">
              ${pendingOss.slice(0, 4).map((r) => `<li class="oss-repo">${esc(r.title)}</li>`).join('')}
              ${pendingOss.length > 4 ? `<li class="edition-row-sub">其余 ${pendingOss.length - 4} 个排队中…</li>` : ''}
            </ul>
            <p class="dive-pending-note">完成后将直接呈现在这里。</p>
          </div>`;
      } else {
        ossHtml = `
          <div class="dive-empty">
            <div class="dive-empty-title">暂无待读开源简报</div>
            <p>在上方「开源雷达」标记感兴趣，稍后可在此查看架构拆解。</p>
            <a href="${withBase('/oss/')}" class="inline-ext" style="margin-top:8px;">浏览往期深拆 →</a>
          </div>`;
      }

      return `
        <div class="dual-dive-col-left">
          <div class="dive-col-kicker">PAPER BRIEF · 论文精读</div>
          ${paperHtml}
        </div>
        <div class="dual-dive-col-right">
          <div class="dive-col-kicker">OSS ARCHITECTURE · 开源深拆</div>
          ${ossHtml}
        </div>`;
    };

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

      <section class="feature-section" aria-label="今日主菜">
        ${leadHtml}
        ${candidatePoolHtml}
      </section>

      <section class="radar-section" aria-label="前沿与开源雷达">
        <div class="radar-grid">
          <div class="radar-col-left">
            <div class="section-bar">
              <h2 class="section-heading"><span>前沿雷达</span><span class="sub">音频为主 · 媒体为辅 · 质量优先</span></h2>
              <span class="kicker tech">${frontier.length} 条 · 标「感兴趣」入精读队</span>
            </div>
            <div class="frontier-list" id="home-frontier-list">
              ${frontier.map(renderFrontierCard).join('')}
            </div>
          </div>

          <div class="radar-col-right">
            <div class="section-bar">
              <h2 class="section-heading"><span>开源雷达</span><span class="sub">跨近 7–14 天品味精选</span></h2>
              <span class="kicker muted">${oss.length} 个项目</span>
            </div>
            ${
              hasOssCats
                ? `<div class="oss-filter-bar" id="home-oss-filters">
                    ${activeOssCats
                      .map(
                        (cat) =>
                          `<button type="button" class="chip-btn chip-compact oss-filter-btn${cat === 'all' ? ' is-like' : ''}" data-oss-filter="${esc(cat)}">${esc(OSS_CAT_LABELS[cat] || cat)}</button>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
            <div class="oss-scroll-box" id="home-oss-scroll">
              <div class="oss-list" id="home-oss-list">
                ${oss.map(renderOssCard).join('')}
              </div>
            </div>
            <div class="oss-scroll-hint" id="home-oss-scroll-hint">↕ 向下滑动查看更多项目</div>
          </div>
        </div>
      </section>

      <section class="dual-dive-section" aria-label="深度简报">
        <div class="section-bar">
          <h2 class="section-heading"><span>深度简报</span><span class="sub">论文精读与开源架构拆解</span></h2>
          <a href="${withBase('/saved/#queues')}" class="section-more"><span>管理队列</span>${icon('arrow-right', 13)}</a>
        </div>
        <div class="dual-dive-grid" id="home-dual-dive-grid">
          ${renderDualDiveSection()}
        </div>
      </section>

      <section class="feedback-strip" aria-label="阅读反馈">
        <div class="feedback-strip-head">
          <div>
            <span class="feedback-title">阅读反馈</span>
            <span class="feedback-sub">记录内容偏好或阅读体验建议</span>
          </div>
          <a href="${withBase('/saved/#taste')}" class="inline-ext">偏好画像 →</a>
        </div>
        <form class="feedback-form" id="home-feedback-form">
          <div class="feedback-cats" id="home-feedback-cats">
            <button type="button" class="chip-btn chip-compact is-like" data-fb-cat="主菜">主菜</button>
            <button type="button" class="chip-btn chip-compact" data-fb-cat="论文">论文</button>
            <button type="button" class="chip-btn chip-compact" data-fb-cat="开源">开源</button>
            <button type="button" class="chip-btn chip-compact" data-fb-cat="网站流程">网站流程</button>
          </div>
          <input type="text" id="home-feedback-input" class="search-input" placeholder="例如：最近想多看端侧低延迟音频推理 / 寓言别太沉重..." />
          <button type="submit" class="cta-primary feedback-submit-btn">提交</button>
        </form>
        <div class="edition-row-sub" id="home-feedback-status" style="margin-top:6px;"></div>
      </section>`;

    const outerHeightWithMargin = (el) => {
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      const cs = window.getComputedStyle(el);
      return rect.height + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
    };

    const syncRadarHeights = () => {
      const leftCol = root.querySelector('.radar-col-left');
      const rightCol = root.querySelector('.radar-col-right');
      const frontierList = document.getElementById('home-frontier-list');
      const ossScroll = document.getElementById('home-oss-scroll');
      const hint = document.getElementById('home-oss-scroll-hint');
      if (!leftCol || !rightCol || !frontierList || !ossScroll || !hint) return;

      if (window.innerWidth <= 960) {
        ossScroll.style.maxHeight = 'none';
        ossScroll.classList.remove('is-scrollable');
        hint.classList.remove('is-visible');
        return;
      }

      // Measure natural unstretched heights directly from frontier list content
      ossScroll.style.maxHeight = 'none';
      ossScroll.classList.remove('is-scrollable');
      hint.classList.remove('is-visible');

      const leftBar = leftCol.querySelector('.section-bar');
      const rightBar = rightCol.querySelector('.section-bar');
      const filterBar = document.getElementById('home-oss-filters');
      const leftContentH = outerHeightWithMargin(leftBar) + frontierList.getBoundingClientRect().height;
      const rightHeaderH = outerHeightWithMargin(rightBar) + outerHeightWithMargin(filterBar);
      const avail = Math.max(260, Math.floor(leftContentH - rightHeaderH));
      const naturalOssH = ossScroll.scrollHeight;

      if (naturalOssH > avail + 8) {
        hint.classList.add('is-visible');
        const hintH = outerHeightWithMargin(hint) || 30;
        const clamped = Math.max(240, avail - Math.ceil(hintH));
        ossScroll.style.maxHeight = `${clamped}px`;
        ossScroll.classList.add('is-scrollable');
      }
    };

    const refreshDualDivesAndHeights = () => {
      const diveGrid = document.getElementById('home-dual-dive-grid');
      if (diveGrid) diveGrid.innerHTML = renderDualDiveSection();
      if (window.FolioState) window.FolioState.sync();
      requestAnimationFrame(syncRadarHeights);
    };

    // Observe frontier list height changes (never stretched grid wrapper), window resize & webfont load
    const frontierListEl = document.getElementById('home-frontier-list');
    if (window.ResizeObserver && frontierListEl) {
      activeRadarResizeObserver = new ResizeObserver(() => requestAnimationFrame(syncRadarHeights));
      activeRadarResizeObserver.observe(frontierListEl);
    }
    activeRadarResizeHandler = () => requestAnimationFrame(syncRadarHeights);
    window.addEventListener('resize', activeRadarResizeHandler);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => requestAnimationFrame(syncRadarHeights));
    }
    requestAnimationFrame(syncRadarHeights);

    // Bind Candidate Pool clicks
    const candGrid = document.getElementById('home-cand-grid');
    if (candGrid) {
      candGrid.addEventListener('click', async (e) => {
        const btn = e.target.closest('.cand-item');
        if (!btn || btn.disabled) return;
        if (!window.FolioSync.isLoggedIn()) {
          window.FolioSync.openModal();
          return;
        }
        const status = document.getElementById('home-cand-status');
        btn.disabled = true;
        try {
          await window.FolioSync.enqueueParableCandidate({
            concept: btn.getAttribute('data-cand-concept'),
            conceptCn: btn.getAttribute('data-cand-cn'),
            domain: btn.getAttribute('data-cand-domain'),
            selectedFromDate: edition.date,
          });
          btn.classList.add('is-picked');
          const tag = btn.querySelector('.tag-mini');
          if (tag) tag.textContent = '已加入';
          incubatingCount++;
          const meter = document.getElementById('home-pool-meter');
          if (meter) meter.textContent = `筹备中 ${incubatingCount} · 已就绪 ${readyCount}`;
          if (status) status.textContent = '已加入概念队列。';
        } catch (err) {
          btn.disabled = false;
          if (status) status.textContent = `加入失败：${err.message}`;
        }
      });
    }

    const candForm = document.getElementById('home-cand-manual-form');
    if (candForm) {
      candForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!window.FolioSync.isLoggedIn()) {
          window.FolioSync.openModal();
          return;
        }
        const input = document.getElementById('home-cand-input');
        const status = document.getElementById('home-cand-status');
        const raw = (input.value || '').trim();
        if (!raw) return;
        const parts = raw.split(/[/／|｜]/).map((s) => s.trim()).filter(Boolean);
        const concept = parts.length >= 2 && /[a-z]/i.test(parts[1]) ? parts[1] : parts[0];
        const conceptCn = parts.length >= 2 ? (concept === parts[1] ? parts[0] : parts[1]) : '';
        try {
          await window.FolioSync.enqueueParableCandidate({
            concept,
            conceptCn,
            selectedFromDate: edition.date,
          });
          input.value = '';
          incubatingCount++;
          const meter = document.getElementById('home-pool-meter');
          if (meter) meter.textContent = `筹备中 ${incubatingCount} · 已就绪 ${readyCount}`;
          if (status) status.textContent = `已将「${raw}」加入概念队列。`;
        } catch (err) {
          if (status) status.textContent = `添加失败：${err.message}`;
        }
      });
    }

    // Bind OSS category filters
    const ossFilters = document.getElementById('home-oss-filters');
    if (ossFilters) {
      ossFilters.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-oss-filter]');
        if (!btn) return;
        const cat = btn.getAttribute('data-oss-filter');
        ossFilters.querySelectorAll('.oss-filter-btn').forEach((b) => b.classList.toggle('is-like', b === btn));
        root.querySelectorAll('#home-oss-list .oss-item').forEach((card) => {
          card.style.display = cat === 'all' || card.getAttribute('data-oss-cat') === cat ? '' : 'none';
        });
        requestAnimationFrame(syncRadarHeights);
      });
    }

    // Bind binary reactions & Undo (delegated on fresh radar-section to avoid stacking)
    const radarSection = root.querySelector('.radar-section');
    if (radarSection) radarSection.addEventListener('click', async (e) => {
      const reactBtn = e.target.closest('.react-btn');
      if (reactBtn) {
        if (!window.FolioSync.isLoggedIn()) {
          window.FolioSync.openModal();
          return;
        }
        const targetType = reactBtn.getAttribute('data-react-type');
        const targetId = reactBtn.getAttribute('data-react-id');
        const action = reactBtn.getAttribute('data-react-action');
        const title = reactBtn.getAttribute('data-react-title');
        const url = reactBtn.getAttribute('data-react-url');
        let metaJson = null;
        try {
          metaJson = JSON.parse(reactBtn.getAttribute('data-react-meta') || 'null');
        } catch {}
        const current = window.FolioSync.getCachedReaction(targetType, targetId);
        reactBtn.disabled = true;
        try {
          if (current && current.reaction === action) {
            await window.FolioSync.removeSignalReaction(targetType, targetId);
          } else {
            await window.FolioSync.setSignalReaction({ targetType, targetId, title, url, metaJson, reaction: action });
          }
          reactionsList = await window.FolioSync.listSignalReactions().catch(() => reactionsList);
          const fList = document.getElementById('home-frontier-list');
          const oList = document.getElementById('home-oss-list');
          if (targetType === 'paper' && fList) {
            fList.innerHTML = frontier.map(renderFrontierCard).join('');
          } else if (targetType === 'oss' && oList) {
            oList.innerHTML = oss.map(renderOssCard).join('');
          }
          refreshDualDivesAndHeights();
        } catch (err) {
          reactBtn.disabled = false;
          alert(`操作失败：${err.message}`);
        }
        return;
      }

      const undoBtn = e.target.closest('.react-undo-btn');
      if (undoBtn) {
        if (!window.FolioSync.isLoggedIn()) {
          window.FolioSync.openModal();
          return;
        }
        const targetType = undoBtn.getAttribute('data-undo-type');
        const targetId = undoBtn.getAttribute('data-undo-id');
        undoBtn.disabled = true;
        try {
          await window.FolioSync.removeSignalReaction(targetType, targetId);
          reactionsList = await window.FolioSync.listSignalReactions().catch(() => reactionsList);
          const fList = document.getElementById('home-frontier-list');
          const oList = document.getElementById('home-oss-list');
          if (targetType === 'paper' && fList) fList.innerHTML = frontier.map(renderFrontierCard).join('');
          if (targetType === 'oss' && oList) oList.innerHTML = oss.map(renderOssCard).join('');
          refreshDualDivesAndHeights();
        } catch (err) {
          undoBtn.disabled = false;
          alert(`撤销失败：${err.message}`);
        }
      }
    });

    // Bind bottom fine-grained feedback strip
    let activeFbCat = '主菜';
    const fbCats = document.getElementById('home-feedback-cats');
    if (fbCats) {
      fbCats.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-fb-cat]');
        if (!btn) return;
        activeFbCat = btn.getAttribute('data-fb-cat');
        fbCats.querySelectorAll('[data-fb-cat]').forEach((b) => b.classList.toggle('is-like', b === btn));
      });
    }
    const fbForm = document.getElementById('home-feedback-form');
    if (fbForm) {
      fbForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!window.FolioSync.isLoggedIn()) {
          window.FolioSync.openModal();
          return;
        }
        const input = document.getElementById('home-feedback-input');
        const status = document.getElementById('home-feedback-status');
        const text = (input.value || '').trim();
        if (!text) return;
        status.textContent = '提交中...';
        try {
          await window.FolioSync.submitDailyFeedback({
            category: activeFbCat,
            text,
            targetRef: `edition:${edition.date}`,
            date: edition.date,
          });
          input.value = '';
          status.textContent = `已记录到「${activeFbCat}」。`;
        } catch (err) {
          status.textContent = `提交失败：${err.message}`;
        }
      });
    }

    if (syncHomeParablePanel) {
      activeEditionStateHandler = () => syncHomeParablePanel();
      window.addEventListener('folio:state-change', activeEditionStateHandler);
      syncHomeParablePanel();
    }

    if (window.FolioState) window.FolioState.sync();
  }

  /* ── Page 2: Article / Parable Reader ── */
  async function renderReadPage(root) {
    if (activeReadStateHandler) {
      window.removeEventListener('folio:state-change', activeReadStateHandler);
      activeReadStateHandler = null;
    }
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

    const initialArticleRead = Boolean(window.FolioState && window.FolioState.load().read[`article:${article.slug}`]);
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
      ${isParable && article.parableMeta ? renderParableReveal(article.parableMeta, initialArticleRead) : ''}
      ${
        article.originalUrl
          ? `<div class="source-callout"><strong>原始出处：</strong><a href="${esc(sanitizeUrl(article.originalUrl))}" target="_blank" rel="noopener noreferrer" class="inline-ext">${esc(article.originalUrl)}</a></div>`
          : ''
      }`;

    if (isParable && article.parableMeta) {
      const articleKey = `article:${article.slug}`;
      activeReadStateHandler = () => {
        const box = root.querySelector('.parable-reveal');
        if (!box) return;
        const read = Boolean(window.FolioState && window.FolioState.load().read[articleKey]);
        box.classList.toggle('is-open', read);
        const btn = box.querySelector('[data-reveal-toggle]');
        if (btn) btn.setAttribute('aria-expanded', read ? 'true' : 'false');
      };
      window.addEventListener('folio:state-change', activeReadStateHandler);
    }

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
        <a href="${withBase('/research/')}" class="inline-ext" style="margin-left:10px;">历史研报与学习站归档 →</a>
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

  function bindQuickFeedback(container) {
    if (!container) return;
    const row = container.querySelector('[data-quick-fb-ref]');
    if (!row) return;
    row.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-quick-fb-text]');
      if (!btn) return;
      if (!window.FolioSync.isLoggedIn()) {
        window.FolioSync.openModal();
        return;
      }
      const status = row.querySelector('[data-quick-fb-status]');
      const ref = row.getAttribute('data-quick-fb-ref') || '';
      const text = btn.getAttribute('data-quick-fb-text') || '';
      row.querySelectorAll('[data-quick-fb-text]').forEach((b) => b.classList.toggle('is-like', b === btn));
      if (status) status.textContent = '记录中...';
      try {
        await window.FolioSync.submitDailyFeedback({ category: '深读', text, targetRef: ref });
        if (status) status.textContent = '已记录反馈。';
      } catch (err) {
        if (status) status.textContent = `提交失败：${err.message}`;
      }
    });
  }

  function renderKpiStrip(stats) {
    if (!Array.isArray(stats) || !stats.length) return '';
    return `
      <div class="dive-kpi-strip">
        ${stats
          .slice(0, 4)
          .map(
            (s) => `
          <div class="dive-kpi-card">
            <div class="dive-kpi-val">${esc(s.value || '')}</div>
            <div class="dive-kpi-lbl">${esc(s.label || '')}</div>
            ${s.note ? `<div class="dive-kpi-note">${esc(s.note)}</div>` : ''}
          </div>`
          )
          .join('')}
      </div>`;
  }

  function renderMetricCell(val) {
    const str = String(val || '');
    const m = str.match(/(\d+(?:\.\d+)?)\s*%/);
    if (!m) return `<span class="metric-val-text" style="margin-bottom:0;">${esc(str)}</span>`;
    const pct = Math.max(0, Math.min(100, parseFloat(m[1])));
    return `
      <div class="metric-cell">
        <span class="metric-val-text">${esc(str)}</span>
        <div class="metric-bar-track"><span class="metric-bar-fill" style="width:${pct}%"></span></div>
      </div>`;
  }

  function renderEditorialDiagram(diagram, fallbackTitle, fallbackNodes) {
    let data = diagram && Array.isArray(diagram.lanes) && diagram.lanes.length ? diagram : null;
    if (!data && Array.isArray(fallbackNodes) && fallbackNodes.length) {
      data = {
        title: fallbackTitle || '流程与结构框图',
        caption: '',
        lanes: [
          {
            label: '核心链路',
            accent: 'tech',
            nodes: fallbackNodes.slice(0, 6).map((item, i) =>
              typeof item === 'string'
                ? { title: `步骤 0${i + 1}`, sub: item.slice(0, 42), metric: '' }
                : { title: item.name || item.title || '', sub: item.path || item.sub || '', metric: '' }
            ),
          },
        ],
      };
    }
    if (!data) return '';

    const arrowRightSvg = `<svg class="dive-arrow-h" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 8h11M9.5 4.5 13 8l-3.5 3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const arrowDownSvg = `<svg class="dive-arrow-v" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2v11M4.5 9.5 8 13l3.5-3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

    return `
      <div class="dive-diagram-card">
        <div class="dive-diagram-head">
          <span class="dive-diagram-title">${esc(data.title || fallbackTitle || '系统框图')}</span>
          ${data.caption ? `<span class="dive-diagram-cap">${esc(data.caption)}</span>` : ''}
        </div>
        <div class="dive-diagram-scroll">
          <div class="dive-diagram-lanes">
            ${data.lanes
              .map((lane) => {
                const accent = ['primary', 'tech', 'accent', 'ok'].includes(lane.accent) ? lane.accent : 'primary';
                const nodes = Array.isArray(lane.nodes) ? lane.nodes : [];
                return `
                  <div class="dive-lane">
                    <div class="dive-lane-badge accent-${accent}">${esc(lane.label || '')}</div>
                    <div class="dive-lane-flow">
                      ${nodes
                        .map(
                          (n, idx) => `
                        ${idx > 0 ? `<div class="dive-arrow">${arrowRightSvg}${arrowDownSvg}</div>` : ''}
                        <div class="dive-node accent-${accent}">
                          <div>
                            <div class="dive-node-title">${esc(n.title || '')}</div>
                            ${n.sub ? `<div class="dive-node-sub">${esc(n.sub)}</div>` : ''}
                          </div>
                          ${n.metric ? `<span class="dive-node-metric">${esc(n.metric)}</span>` : ''}
                        </div>`
                        )
                        .join('')}
                    </div>
                  </div>`;
              })
              .join('')}
          </div>
        </div>
      </div>`;
  }

  function renderDiveToc(sections) {
    return `
      <nav class="dive-toc" aria-label="本页目录">
        <div class="dive-toc-title">目录</div>
        <ul>${sections.map((s) => `<li><a href="#${esc(s.id)}">${esc(s.label)}</a></li>`).join('')}</ul>
      </nav>`;
  }

  function renderDiveTocInline(sections) {
    return `
      <nav class="dive-toc-inline" aria-label="快捷跳转">
        ${sections.map((s) => `<a href="#${esc(s.id)}">${esc(s.label)}</a>`).join('')}
      </nav>`;
  }

  /* ── Page 7: Paper Technical Brief Archive & Reader ── */
  async function renderPaperPage(root) {
    const params = new URLSearchParams(location.search);
    const slug = params.get('slug') || '';

    if (!slug) {
      showLoading(root, '正在加载论文精读...');
      let items = [];
      try {
        const res = await window.FolioSync.pbFetch('/api/collections/paper_deep_reads/records?sort=-date&perPage=100', { auth: false });
        items = res.items || [];
      } catch (err) {
        root.innerHTML = `<div class="empty-state" style="margin:48px 0;">暂未获取到论文精读记录（${esc(err.message)}）。</div>`;
        return;
      }

      const domains = ['全部', ...new Set(items.map((it) => it.domain).filter(Boolean))];
      root.innerHTML = `
        <div class="page-hero">
          <div class="kicker tech">PAPER BRIEFS</div>
          <h1 class="page-title">论文精读</h1>
          <p class="page-lead">精选论文的结构化技术简报与图表解读（共 ${items.length} 篇）。</p>
        </div>
        ${
          !items.length
            ? `<div class="dive-empty" style="margin:24px 0;"><div class="dive-empty-title">暂无归档简报</div><p>在「今日刊」前沿雷达标记感兴趣的论文，完成后将在此归档。</p><a href="${withBase('/')}" class="inline-ext" style="margin-top:10px;">返回今日刊 →</a></div>`
            : `
              <div class="filter-pills" id="paper-domain-filters" style="margin-bottom:22px;">
                ${domains.map((d, i) => `<button type="button" class="filter-pill${i === 0 ? ' active' : ''}" data-domain="${esc(d)}">${esc(d)}</button>`).join('')}
              </div>
              <div class="dive-index-grid" id="paper-index-grid">
                ${items
                  .map(
                    (p) => `
                  <article class="dive-index-card" data-domain="${esc(p.domain || '')}">
                    <div class="frontier-meta" style="margin-bottom:8px;">
                      <span class="domain-tag">${esc(p.domain || 'Paper')}</span>
                      <span class="tag-mini">质量 ${esc(p.qualityScore || '-')}/10</span>
                      <span class="edition-row-sub" style="font-family:var(--font-mono);">${esc(p.date)}</span>
                    </div>
                    <h2 class="dive-card-title"><a href="${esc(paperHref(p.slug))}">${esc(p.title)}</a></h2>
                    ${p.titleEn ? `<p class="dive-card-en">${esc(p.titleEn)}</p>` : ''}
                    <p class="dive-card-summary">${esc(p.pass1?.tldr || p.pass1?.coreMethod || p.pass1?.researchQuestion || '')}</p>
                    <div class="dive-index-foot">
                      <span class="edition-row-sub">约 ${esc(p.readMinutes || 8)} 分钟</span>
                      <a href="${esc(paperHref(p.slug))}" class="inline-ext">阅读简报 →</a>
                    </div>
                  </article>`
                  )
                  .join('')}
              </div>`
        }`;

      const df = document.getElementById('paper-domain-filters');
      if (df) {
        df.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-domain]');
          if (!btn) return;
          const dom = btn.getAttribute('data-domain');
          df.querySelectorAll('.filter-pill').forEach((b) => b.classList.toggle('active', b === btn));
          root.querySelectorAll('#paper-index-grid .dive-index-card').forEach((card) => {
            card.style.display = dom === '全部' || card.getAttribute('data-domain') === dom ? '' : 'none';
          });
        });
      }
      return;
    }

    showLoading(root, '正在加载论文简报...');
    const safeFilter = encodeURIComponent(`slug="${slug.replace(/"/g, '\\"')}"`);
    const res = await window.FolioSync.pbFetch(`/api/collections/paper_deep_reads/records?filter=${safeFilter}&perPage=1`, { auth: false });
    const p = res.items && res.items[0];
    if (!p) {
      root.innerHTML = `<div class="empty-state" style="margin:48px 0;">未找到论文精读「${esc(slug)}」。<br/><a href="${withBase('/paper/')}" class="inline-ext" style="margin-top:10px;">返回精读目录 →</a></div>`;
      return;
    }

    document.title = `${p.title} | 论文精读 · 晨纸`;
    const p1 = p.pass1 || {};
    const p2 = p.pass2 || {};
    const p3 = p.pass3 || {};
    const tocSections = [
      { id: 'sec-summary', label: '01 核心结论与谱系' },
      { id: 'sec-arch', label: '02 系统架构框图' },
      ...(Array.isArray(p2.innovations) && p2.innovations.length ? [{ id: 'sec-innov', label: '03 创新点与批判' }] : []),
      { id: 'sec-exp', label: '04 关键实验对比' },
      { id: 'sec-limits', label: '05 局限与落地' },
    ];

    root.innerHTML = `
      <div class="dive-shell">
        <div class="dive-toolbar">
          <a href="${withBase('/paper/')}" class="pager-link">${icon('arrow-left', 13)}<span>全部论文精读</span></a>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            ${p.paperUrl ? `<a href="${esc(sanitizeUrl(p.paperUrl))}" target="_blank" rel="noopener noreferrer" class="pager-link"><span>查看原文</span>${icon('external', 12)}</a>` : ''}
            ${renderActionButtons({
              itemKey: `paper:${p.slug}`,
              saveKind: 'paper',
              title: p.title,
              url: paperHref(p.slug),
              meta: `论文精读 · ${p.domain || ''} · ${p.date}`,
              compact: true,
            })}
          </div>
        </div>
        <div class="dive-layout">
          ${renderDiveToc(tocSections)}
          <article class="dive-main">
            <header class="dive-header">
              <div class="frontier-meta" style="margin-bottom:8px;">
                <span class="domain-tag">${esc(p.domain || 'Paper')}</span>
                <span class="tag-mini">质量 ${esc(p.qualityScore || '-')}/10</span>
                ${p.arxivId ? `<span class="tag-mini">arXiv:${esc(p.arxivId)}</span>` : ''}
                <span class="edition-row-sub">${formatDateCN(p.date)} · 约 ${esc(p.readMinutes || 8)} 分钟</span>
              </div>
              <h1 class="article-title">${esc(p.title)}</h1>
              ${p.titleEn ? `<p class="article-title-en">${esc(p.titleEn)}</p>` : ''}
            </header>

            ${renderDiveTocInline(tocSections)}
            ${p.sourceMode === 'abstract' ? '<div class="legacy-notice">提示：本篇基于公开摘要与元数据整理，未包含未经核验的实验表格。</div>' : ''}
            ${renderKpiStrip(p1.keyStats)}
            ${p1.tldr || p1.verdict ? `<div class="dive-verdict-banner"><span class="dive-verdict-lbl">核心判断</span>${esc(p1.tldr || p1.verdict)}</div>` : ''}

            <section id="sec-summary" class="dive-section">
              <div class="dive-pass-head">
                <span class="frontier-num">01</span>
                <h2>核心结论与领域谱系</h2>
              </div>
              <div class="dive-grid-2">
                <div class="dive-kv"><span class="dive-kv-lbl">解决什么问题</span><p>${esc(p1.researchQuestion || '')}</p></div>
                <div class="dive-kv"><span class="dive-kv-lbl">核心思路</span><p>${esc(p1.coreMethod || '')}</p></div>
              </div>
              ${
                Array.isArray(p1.conclusions) && p1.conclusions.length
                  ? `<div class="dive-subblock"><h3>要点速览</h3><ul>${p1.conclusions.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>`
                  : ''
              }
              ${
                Array.isArray(p1.lineageTable) && p1.lineageTable.length
                  ? `<div class="dive-subblock">
                      <h3>前置工作与位置对比</h3>
                      <div class="dive-table-wrap">
                        <table class="dive-table">
                          <thead><tr><th>代表工作</th><th>技术路线 / 设定</th><th>与本文关系</th></tr></thead>
                          <tbody>
                            ${p1.lineageTable.map((row) => `<tr><td><strong>${esc(row.work)}</strong></td><td>${esc(row.approach)}</td><td>${esc(row.relation)}</td></tr>`).join('')}
                          </tbody>
                        </table>
                      </div>
                    </div>`
                  : ''
              }
            </section>

            <section id="sec-arch" class="dive-section">
              <div class="dive-pass-head">
                <span class="frontier-num">02</span>
                <h2>系统架构与关键流程</h2>
              </div>
              ${renderEditorialDiagram(p2.diagram, '系统流程框图', p2.pipelineSteps)}
              <div class="dive-grid-2">
                ${
                  Array.isArray(p2.archNotes) && p2.archNotes.length
                    ? `<div class="dive-kv"><span class="dive-kv-lbl">架构要点</span><ul style="padding-left:1.2em;font-size:13.5px;line-height:1.62;color:var(--ink-secondary);display:flex;flex-direction:column;gap:5px;">${p2.archNotes.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>`
                    : ''
                }
                ${
                  Array.isArray(p2.keyMechanisms) && p2.keyMechanisms.length
                    ? `<div class="dive-kv"><span class="dive-kv-lbl">关键机制</span><ul style="padding-left:1.2em;font-size:13.5px;line-height:1.62;color:var(--ink-secondary);display:flex;flex-direction:column;gap:5px;">${p2.keyMechanisms.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>`
                    : ''
                }
              </div>
            </section>

            ${
              Array.isArray(p2.innovations) && p2.innovations.length
                ? `<section id="sec-innov" class="dive-section">
                    <div class="dive-pass-head">
                      <span class="frontier-num">03</span>
                      <h2>核心创新与批判解读</h2>
                    </div>
                    <div class="dive-grid-2">
                      ${p2.innovations
                        .map(
                          (inn) => `
                        <div class="dive-innov-card">
                          <div class="dive-innov-title">${esc(inn.name || '')}</div>
                          <div class="dive-innov-row"><span class="lbl-tag">手法</span>${esc(inn.mechanism || '')}</div>
                          <div class="dive-innov-row critique"><span class="lbl-tag">批判</span>${esc(inn.critique || '')}</div>
                        </div>`
                        )
                        .join('')}
                    </div>
                  </section>`
                : ''
            }

            <section id="sec-exp" class="dive-section">
              <div class="dive-pass-head">
                <span class="frontier-num">04</span>
                <h2>关键实验与基准对比</h2>
              </div>
              ${
                Array.isArray(p2.ablations) && p2.ablations.length
                  ? `<div class="dive-table-wrap">
                      <table class="dive-table">
                        <thead><tr><th>实验设定</th><th>指标</th><th>实测结果</th><th>结论</th></tr></thead>
                        <tbody>
                          ${p2.ablations
                            .map((ab) => `<tr><td><strong>${esc(ab.setting)}</strong></td><td><code>${esc(ab.metric)}</code></td><td>${renderMetricCell(ab.result)}</td><td>${esc(ab.takeaway)}</td></tr>`)
                            .join('')}
                        </tbody>
                      </table>
                    </div>`
                  : '<div class="edition-row-sub">原文未提供可直接对比的量化消融数据。</div>'
              }
            </section>

            <section id="sec-limits" class="dive-section">
              <div class="dive-pass-head">
                <span class="frontier-num">05</span>
                <h2>边界局限与工程启发</h2>
              </div>
              <div class="dive-grid-2">
                ${
                  Array.isArray(p3.limitations) && p3.limitations.length
                    ? `<div class="dive-kv"><span class="dive-kv-lbl">当前局限</span><ul style="padding-left:1.2em;font-size:13.5px;line-height:1.62;color:var(--ink-secondary);display:flex;flex-direction:column;gap:5px;">${p3.limitations.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>`
                    : ''
                }
                ${
                  Array.isArray(p3.failureModes) && p3.failureModes.length
                    ? `<div class="dive-kv"><span class="dive-kv-lbl">易失效场景</span><ul style="padding-left:1.2em;font-size:13.5px;line-height:1.62;color:var(--ink-secondary);display:flex;flex-direction:column;gap:5px;">${p3.failureModes.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>`
                    : ''
                }
                <div class="dive-kv"><span class="dive-kv-lbl">复现成本</span><p>${esc(p3.reproCost || '')}</p></div>
                <div class="dive-kv dive-kv-accent"><span class="dive-kv-lbl">工程启发</span><p>${esc(p3.personalConnection || '')}</p></div>
              </div>
              ${
                Array.isArray(p3.followUpQuestions) && p3.followUpQuestions.length
                  ? `<div class="dive-subblock"><h3>待追问问题</h3><ul>${p3.followUpQuestions.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>`
                  : ''
              }
            </section>

            ${renderQuickFeedbackRow(`paper:${p.slug}`, '这篇简报怎么样')}
          </article>
        </div>
      </div>`;

    bindQuickFeedback(root);
    if (window.FolioState) window.FolioState.sync();
  }

  /* ── Page 8: OSS Architecture Brief Archive & Reader ── */
  async function renderOssPage(root) {
    const params = new URLSearchParams(location.search);
    const slug = params.get('slug') || '';

    if (!slug) {
      showLoading(root, '正在加载开源深拆...');
      let items = [];
      try {
        const res = await window.FolioSync.pbFetch('/api/collections/oss_deep_dives/records?sort=-date&perPage=100', { auth: false });
        items = res.items || [];
      } catch (err) {
        root.innerHTML = `<div class="empty-state" style="margin:48px 0;">暂未获取到开源深拆记录（${esc(err.message)}）。</div>`;
        return;
      }

      const langs = ['全部', ...new Set(items.map((it) => it.lang).filter(Boolean))];
      root.innerHTML = `
        <div class="page-hero">
          <div class="kicker tech">OSS ARCHITECTURE BRIEFS</div>
          <h1 class="page-title">开源深拆</h1>
          <p class="page-lead">开源项目的架构框图、关键实现与选型对比（共 ${items.length} 个）。</p>
        </div>
        ${
          !items.length
            ? `<div class="dive-empty" style="margin:24px 0;"><div class="dive-empty-title">暂无归档简报</div><p>在「今日刊」开源雷达标记感兴趣的项目，完成后将在此归档。</p><a href="${withBase('/')}" class="inline-ext" style="margin-top:10px;">返回今日刊 →</a></div>`
            : `
              <div class="filter-pills" id="oss-lang-filters" style="margin-bottom:22px;">
                ${langs.map((l, i) => `<button type="button" class="filter-pill${i === 0 ? ' active' : ''}" data-lang="${esc(l)}">${esc(l)}</button>`).join('')}
              </div>
              <div class="dive-index-grid" id="oss-index-grid">
                ${items
                  .map(
                    (o) => `
                  <article class="dive-index-card" data-lang="${esc(o.lang || '')}">
                    <div class="frontier-meta" style="margin-bottom:8px;">
                      <span class="domain-tag">${esc(o.lang || 'OSS')}</span>
                      ${o.stars ? `<span class="tag-mini">★ ${esc(o.stars)}</span>` : ''}
                      <span class="edition-row-sub" style="font-family:var(--font-mono);">${esc(o.date)}</span>
                    </div>
                    <h2 class="dive-card-title dive-repo-title"><a href="${esc(ossHref(o.slug))}">${esc(o.repo)}</a></h2>
                    <p class="dive-card-summary">${esc(o.problemAndFeatures?.oneLiner || '')}</p>
                    <div class="dive-index-foot">
                      <span class="edition-row-sub">${esc(o.date)}</span>
                      <a href="${esc(ossHref(o.slug))}" class="inline-ext">查看拆解 →</a>
                    </div>
                  </article>`
                  )
                  .join('')}
              </div>`
        }`;

      const lf = document.getElementById('oss-lang-filters');
      if (lf) {
        lf.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-lang]');
          if (!btn) return;
          const lang = btn.getAttribute('data-lang');
          lf.querySelectorAll('.filter-pill').forEach((b) => b.classList.toggle('active', b === btn));
          root.querySelectorAll('#oss-index-grid .dive-index-card').forEach((card) => {
            card.style.display = lang === '全部' || card.getAttribute('data-lang') === lang ? '' : 'none';
          });
        });
      }
      return;
    }

    showLoading(root, '正在加载架构简报...');
    const safeFilter = encodeURIComponent(`slug="${slug.replace(/"/g, '\\"')}"`);
    const res = await window.FolioSync.pbFetch(`/api/collections/oss_deep_dives/records?filter=${safeFilter}&perPage=1`, { auth: false });
    const o = res.items && res.items[0];
    if (!o) {
      root.innerHTML = `<div class="empty-state" style="margin:48px 0;">未找到开源深拆「${esc(slug)}」。<br/><a href="${withBase('/oss/')}" class="inline-ext" style="margin-top:10px;">返回深拆目录 →</a></div>`;
      return;
    }

    document.title = `${o.repo} | 开源深拆 · 晨纸`;
    const pf = o.problemAndFeatures || {};
    const arch = o.architecture || {};
    const highlights = Array.isArray(o.codeHighlights) ? o.codeHighlights : [];
    const tr = o.tradeoffs || {};
    const analyzed = Array.isArray(o.analyzedFiles) ? o.analyzedFiles : [];
    const tocSections = [
      { id: 'sec-overview', label: '01 定位与能力' },
      { id: 'sec-arch', label: '02 架构框图与模块' },
      { id: 'sec-code', label: '03 关键实现' },
      { id: 'sec-tradeoffs', label: '04 对比与权衡' },
    ];

    root.innerHTML = `
      <div class="dive-shell">
        <div class="dive-toolbar">
          <a href="${withBase('/oss/')}" class="pager-link">${icon('arrow-left', 13)}<span>全部开源深拆</span></a>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            ${o.url ? `<a href="${esc(sanitizeUrl(o.url))}" target="_blank" rel="noopener noreferrer" class="pager-link"><span>打开 GitHub</span>${icon('external', 12)}</a>` : ''}
            ${renderActionButtons({
              itemKey: `oss_dive:${o.slug}`,
              saveKind: 'oss_dive',
              title: o.repo,
              url: ossHref(o.slug),
              meta: `开源深拆 · ${o.lang || ''} · ${o.date}`,
              compact: true,
            })}
          </div>
        </div>
        <div class="dive-layout">
          ${renderDiveToc(tocSections)}
          <article class="dive-main">
            <header class="dive-header">
              <div class="frontier-meta" style="margin-bottom:8px;">
                <span class="domain-tag">${esc(o.lang || 'OSS')}</span>
                ${o.stars ? `<span class="tag-mini">★ ${esc(o.stars)}</span>` : ''}
                <span class="edition-row-sub">${formatDateCN(o.date)}</span>
              </div>
              <h1 class="article-title dive-repo-title">${esc(o.repo)}</h1>
            </header>

            ${renderDiveTocInline(tocSections)}
            ${renderKpiStrip(pf.keyStats)}
            ${pf.oneLiner ? `<div class="dive-verdict-banner"><span class="dive-verdict-lbl">一句话定位</span>${esc(pf.oneLiner)}</div>` : ''}

            <section id="sec-overview" class="dive-section">
              <div class="dive-pass-head">
                <span class="frontier-num">01</span>
                <h2>核心定位与能力</h2>
              </div>
              <div class="dive-grid-2" style="margin-bottom:14px;">
                <div class="dive-kv"><span class="dive-kv-lbl">解决的痛点</span><p>${esc(pf.painPoint || '')}</p></div>
                <div class="dive-kv"><span class="dive-kv-lbl">适用场景</span><p>${esc(pf.targetUsers || '')}</p></div>
              </div>
              ${
                Array.isArray(pf.coreFeatures) && pf.coreFeatures.length
                  ? `<div class="dive-feature-grid">${pf.coreFeatures.map((f) => `<div class="dive-feature-pill">${esc(f)}</div>`).join('')}</div>`
                  : ''
              }
            </section>

            <section id="sec-arch" class="dive-section">
              <div class="dive-pass-head">
                <span class="frontier-num">02</span>
                <h2>架构框图与模块职责</h2>
              </div>
              ${renderEditorialDiagram(arch.diagram, '分层架构框图', arch.modules)}
              <div class="dive-grid-2" style="margin-bottom:16px;">
                ${arch.overview ? `<div class="dive-kv"><span class="dive-kv-lbl">架构总览</span><p>${esc(arch.overview)}</p></div>` : ''}
                ${arch.dataFlow ? `<div class="dive-kv"><span class="dive-kv-lbl">数据与控制流</span><p>${esc(arch.dataFlow)}</p></div>` : ''}
              </div>
              ${
                Array.isArray(arch.modules) && arch.modules.length
                  ? `<div class="dive-table-wrap">
                      <table class="dive-table">
                        <thead><tr><th>模块</th><th>路径</th><th>职责</th></tr></thead>
                        <tbody>
                          ${arch.modules.map((m) => `<tr><td><strong>${esc(m.name)}</strong></td><td><code>${esc(m.path)}</code></td><td>${esc(m.responsibility)}</td></tr>`).join('')}
                        </tbody>
                      </table>
                    </div>`
                  : ''
              }
              ${
                Array.isArray(arch.designDecisions) && arch.designDecisions.length
                  ? `<div class="dive-subblock"><h3>关键设计权衡</h3><ul>${arch.designDecisions.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></div>`
                  : ''
              }
            </section>

            <section id="sec-code" class="dive-section">
              <div class="dive-pass-head">
                <span class="frontier-num">03</span>
                <h2>关键实现剖析</h2>
              </div>
              <div class="code-highlight-list">
                ${highlights
                  .map(
                    (h) => `
                  <div class="code-highlight-item">
                    <div class="code-highlight-head">
                      <code>${esc(h.file)}</code>
                      <span class="code-symbol">${esc(h.symbol)}</span>
                    </div>
                    <p>${esc(h.insight)}</p>
                  </div>`
                  )
                  .join('')}
              </div>
              ${analyzed.length ? `<div class="dive-files-compact"><span>参考文件：</span>${analyzed.map((f) => `<code>${esc(f)}</code>`).join('')}</div>` : ''}
            </section>

            <section id="sec-tradeoffs" class="dive-section">
              <div class="dive-pass-head">
                <span class="frontier-num">04</span>
                <h2>方案对比与权衡</h2>
              </div>
              ${
                Array.isArray(tr.comparisonTable) && tr.comparisonTable.length
                  ? `<div class="dive-table-wrap" style="margin-bottom:14px;">
                      <table class="dive-table">
                        <thead><tr><th>对比方案</th><th>范式 / 定位</th><th>优势</th><th>局限</th></tr></thead>
                        <tbody>
                          ${tr.comparisonTable.map((row) => `<tr><td><strong>${esc(row.alternative)}</strong></td><td>${esc(row.paradigm)}</td><td>${esc(row.pros)}</td><td>${esc(row.cons)}</td></tr>`).join('')}
                        </tbody>
                      </table>
                    </div>`
                  : ''
              }
              <div class="dive-grid-2">
                ${
                  Array.isArray(tr.limitations) && tr.limitations.length
                    ? `<div class="dive-kv"><span class="dive-kv-lbl">当前局限</span><ul style="padding-left:1.2em;font-size:13.5px;line-height:1.62;color:var(--ink-secondary);display:flex;flex-direction:column;gap:5px;">${tr.limitations.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>`
                    : ''
                }
                <div class="dive-kv"><span class="dive-kv-lbl">接入成本</span><p>${esc(tr.adoptionCost || '')}</p></div>
                ${tr.alternativesCompare && !(Array.isArray(tr.comparisonTable) && tr.comparisonTable.length) ? `<div class="dive-kv"><span class="dive-kv-lbl">同类对比</span><p>${esc(tr.alternativesCompare)}</p></div>` : ''}
                <div class="dive-kv dive-kv-accent" style="grid-column:1 / -1;"><span class="dive-kv-lbl">可借鉴启发</span><p>${esc(tr.personalTakeaway || '')}</p></div>
              </div>
            </section>

            ${renderQuickFeedbackRow(`oss:${o.repo}`, '这篇简报怎么样')}
          </article>
        </div>
      </div>`;

    bindQuickFeedback(root);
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
        else if (pageType === 'paper') await renderPaperPage(root);
        else if (pageType === 'oss') await renderOssPage(root);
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
      if (!root) return;
      const pt = root.getAttribute('data-folio-page');
      if (root.querySelector('.shell-error') || pt === 'edition') {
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
