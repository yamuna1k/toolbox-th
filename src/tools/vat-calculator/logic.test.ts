import { describe, expect, it } from 'vitest';
import { addVat, extractVat, solve } from './logic';

describe('addVat', () => {
  it('บวก VAT 7%', () => {
    expect(addVat(1000)).toEqual({ base: 1000, vat: 70, total: 1070 });
    expect(addVat(199)).toEqual({ base: 199, vat: 13.93, total: 212.93 });
  });
  it('อัตราอื่น', () => {
    expect(addVat(1000, 10)).toEqual({ base: 1000, vat: 100, total: 1100 });
  });
});

describe('extractVat', () => {
  it('ถอด VAT 7%', () => {
    expect(extractVat(1070)).toEqual({ base: 1000, vat: 70, total: 1070 });
    expect(extractVat(500)).toEqual({ base: 467.29, vat: 32.71, total: 500 });
  });
  it('ราคาก่อน VAT + VAT = ราคารวมเสมอ', () => {
    for (const total of [1, 9.99, 100, 123.45, 99999.99]) {
      const r = extractVat(total);
      expect(Math.round((r.base + r.vat) * 100)).toBe(Math.round(total * 100));
    }
  });
});

describe('solve', () => {
  it('ตัวอย่างในหน้าเว็บ', () => {
    const add = solve({ amount: '1,000', rate: '7', mode: 'add' });
    expect(add.ok && add.rows.map((r) => r.value)).toEqual(['1,000.00 บาท', '70.00 บาท', '1,070.00 บาท']);
    const ext = solve({ amount: '500', rate: '7', mode: 'extract' });
    expect(ext.ok && ext.rows.map((r) => r.value)).toEqual(['467.29 บาท', '32.71 บาท', '500.00 บาท']);
  });
  it('ตรวจข้อมูล', () => {
    expect(solve({ amount: '', rate: '0', mode: 'add' })).toEqual({
      ok: false,
      errors: { amount: 'กรุณากรอกจำนวนเงิน', rate: 'อัตรา VAT ต้องมากกว่า 0' },
    });
  });
});
