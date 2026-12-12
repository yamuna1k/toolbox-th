import type { APIRoute } from 'astro';
import { SITE } from '@/config/site';
import { renderRobots } from '@/lib/sitemap';

export const GET: APIRoute = () =>
  new Response(renderRobots(SITE.url), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
