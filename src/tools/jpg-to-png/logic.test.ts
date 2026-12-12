import { describe, expect, it } from 'vitest';
import { checkFiles } from '@/lib/files';
import { RULES, plan } from './logic';

describe('jpg-to-png', () => {
  it('ขนาดภาพเท่าเดิม เป็น PNG ไม่มีการเติมสีพื้น', () => {
    expect(plan({ size: { width: 1920, height: 1080 }, kind: 'jpeg' })).toEqual({
      size: { width: 1920, height: 1080 },
      format: 'png',
      quality: 1,
      background: null,
      notes: [],
    });
  });
  it('รับเฉพาะ JPG — ไฟล์ PNG ที่เปลี่ยนนามสกุลเป็น .jpg ถูกปฏิเสธเพราะตรวจจากเนื้อไฟล์', () => {
    const result = checkFiles(
      [
        { name: 'photo.jpg', size: 1000, kind: 'jpeg' },
        { name: 'fake.jpg', size: 1000, kind: 'png' },
      ],
      RULES,
    );
    expect(result.accepted).toEqual([0]);
    expect(result.errors).toEqual(['"fake.jpg" ไม่ใช่ไฟล์ที่รองรับ (รองรับ JPG)']);
  });
});
