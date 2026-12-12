import { describe, expect, it } from 'vitest';
import { percentChange, percentOf, solveChange, solveOf, solveWhat, whatPercent } from './logic';

describe('สูตร', () => {
  it('X% ของ Y', () => {
    expect(percentOf(15, 1250)).toBe(187.5);
    expect(percentOf(7, 100)).toBe(7);
    expect(percentOf(150, 40)).toBe(60);
  });
  it('X เป็นกี่ % ของ Y', () => {
    expect(whatPercent(45, 60)).toBe(75);
    expect(whatPercent(1, 3)).toBeCloseTo(33.3333, 4);
  });
  it('เปลี่ยนแปลงกี่ %', () => {
    expect(percentChange(80, 100)).toBe(25);
    expect(percentChange(100, 80)).toBe(-20);
    expect(percentChange(-50, -25)).toBe(50);
  });
});

describe('solve (ตัวอย่างในหน้าเว็บ)', () => {
  it('15% ของ 1,250 = 187.5', () => {
    const out = solveOf({ percent: '15', value: '1,250' });
    expect(out.ok && out.rows[0]?.value).toBe('187.5');
    expect(out.ok && out.rows[1]?.value).toBe('1,062.5');
  });
  it('45 เป็น 75% ของ 60', () => {
    const out = solveWhat({ part: '45', whole: '60' });
    expect(out.ok && out.rows[0]?.value).toBe('75%');
  });
  it('80 → 100 เพิ่มขึ้น 25% และ 100 → 80 ลดลง 20%', () => {
    const up = solveChange({ from: '80', to: '100' });
    expect(up.ok && up.rows[0]).toMatchObject({ label: 'เพิ่มขึ้น', value: '25%' });
    const down = solveChange({ from: '100', to: '80' });
    expect(down.ok && down.rows[0]).toMatchObject({ label: 'ลดลง', value: '20%' });
    expect(down.ok && down.rows[1]?.value).toBe('-20');
  });
});

describe('การตรวจข้อมูล', () => {
  it('ช่องว่างหรือไม่ใช่ตัวเลข', () => {
    expect(solveOf({ percent: '', value: 'abc' })).toEqual({
      ok: false,
      errors: { percent: 'กรุณากรอกเปอร์เซ็นต์', value: 'จำนวนต้องเป็นตัวเลขเท่านั้น' },
    });
  });
  it('หารด้วย 0', () => {
    expect(solveWhat({ part: '5', whole: '0' })).toEqual({ ok: false, errors: { whole: 'จำนวนทั้งหมดต้องไม่เป็น 0' } });
    expect(solveChange({ from: '0', to: '5' }).ok).toBe(false);
  });
});
