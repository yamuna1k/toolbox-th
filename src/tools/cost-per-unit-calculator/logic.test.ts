import { describe, expect, it } from 'vitest';
import { calculateCostPerUnit, solve } from './logic';

describe('calculateCostPerUnit', () => {
  it('ตัวอย่างในหน้าเว็บ: 4,500 + 300 + 200 ÷ 100 ชิ้น = 50', () => {
    expect(calculateCostPerUnit({ goods: 4500, shipping: 300, other: 200, quantity: 100 })).toEqual({
      totalCost: 5000,
      costPerUnit: 50,
      goodsPerUnit: 45,
      extraPerUnit: 5,
    });
  });
  it('หารไม่ลงตัวปัดเป็นสตางค์', () => {
    expect(calculateCostPerUnit({ goods: 1000, shipping: 120, quantity: 12 }).costPerUnit).toBe(93.33);
  });
  it('ไม่มีค่าใช้จ่ายเพิ่ม', () => {
    expect(calculateCostPerUnit({ goods: 300, quantity: 3 }).costPerUnit).toBe(100);
  });
});

describe('solve', () => {
  it('ช่องไม่บังคับปล่อยว่างได้', () => {
    const out = solve({ goods: '1,000', shipping: '120', other: '', quantity: '12' });
    expect(out.ok && out.rows[0]?.value).toBe('93.33 บาท');
  });
  it('ต้นทุนรวมเป็น 0 ไม่มีความหมาย', () => {
    expect(solve({ goods: '0', shipping: '', other: '', quantity: '5' })).toEqual({
      ok: false,
      errors: { goods: 'ต้นทุนรวมต้องมากกว่า 0' },
    });
  });
  it('จำนวนต้องเป็นจำนวนเต็มบวก', () => {
    expect(solve({ goods: '100', shipping: '', other: '', quantity: '0' }).ok).toBe(false);
    expect(solve({ goods: '100', shipping: '-5', other: '', quantity: '2' })).toEqual({
      ok: false,
      errors: { shipping: 'ค่าขนส่งต้องไม่น้อยกว่า 0' },
    });
  });
});
