import type { APIRoute, GetStaticPaths } from 'astro';
import { getLegacyMonthData, getLegacyMonths } from '../../../lib/content';

export const getStaticPaths: GetStaticPaths = () => {
  return getLegacyMonths().map((month) => ({
    params: { month },
  }));
};

export const GET: APIRoute = ({ params }) => {
  const data = getLegacyMonthData(params.month || '');
  return new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
