import { describe, expect, it } from 'vitest';
import { convertLinear, formatMeasure, solveLinear, type LinearUnit } from './units';

const units: LinearUnit[] = [
  { id: 'm', label: 'เมตร', symbol: 'm', factor: 1 },
  { id: 'cm', label: 'เซนติเมตร', symbol: 'cm', factor: 0.01 },
  { id: 'km', label: 'กิโลเมตร', symbol: 'km', factor: 1000 },
];
const [m, cm, km] = units as [LinearUnit, LinearUnit, LinearUnit];

describe('convertLinear', () => {
  it('แปลงผ่านหน่วยฐาน', () => {
    expect(convertLinear(150, cm, m)).toBe(1.5);
    expect(convertLinear(2.5, km, cm)).toBe(250000);
    expect(convertLinear(0, km, m)).toBe(0);
  });
  it('ไม่มีเศษ floating point', () => {
    expect(convertLinear(0.1, m, cm)).toBe(10);
  });
});

describe('formatMeasure', () => {
  it('ทศนิยมสูงสุด 6 ตำแหน่งและคั่นหลักพัน', () => {
    expect(formatMeasure(5.5774278215)).toBe('5.577428');
    expect(formatMeasure(250000)).toBe('250,000');
    expect(formatMeasure(0)).toBe('0');
  });
  it('ค่าที่เล็กหรือใหญ่มากใช้รูปแบบ e', () => {
    expect(formatMeasure(6.2137119e-7)).toBe('6.213712e-7');
    expect(formatMeasure(3e15)).toBe('3e+15');
  });
});

describe('solveLinear', () => {
  it('คืนผลหลักและตารางหน่วยอื่น', () => {
    const out = solveLinear({ value: '150', from: 'cm', to: 'm' }, units);
    expect(out.ok && out.rows[0]).toEqual({ label: '150 เซนติเมตร เท่ากับ', value: '1.5 m', strong: true });
    expect(out.ok && out.rows.slice(1)).toEqual([{ label: 'กิโลเมตร', value: '0.0015 km' }]);
    expect(out.ok && out.copyText).toBe('1.5 m');
  });
  it('ตรวจข้อมูล', () => {
    expect(solveLinear({ value: '-1', from: 'cm', to: 'm' }, units)).toEqual({
      ok: false,
      errors: { value: 'ค่าที่ต้องการแปลงต้องไม่น้อยกว่า 0' },
    });
    expect(solveLinear({ value: '1', from: 'xx', to: 'm' }, units).ok).toBe(false);
  });
});
