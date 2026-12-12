/**
 * Tool Registry — รายการเครื่องมือทั้งหมดของเว็บไซต์
 *
 * โหลดอัตโนมัติจากทุกโฟลเดอร์ src/tools/<slug>/meta.ts
 * เพิ่มเครื่องมือใหม่ = สร้างโฟลเดอร์ใหม่ ไม่ต้องแก้ไฟล์นี้
 */

import type { Locale } from '@/i18n/ui';
import { buildSearchText, rankItems, type SearchableFields } from '@/lib/search';
import { categories, getCategory } from './categories';
import { popular } from './popular';
import type { Category, CategoryId, Tool, ToolContent } from './types';

const metaModules = import.meta.glob<{ default: Tool }>('./*/meta.ts', { eager: true });

function loadTools(): Tool[] {
  return Object.entries(metaModules).map(([path, mod]) => {
    const folder = path.split('/')[1];
    if (mod.default.slug !== folder) {
      throw new Error(`${path}: slug "${mod.default.slug}" ต้องตรงกับชื่อโฟลเดอร์ "${folder}"`);
    }
    return mod.default;
  });
}

export const tools: readonly Tool[] = loadTools();

/** ฟิลด์ที่ใช้ค้นหาของเครื่องมือ */
export function toolSearchFields(tool: Tool, locale: Locale = 'th'): SearchableFields {
  const content = getToolContent(tool, locale);
  return {
    name: content.name,
    summary: content.summary,
    category: getCategory(tool.category).content.th.name,
    terms: content.searchTerms ?? [],
  };
}

export function toolSearchText(tool: Tool): string {
  return buildSearchText(toolSearchFields(tool));
}

/** ค้นหาเครื่องมือและเรียงตามความเกี่ยวข้อง */
export function searchTools(query: string, list: readonly Tool[] = tools): Tool[] {
  return rankItems(getAllTools(list), query, (tool) => toolSearchFields(tool));
}

/** เครื่องมือยอดนิยมจากข้อมูลจริงใน popular.ts — ว่างถ้ายังไม่มีข้อมูล */
export function getPopularTools(
  limit = 6,
  list: readonly Tool[] = tools,
  slugs: readonly string[] = popular.slugs,
): Tool[] {
  return slugs
    .map((slug) => getToolBySlug(slug, list))
    .filter((tool): tool is Tool => tool !== undefined)
    .slice(0, limit);
}

export function getAllTools(list: readonly Tool[] = tools): Tool[] {
  return [...list].sort((a, b) => a.content.th.name.localeCompare(b.content.th.name, 'th'));
}

export function getToolBySlug(slug: string, list: readonly Tool[] = tools): Tool | undefined {
  return list.find((tool) => tool.slug === slug);
}

export function getToolsByCategory(id: CategoryId, list: readonly Tool[] = tools): Tool[] {
  return getAllTools(list).filter((tool) => tool.category === id);
}

export function getFeaturedTools(list: readonly Tool[] = tools): Tool[] {
  return getAllTools(list).filter((tool) => tool.featured);
}

/** เรียงตามวันที่เพิ่มล่าสุด (ข้อมูลจริงจาก Registry ไม่ใช่สถิติ) */
export function getRecentTools(limit = 6, list: readonly Tool[] = tools): Tool[] {
  return [...list]
    .sort((a, b) => b.added.localeCompare(a.added) || a.slug.localeCompare(b.slug))
    .slice(0, limit);
}

/** เครื่องมือที่เกี่ยวข้อง: ใช้ `related` ก่อน แล้วเติมด้วยเครื่องมือในหมวดเดียวกัน */
export function getRelatedTools(tool: Tool, limit = 4, list: readonly Tool[] = tools): Tool[] {
  const picked = new Map<string, Tool>();
  for (const slug of tool.related) {
    const found = getToolBySlug(slug, list);
    if (found && found.slug !== tool.slug) picked.set(found.slug, found);
  }
  for (const candidate of getToolsByCategory(tool.category, list)) {
    if (picked.size >= limit) break;
    if (candidate.slug !== tool.slug) picked.set(candidate.slug, candidate);
  }
  return [...picked.values()].slice(0, limit);
}

export function getToolContent(tool: Tool, locale: Locale = 'th'): ToolContent {
  return tool.content[locale] ?? tool.content.th;
}

export function toolPath(tool: Pick<Tool, 'slug'>): string {
  return `/tools/${tool.slug}/`;
}

export function categoryPath(category: Pick<Category, 'slug'>): string {
  return `/category/${category.slug}/`;
}

export function toolCategory(tool: Tool): Category {
  return getCategory(tool.category);
}

export function countToolsInCategory(id: CategoryId, list: readonly Tool[] = tools): number {
  return list.filter((tool) => tool.category === id).length;
}

/**
 * หมวดที่มีเครื่องมือแล้วอย่างน้อย 1 ตัว — ใช้สร้างหน้า /category/, เมนู และลิงก์ทุกจุด
 * (ไม่สร้างหน้าหมวดว่างที่ไม่มีประโยชน์ต่อผู้ใช้)
 */
export function getActiveCategories(list: readonly Tool[] = tools, cats: readonly Category[] = categories): Category[] {
  return cats.filter((category) => list.some((tool) => tool.category === category.id));
}

/** schema.org applicationCategory ตามหมวด */
export function applicationCategory(tool: Pick<Tool, 'category'>): string {
  switch (tool.category) {
    case 'business':
      return 'BusinessApplication';
    case 'image':
    case 'design':
      return 'MultimediaApplication';
    case 'developer':
      return 'DeveloperApplication';
    case 'student':
      return 'EducationalApplication';
    default:
      return 'UtilitiesApplication';
  }
}

/**
 * ตรวจสอบความถูกต้องของ Registry — ใช้ใน Unit Test เพื่อกันการ Deploy ข้อมูลผิด
 * คืนรายการปัญหา (ว่าง = ผ่าน)
 */
export function validateRegistry(list: readonly Tool[] = tools, cats: readonly Category[] = categories): string[] {
  const problems: string[] = [];
  const slugs = new Set<string>();
  const categoryIds = new Set(cats.map((c) => c.id));
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const titles = new Set<string>();
  const descriptions = new Set<string>();

  for (const tool of list) {
    const where = `tool "${tool.slug}"`;
    if (!slugPattern.test(tool.slug)) problems.push(`${where}: slug ต้องเป็น a-z, 0-9 และ -`);
    if (slugs.has(tool.slug)) problems.push(`${where}: slug ซ้ำ`);
    slugs.add(tool.slug);
    if (!categoryIds.has(tool.category)) problems.push(`${where}: ไม่พบหมวด ${tool.category}`);
    if (!datePattern.test(tool.added)) problems.push(`${where}: added ต้องเป็น YYYY-MM-DD`);
    if (!datePattern.test(tool.updated)) problems.push(`${where}: updated ต้องเป็น YYYY-MM-DD`);
    if (tool.updated < tool.added) problems.push(`${where}: updated ต้องไม่ก่อน added`);

    const c = tool.content.th;
    if (titles.has(c.title)) problems.push(`${where}: title ซ้ำกับเครื่องมืออื่น`);
    titles.add(c.title);
    if (descriptions.has(c.description)) problems.push(`${where}: description ซ้ำกับเครื่องมืออื่น`);
    descriptions.add(c.description);
    if (c.description.length < 50 || c.description.length > 170)
      problems.push(`${where}: description ควรยาว 50–170 ตัวอักษร (ปัจจุบัน ${c.description.length})`);
    if (c.intro.length === 0) problems.push(`${where}: ต้องมี intro`);
    if (c.howTo.length < 2) problems.push(`${where}: howTo ต้องมีอย่างน้อย 2 ขั้นตอน`);
    if (c.examples.length === 0) problems.push(`${where}: ต้องมีตัวอย่างอย่างน้อย 1 รายการ`);
    if (c.faq.length < 2) problems.push(`${where}: FAQ ต้องมีอย่างน้อย 2 ข้อ`);
  }

  for (const tool of list) {
    for (const rel of tool.related) {
      if (rel === tool.slug) problems.push(`tool "${tool.slug}": related อ้างถึงตัวเอง`);
      else if (!slugs.has(rel)) problems.push(`tool "${tool.slug}": related "${rel}" ไม่มีอยู่จริง`);
    }
  }

  for (const slug of popular.slugs) {
    if (!slugs.has(slug)) problems.push(`popular.ts: "${slug}" ไม่มีอยู่จริงใน Registry`);
  }
  if (popular.slugs.length > 0 && !popular.source) {
    problems.push('popular.ts: ต้องระบุแหล่งข้อมูล (source) ของเครื่องมือยอดนิยม');
  }

  const catSlugs = new Set<string>();
  for (const cat of cats) {
    const where = `category "${cat.id}"`;
    if (catSlugs.has(cat.slug)) problems.push(`${where}: slug ซ้ำ`);
    catSlugs.add(cat.slug);

    const c = cat.content.th;
    if (c.description.length < 50 || c.description.length > 170)
      problems.push(`${where}: description ควรยาว 50–170 ตัวอักษร (ปัจจุบัน ${c.description.length})`);
    const inCategory = list.filter((tool) => tool.category === cat.id).map((tool) => tool.slug);
    const guided = c.guide.map((item) => item.tool);
    for (const slug of guided) {
      if (!inCategory.includes(slug)) problems.push(`${where}: guide อ้างถึง "${slug}" ที่ไม่อยู่ในหมวดนี้`);
    }
    for (const slug of inCategory) {
      if (!guided.includes(slug)) problems.push(`${where}: guide ยังไม่มีคำแนะนำของ "${slug}"`);
    }
    if (inCategory.length > 0 && c.faq.length < 2) problems.push(`${where}: FAQ ต้องมีอย่างน้อย 2 ข้อ`);
  }

  return problems;
}
