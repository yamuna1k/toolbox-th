/**
 * Shared formatting — แสดงผลตัวเลขแบบไทย และปัดเศษอย่างถูกต้อง
 */

/**
 * ปัดเศษแบบ "ครึ่งขึ้นออกจากศูนย์" (half away from zero) ซึ่งตรงกับการปัดเงินทั่วไป
 * แก้ปัญหา floating point เช่น 1.005 → 1.01 (Math.round ปกติได้ 1.00)
 */
export function roundTo(value: number, digits = 2): number {
  if (!Number.isFinite(value)) return value;
  const factor = 10 ** digits;
  const scaled = Number((Math.abs(value) * factor).toPrecision(15));
  const rounded = (Math.sign(value) * Math.round(scaled)) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export interface FormatOptions {
  /** จำนวนทศนิยมสูงสุด (ค่าเริ่มต้น 2) */
  maxDigits?: number;
  /** จำนวนทศนิยมต่ำสุด (ค่าเริ่มต้น 0) */
  minDigits?: number;
}

/**
 * ตั้งแต่ 10^15 ขึ้นไป ตัวเลขแบบ double แม่นยำได้ราว 15 หลักเท่านั้น
 * จึงแสดงเฉพาะ 15 หลักที่เชื่อถือได้และไม่แสดงทศนิยม (ไม่สร้างความแม่นยำปลอม เช่น "…211,000.00")
 */
export const PRECISE_LIMIT = 1e15;

/** 1234567.891 → "1,234,567.89" */
export function formatNumber(value: number, { maxDigits = 2, minDigits = 0 }: FormatOptions = {}): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) >= PRECISE_LIMIT) {
    return value.toLocaleString('en-US', { maximumSignificantDigits: 15 });
  }
  return roundTo(value, maxDigits).toLocaleString('en-US', {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
  });
}

/** 1250 → "1,250.00 บาท" (จำนวนมหาศาลเกิน 10^15 แสดงไม่มีสตางค์ — ดู PRECISE_LIMIT) */
export function formatBaht(value: number): string {
  return `${formatNumber(value, { maxDigits: 2, minDigits: 2 })} บาท`;
}

/** 15 → "15%" */
export function formatPercent(value: number, maxDigits = 2): string {
  return `${formatNumber(value, { maxDigits })}%`;
}
