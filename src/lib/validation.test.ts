import { describe, expect, it } from 'vitest';
import { normalizeNumberText, parseIsoDate, parseNumber, parseRequiredNumber } from './validation';

describe('normalizeNumberText', () => {
  it('ตัดช่องว่างและเครื่องหมายคั่นหลักพัน', () => {
    expect(normalizeNumberText(' 1,250.50 ')).toBe('1250.50');
    expect(normalizeNumberText('1 000 000')).toBe('1000000');
  });
  it('แปลงเลขไทยเป็นเลขอารบิก', () => {
    expect(normalizeNumberText('๑๒๓.๕')).toBe('123.5');
  });
  it('แปลงเครื่องหมายลบแบบ Unicode', () => {
    expect(normalizeNumberText('−5')).toBe('-5');
  });
});

describe('parseNumber', () => {
  const rules = { label: 'ราคา' };

  it('รับตัวเลขรูปแบบที่ถูกต้อง', () => {
    expect(parseNumber('1,250', rules)).toEqual({ ok: true, value: 1250 });
    expect(parseNumber('-3.5', rules)).toEqual({ ok: true, value: -3.5 });
    expect(parseNumber('.5', rules)).toEqual({ ok: true, value: 0.5 });
    expect(parseNumber('10.', rules)).toEqual({ ok: true, value: 10 });
    expect(parseNumber('๑๐๐', rules)).toEqual({ ok: true, value: 100 });
  });

  it('แจ้งเมื่อไม่กรอกค่าในช่องที่จำเป็น', () => {
    expect(parseNumber('', rules)).toEqual({ ok: false, error: 'กรุณากรอกราคา' });
    expect(parseNumber('   ', rules)).toEqual({ ok: false, error: 'กรุณากรอกราคา' });
    expect(parseNumber(undefined, rules)).toEqual({ ok: false, error: 'กรุณากรอกราคา' });
  });

  it('ช่องไม่บังคับที่ว่างคืนค่า null', () => {
    expect(parseNumber('', { ...rules, required: false })).toEqual({ ok: true, value: null });
  });

  it('ไม่รับข้อความที่ไม่ใช่ตัวเลขหรือรูปแบบกำกวม', () => {
    for (const bad of ['abc', '12abc', '1e5', 'Infinity', 'NaN', '1.2.3', '--1', '0x10']) {
      expect(parseNumber(bad, rules)).toEqual({ ok: false, error: 'ราคาต้องเป็นตัวเลขเท่านั้น' });
    }
  });

  it('ตรวจค่าต่ำสุด สูงสุด และจำนวนเต็ม', () => {
    expect(parseNumber('-1', { ...rules, min: 0 })).toEqual({ ok: false, error: 'ราคาต้องไม่น้อยกว่า 0' });
    expect(parseNumber('0', { ...rules, min: 0 })).toEqual({ ok: true, value: 0 });
    expect(parseNumber('0', { ...rules, min: 0, exclusiveMin: true })).toEqual({
      ok: false,
      error: 'ราคาต้องมากกว่า 0',
    });
    expect(parseNumber('101', { ...rules, max: 100 })).toEqual({ ok: false, error: 'ราคาต้องไม่เกิน 100' });
    expect(parseNumber('2.5', { ...rules, integer: true })).toEqual({ ok: false, error: 'ราคาต้องเป็นจำนวนเต็ม' });
  });

  it('เว้นวรรคหลังชื่อช่องที่ลงท้ายด้วยภาษาอังกฤษ', () => {
    expect(parseNumber('x', { label: 'อัตรา VAT' })).toEqual({ ok: false, error: 'อัตรา VAT ต้องเป็นตัวเลขเท่านั้น' });
  });

  it('แจ้งเมื่อตัวเลขใหญ่เกินกว่าที่คำนวณได้', () => {
    expect(parseNumber('9'.repeat(400), rules)).toEqual({ ok: false, error: 'ราคามีค่ามากเกินไป' });
  });
});

describe('parseRequiredNumber', () => {
  it('คืนค่าตัวเลขเมื่อถูกต้อง', () => {
    expect(parseRequiredNumber('42', { label: 'จำนวน' })).toEqual({ ok: true, value: 42 });
  });
  it('ไม่ยอมให้ว่าง', () => {
    expect(parseRequiredNumber('', { label: 'จำนวน' }).ok).toBe(false);
  });
});

describe('parseIsoDate', () => {
  it('รับวันที่ที่มีอยู่จริง', () => {
    expect(parseIsoDate('2024-02-29', 'วันที่')).toEqual({ ok: true, value: { year: 2024, month: 2, day: 29 } });
  });
  it('ไม่รับวันที่ที่ไม่มีอยู่จริง', () => {
    expect(parseIsoDate('2023-02-29', 'วันที่').ok).toBe(false);
    expect(parseIsoDate('2024-13-01', 'วันที่').ok).toBe(false);
  });
  it('ไม่รับรูปแบบอื่นหรือค่าว่าง', () => {
    expect(parseIsoDate('29/02/2024', 'วันที่')).toEqual({ ok: false, error: 'วันที่ไม่ถูกต้อง' });
    expect(parseIsoDate('', 'วันเริ่มต้น')).toEqual({ ok: false, error: 'กรุณาเลือกวันเริ่มต้น' });
  });
});
