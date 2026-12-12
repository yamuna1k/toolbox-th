import { describe, expect, it } from 'vitest';
import { convertTemperature, solve } from './logic';

describe('convertTemperature', () => {
  it('จุดอ้างอิงที่รู้ค่าแน่นอน', () => {
    expect(convertTemperature(0, 'c', 'f')).toBe(32);
    expect(convertTemperature(100, 'c', 'f')).toBe(212);
    expect(convertTemperature(-40, 'c', 'f')).toBe(-40);
    expect(convertTemperature(0, 'c', 'k')).toBe(273.15);
    expect(convertTemperature(0, 'k', 'c')).toBe(-273.15);
    expect(convertTemperature(0, 'k', 'f')).toBe(-459.67);
  });
  it('อุณหภูมิร่างกาย', () => {
    expect(convertTemperature(37, 'c', 'f')).toBe(98.6);
    expect(convertTemperature(98.6, 'f', 'c')).toBe(37);
  });
  it('แปลงไปกลับได้ค่าเดิม', () => {
    for (const v of [-10, 0, 25.5, 1000]) {
      expect(convertTemperature(convertTemperature(v, 'c', 'f'), 'f', 'c')).toBeCloseTo(v, 9);
    }
  });
});

describe('solve (ตัวอย่างในหน้าเว็บ)', () => {
  it('37 °C = 98.6 °F', () => {
    const out = solve({ value: '37', from: 'c', to: 'f' });
    expect(out.ok && out.rows[0]?.value).toBe('98.6 °F');
    expect(out.ok && out.rows[1]).toEqual({ label: 'เคลวิน', value: '310.15 K' });
  });
  it('100 °F = 37.78 °C', () => {
    const out = solve({ value: '100', from: 'f', to: 'c' });
    expect(out.ok && out.rows[0]?.value).toBe('37.78 °C');
  });
  it('ค่าติดลบ: −18 °C', () => {
    const out = solve({ value: '-18', from: 'c', to: 'f' });
    expect(out.ok && out.rows[0]?.value).toBe('-0.4 °F');
  });
  it('ต่ำกว่าศูนย์สัมบูรณ์ไม่ได้', () => {
    expect(solve({ value: '-300', from: 'c', to: 'f' })).toEqual({
      ok: false,
      errors: { value: 'อุณหภูมิต่ำกว่าศูนย์สัมบูรณ์ไม่ได้ (ต่ำสุด -273.15 °C)' },
    });
    expect(solve({ value: '-1', from: 'k', to: 'c' }).ok).toBe(false);
  });
});
