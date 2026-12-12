import { describe, expect, it } from 'vitest';
import { checkFiles } from '@/lib/files';
import { RULES, parseSettings, plan } from './logic';

const photo = { size: { width: 4000, height: 3000 }, kind: 'jpeg' as const };

describe('parseSettings', () => {
  it('อ่านค่าที่ถูกต้อง (0 = ไม่ย่อ)', () => {
    expect(parseSettings({ format: 'same', quality: '75', maxSide: '0' })).toEqual({
      ok: true,
      settings: { format: 'same', quality: 75, maxSide: null },
    });
    expect(parseSettings({ format: 'webp', quality: '60', maxSide: '1920' })).toEqual({
      ok: true,
      settings: { format: 'webp', quality: 60, maxSide: 1920 },
    });
  });
  it('ปฏิเสธค่านอกตัวเลือก (เช่น ถูกแก้ผ่าน DevTools)', () => {
    const result = parseSettings({ format: 'gif', quality: '5', maxSide: '1234' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(['format', 'maxSide', 'quality']);
  });
});

describe('plan', () => {
  it('ตัวอย่างบนหน้าเว็บ: รูป 4000×3000 ด้านยาวสูงสุด 1920 คุณภาพ 75%', () => {
    const p = plan({ format: 'same', quality: 75, maxSide: 1920 }, photo);
    expect(p).toEqual({ size: { width: 1920, height: 1440 }, format: 'jpeg', quality: 0.75, background: '#ffffff', notes: [] });
  });
  it('ไม่ขยายรูปที่เล็กกว่าขนาดที่เลือก', () => {
    expect(plan({ format: 'same', quality: 75, maxSide: 1920 }, { ...photo, size: { width: 800, height: 600 } }).size).toEqual({
      width: 800,
      height: 600,
    });
  });
  it('PNG "เหมือนต้นฉบับ" คงความโปร่งใสและแจ้งว่าไม่มีการตั้งคุณภาพ', () => {
    const p = plan({ format: 'same', quality: 75, maxSide: null }, { ...photo, kind: 'png' });
    expect(p.format).toBe('png');
    expect(p.background).toBeNull();
    expect(p.notes[0]).toContain('PNG ไม่มีการตั้งคุณภาพ');
  });
  it('PNG → JPG เติมพื้นขาวและแจ้งผู้ใช้', () => {
    const p = plan({ format: 'jpeg', quality: 80, maxSide: null }, { ...photo, kind: 'png' });
    expect(p.background).toBe('#ffffff');
    expect(p.notes.some((n) => n.includes('สีขาว'))).toBe(true);
  });
  it('WebP คงความโปร่งใส', () => {
    expect(plan({ format: 'webp', quality: 80, maxSide: null }, { ...photo, kind: 'png' }).background).toBeNull();
  });
});

describe('RULES', () => {
  it('รับรูปภาพเท่านั้น ไม่เกิน 20 ไฟล์', () => {
    const result = checkFiles([{ name: 'a.pdf', size: 10, kind: 'pdf' }], RULES);
    expect(result.accepted).toEqual([]);
    expect(RULES.maxFiles).toBe(20);
  });
});
