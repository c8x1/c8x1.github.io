function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed) || trimmed.startsWith('/')) {
    return trimmed;
  }
  return '#';
}

function renderInline(raw: string): string {
  const codeSpans: string[] = [];
  let text = raw.replace(/`([^`\n]+)`/g, (_, code) => {
    const idx = codeSpans.length;
    codeSpans.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  text = escapeHtml(text);

  // Links: [text](url)
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    const safe = escapeHtml(sanitizeUrl(url.replace(/&amp;/g, '&')));
    const isExt = /^https?:\/\//i.test(safe);
    return `<a href="${safe}"${isExt ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  });

  // Bold: **text** or __text__
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/__([^_]+)__/g, '<strong>$1</strong>');

  // Italic: *text* (avoid matching mid-word asterisks)
  text = text.replace(/(^|[\s(「『“])\*([^*\n]+)\*(?=$|[\s).,，。；：！？」』”])/g, '$1<em>$2</em>');

  // Restore inline code
  text = text.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeSpans[Number(idx)] ?? '');

  return text;
}

/**
 * Safely renders a single paragraph block (supports headings, blockquotes,
 * unordered/ordered lists, horizontal rules, and inline bold/italic/code/links).
 */
export function renderMarkdownBlock(raw: string | undefined): string {
  if (!raw || !raw.trim()) return '';
  const trimmed = raw.trim();

  if (/^---+$/.test(trimmed)) {
    return '<hr class="ornament-rule" />';
  }

  const lines = trimmed.split('\n');

  // Single-line heading
  if (lines.length === 1) {
    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const level = Math.min(4, Math.max(2, hMatch[1].length));
      return `<h${level}>${renderInline(hMatch[2])}</h${level}>`;
    }
  }

  // Blockquote
  if (lines.every((l) => /^\s*>\s?/.test(l) || l.trim() === '')) {
    const inner = lines
      .map((l) => l.replace(/^\s*>\s?/, ''))
      .filter((l) => l.trim().length > 0)
      .map((l) => `<p>${renderInline(l)}</p>`)
      .join('');
    return `<blockquote>${inner}</blockquote>`;
  }

  // Unordered list
  const nonEmpty = lines.filter((l) => l.trim().length > 0);
  if (nonEmpty.length > 0 && nonEmpty.every((l) => /^\s*[-*•]\s+/.test(l))) {
    const items = nonEmpty
      .map((l) => `<li>${renderInline(l.replace(/^\s*[-*•]\s+/, ''))}</li>`)
      .join('');
    return `<ul>${items}</ul>`;
  }

  // Ordered list
  if (nonEmpty.length > 0 && nonEmpty.every((l) => /^\s*\d+[.)]\s+/.test(l))) {
    const items = nonEmpty
      .map((l) => `<li>${renderInline(l.replace(/^\s*\d+[.)]\s+/, ''))}</li>`)
      .join('');
    return `<ol>${items}</ol>`;
  }

  // Default paragraph with soft line breaks
  return `<p>${lines.map((l) => renderInline(l)).join('<br />')}</p>`;
}
