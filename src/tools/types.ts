/**
 * Tool Registry — โครงสร้างข้อมูลกลางของเครื่องมือทุกตัว
 *
 * เพิ่มเครื่องมือใหม่ = เพิ่ม 1 entry ใน `src/tools/registry.ts` + 1 โฟลเดอร์ใน `src/tools/<slug>/`
 * (logic.ts สำหรับสูตรคำนวณที่ทดสอบได้, Tool.astro สำหรับ UI)
 * หน้าเว็บ, Sitemap, Search, Category, Structured Data ถูกสร้างจาก Registry อัตโนมัติ
 */

import type { Locale } from '@/i18n/ui';

/** หมวดหลัก 11 หมวด — หมวดที่ยังไม่มีเครื่องมือจะไม่ถูกสร้างเป็นหน้าเว็บและไม่แสดงในเมนู */
export const CATEGORY_IDS = [
  'calculator',
  'pdf',
  'image',
  'text',
  'generator',
  'student',
  'developer',
  'business',
  'seo',
  'design',
  'everyday',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export type IconName =
  | 'calculator'
  | 'percent'
  | 'tag'
  | 'receipt'
  | 'trending'
  | 'box'
  | 'wallet'
  | 'ruler'
  | 'scale'
  | 'thermometer'
  | 'calendar'
  | 'key'
  | 'grid'
  | 'search'
  | 'sun'
  | 'moon'
  | 'menu'
  | 'close'
  | 'arrow-right'
  | 'chevron-right'
  | 'shield'
  | 'zap'
  | 'smartphone'
  | 'image'
  | 'file'
  | 'layers'
  | 'minimize'
  | 'maximize'
  | 'repeat'
  | 'type'
  | 'qr'
  | 'graduation'
  | 'code'
  | 'briefcase'
  | 'globe'
  | 'palette'
  | 'clock'
  | 'star'
  | 'history'
  | 'upload'
  | 'download'
  | 'trash'
  | 'arrow-up'
  | 'arrow-down';

export interface Category {
  id: CategoryId;
  /** ส่วนของ URL: /category/<slug>/ */
  slug: string;
  icon: IconName;
  content: Partial<Record<Locale, CategoryContent>> & { th: CategoryContent };
}

export interface CategoryContent {
  name: string;
  /** ชื่อสำหรับ <title> */
  title: string;
  /** Meta description (แนะนำ 70–160 ตัวอักษร) */
  description: string;
  /** ย่อหน้าแนะนำบนหน้าหมวดหมู่ */
  intro: string;
  /** "ควรใช้เครื่องมือไหน" — แต่ละข้อชี้ไปยังเครื่องมือในหมวดนี้ (Internal Link) */
  guide: CategoryGuideItem[];
  /** คำถามระดับหมวด (ไม่ซ้ำกับ FAQ ของเครื่องมือ) */
  faq: ToolFaq[];
}

export interface CategoryGuideItem {
  /** slug ของเครื่องมือในหมวดนี้ */
  tool: string;
  /** ใช้เมื่อไร */
  when: string;
}

export interface ToolExample {
  /** สถานการณ์ เช่น "สินค้าราคา 1,250 บาท ลด 15%" */
  scenario: string;
  /** ค่าที่กรอก */
  input: string;
  /** ผลลัพธ์ที่ถูกต้อง (ต้องตรงกับ Unit Test) */
  result: string;
}

export interface ToolFaq {
  question: string;
  answer: string;
}

export interface ToolContent {
  /** ชื่อที่แสดงบนการ์ดและ H1 */
  name: string;
  /** <title> ไม่ต้องใส่ชื่อเว็บ (ระบบเติมให้) */
  title: string;
  /** Meta description (70–160 ตัวอักษร) */
  description: string;
  /** คำอธิบายสั้นบนการ์ด (1 ประโยค) */
  summary: string;
  /** คำอธิบายว่าเครื่องมือทำอะไร ใช้เมื่อไร (ย่อหน้า) */
  intro: string[];
  /** ขั้นตอนการใช้งาน */
  howTo: string[];
  /** สูตรหรือหลักการคำนวณ (ถ้ามี) */
  formula?: string[];
  examples: ToolExample[];
  faq: ToolFaq[];
  /** คำค้นหาเพิ่มเติมสำหรับ Search ภายในเว็บ (ไม่ใช่ meta keywords) */
  searchTerms?: string[];
}

export interface Tool {
  /** ส่วนของ URL: /tools/<slug>/ — ห้ามเปลี่ยนหลังเผยแพร่ */
  slug: string;
  category: CategoryId;
  icon: IconName;
  /** วันที่เพิ่ม (YYYY-MM-DD) ใช้เรียง "เพิ่มล่าสุด" และ lastmod */
  added: string;
  /** วันที่แก้ไขเนื้อหา/สูตรล่าสุด (YYYY-MM-DD) */
  updated: string;
  /** แสดงในส่วนเครื่องมือแนะนำ (คัดเลือกโดยทีม ไม่ใช่สถิติ) */
  featured?: boolean;
  /** slug ของเครื่องมือที่เกี่ยวข้อง สำหรับ Internal Links */
  related: string[];
  /** เครื่องมือประมวลผลข้อมูลบนเบราว์เซอร์ทั้งหมด */
  clientOnly: true;
  content: Partial<Record<Locale, ToolContent>> & { th: ToolContent };
}
