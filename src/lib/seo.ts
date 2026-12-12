/**
 * Shared SEO helpers — Title, Canonical URL และ Structured Data (JSON-LD)
 * Structured Data ทุกชนิดต้องตรงกับเนื้อหาที่แสดงจริงบนหน้า
 * ไม่มี aggregateRating / review เพราะเว็บไซต์ไม่มีระบบรีวิวจริง
 */

import { SITE } from '@/config/site';

export type JsonLd = Record<string, unknown>;

export interface Crumb {
  name: string;
  /** path เช่น "/tools/" — รายการสุดท้าย (หน้าปัจจุบัน) ไม่ต้องมี */
  href?: string;
}

/**
 * "คำนวณ VAT" → "คำนวณ VAT | ToolBox TH"
 * ถ้าชื่อหน้ามีชื่อเว็บอยู่แล้ว (เช่นหน้าแรก) ใช้ตามนั้น ไม่เติมซ้ำ
 */
export function buildTitle(title: string | undefined, siteName: string = SITE.name): string {
  if (!title) return siteName;
  if (title.includes(siteName)) return title;
  return `${title} | ${siteName}`;
}

/** สร้าง URL เต็ม และบังคับ trailing slash ให้ตรงกับ trailingSlash: 'always' */
export function absoluteUrl(path: string, base: string = SITE.url): string {
  const url = new URL(path, `${base}/`);
  const isFile = /\.[a-z0-9]+$/i.test(url.pathname);
  if (!isFile && !url.pathname.endsWith('/')) url.pathname += '/';
  url.hash = '';
  url.search = '';
  return url.toString();
}

/** Serialize JSON-LD อย่างปลอดภัยสำหรับฝังใน <script> (กัน </script> injection) */
export function serializeJsonLd(data: JsonLd | JsonLd[]): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function websiteSchema(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.name,
    url: absoluteUrl('/'),
    inLanguage: 'th',
    description: SITE.description,
  };
}

export function breadcrumbSchema(crumbs: readonly Crumb[], currentPath: string): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.href ?? currentPath),
    })),
  };
}

export interface WebAppInput {
  name: string;
  description: string;
  path: string;
  category: string;
  /** YYYY-MM-DD */
  datePublished?: string;
  /** YYYY-MM-DD */
  dateModified?: string;
  /** path ของภาพ */
  image?: string;
}

/**
 * เครื่องมือออนไลน์ฟรี → WebApplication + Offer ราคา 0
 * ไม่มี aggregateRating/review โดยตั้งใจ (ไม่มีระบบรีวิวจริง) จึงไม่คาดหวัง Rich Result แบบดาว
 */
export function webApplicationSchema({ name, description, path, category, datePublished, dateModified, image }: WebAppInput): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name,
    description,
    url: absoluteUrl(path),
    ...(image ? { image: absoluteUrl(image) } : {}),
    applicationCategory: category,
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    inLanguage: 'th',
    isAccessibleForFree: true,
    ...(datePublished ? { datePublished } : {}),
    ...(dateModified ? { dateModified } : {}),
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'THB' },
    publisher: { '@type': 'Organization', name: SITE.name, url: absoluteUrl('/') },
  };
}

/** รายการเครื่องมือในหน้า (หน้าเครื่องมือทั้งหมด / หน้าหมวดหมู่) */
export function itemListSchema(name: string, items: readonly { name: string; path: string }[]): JsonLd | null {
  if (items.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      url: absoluteUrl(item.path),
    })),
  };
}

export function faqSchema(faqs: readonly { question: string; answer: string }[]): JsonLd | null {
  if (faqs.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };
}
