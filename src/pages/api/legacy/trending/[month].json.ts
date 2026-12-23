import type { APIRoute, GetStaticPaths } from 'astro';
import { getLegacyTrendingIndex, getLegacyTrendingMonth } from '../../../../lib/content';

export const getStaticPaths: GetStaticPaths = () => {
  return getLegacyTrendingIndex().months.map((m) => ({
    params: { month: m.month },
  }));
};

export const GET: APIRoute = ({ params }) => {
  const data = getLegacyTrendingMonth(params.month || '');
  return new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
