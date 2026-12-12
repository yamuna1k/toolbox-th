import { describe, expect, it } from 'vitest';
import { evaluate, formatResult, normalizeExpression, toInputValue } from './logic';

const value = (expr: string) => {
  const r = evaluate(expr);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

describe('evaluate', () => {
  it('ลำดับการคำนวณ คูณหารก่อนบวกลบ', () => {
    expect(value('2+3*4')).toBe(14);
    expect(value('(2+3)*4')).toBe(20);
    expect(value('10-4-3')).toBe(3);
    expect(value('100/10/2')).toBe(5);
  });

  it('ทศนิยมและปัญหา floating point', () => {
    expect(value('10/4')).toBe(2.5);
    expect(value('0.1+0.2')).toBe(0.3);
    expect(value('.5*2')).toBe(1);
    expect(value('1/3*3')).toBe(1);
  });

  it('จำนวนลบ', () => {
    expect(value('-5+2')).toBe(-3);
    expect(value('3*-2')).toBe(-6);
    expect(value('-(2+3)')).toBe(-5);
    expect(value('--4')).toBe(4);
  });

  it('เปอร์เซ็นต์ = หารด้วย 100', () => {
    expect(value('50%')).toBe(0.5);
    expect(value('200*10%')).toBe(20);
    expect(value('200+10%')).toBe(200.1);
  });

  it('รับสัญลักษณ์ × ÷ − เลขไทย และตัวคั่นหลักพัน', () => {
    expect(normalizeExpression('1,250 × ๒')).toBe('1250*2');
    expect(value('1,250×2')).toBe(2500);
    expect(value('9÷3−1')).toBe(2);
  });

  it('ตัวอย่างในหน้าเว็บ', () => {
    expect(value('1250*3+450')).toBe(4200);
    expect(value('(1500+2300)/4')).toBe(950);
  });

  it('แจ้ง Error ที่เข้าใจง่าย', () => {
    expect(evaluate('')).toEqual({ ok: false, error: 'กรุณาพิมพ์ตัวเลขหรือนิพจน์' });
    expect(evaluate('5/0')).toEqual({ ok: false, error: 'หารด้วยศูนย์ไม่ได้' });
    expect(evaluate('(1+2')).toEqual({ ok: false, error: 'วงเล็บไม่ครบคู่' });
    expect(evaluate('1+2)')).toEqual({ ok: false, error: 'วงเล็บไม่ครบคู่' });
    expect(evaluate('2+')).toEqual({ ok: false, error: 'รูปแบบนิพจน์ไม่ถูกต้อง' });
    expect(evaluate('2(3)')).toEqual({ ok: false, error: 'รูปแบบนิพจน์ไม่ถูกต้อง' });
    expect(evaluate('alert(1)').ok).toBe(false);
    expect(evaluate('1'.repeat(201)).ok).toBe(false);
  });

  it('ตัวเลขยาวมากยังคำนวณได้ (ไม่เกินขีดจำกัดความยาว)', () => {
    expect(value('9'.repeat(60) + '*' + '9'.repeat(60))).toBeGreaterThan(1e119);
  });
});

describe('formatResult / toInputValue', () => {
  it('คั่นหลักพันและจำกัดทศนิยม', () => {
    expect(formatResult(4200)).toBe('4,200');
    expect(formatResult(1 / 3)).toBe('0.3333333333');
    expect(formatResult(-1234.5)).toBe('-1,234.5');
  });
  it('ใช้รูปแบบ e กับเลขที่ใหญ่มาก', () => {
    expect(formatResult(1.5e20)).toBe('1.5e+20');
  });
  it('ค่าในช่องไม่มีตัวคั่นหลักพัน', () => {
    expect(toInputValue(4200)).toBe('4200');
    expect(toInputValue(0.1 + 0.2)).toBe('0.3');
  });
});
