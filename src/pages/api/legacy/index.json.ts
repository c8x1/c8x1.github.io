import type { APIRoute } from 'astro';
import { getLegacyIndex } from '../../../lib/content';

export const GET: APIRoute = () => {
  return new Response(JSON.stringify(getLegacyIndex()), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
