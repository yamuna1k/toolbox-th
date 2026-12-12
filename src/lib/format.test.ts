import { describe, expect, it } from 'vitest';
import { formatBaht, formatNumber, formatPercent, roundTo } from './format';

describe('roundTo', () => {
  it('ปัดครึ่งขึ้นได้ถูกต้องแม้มีปัญหา floating point', () => {
    expect(roundTo(1.005, 2)).toBe(1.01);
    expect(roundTo(2.675, 2)).toBe(2.68);
    expect(roundTo(0.1 + 0.2, 2)).toBe(0.3);
    expect(roundTo(1.234, 2)).toBe(1.23);
  });
  it('ค่าติดลบปัดออกจากศูนย์', () => {
    expect(roundTo(-1.005, 2)).toBe(-1.01);
    expect(roundTo(-2.5, 0)).toBe(-3);
  });
  it('ไม่คืนค่า -0', () => {
    expect(Object.is(roundTo(-0.001, 2), 0)).toBe(true);
  });
  it('รองรับจำนวนทศนิยมอื่น', () => {
    expect(roundTo(123.456789, 4)).toBe(123.4568);
    expect(roundTo(1234.5, 0)).toBe(1235);
  });
  it('คืนค่าเดิมเมื่อไม่ใช่ตัวเลขจำกัด', () => {
    expect(roundTo(Number.POSITIVE_INFINITY)).toBe(Number.POSITIVE_INFINITY);
    expect(Number.isNaN(roundTo(Number.NaN))).toBe(true);
  });
});

describe('formatNumber', () => {
  it('ไม่แสดงความแม่นยำปลอมเมื่อตัวเลขเกิน 10^15', () => {
    // 123,456,789,012 × 999,999 − 999,999 = 123,456,665,554,210,989 (เกินความแม่นยำของ double)
    const loss = 123456789012 * 999999 - 999999;
    expect(formatNumber(loss, { maxDigits: 2, minDigits: 2 })).toBe('123,456,665,554,211,000');
    expect(formatBaht(loss)).toBe('123,456,665,554,211,000 บาท');
    expect(formatNumber(-2e15)).toBe('-2,000,000,000,000,000');
    // ต่ำกว่าขีดจำกัดยังแสดงทศนิยมตามปกติ
    expect(formatBaht(999_999_999_999.99)).toBe('999,999,999,999.99 บาท');
  });
  it('ใส่เครื่องหมายคั่นหลักพันและตัดทศนิยม', () => {
    expect(formatNumber(1234567.891)).toBe('1,234,567.89');
    expect(formatNumber(1000)).toBe('1,000');
    expect(formatNumber(0.5, { minDigits: 2 })).toBe('0.50');
  });
  it('แสดง — เมื่อค่าไม่ถูกต้อง', () => {
    expect(formatNumber(Number.NaN)).toBe('—');
  });
});

describe('formatBaht / formatPercent', () => {
  it('จัดรูปแบบเงินบาท', () => {
    expect(formatBaht(1250)).toBe('1,250.00 บาท');
    expect(formatBaht(1062.5)).toBe('1,062.50 บาท');
  });
  it('จัดรูปแบบเปอร์เซ็นต์', () => {
    expect(formatPercent(15)).toBe('15%');
    expect(formatPercent(33.3333)).toBe('33.33%');
  });
});
