import type { APIRoute } from 'astro';
import { SITE } from '@/config/site';
import { buildSitemapEntries, renderSitemap } from '@/lib/sitemap';
import { categories } from '@/tools/categories';
import { tools } from '@/tools/registry';

export const GET: APIRoute = () =>
  new Response(renderSitemap(buildSitemapEntries(tools, categories), SITE.url), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
