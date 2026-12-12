import { describe, expect, it } from 'vitest';
import { MB } from '@/lib/files';
import { LEVELS, describeOutcome, parseSettings } from './logic';

describe('parseSettings', () => {
  it('รับเฉพาะระดับที่มีอยู่', () => {
    expect(parseSettings({ level: 'recommended' })).toEqual({ ok: true, level: 'recommended' });
    expect(parseSettings({ level: 'max' })).toEqual({ ok: false, errors: { level: 'กรุณาเลือกระดับการบีบอัด' } });
  });
  it('ระดับยิ่งแรง คุณภาพและขนาดภาพยิ่งต่ำ', () => {
    expect(LEVELS.light.quality).toBeGreaterThan(LEVELS.recommended.quality);
    expect(LEVELS.recommended.quality).toBeGreaterThan(LEVELS.strong.quality);
    expect(LEVELS.recommended.maxSide).toBeGreaterThan(LEVELS.strong.maxSide);
  });
});

describe('describeOutcome', () => {
  it('ตัวอย่าง: ไฟล์สแกน 12 MB เหลือ 3 MB', () => {
    expect(describeOutcome(12 * MB, 3 * MB, 10, 10)).toEqual({
      useful: true,
      lines: ['ขนาดไฟล์: 12 MB → 3 MB (เล็กลง 75%)', 'บีบอัดรูปใหม่ 10 จาก 10 รูป'],
    });
  });
  it('บอกตรง ๆ เมื่อไฟล์ไม่เล็กลง และแนะนำให้ใช้ไฟล์เดิม', () => {
    const textOnly = describeOutcome(200_000, 201_000, 0, 0);
    expect(textOnly.useful).toBe(false);
    expect(textOnly.lines).toContain('ไม่พบรูปภาพในไฟล์นี้');
    expect(textOnly.lines.at(-1)).toContain('แนะนำให้ใช้ไฟล์เดิม');
    expect(describeOutcome(1_000_000, 995_000, 3, 0).useful).toBe(false);
  });
});
