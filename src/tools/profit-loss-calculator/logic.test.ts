import { describe, expect, it } from 'vitest';
import { calculateProfit, solve } from './logic';

describe('calculateProfit', () => {
  it('กรณีกำไร', () => {
    expect(calculateProfit(60, 100, 50)).toEqual({
      profitPerUnit: 40,
      totalProfit: 2000,
      revenue: 5000,
      totalCost: 3000,
      margin: 40,
      markup: 66.67,
    });
  });
  it('กรณีขาดทุน', () => {
    expect(calculateProfit(120, 100, 10)).toEqual({
      profitPerUnit: -20,
      totalProfit: -200,
      revenue: 1000,
      totalCost: 1200,
      margin: -20,
      markup: -16.67,
    });
  });
  it('ต้นทุนหรือราคาเป็น 0 ไม่หารด้วยศูนย์', () => {
    expect(calculateProfit(0, 100).markup).toBeNull();
    expect(calculateProfit(50, 0).margin).toBeNull();
  });
  it('ทศนิยมไม่เพี้ยน', () => {
    expect(calculateProfit(0.1, 0.3, 3).totalProfit).toBe(0.6);
  });
});

describe('solve', () => {
  it('ข้อความสถานะและป้ายกำกับตามผล', () => {
    const win = solve({ cost: '60', price: '100', quantity: '50' });
    expect(win.ok && win.message).toEqual({ tone: 'success', text: 'กำไร 2,000.00 บาท' });
    expect(win.ok && win.rows[0]).toMatchObject({ label: 'กำไรรวม', value: '2,000.00 บาท' });

    const lose = solve({ cost: '120', price: '100', quantity: '10' });
    expect(lose.ok && lose.message).toEqual({ tone: 'danger', text: 'ขาดทุน 200.00 บาท' });
    expect(lose.ok && lose.rows[0]).toMatchObject({ label: 'ขาดทุนรวม', value: '200.00 บาท' });
    expect(lose.ok && lose.rows[1]).toMatchObject({ label: 'ขาดทุนต่อชิ้น', value: '20.00 บาท' });

    const even = solve({ cost: '100', price: '100', quantity: '1' });
    expect(even.ok && even.message?.tone).toBe('info');
  });
  it('จำนวนต้องเป็นจำนวนเต็มอย่างน้อย 1', () => {
    expect(solve({ cost: '1', price: '2', quantity: '1.5' })).toEqual({
      ok: false,
      errors: { quantity: 'จำนวนที่ขายต้องเป็นจำนวนเต็ม' },
    });
    expect(solve({ cost: '-1', price: '2', quantity: '0' })).toEqual({
      ok: false,
      errors: { cost: 'ต้นทุนต่อชิ้นต้องไม่น้อยกว่า 0', quantity: 'จำนวนที่ขายต้องไม่น้อยกว่า 1' },
    });
  });
});
