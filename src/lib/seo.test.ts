import { describe, expect, it } from 'vitest';
import {
  absoluteUrl,
  breadcrumbSchema,
  buildTitle,
  faqSchema,
  itemListSchema,
  serializeJsonLd,
  webApplicationSchema,
} from './seo';

const BASE = 'https://example.com';

describe('buildTitle', () => {
  it('เติมชื่อเว็บท้ายชื่อหน้า', () => {
    expect(buildTitle('คำนวณ VAT', 'ToolBox TH')).toBe('คำนวณ VAT | ToolBox TH');
  });
  it('หน้าที่ไม่มีชื่อใช้ชื่อเว็บอย่างเดียว', () => {
    expect(buildTitle(undefined, 'ToolBox TH')).toBe('ToolBox TH');
    expect(buildTitle('ToolBox TH', 'ToolBox TH')).toBe('ToolBox TH');
  });
  it('ไม่เติมชื่อเว็บซ้ำเมื่อชื่อหน้ามีอยู่แล้ว', () => {
    expect(buildTitle('ToolBox TH เครื่องมือออนไลน์ฟรี', 'ToolBox TH')).toBe('ToolBox TH เครื่องมือออนไลน์ฟรี');
  });
});

describe('absoluteUrl', () => {
  it('บังคับ trailing slash สำหรับหน้า', () => {
    expect(absoluteUrl('/tools/vat', BASE)).toBe('https://example.com/tools/vat/');
    expect(absoluteUrl('/', BASE)).toBe('https://example.com/');
  });
  it('ไม่เติม slash ให้ไฟล์', () => {
    expect(absoluteUrl('/og-default.png', BASE)).toBe('https://example.com/og-default.png');
  });
  it('ตัด query และ hash ออกจาก canonical', () => {
    expect(absoluteUrl('/tools/?q=vat#top', BASE)).toBe('https://example.com/tools/');
  });
});

describe('serializeJsonLd', () => {
  it('กัน </script> injection', () => {
    const out = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
    expect(out).not.toContain('</script>');
    expect(out).not.toContain('<');
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>' });
  });
});

describe('schemas', () => {
  it('BreadcrumbList มีลำดับและ URL ครบ', () => {
    const schema = breadcrumbSchema(
      [{ name: 'หน้าแรก', href: '/' }, { name: 'คำนวณ VAT' }],
      '/tools/vat-calculator/',
    );
    const items = schema['itemListElement'] as { position: number; item: string }[];
    expect(items).toHaveLength(2);
    expect(items[0]?.position).toBe(1);
    expect(items[1]?.item).toMatch(/\/tools\/vat-calculator\/$/);
  });

  it('WebApplication เป็นของฟรีและไม่มีคะแนนรีวิว', () => {
    const schema = webApplicationSchema({
      name: 'คำนวณ VAT',
      description: 'desc',
      path: '/tools/vat-calculator/',
      category: 'UtilitiesApplication',
    });
    expect(schema['offers']).toEqual({ '@type': 'Offer', price: '0', priceCurrency: 'THB' });
    expect(schema).not.toHaveProperty('aggregateRating');
    expect(schema).not.toHaveProperty('review');
    expect(schema).not.toHaveProperty('dateModified');
  });

  it('WebApplication ใส่วันที่และภาพเมื่อมีข้อมูล', () => {
    const schema = webApplicationSchema({
      name: 'คำนวณ VAT',
      description: 'desc',
      path: '/tools/vat-calculator/',
      category: 'UtilitiesApplication',
      datePublished: '2026-12-01',
      dateModified: '2026-12-12',
      image: '/og/vat-calculator.png',
    });
    expect(schema['datePublished']).toBe('2026-12-01');
    expect(schema['dateModified']).toBe('2026-12-12');
    expect(schema['image']).toMatch(/^https:\/\/.+\/og\/vat-calculator\.png$/);
  });

  it('ItemList มี URL เต็มและไม่สร้างเมื่อไม่มีรายการ', () => {
    expect(itemListSchema('x', [])).toBeNull();
    const schema = itemListSchema('เครื่องคิดเลข', [{ name: 'คำนวณ VAT', path: '/tools/vat-calculator/' }]);
    expect(schema?.['numberOfItems']).toBe(1);
    const items = schema?.['itemListElement'] as { url: string }[];
    expect(items[0]?.url).toMatch(/^https:\/\/.+\/tools\/vat-calculator\/$/);
  });

  it('FAQPage ว่างเมื่อไม่มีคำถาม', () => {
    expect(faqSchema([])).toBeNull();
    expect(faqSchema([{ question: 'Q', answer: 'A' }])?.['@type']).toBe('FAQPage');
  });
});
