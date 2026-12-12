import { describe, expect, it } from 'vitest';
import { scanBars } from '@/lib/__fixtures__/scan';
import { CODE128_PATTERNS, code128Values, eanCheckDigit, encodeCode128, encodeEan13, layoutBarcode, QUIET } from './logic';

describe('ตาราง Code 128', () => {
  it('มี 107 รูปแบบ ไม่ซ้ำกัน และถูกตามกฎของมาตรฐาน', () => {
    expect(CODE128_PATTERNS).toHaveLength(107);
    expect(new Set(CODE128_PATTERNS).size).toBe(107);
    CODE128_PATTERNS.slice(0, 106).forEach((p) => {
      const w = Array.from(p, Number);
      expect(w).toHaveLength(6);
      // รวม 11 ช่อง, แท่งรวมเป็นเลขคู่, ช่องว่างรวมเป็นเลขคี่, แต่ละแท่งกว้าง 1–4
      expect(w.reduce((a, b) => a + b)).toBe(11);
      expect((w[0]! + w[2]! + w[4]!) % 2).toBe(0);
      expect((w[1]! + w[3]! + w[5]!) % 2).toBe(1);
      w.forEach((x) => expect(x).toBeGreaterThanOrEqual(1));
      w.forEach((x) => expect(x).toBeLessThanOrEqual(4));
    });
    expect(Array.from(CODE128_PATTERNS[106]!, Number).reduce((a, b) => a + b)).toBe(13);
  });
});

describe('encodeCode128 + สแกนด้วยตัวอ่านอิสระ (ZXing)', () => {
  it.each([
    'ABC-123',
    'SKU-00012345',
    'PJJ123C',
    'Hello World!',
    '1234567890',
    '12345',
    'SKU-00012345678',
    'INV2026120001',
    '0',
    'a',
    '~!@#$%^&*()_+{}|:"<>?`-=[]\\;\',./',
    'TH12345678901234567890X',
  ])('%s', (text) => {
    const r = encodeCode128(text);
    expect(r.ok).toBe(true);
    if (r.ok) expect(scanBars(r.widths, 'CODE_128')).toBe(text);
  });

  it('ตัวเลขล้วนใช้ชุด C (สั้นลงครึ่งหนึ่ง)', () => {
    // Start C + 5 คู่ + Checksum + Stop
    expect(code128Values('1234567890')).toHaveLength(8);
    expect(code128Values('1234567890')[0]).toBe(105);
    // ข้อความผสม: เริ่ม B แล้วสลับไป C เมื่อเจอตัวเลขยาว
    const v = code128Values('INV2026120001');
    expect(v[0]).toBe(104);
    expect(v).toContain(99);
  });

  it('checksum ถูกต้องตามสูตร (ตัวอย่าง PJJ123C)', () => {
    // 104 + 1×48 + 2×42 + 3×42 + 4×17 + 5×18 + 6×19 + 7×35 = 879 → 879 mod 103 = 55
    expect(code128Values('PJJ123C').at(-2)).toBe(55);
  });

  it('ไม่รับภาษาไทยและอักขระควบคุม', () => {
    const r = encodeCode128('ราคา 100');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/ไม่รองรับภาษาไทย/);
    expect(encodeCode128('a\tb').ok).toBe(false);
    expect(encodeCode128('').ok).toBe(false);
    expect(encodeCode128('x'.repeat(81)).ok).toBe(false);
  });
});

describe('EAN-13', () => {
  it('เลขตรวจสอบ', () => {
    expect(eanCheckDigit('590123412345')).toBe(7);
    expect(eanCheckDigit('885000000000')).toBe(3);
    expect(eanCheckDigit('400638133393')).toBe(1);
  });

  it.each(['5901234123457', '8850000000003', '4006381333931', '0000000000000', '9780306406157'])('สแกนได้ตรง: %s', (code) => {
    const r = encodeEan13(code);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.widths.reduce((a, b) => a + b)).toBe(95);
      expect(scanBars(r.widths, 'EAN_13')).toBe(code);
    }
  });

  it('กรอก 12 หลัก ระบบเติมหลักที่ 13 ให้ (ตัวอย่างในหน้าเครื่องมือ)', () => {
    expect(encodeEan13('885-000-000-000')).toMatchObject({ ok: true, text: '8850000000003' });
  });

  it('เลขตรวจสอบผิด / จำนวนหลักผิด / มีตัวอักษร', () => {
    const wrong = encodeEan13('5901234123450');
    expect(wrong.ok).toBe(false);
    if (!wrong.ok) expect(wrong.error).toMatch(/ควรเป็น 7/);
    expect(encodeEan13('12345').ok).toBe(false);
    expect(encodeEan13('59012341234A').ok).toBe(false);
  });
});

describe('layoutBarcode', () => {
  it('ขนาดและตำแหน่งแท่ง', () => {
    const l = layoutBarcode([2, 1, 3], { barHeight: 50, text: 'AB' });
    expect(l.barsWidth).toBe(6);
    expect(l.width).toBe(6 + QUIET * 2);
    expect(l.path).toBe(`M${QUIET} 6h2v50h-2zM${QUIET + 3} 6h3v50h-3z`);
    expect(l.label).toEqual({ text: 'AB', x: l.width / 2, y: 68, size: 11 });
    expect(layoutBarcode([1], { barHeight: 50 }).label).toBeUndefined();
  });
});
