import type { APIRoute } from 'astro';
import { getAllResearch } from '../../lib/content';

export const GET: APIRoute = () => {
  const items = getAllResearch();
  return new Response(JSON.stringify({ total: items.length, items }, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
