import { describe, expect, it } from 'vitest';
import { checkCodeColors, codeFileBase, contrastRatio } from './code-image';

describe('contrastRatio', () => {
  it('ค่ามาตรฐาน WCAG', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
    expect(contrastRatio('red', '#ffffff')).toBeNull();
  });
});

describe('checkCodeColors', () => {
  it('ดำบนขาวผ่านโดยไม่มีคำเตือน', () => {
    expect(checkCodeColors('#000000', '#ffffff')).toEqual({});
  });
  it('สีใกล้กันเกินไป → ไม่ให้สร้าง', () => {
    expect(checkCodeColors('#cccccc', '#ffffff').error).toMatch(/ใกล้กันเกินไป/);
  });
  it('กลับสี (จุดสว่างบนพื้นเข้ม) → เตือน', () => {
    expect(checkCodeColors('#ffffff', '#000000').warning).toMatch(/กลับสี/);
  });
  it('ความต่างปานกลาง → เตือนให้ทดลองสแกน', () => {
    expect(checkCodeColors('#2563eb', '#ffffff').warning).toMatch(/ทดลองสแกน/);
  });
  it('รูปแบบสีผิด', () => {
    expect(checkCodeColors('#fff', '#ffffff').error).toMatch(/รูปแบบสี/);
  });
});

describe('codeFileBase', () => {
  it('ตัด https:// และอักขระต้องห้าม จำกัดความยาว', () => {
    expect(codeFileBase('qr', 'https://example.com/a?b=1')).toBe('qr-example.com-a-b=1');
    expect(codeFileBase('qr', 'ร้าน กาแฟ: สาขา 1')).toBe('qr-ร้าน-กาแฟ-สาขา-1');
    expect(codeFileBase('barcode', '')).toBe('barcode');
    expect(Array.from(codeFileBase('qr', 'ก'.repeat(100))).length).toBe(43);
  });
});
