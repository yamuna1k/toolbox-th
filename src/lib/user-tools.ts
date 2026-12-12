/**
 * Favorites และ Recently Used — เก็บใน localStorage ของเบราว์เซอร์เท่านั้น
 * (ไม่ส่งไปเซิร์ฟเวอร์ ไม่มีบัญชีผู้ใช้) เก็บเพียงรายการ slug ของเครื่องมือ
 *
 * ฟังก์ชันจัดการรายการเป็น Pure function ทดสอบได้ใน Node
 * ส่วนอ่าน/เขียน localStorage ห่อด้วย try/catch เพราะอาจถูกปิด (Private mode, นโยบายองค์กร)
 */

export const FAVORITES_KEY = 'toolbox-favorites';
export const RECENT_KEY = 'toolbox-recent';
export const MAX_FAVORITES = 30;
export const MAX_RECENT = 8;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** แปลงค่าที่อ่านจาก Storage เป็นรายการ slug ที่ถูกต้อง ไม่ซ้ำ และมีอยู่จริง (กันข้อมูลเสียหรือถูกแก้) */
export function parseSlugList(raw: string | null, valid: ReadonlySet<string>, max: number): string[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: string[] = [];
  for (const item of data) {
    if (typeof item !== 'string' || !SLUG.test(item) || !valid.has(item) || out.includes(item)) continue;
    out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

/** เพิ่ม/ลบรายการโปรด — รายการล่าสุดอยู่หน้าสุด */
export function toggleSlug(list: readonly string[], slug: string, max = MAX_FAVORITES): string[] {
  return list.includes(slug) ? list.filter((s) => s !== slug) : [slug, ...list].slice(0, max);
}

/** บันทึกการเปิดใช้ล่าสุด — ย้ายขึ้นหน้าสุด ไม่ซ้ำ จำกัดจำนวน */
export function pushRecent(list: readonly string[], slug: string, max = MAX_RECENT): string[] {
  return [slug, ...list.filter((s) => s !== slug)].slice(0, max);
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function readList(key: string, valid: ReadonlySet<string>, max: number): string[] {
  try {
    return parseSlugList(storage()?.getItem(key) ?? null, valid, max);
  } catch {
    return [];
  }
}

/** คืน false ถ้าบันทึกไม่ได้ (เช่น Storage ถูกปิด) */
export function writeList(key: string, list: readonly string[]): boolean {
  const store = storage();
  if (!store) return false;
  try {
    if (list.length === 0) store.removeItem(key);
    else store.setItem(key, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** แจ้งส่วนอื่นของหน้า (และแท็บอื่นผ่าน storage event) ว่ารายการเปลี่ยน */
export const CHANGE_EVENT = 'toolbox:user-tools';
