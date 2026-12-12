/**
 * สร้างรหัสผ่านแบบสุ่ม — ใช้ Web Crypto (crypto.getRandomValues) เท่านั้น ไม่ใช้ Math.random
 * สุ่มบนเบราว์เซอร์ของผู้ใช้ ไม่มีการส่งหรือบันทึกรหัสผ่าน
 */
import { formatNumber } from '@/lib/format';
import { collect, fail, type RawValues, type ToolOutput } from '@/lib/tool-output';
import { parseRequiredNumber } from '@/lib/validation';

export const CHARSETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  // ไม่มีช่องว่าง เครื่องหมายคำพูด และ \ เพื่อพิมพ์/คัดลอกได้ง่ายในทุกระบบ
  symbols: '!@#$%^&*()-_=+[]{};:,.?/',
} as const;

export type CharsetKey = keyof typeof CHARSETS;
export const AMBIGUOUS = 'Il1O0o';
export const MIN_LENGTH = 4;
export const MAX_LENGTH = 128;

export interface PasswordOptions {
  length: number;
  sets: CharsetKey[];
  excludeAmbiguous: boolean;
}

/** คืนจำนวนเต็มสุ่ม 0..max-1 ที่กระจายเท่ากัน (rejection sampling กัน modulo bias) */
export type RandomInt = (maxExclusive: number) => number;

export function secureRandomInt(
  maxExclusive: number,
  source: Pick<Crypto, 'getRandomValues'> = globalThis.crypto,
): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > 2 ** 32) {
    throw new RangeError('maxExclusive ต้องเป็นจำนวนเต็ม 1..2^32');
  }
  const limit = Math.floor(2 ** 32 / maxExclusive) * maxExclusive;
  const buffer = new Uint32Array(1);
  for (;;) {
    source.getRandomValues(buffer);
    const value = buffer[0]!;
    if (value < limit) return value % maxExclusive;
  }
}

export function charsetFor(key: CharsetKey, excludeAmbiguous: boolean): string {
  const chars = CHARSETS[key];
  return excludeAmbiguous ? [...chars].filter((c) => !AMBIGUOUS.includes(c)).join('') : chars;
}

/** สร้างรหัสผ่านที่มีอักขระจากทุกกลุ่มที่เลือกอย่างน้อย 1 ตัว แล้วสลับตำแหน่ง (Fisher–Yates) */
export function generatePassword({ length, sets, excludeAmbiguous }: PasswordOptions, rand: RandomInt = secureRandomInt): string {
  if (sets.length === 0) throw new Error('ต้องเลือกอย่างน้อย 1 กลุ่มอักขระ');
  if (length < sets.length) throw new Error('ความยาวน้อยกว่าจำนวนกลุ่มอักขระ');
  const groups = sets.map((key) => charsetFor(key, excludeAmbiguous));
  const pool = groups.join('');
  const chars: string[] = groups.map((group) => group[rand(group.length)]!);
  while (chars.length < length) chars.push(pool[rand(pool.length)]!);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join('');
}

export function poolSize(sets: CharsetKey[], excludeAmbiguous: boolean): number {
  return sets.reduce((sum, key) => sum + charsetFor(key, excludeAmbiguous).length, 0);
}

/** ความยากในการเดา (บิต) โดยประมาณ = ความยาว × log2(จำนวนอักขระที่เป็นไปได้) */
export function entropyBits(length: number, size: number): number {
  return size <= 1 ? 0 : length * Math.log2(size);
}

export function strengthLabel(bits: number): string {
  if (bits < 40) return 'อ่อน';
  if (bits < 60) return 'ปานกลาง';
  if (bits < 80) return 'แข็งแรง';
  return 'แข็งแรงมาก';
}

const SET_KEYS: CharsetKey[] = ['lower', 'upper', 'digits', 'symbols'];

export function solve(raw: RawValues, rand: RandomInt = secureRandomInt): ToolOutput {
  const input = collect({
    length: parseRequiredNumber(raw['length'], { label: 'ความยาว', min: MIN_LENGTH, max: MAX_LENGTH, integer: true }),
  });
  if (!input.ok) return fail(input.errors);
  const sets = SET_KEYS.filter((key) => raw[key] === '1');
  if (sets.length === 0) return fail({ sets: 'กรุณาเลือกชนิดอักขระอย่างน้อย 1 แบบ' });

  const excludeAmbiguous = raw['excludeAmbiguous'] === '1';
  const { length } = input.values;
  const password = generatePassword({ length, sets, excludeAmbiguous }, rand);
  const bits = entropyBits(length, poolSize(sets, excludeAmbiguous));

  return {
    ok: true,
    copyText: password,
    rows: [
      { label: 'รหัสผ่าน', value: password, strong: true },
      { label: 'ความแข็งแรง', value: strengthLabel(bits), note: `ประมาณ ${formatNumber(bits, { maxDigits: 0 })} บิต` },
    ],
  };
}
