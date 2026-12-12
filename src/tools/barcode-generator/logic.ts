/**
 * ตัวสร้างบาร์โค้ด (Pure — ไม่มี DOM)
 * - Code 128 (ชุด B/C สลับอัตโนมัติ — ตัวเลขยาวใช้ชุด C ทำให้บาร์โค้ดสั้นลง)
 * - EAN-13 (บาร์โค้ดสินค้าขายปลีก คำนวณ/ตรวจเลขตรวจสอบหลักที่ 13)
 * ผลลัพธ์เป็นความกว้างแท่ง/ช่องว่างสลับกัน เริ่มจากแท่ง (หน่วย: ช่องที่แคบที่สุด)
 */

export type BarcodeFormat = 'code128' | 'ean13';

/** ความกว้างของแต่ละค่า Code 128 (แท่ง ช่อง แท่ง ช่อง แท่ง ช่อง) ค่า 0–105, 106 = Stop */
const CODE128 = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
] as const;

export const CODE128_PATTERNS: readonly string[] = CODE128;

const START_B = 104;
const START_C = 105;
const TO_C = 99;
const TO_B = 100;
const STOP = 106;

export const MAX_CODE128_LENGTH = 80;

export type Encoded = { ok: true; widths: number[]; text: string; values?: number[] } | { ok: false; error: string };

function digitRun(text: string, from: number): number {
  let i = from;
  while (i < text.length && text.charCodeAt(i) >= 48 && text.charCodeAt(i) <= 57) i++;
  return i - from;
}

/** ค่าที่จะเข้ารหัส (รวม Start, Checksum, Stop) */
export function code128Values(text: string): number[] {
  const n = text.length;
  const values: number[] = [];
  const first = digitRun(text, 0);
  let set: 'B' | 'C';
  if (first >= 4 || (first === n && n >= 2 && n % 2 === 0)) {
    set = 'C';
    values.push(START_C);
  } else {
    set = 'B';
    values.push(START_B);
  }

  let i = 0;
  while (i < n) {
    if (set === 'C') {
      if (digitRun(text, i) >= 2) {
        values.push(Number(text.slice(i, i + 2)));
        i += 2;
      } else {
        values.push(TO_B);
        set = 'B';
      }
      continue;
    }
    const run = digitRun(text, i);
    if (run >= 6 || (run >= 4 && i + run === n)) {
      // ตัวเลขจำนวนคี่: ใส่ตัวแรกในชุด B ก่อน ให้ชุด C ได้คู่พอดี
      if (run % 2 === 1) {
        values.push(text.charCodeAt(i) - 32);
        i++;
      }
      values.push(TO_C);
      set = 'C';
      continue;
    }
    values.push(text.charCodeAt(i) - 32);
    i++;
  }

  const checksum = values.reduce((sum, value, index) => sum + value * (index === 0 ? 1 : index), 0) % 103;
  values.push(checksum, STOP);
  return values;
}

export function encodeCode128(input: string): Encoded {
  if (input === '') return { ok: false, error: 'กรุณากรอกข้อความหรือรหัส' };
  if (input.length > MAX_CODE128_LENGTH) return { ok: false, error: `ยาวเกิน ${MAX_CODE128_LENGTH} ตัวอักษร (บาร์โค้ดจะยาวเกินกว่าจะสแกนได้)` };
  const bad = Array.from(input).find((ch) => ch < ' ' || ch > '~');
  if (bad !== undefined) {
    return {
      ok: false,
      error: `ใช้ "${bad}" ไม่ได้ Code 128 รองรับเฉพาะตัวอักษรอังกฤษ ตัวเลข และสัญลักษณ์บนแป้นพิมพ์ (ไม่รองรับภาษาไทย — ใช้ QR Code แทน)`,
    };
  }
  const values = code128Values(input);
  const widths = values.flatMap((value) => Array.from(CODE128[value]!, Number));
  return { ok: true, widths, text: input, values };
}

/* ---------------- EAN-13 ---------------- */

/** ความกว้างของตัวเลข 0–9 ชุด L (ช่อง แท่ง ช่อง แท่ง) — ชุด G = กลับด้าน, ชุด R = เหมือน L แต่เริ่มด้วยแท่ง */
const EAN_L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'] as const;
/** รูปแบบ L/G ของ 6 หลักซ้าย กำหนดจากหลักแรก */
const EAN_PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'] as const;

/** เลขตรวจสอบของ 12 หลักแรก: น้ำหนัก 1,3,1,3,… จากซ้าย */
export function eanCheckDigit(first12: string): number {
  const sum = Array.from(first12, Number).reduce((s, d, i) => s + d * (i % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10;
}

export function encodeEan13(input: string): Encoded {
  const digits = input.replace(/[\s-]/g, '');
  if (digits === '') return { ok: false, error: 'กรุณากรอกตัวเลข 12 หรือ 13 หลัก' };
  if (!/^\d+$/.test(digits)) return { ok: false, error: 'EAN-13 ใช้ได้เฉพาะตัวเลข 0–9' };
  if (digits.length !== 12 && digits.length !== 13) {
    return { ok: false, error: `EAN-13 ต้องมี 12 หลัก (ระบบเติมหลักที่ 13 ให้) หรือ 13 หลัก — ตอนนี้มี ${digits.length} หลัก` };
  }
  const check = eanCheckDigit(digits.slice(0, 12));
  if (digits.length === 13 && Number(digits[12]) !== check) {
    return { ok: false, error: `เลขตรวจสอบ (หลักที่ 13) ไม่ถูกต้อง ควรเป็น ${check} — ตรวจว่าพิมพ์ตัวเลขถูกต้องครบทุกหลัก` };
  }
  const full = digits.slice(0, 12) + check;
  const parity = EAN_PARITY[Number(full[0])]!;
  const widths: number[] = [1, 1, 1];
  for (let i = 1; i <= 6; i++) {
    const pattern = EAN_L[Number(full[i])]!;
    const w = parity[i - 1] === 'G' ? [...pattern].reverse().join('') : pattern;
    widths.push(...Array.from(w, Number));
  }
  widths.push(1, 1, 1, 1, 1);
  for (let i = 7; i <= 12; i++) widths.push(...Array.from(EAN_L[Number(full[i])]!, Number));
  widths.push(1, 1, 1);
  return { ok: true, widths, text: full };
}

export function encodeBarcode(format: BarcodeFormat, input: string): Encoded {
  return format === 'ean13' ? encodeEan13(input) : encodeCode128(input);
}

/* ---------------- รูปวาด ---------------- */

export interface BarcodeLayout {
  width: number;
  height: number;
  path: string;
  label?: { text: string; x: number; y: number; size: number };
  /** ความกว้างของแท่งทั้งหมด (ช่อง) */
  barsWidth: number;
}

/** ขอบว่างซ้าย/ขวา (ช่อง) — EAN-13 กำหนดอย่างน้อย 11 ช่อง, Code 128 อย่างน้อย 10 ช่อง */
export const QUIET = 11;

export function layoutBarcode(widths: number[], options: { barHeight: number; text?: string }): BarcodeLayout {
  const top = 6;
  const textSize = 11;
  let x = QUIET;
  const parts: string[] = [];
  widths.forEach((w, i) => {
    if (i % 2 === 0) parts.push(`M${x} ${top}h${w}v${options.barHeight}h${-w}z`);
    x += w;
  });
  const barsWidth = x - QUIET;
  const width = barsWidth + QUIET * 2;
  const label = options.text ? { text: options.text, x: width / 2, y: top + options.barHeight + textSize + 1, size: textSize } : undefined;
  const height = top + options.barHeight + (label ? textSize + 5 : 0) + top;
  return { width, height, path: parts.join(''), barsWidth, ...(label ? { label } : {}) };
}
