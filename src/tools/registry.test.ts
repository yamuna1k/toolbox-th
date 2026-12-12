import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import ogManifest from '../../scripts/og-images.json';
import { categories } from './categories';
import {
  getActiveCategories,
  getPopularTools,
  getToolContent,
  searchTools,
  getRecentTools,
  getRelatedTools,
  getToolsByCategory,
  tools,
  validateRegistry,
} from './registry';
import type { Tool, ToolContent } from './types';

function content(name: string): ToolContent {
  return {
    name,
    title: `${name} ออนไลน์ฟรี`,
    description: `${name} ใช้งานฟรีบนมือถือ คำนวณได้ทันที พร้อมวิธีใช้และตัวอย่างประกอบที่เข้าใจง่ายสำหรับทุกคน`,
    summary: `${name} แบบง่าย`,
    intro: ['intro'],
    howTo: ['step 1', 'step 2'],
    examples: [{ scenario: 's', input: 'i', result: 'r' }],
    faq: [
      { question: 'q1', answer: 'a1' },
      { question: 'q2', answer: 'a2' },
    ],
  };
}

function fake(slug: string, extra: Partial<Tool> = {}): Tool {
  return {
    slug,
    category: 'calculator',
    icon: 'calculator',
    added: '2026-12-01',
    updated: '2026-12-01',
    related: [],
    clientOnly: true,
    content: { th: content(slug) },
    ...extra,
  };
}

describe('Registry ที่ใช้งานจริง', () => {
  it('ผ่านการตรวจสอบความถูกต้องทั้งหมด', () => {
    expect(validateRegistry()).toEqual([]);
  });
  it('ทุกหมวดมี slug ไม่ซ้ำ', () => {
    expect(new Set(categories.map((c) => c.slug)).size).toBe(categories.length);
  });
  it('ทุกเครื่องมือมี Tool.astro, logic.ts และ logic.test.ts', () => {
    const ui = Object.keys(import.meta.glob('./*/Tool.astro'));
    const logic = Object.keys(import.meta.glob('./*/logic.ts'));
    const testsFiles = Object.keys(import.meta.glob('./*/logic.test.ts'));
    for (const tool of tools) {
      expect(ui, tool.slug).toContain(`./${tool.slug}/Tool.astro`);
      expect(logic, tool.slug).toContain(`./${tool.slug}/logic.ts`);
      expect(testsFiles, tool.slug).toContain(`./${tool.slug}/logic.test.ts`);
    }
  });

  it('ทุกเครื่องมือมีภาพ Open Graph ที่สร้างจากชื่อและคำอธิบายปัจจุบัน', () => {
    const hint = 'รัน scripts/generate-og-images.ps1 ใหม่';
    for (const tool of tools) {
      const png = new URL(`../../public/og/${tool.slug}.png`, import.meta.url);
      expect(existsSync(png), `${tool.slug}: ไม่มีภาพ OG — ${hint}`).toBe(true);
      const { name, summary } = getToolContent(tool);
      expect(ogManifest[tool.slug as keyof typeof ogManifest], `${tool.slug}: ภาพ OG ล้าสมัย — ${hint}`).toEqual({ name, summary });
    }
  });

  it('มีเครื่องมือครบตามแผน (12 รายการเดิม + Batch 1: PDF และรูปภาพ 6 รายการ)', () => {
    expect(tools.map((t) => t.slug).sort()).toEqual(
      [
        'image-compressor',
        'image-resizer',
        'jpg-to-png',
        'png-to-jpg',
        'pdf-merger',
        'pdf-compressor',
        'word-counter',
        'text-diff-checker',
        'qr-code-generator',
        'barcode-generator',
        'calculator',
        'cost-per-unit-calculator',
        'date-difference-calculator',
        'discount-calculator',
        'length-converter',
        'password-generator',
        'percentage-calculator',
        'profit-loss-calculator',
        'selling-price-calculator',
        'temperature-converter',
        'vat-calculator',
        'weight-converter',
      ].sort(),
    );
  });

  it('ทุกเครื่องมือชี้ไปยังหมวดที่มีอยู่จริง', () => {
    const ids = new Set(categories.map((c) => c.id));
    for (const tool of tools) expect(ids.has(tool.category)).toBe(true);
  });
});

describe('validateRegistry', () => {
  it('จับ slug ซ้ำ, related ที่ไม่มีอยู่จริง และรูปแบบวันที่ผิด', () => {
    const list = [
      fake('a', { related: ['missing'] }),
      fake('a'),
      fake('Bad_Slug', { added: '2026/12/01' }),
    ];
    const problems = validateRegistry(list);
    expect(problems.some((p) => p.includes('slug ซ้ำ'))).toBe(true);
    expect(problems.some((p) => p.includes('"missing" ไม่มีอยู่จริง'))).toBe(true);
    expect(problems.some((p) => p.includes('slug ต้องเป็น'))).toBe(true);
    expect(problems.some((p) => p.includes('added ต้องเป็น'))).toBe(true);
  });

  it('จับ guide ของหมวดที่ไม่ตรงกับเครื่องมือจริง', () => {
    const cat = { ...categories[0]!, content: { th: { ...categories[0]!.content.th, guide: [{ tool: 'ghost', when: 'x' }] } } };
    const problems = validateRegistry([fake('real')], [cat]);
    expect(problems).toContain(`category "${cat.id}": guide อ้างถึง "ghost" ที่ไม่อยู่ในหมวดนี้`);
    expect(problems).toContain(`category "${cat.id}": guide ยังไม่มีคำแนะนำของ "real"`);
  });

  it('จับเนื้อหาที่ไม่ครบ (FAQ น้อยเกินไป)', () => {
    const tool = fake('thin');
    tool.content.th.faq = [];
    expect(validateRegistry([tool]).some((p) => p.includes('FAQ'))).toBe(true);
  });
});

describe('helpers', () => {
  const list = [
    fake('b-tool', { added: '2026-12-03', related: ['c-tool'] }),
    fake('a-tool', { added: '2026-12-01' }),
    fake('c-tool', { added: '2026-12-02', category: 'business' }),
  ];

  it('เรียงเครื่องมือล่าสุดตามวันที่เพิ่ม', () => {
    expect(getRecentTools(2, list).map((t) => t.slug)).toEqual(['b-tool', 'c-tool']);
  });

  it('กรองตามหมวด', () => {
    expect(getToolsByCategory('business', list).map((t) => t.slug)).toEqual(['c-tool']);
  });

  it('หมวดที่ใช้งานได้คือหมวดที่มีเครื่องมืออย่างน้อย 1 ตัว ตามลำดับใน Category Registry', () => {
    expect(getActiveCategories(list).map((c) => c.id)).toEqual(['calculator', 'business']);
    expect(getActiveCategories([])).toEqual([]);
  });

  it('เครื่องมือยอดนิยมใช้เฉพาะ slug ที่มีอยู่จริงตามลำดับที่กำหนด', () => {
    expect(getPopularTools(6, list, ['c-tool', 'missing', 'a-tool']).map((t) => t.slug)).toEqual(['c-tool', 'a-tool']);
    expect(getPopularTools(6, list, [])).toEqual([]);
  });

  it('ค้นหาจากชื่อและชื่อหมวด', () => {
    expect(searchTools('c-tool', list).map((t) => t.slug)).toEqual(['c-tool']);
    expect(searchTools('ธุรกิจ', list).map((t) => t.slug)).toEqual(['c-tool']);
    expect(searchTools('ไม่มีแน่นอน', list)).toEqual([]);
  });

  it('เครื่องมือที่เกี่ยวข้องใช้ related ก่อน แล้วเติมจากหมวดเดียวกัน โดยไม่รวมตัวเอง', () => {
    const related = getRelatedTools(list[0]!, 4, list).map((t) => t.slug);
    expect(related).toEqual(['c-tool', 'a-tool']);
  });
});
