import { describe, expect, it } from 'vitest';
import { buildSitemapEntries, renderRobots, renderSitemap, STATIC_PAGES } from './sitemap';
import { categories } from '@/tools/categories';
import type { Tool } from '@/tools/types';

function tool(slug: string, category: Tool['category'], updated: string): Tool {
  return {
    slug,
    category,
    icon: 'calculator',
    added: '2026-12-01',
    updated,
    related: [],
    clientOnly: true,
    content: {
      th: { name: slug, title: slug, description: slug, summary: slug, intro: [], howTo: [], examples: [], faq: [] },
    },
  };
}

describe('buildSitemapEntries', () => {
  it('ไม่มีเครื่องมือ: มีเฉพาะหน้าหลัก ไม่มีหน้าหมวดที่ว่าง', () => {
    const entries = buildSitemapEntries([], categories);
    expect(entries.map((e) => e.path)).toEqual([...STATIC_PAGES]);
  });

  it('รวมหมวดที่มีเครื่องมือ และหน้าเครื่องมือพร้อม lastmod', () => {
    const tools = [tool('vat-calculator', 'calculator', '2026-12-10'), tool('discount', 'calculator', '2026-12-12')];
    const entries = buildSitemapEntries(tools, categories);
    expect(entries).toContainEqual({ path: '/category/calculator/', lastmod: '2026-12-12' });
    expect(entries).toContainEqual({ path: '/tools/vat-calculator/', lastmod: '2026-12-10' });
    expect(entries.find((e) => e.path === '/')?.lastmod).toBe('2026-12-12');
    expect(entries.some((e) => e.path === '/category/business-tools/')).toBe(false);
  });
});

describe('renderSitemap / renderRobots', () => {
  it('สร้าง XML ที่ถูกต้องและ URL เต็ม', () => {
    const xml = renderSitemap([{ path: '/' }, { path: '/tools/a/', lastmod: '2026-12-12' }], 'https://example.com/');
    expect(xml).toContain('<loc>https://example.com/</loc>');
    expect(xml).toContain('<loc>https://example.com/tools/a/</loc><lastmod>2026-12-12</lastmod>');
    expect(xml.startsWith('<?xml')).toBe(true);
  });

  it('robots.txt ชี้ไปที่ sitemap', () => {
    expect(renderRobots('https://example.com')).toContain('Sitemap: https://example.com/sitemap.xml');
  });
});
