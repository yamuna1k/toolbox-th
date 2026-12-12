import { describe, expect, it } from 'vitest';
import { convertLinear, findUnit } from '@/lib/units';
import { LENGTH_UNITS, solve } from './logic';

const u = (id: string) => {
  const unit = findUnit(LENGTH_UNITS, id);
  if (!unit) throw new Error(id);
  return unit;
};
const conv = (v: number, from: string, to: string) => convertLinear(v, u(from), u(to));

describe('ค่าแปลงหน่วยมาตรฐาน', () => {
  it('ระบบเมตริก', () => {
    expect(conv(1, 'km', 'm')).toBe(1000);
    expect(conv(1, 'm', 'cm')).toBe(100);
    expect(conv(1, 'cm', 'mm')).toBe(10);
  });
  it('ระบบอังกฤษ (นิยามแน่นอน)', () => {
    expect(conv(1, 'in', 'cm')).toBe(2.54);
    expect(conv(1, 'ft', 'in')).toBe(12);
    expect(conv(1, 'yd', 'ft')).toBe(3);
    expect(conv(1, 'mi', 'km')).toBe(1.609344);
    expect(conv(1, 'mi', 'ft')).toBe(5280);
  });
  it('หน่วยไทย', () => {
    expect(conv(1, 'wa', 'm')).toBe(2);
    expect(conv(1, 'wa', 'sok')).toBe(4);
    expect(conv(1, 'sok', 'khuep')).toBe(2);
    expect(conv(1, 'sen', 'wa')).toBe(20);
  });
});

describe('solve (ตัวอย่างในหน้าเว็บ)', () => {
  it('ส่วนสูง 170 ซม. เป็นฟุต', () => {
    const out = solve({ value: '170', from: 'cm', to: 'ft' });
    expect(out.ok && out.rows[0]?.value).toBe('5.577428 ฟุต');
  });
  it('จอ 55 นิ้ว เป็นเซนติเมตร', () => {
    const out = solve({ value: '55', from: 'in', to: 'cm' });
    expect(out.ok && out.rows[0]?.value).toBe('139.7 ซม.');
  });
  it('วิ่ง 10 กม. เป็นไมล์', () => {
    const out = solve({ value: '10', from: 'km', to: 'mi' });
    expect(out.ok && out.rows[0]?.value).toBe('6.213712 ไมล์');
  });
  it('รั้ว 12 วา เป็นเมตร', () => {
    const out = solve({ value: '12', from: 'wa', to: 'm' });
    expect(out.ok && out.rows[0]?.value).toBe('24 ม.');
  });
  it('แสดงตารางหน่วยอื่นครบ', () => {
    const out = solve({ value: '1', from: 'm', to: 'cm' });
    expect(out.ok && out.rows.length).toBe(LENGTH_UNITS.length - 1);
  });
  it('ค่าติดลบใช้ไม่ได้', () => {
    expect(solve({ value: '-3', from: 'm', to: 'cm' }).ok).toBe(false);
  });
});
