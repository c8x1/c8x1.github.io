import type { APIRoute } from 'astro';
import { getAllResearch, getArticleBySlug, getLatestEdition } from '../../lib/content';

export const GET: APIRoute = () => {
  const edition = getLatestEdition();
  if (!edition) {
    return new Response(JSON.stringify({ edition: null, featuredArticle: null }), {
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
  const featuredArticle =
    edition.featured.kind !== 'sunday-digest'
      ? getArticleBySlug(edition.featured.articleSlug)
      : null;

  const research = getAllResearch();
  const payload = {
    generatedAt: new Date().toISOString(),
    edition,
    featuredArticle: featuredArticle
      ? {
          id: featuredArticle.id,
          type: featuredArticle.type,
          date: featuredArticle.date,
          title: featuredArticle.title,
          titleEn: featuredArticle.titleEn || '',
          subtitle: featuredArticle.subtitle || '',
          author: featuredArticle.author,
          source: featuredArticle.source,
          originalUrl: featuredArticle.originalUrl || '',
          category: featuredArticle.category,
          readMinutes: featuredArticle.readMinutes,
          summary: featuredArticle.summary,
          brief: featuredArticle.brief || null,
          // Parable concept stays nested cleanly so mobile/TTS clients choose when to reveal
          parableReveal: featuredArticle.parableMeta || null,
          paragraphCount: featuredArticle.paragraphs.length,
          path: `/read/${featuredArticle.date.split('-')[0]}/${featuredArticle.date.split('-')[1]}/${featuredArticle.id}/`,
        }
      : null,
    latestResearch: research.slice(0, 3),
  };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
