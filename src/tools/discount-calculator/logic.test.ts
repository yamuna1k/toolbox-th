import { describe, expect, it } from 'vitest';
import { applyDiscount, solve } from './logic';

describe('applyDiscount', () => {
  it('ส่วนลดชั้นเดียว', () => {
    expect(applyDiscount(1250, 15)).toEqual({ finalPrice: 1062.5, saved: 187.5, effectivePercent: 15 });
    expect(applyDiscount(999, 0)).toEqual({ finalPrice: 999, saved: 0, effectivePercent: 0 });
    expect(applyDiscount(500, 100)).toEqual({ finalPrice: 0, saved: 500, effectivePercent: 100 });
  });
  it('ส่วนลดซ้อน 20% + 10% = 28% ไม่ใช่ 30%', () => {
    expect(applyDiscount(1000, 20, 10)).toEqual({ finalPrice: 720, saved: 280, effectivePercent: 28 });
  });
  it('ปัดเศษเป็นสตางค์', () => {
    expect(applyDiscount(99.99, 33).finalPrice).toBe(66.99); // 66.9933
    expect(applyDiscount(10.05, 50).finalPrice).toBe(5.03); // 5.025 ปัดขึ้น
  });
});

describe('solve', () => {
  it('ตัวอย่างในหน้าเว็บ', () => {
    const a = solve({ price: '1,250', discount: '15', extra: '' });
    expect(a.ok && a.rows.map((r) => r.value)).toEqual(['1,062.50 บาท', '187.50 บาท']);
    const b = solve({ price: '1000', discount: '20', extra: '10' });
    expect(b.ok && b.rows.map((r) => r.value)).toEqual(['720.00 บาท', '280.00 บาท', '28%']);
  });
  it('ตรวจช่วงของค่า', () => {
    expect(solve({ price: '0', discount: '10', extra: '' })).toEqual({
      ok: false,
      errors: { price: 'ราคาเดิมต้องมากกว่า 0' },
    });
    expect(solve({ price: '100', discount: '120', extra: '-5' })).toEqual({
      ok: false,
      errors: { discount: 'ส่วนลดต้องไม่เกิน 100', extra: 'ส่วนลดเพิ่มต้องไม่น้อยกว่า 0' },
    });
  });
});
