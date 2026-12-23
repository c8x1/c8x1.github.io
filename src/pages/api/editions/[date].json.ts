import type { APIRoute, GetStaticPaths } from 'astro';
import { getAllEditions, getArticleBySlug, type Edition } from '../../../lib/content';

export const getStaticPaths: GetStaticPaths = () => {
  return getAllEditions().map((edition) => ({
    params: { date: edition.date },
    props: { edition },
  }));
};

export const GET: APIRoute = ({ props }) => {
  const edition = (props as { edition: Edition }).edition;
  const featuredArticle =
    edition.featured.kind !== 'sunday-digest'
      ? getArticleBySlug(edition.featured.articleSlug)
      : null;

  return new Response(JSON.stringify({ edition, featuredArticle }, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
