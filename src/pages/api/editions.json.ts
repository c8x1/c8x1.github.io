import type { APIRoute } from 'astro';
import { getAllEditions, getArticleBySlug } from '../../lib/content';

export const GET: APIRoute = () => {
  const editions = getAllEditions().map((ed) => {
    const featuredTitle =
      ed.featured.kind === 'sunday-digest'
        ? ed.featured.title
        : getArticleBySlug(ed.featured.articleSlug)?.title || ed.featured.articleSlug;
    return {
      date: ed.date,
      issueNumber: ed.issueNumber,
      weekday: ed.weekday,
      cadenceType: ed.cadenceType,
      estimatedMinutes: ed.estimatedMinutes,
      editorNote: ed.editorNote,
      featuredTitle,
      frontierCount: ed.frontierRadar.length,
      ossCount: ed.ossRadar.length,
      path: `/edition/${ed.date}/`,
      apiPath: `/api/editions/${ed.date}.json`,
    };
  });

  return new Response(JSON.stringify({ total: editions.length, editions }, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
