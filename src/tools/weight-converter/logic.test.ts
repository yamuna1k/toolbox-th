import { describe, expect, it } from 'vitest';
import { convertLinear, findUnit } from '@/lib/units';
import { WEIGHT_UNITS, solve } from './logic';

const u = (id: string) => {
  const unit = findUnit(WEIGHT_UNITS, id);
  if (!unit) throw new Error(id);
  return unit;
};
const conv = (v: number, from: string, to: string) => convertLinear(v, u(from), u(to));

describe('ค่าแปลงหน่วยมาตรฐาน', () => {
  it('ระบบเมตริกและขีด', () => {
    expect(conv(1, 'kg', 'g')).toBe(1000);
    expect(conv(1, 't', 'kg')).toBe(1000);
    expect(conv(1, 'g', 'mg')).toBe(1000);
    expect(conv(5, 'khit', 'g')).toBe(500);
    expect(conv(1, 'kg', 'khit')).toBe(10);
  });
  it('ปอนด์และออนซ์ (นิยามแน่นอน)', () => {
    expect(conv(1, 'lb', 'g')).toBe(453.59237);
    expect(conv(16, 'oz', 'lb')).toBe(1);
    expect(conv(1, 'kg', 'lb')).toBeCloseTo(2.20462262185, 10);
  });
});

describe('solve (ตัวอย่างในหน้าเว็บ)', () => {
  it('1 กิโลกรัม เป็นปอนด์', () => {
    const out = solve({ value: '1', from: 'kg', to: 'lb' });
    expect(out.ok && out.rows[0]?.value).toBe('2.204623 lb');
  });
  it('หมู 5 ขีด เป็นกิโลกรัม', () => {
    const out = solve({ value: '5', from: 'khit', to: 'kg' });
    expect(out.ok && out.rows[0]?.value).toBe('0.5 กก.');
  });
  it('กระเป๋า 50 ปอนด์ เป็นกิโลกรัม', () => {
    const out = solve({ value: '50', from: 'lb', to: 'kg' });
    expect(out.ok && out.rows[0]?.value).toBe('22.679619 กก.');
  });
  it('ค่าว่างแจ้ง Error', () => {
    expect(solve({ value: '', from: 'kg', to: 'g' })).toEqual({ ok: false, errors: { value: 'กรุณากรอกน้ำหนัก' } });
  });
});
