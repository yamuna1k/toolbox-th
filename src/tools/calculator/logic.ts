/**
 * เครื่องคิดเลขทั่วไป — ตัวแยกวิเคราะห์นิพจน์แบบ Recursive descent
 * ไม่ใช้ eval() / Function() จึงไม่มีความเสี่ยงรันโค้ดแปลกปลอม
 *
 * ไวยากรณ์:
 *   expr    := term (('+' | '-') term)*
 *   term    := unary (('*' | '/') unary)*
 *   unary   := ('+' | '-') unary | postfix
 *   postfix := primary '%'*          (x% = x ÷ 100)
 *   primary := number | '(' expr ')'
 */
import { roundTo } from '@/lib/format';
import type { Result } from '@/lib/validation';

export const MAX_EXPRESSION_LENGTH = 200;
const THAI_DIGITS = '๐๑๒๓๔๕๖๗๘๙';

/** แปลงสัญลักษณ์ที่ผู้ใช้พิมพ์ (× ÷ − เลขไทย ตัวคั่นหลักพัน) ให้อยู่ในรูปมาตรฐาน */
export function normalizeExpression(input: string): string {
  let out = '';
  for (const ch of input) {
    const thai = THAI_DIGITS.indexOf(ch);
    if (thai >= 0) out += String(thai);
    else if (ch === '×' || ch === 'x' || ch === 'X') out += '*';
    else if (ch === '÷') out += '/';
    else if (ch === '−' || ch === '–') out += '-';
    else if (ch === ',' || /\s/.test(ch)) continue;
    else out += ch;
  }
  return out;
}

class ParseError extends Error {}

function parse(source: string): number {
  let pos = 0;

  const peek = () => source[pos];

  function number(): number {
    const match = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(source.slice(pos));
    if (!match) throw new ParseError('รูปแบบนิพจน์ไม่ถูกต้อง');
    pos += match[0].length;
    return Number(match[0]);
  }

  function primary(): number {
    if (peek() === '(') {
      pos += 1;
      const value = expr();
      if (peek() !== ')') throw new ParseError('วงเล็บไม่ครบคู่');
      pos += 1;
      return value;
    }
    return number();
  }

  function postfix(): number {
    let value = primary();
    while (peek() === '%') {
      pos += 1;
      value /= 100;
    }
    return value;
  }

  function unary(): number {
    if (peek() === '-') {
      pos += 1;
      return -unary();
    }
    if (peek() === '+') {
      pos += 1;
      return unary();
    }
    return postfix();
  }

  function term(): number {
    let value = unary();
    while (peek() === '*' || peek() === '/') {
      const op = source[pos];
      pos += 1;
      const right = unary();
      if (op === '/') {
        if (right === 0) throw new ParseError('หารด้วยศูนย์ไม่ได้');
        value /= right;
      } else {
        value *= right;
      }
    }
    return value;
  }

  function expr(): number {
    let value = term();
    while (peek() === '+' || peek() === '-') {
      const op = source[pos];
      pos += 1;
      const right = term();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  }

  const result = expr();
  if (pos < source.length) {
    throw new ParseError(source[pos] === ')' ? 'วงเล็บไม่ครบคู่' : 'รูปแบบนิพจน์ไม่ถูกต้อง');
  }
  return result;
}

/** คำนวณนิพจน์ คืนค่าที่ปัดเศษ floating point แล้ว (เช่น 0.1+0.2 = 0.3) */
export function evaluate(input: string): Result<number> {
  const source = normalizeExpression(input);
  if (source === '') return { ok: false, error: 'กรุณาพิมพ์ตัวเลขหรือนิพจน์' };
  if (source.length > MAX_EXPRESSION_LENGTH) return { ok: false, error: 'นิพจน์ยาวเกินไป' };
  if (!/^[\d.+\-*/%()]+$/.test(source)) return { ok: false, error: 'ใช้ได้เฉพาะตัวเลขและเครื่องหมาย + − × ÷ % ( )' };
  try {
    const value = parse(source);
    if (!Number.isFinite(value)) return { ok: false, error: 'ผลลัพธ์มีค่ามากเกินไป' };
    return { ok: true, value: Number(value.toPrecision(15)) === 0 ? 0 : Number(value.toPrecision(15)) };
  } catch (error) {
    if (error instanceof ParseError) return { ok: false, error: error.message };
    throw error;
  }
}

/** แสดงผลลัพธ์: คั่นหลักพัน ทศนิยมสูงสุด 10 ตำแหน่ง ใช้รูปแบบ e เมื่อเลขใหญ่/เล็กมาก */
export function formatResult(value: number): string {
  const abs = Math.abs(value);
  if (abs !== 0 && (abs >= 1e15 || abs < 1e-10)) return value.toExponential(8).replace(/\.?0+e/, 'e');
  return roundTo(value, 10).toLocaleString('en-US', { maximumFractionDigits: 10 });
}

/** ค่าที่ใส่กลับไปในช่องหลังกด = (ไม่มีตัวคั่นหลักพัน เพื่อคำนวณต่อได้) */
export function toInputValue(value: number): string {
  const rounded = roundTo(value, 10);
  return Math.abs(rounded) >= 1e15 ? String(rounded) : rounded.toLocaleString('en-US', { maximumFractionDigits: 10, useGrouping: false });
}
