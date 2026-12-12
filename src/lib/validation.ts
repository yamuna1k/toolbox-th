/**
 * Shared Validation — ตรวจสอบและแปลงค่าที่ผู้ใช้กรอก
 * ใช้ได้ทั้งฝั่ง Build (Node) และ Browser ไม่มี dependency ภายนอก
 */

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export interface NumberRules {
  /** ชื่อช่องสำหรับข้อความ Error เช่น "ราคาสินค้า" */
  label: string;
  required?: boolean;
  min?: number;
  max?: number;
  /** ต้องมากกว่า min (ไม่รวม min) */
  exclusiveMin?: boolean;
  integer?: boolean;
}

const THAI_DIGITS = '๐๑๒๓๔๕๖๗๘๙';

/** แปลงเลขไทยเป็นเลขอารบิก, ตัดช่องว่าง และตัดเครื่องหมายคั่นหลักพัน */
export function normalizeNumberText(raw: string): string {
  let out = '';
  for (const ch of raw.trim()) {
    const thai = THAI_DIGITS.indexOf(ch);
    out += thai >= 0 ? String(thai) : ch;
  }
  return out.replace(/[\s,_]/g, '').replace(/^−/, '-');
}

const NUMBER_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

/** แสดงตัวเลขในข้อความ Error ให้อ่านง่าย */
function show(n: number): string {
  return n.toLocaleString('th-TH', { maximumFractionDigits: 10 });
}

/**
 * แปลงข้อความเป็นตัวเลขพร้อมตรวจกฎ
 * - รองรับ "1,250.50", " 12 ", "๑๒๓", "-5"
 * - ไม่รับรูปแบบที่กำกวม เช่น "1e5", "12abc", "Infinity"
 */
export function parseNumber(raw: string | null | undefined, rules: NumberRules): Result<number | null> {
  const text = normalizeNumberText(raw ?? '');
  // ชื่อช่องที่ลงท้ายด้วยอักษรอังกฤษ/ตัวเลข (เช่น "อัตรา VAT") ต้องเว้นวรรคก่อนข้อความภาษาไทย
  const label = /[A-Za-z0-9)]$/.test(rules.label) ? `${rules.label} ` : rules.label;

  if (text === '') {
    return rules.required === false
      ? { ok: true, value: null }
      : { ok: false, error: `กรุณากรอก${rules.label}` };
  }
  if (!NUMBER_PATTERN.test(text)) {
    return { ok: false, error: `${label}ต้องเป็นตัวเลขเท่านั้น` };
  }

  const value = Number(text);
  if (!Number.isFinite(value)) return { ok: false, error: `${label}มีค่ามากเกินไป` };
  if (rules.integer && !Number.isInteger(value)) {
    return { ok: false, error: `${label}ต้องเป็นจำนวนเต็ม` };
  }
  if (rules.min !== undefined) {
    if (rules.exclusiveMin ? value <= rules.min : value < rules.min) {
      const word = rules.exclusiveMin ? 'มากกว่า' : 'ไม่น้อยกว่า';
      return { ok: false, error: `${label}ต้อง${word} ${show(rules.min)}` };
    }
  }
  if (rules.max !== undefined && value > rules.max) {
    return { ok: false, error: `${label}ต้องไม่เกิน ${show(rules.max)}` };
  }
  return { ok: true, value };
}

/** เหมือน parseNumber แต่บังคับว่าต้องมีค่า */
export function parseRequiredNumber(raw: string | null | undefined, rules: Omit<NumberRules, 'required'>): Result<number> {
  const result = parseNumber(raw, { ...rules, required: true });
  if (!result.ok) return result;
  // required: true รับประกันว่า value ไม่เป็น null
  return { ok: true, value: result.value as number };
}

/** ตรวจวันที่รูปแบบ YYYY-MM-DD (จาก <input type="date">) และต้องเป็นวันที่มีอยู่จริง */
export function parseIsoDate(raw: string | null | undefined, label: string): Result<{ year: number; month: number; day: number }> {
  const text = (raw ?? '').trim();
  if (text === '') return { ok: false, error: `กรุณาเลือก${label}` };
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return { ok: false, error: `${label}ไม่ถูกต้อง` };
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return { ok: false, error: `${label}ไม่มีอยู่จริงในปฏิทิน` };
  }
  return { ok: true, value: { year, month, day } };
}
