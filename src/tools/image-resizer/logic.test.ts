import { describe, expect, it } from 'vitest';
import { parseSettings, plan } from './logic';

const base = { format: 'same', quality: '90' };
const photo = { size: { width: 4000, height: 3000 }, kind: 'jpeg' as const };

function settingsOf(raw: Record<string, string>) {
  const parsed = parseSettings({ ...base, ...raw });
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
  return parsed.settings;
}

describe('parseSettings', () => {
  it('ตรวจเฉพาะช่องที่ใช้ในโหมดที่เลือก', () => {
    expect(parseSettings({ ...base, mode: 'width', width: '1200', height: '' }).ok).toBe(true);
    const missing = parseSettings({ ...base, mode: 'fit', width: '1200', height: '' });
    expect(missing).toEqual({ ok: false, errors: { height: 'กรุณากรอกความสูง' } });
  });
  it('ปฏิเสธพิกเซลไม่เป็นจำนวนเต็ม เกินขีดจำกัด และเปอร์เซ็นต์เป็นศูนย์', () => {
    const r = parseSettings({ ...base, mode: 'exact', width: '12.5', height: '20000' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors['width']).toBe('ความกว้างต้องเป็นจำนวนเต็ม');
      expect(r.errors['height']).toBe('ความสูงต้องไม่เกิน 16,384');
    }
    expect(parseSettings({ ...base, mode: 'percent', percent: '0' })).toEqual({
      ok: false,
      errors: { percent: 'เปอร์เซ็นต์ต้องไม่น้อยกว่า 1' },
    });
  });
});

describe('plan', () => {
  it('ตัวอย่าง: รูปสินค้า 4000×3000 กำหนดความกว้าง 1200 px', () => {
    const p = plan(settingsOf({ mode: 'width', width: '1200' }), photo);
    expect(p.size).toEqual({ width: 1200, height: 900 });
    expect(p.format).toBe('jpeg');
    expect(p.notes).toEqual([]);
  });
  it('ตัวอย่าง: รูปโปรไฟล์บังคับขนาด 400×400 แจ้งว่าสัดส่วนเปลี่ยน', () => {
    const p = plan(settingsOf({ mode: 'exact', width: '400', height: '400' }), photo);
    expect(p.size).toEqual({ width: 400, height: 400 });
    expect(p.notes).toContain('สัดส่วนภาพเปลี่ยนจากต้นฉบับ ภาพอาจดูยืดหรือบีบ');
  });
  it('ตัวอย่าง: ลดเหลือ 50% ของภาพหน้าจอ 1080×1920', () => {
    const p = plan(settingsOf({ mode: 'percent', percent: '50' }), { size: { width: 1080, height: 1920 }, kind: 'png' });
    expect(p.size).toEqual({ width: 540, height: 960 });
    expect(p.format).toBe('png');
    expect(p.quality).toBe(1);
    expect(p.background).toBeNull();
  });
  it('เตือนเมื่อขยายใหญ่กว่าต้นฉบับ', () => {
    const p = plan(settingsOf({ mode: 'height', height: '6000' }), photo);
    expect(p.size).toEqual({ width: 8000, height: 6000 });
    expect(p.notes[0]).toContain('ขยายใหญ่กว่าต้นฉบับ');
  });
});
