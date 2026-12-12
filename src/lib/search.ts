/**
 * Search — ค้นหาเครื่องมือฝั่ง Browser (ไม่ใช้ Server / API)
 * ใช้ได้ทั้งตอน Build (สร้างข้อความค้นหาให้การ์ด) และใน Browser (กรองผลลัพธ์)
 *
 * ภาษาไทยไม่มีช่องว่างระหว่างคำ จึงใช้การค้นหาแบบ substring:
 * แยกคำค้นด้วยช่องว่าง แล้วทุกคำต้องพบในข้อความของเครื่องมือ
 */

const THAI_DIGITS = '๐๑๒๓๔๕๖๗๘๙';
const ZERO_WIDTH = /[​-‍﻿]/g;

/** ทำให้ข้อความเทียบกันได้: ตัวพิมพ์เล็ก, เลขไทย→อารบิก, ตัดช่องว่างซ้ำและอักขระที่มองไม่เห็น */
export function normalizeSearch(text: string): string {
  let out = '';
  for (const ch of text.normalize('NFC').toLowerCase()) {
    const thai = THAI_DIGITS.indexOf(ch);
    out += thai >= 0 ? String(thai) : ch;
  }
  return out.replace(ZERO_WIDTH, '').replace(/\s+/g, ' ').trim();
}

export function tokenize(query: string): string[] {
  const normalized = normalizeSearch(query);
  return normalized === '' ? [] : normalized.split(' ');
}

/** คำค้นว่าง = ตรงทุกรายการ */
export function matchesQuery(haystack: string, query: string): boolean {
  const target = normalizeSearch(haystack);
  return tokenize(query).every((token) => target.includes(token));
}

export interface SearchableFields {
  name: string;
  summary: string;
  category: string;
  terms?: readonly string[];
}

/** ข้อความรวมที่ใช้ค้นหาของเครื่องมือหนึ่งตัว */
export function buildSearchText({ name, summary, category, terms = [] }: SearchableFields): string {
  return normalizeSearch([name, summary, category, ...terms].join(' '));
}

/**
 * คะแนนความเกี่ยวข้อง (สูง = ตรงกว่า) — 0 คือไม่ตรง
 * ชื่อขึ้นต้นด้วยคำค้น > ชื่อมีคำค้น > คำค้นเพิ่มเติม/หมวด > คำอธิบาย
 */
export function scoreMatch(fields: SearchableFields, query: string): number {
  const tokens = tokenize(query);
  if (tokens.length === 0) return 1;
  const name = normalizeSearch(fields.name);
  const meta = normalizeSearch([fields.category, ...(fields.terms ?? [])].join(' '));
  const summary = normalizeSearch(fields.summary);
  let score = 0;
  for (const token of tokens) {
    if (name.startsWith(token)) score += 10;
    else if (name.includes(token)) score += 6;
    else if (meta.includes(token)) score += 3;
    else if (summary.includes(token)) score += 1;
    else return 0;
  }
  return score;
}

/** ค้นหาและเรียงตามความเกี่ยวข้อง (คะแนนเท่ากันคงลำดับเดิม) */
export function rankItems<T>(items: readonly T[], query: string, fields: (item: T) => SearchableFields): T[] {
  return items
    .map((item, index) => ({ item, index, score: scoreMatch(fields(item), query) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.item);
}
