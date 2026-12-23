import type { APIRoute } from 'astro';
import { getAllEditions, getArticleBySlug } from '../lib/content';

function escXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: APIRoute = ({ site }) => {
  const base = (site?.toString() || 'https://c8x1.github.io').replace(/\/+$/, '');
  const editions = getAllEditions().slice(0, 30);

  const items = editions
    .map((ed) => {
      const art =
        ed.featured.kind !== 'sunday-digest'
          ? getArticleBySlug(ed.featured.articleSlug)
          : null;
      const issueLabel = `No. ${String(ed.issueNumber).padStart(3, '0')}`;
      const title =
        ed.featured.kind === 'sunday-digest'
          ? `${issueLabel} · ${ed.featured.title}`
          : `${issueLabel} · ${art?.title || ed.featured.articleSlug}`;
      const link = `${base}/edition/${ed.date}/`;
      const desc =
        ed.featured.kind === 'sunday-digest'
          ? ed.featured.summary
          : art?.summary || ed.editorNote;
      const creator =
        ed.featured.kind === 'sunday-digest'
          ? 'Daily Folio'
          : art?.author || 'Daily Folio';
      const pubDate = new Date(`${ed.date}T07:30:00+08:00`).toUTCString();

      return [
        '    <item>',
        `      <title>${escXml(title)}</title>`,
        `      <link>${escXml(link)}</link>`,
        `      <guid isPermaLink="true">${escXml(link)}</guid>`,
        `      <description>${escXml(desc)}</description>`,
        `      <dc:creator>${escXml(creator)}</dc:creator>`,
        `      <pubDate>${pubDate}</pubDate>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '  <channel>',
    '    <title>晨纸 · Daily Folio</title>',
    `    <link>${escXml(base)}</link>`,
    `    <atom:link href="${escXml(base)}/feed.xml" rel="self" type="application/rss+xml"/>`,
    '    <description>私人 AI 每日刊 · 5 分钟高信噪比早报、概念寓言、前沿雷达与研报阅览室</description>',
    '    <language>zh-CN</language>',
    `    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>`,
    items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
