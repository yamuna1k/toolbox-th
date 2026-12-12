/**
 * Automatic Sitemap — สร้างจาก Registry ทุกครั้งที่ Build
 * ไม่รวมหน้าที่ตั้ง noindex (หน้าหมวดหมู่ที่ยังไม่มีเครื่องมือ, 404)
 */
import type { Category, Tool } from '@/tools/types';

export interface SitemapEntry {
  path: string;
  lastmod?: string;
}

/** หน้าหลักที่ไม่ได้มาจาก Registry */
export const STATIC_PAGES: readonly string[] = ['/', '/tools/', '/about/', '/contact/', '/privacy/', '/terms/'];

export function buildSitemapEntries(tools: readonly Tool[], categories: readonly Category[]): SitemapEntry[] {
  const latest = (list: readonly Tool[]) =>
    list.reduce<string | undefined>((max, tool) => (max === undefined || tool.updated > max ? tool.updated : max), undefined);

  const entries: SitemapEntry[] = STATIC_PAGES.map((path) => {
    const lastmod = path === '/' || path === '/tools/' ? latest(tools) : undefined;
    return lastmod ? { path, lastmod } : { path };
  });

  for (const category of categories) {
    const inCategory = tools.filter((tool) => tool.category === category.id);
    if (inCategory.length === 0) continue; // noindex
    const lastmod = latest(inCategory);
    entries.push(lastmod ? { path: `/category/${category.slug}/`, lastmod } : { path: `/category/${category.slug}/` });
  }

  for (const tool of tools) {
    entries.push({ path: `/tools/${tool.slug}/`, lastmod: tool.updated });
  }

  return entries;
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function renderSitemap(entries: readonly SitemapEntry[], base: string): string {
  const origin = base.replace(/\/+$/, '');
  const urls = entries
    .map((entry) => {
      const loc = `<loc>${escapeXml(origin + entry.path)}</loc>`;
      const lastmod = entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : '';
      return `  <url>${loc}${lastmod}</url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function renderRobots(base: string): string {
  const origin = base.replace(/\/+$/, '');
  return `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;
}
