import { describe, expect, it } from 'vitest';
import { MB, checkFiles } from '@/lib/files';
import { RULES, mergeSummary, mergedName } from './logic';

describe('pdf-merger', () => {
  it('ตั้งชื่อไฟล์ผลลัพธ์ตามไฟล์แรก', () => {
    expect(mergedName('ใบสมัคร.PDF')).toBe('ใบสมัคร-merged.pdf');
    expect(mergedName('../a:b.pdf')).toBe('a_b-merged.pdf');
    expect(mergedName(undefined)).toBe('merged-merged.pdf');
  });

  it('สรุปผล', () => {
    expect(mergeSummary(2, 5)).toBe('รวม 2 ไฟล์ ได้ 5 หน้า');
  });

  it('รับเฉพาะ PDF และจำกัดขนาดรวม 200 MB', () => {
    const result = checkFiles(
      [
        { name: 'a.pdf', size: 90 * MB, kind: 'pdf' },
        { name: 'b.pdf', size: 90 * MB, kind: 'pdf' },
        { name: 'c.pdf', size: 30 * MB, kind: 'pdf' },
        { name: 'photo.jpg', size: 1 * MB, kind: 'jpeg' },
      ],
      RULES,
    );
    expect(result.accepted).toEqual([0, 1]);
    expect(result.errors).toEqual(['"c.pdf" ทำให้ขนาดรวมเกิน 200 MB', '"photo.jpg" ไม่ใช่ไฟล์ที่รองรับ (รองรับ PDF)']);
  });
});
