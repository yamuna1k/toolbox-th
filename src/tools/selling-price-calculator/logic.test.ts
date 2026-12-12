import { describe, expect, it } from 'vitest';
import { calculatePrice, solve } from './logic';

describe('calculatePrice', () => {
  it('ตั้งราคาจาก Margin 30%', () => {
    expect(calculatePrice(50, 'margin', 30)).toEqual({
      price: 71.43,
      roundedPrice: 72,
      fee: 0,
      profit: 21.43,
      netMargin: 30,
    });
  });
  it('ตั้งราคาจาก Markup 50% และค่าธรรมเนียม 5%: กำไรยังเป็น 50% ของต้นทุน', () => {
    expect(calculatePrice(50, 'markup', 50, 5)).toEqual({
      price: 78.95,
      roundedPrice: 79,
      fee: 3.95,
      profit: 25,
      netMargin: 31.67,
    });
  });
  it('Margin + ค่าธรรมเนียม: กำไรสุทธิเท่ากับ Margin ที่ตั้งไว้', () => {
    const r = calculatePrice(100, 'margin', 20, 10);
    expect(r.price).toBe(142.86);
    expect(r.netMargin).toBe(20);
  });
  it('ราคาลงตัวไม่ปัดขึ้นเพิ่ม', () => {
    expect(calculatePrice(80, 'markup', 25).roundedPrice).toBe(100);
  });
});

describe('solve', () => {
  it('ตัวอย่างในหน้าเว็บ', () => {
    const a = solve({ cost: '50', mode: 'margin', target: '30', fee: '' });
    expect(a.ok && a.rows.map((r) => r.value)).toEqual(['71.43 บาท', '72.00 บาท', '21.43 บาท', '30%']);
    const b = solve({ cost: '50', mode: 'markup', target: '50', fee: '5' });
    expect(b.ok && b.rows.map((r) => r.value)).toEqual(['78.95 บาท', '79.00 บาท', '25.00 บาท', '3.95 บาท', '31.67%']);
  });
  it('Margin รวมค่าธรรมเนียมต้องไม่ถึง 100%', () => {
    expect(solve({ cost: '50', mode: 'margin', target: '90', fee: '10' })).toEqual({
      ok: false,
      errors: { target: 'Margin รวมกับค่าธรรมเนียมต้องน้อยกว่า 100%' },
    });
    expect(solve({ cost: '50', mode: 'margin', target: '100', fee: '' }).ok).toBe(false);
  });
  it('Markup เกิน 100% ได้', () => {
    expect(solve({ cost: '10', mode: 'markup', target: '200', fee: '' }).ok).toBe(true);
  });
  it('ต้นทุนต้องมากกว่า 0', () => {
    expect(solve({ cost: '0', mode: 'margin', target: '30', fee: '' })).toEqual({
      ok: false,
      errors: { cost: 'ต้นทุนต่อชิ้นต้องมากกว่า 0' },
    });
  });
});
