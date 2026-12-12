import { describe, expect, it } from 'vitest';
import { MB, checkFiles, describeSizeChange, formatBytes, moveItem, outputName, sizeChangePercent, sniffKind } from './files';

const bytes = (...values: (number | string)[]) =>
  new Uint8Array(values.flatMap((v) => (typeof v === 'string' ? [...v].map((c) => c.charCodeAt(0)) : [v])));

describe('sniffKind', () => {
  it('ระบุชนิดจากเนื้อไฟล์', () => {
    expect(sniffKind(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('jpeg');
    expect(sniffKind(bytes(0x89, 'PNG', 0x0d, 0x0a, 0x1a, 0x0a))).toBe('png');
    expect(sniffKind(bytes('RIFF', 0, 0, 0, 0, 'WEBPVP8 '))).toBe('webp');
    expect(sniffKind(bytes('GIF89a'))).toBe('gif');
    expect(sniffKind(bytes('BM', 0, 0))).toBe('bmp');
    expect(sniffKind(bytes(0, 0, 0, 24, 'ftypheic'))).toBe('heic');
    expect(sniffKind(bytes('%PDF-1.7\n'))).toBe('pdf');
    expect(sniffKind(bytes(0xef, 0xbb, 0xbf, '%PDF-1.4'))).toBe('pdf');
  });
  it('ไม่เชื่อนามสกุล: ไฟล์ข้อความหรือไฟล์สั้นเกินไปคืน null', () => {
    expect(sniffKind(bytes('hello world'))).toBeNull();
    expect(sniffKind(bytes(0xff, 0xd8))).toBeNull();
    expect(sniffKind(new Uint8Array())).toBeNull();
  });
});

describe('formatBytes / sizeChange', () => {
  it('แสดงหน่วยที่อ่านง่าย', () => {
    expect(formatBytes(0)).toBe('0 ไบต์');
    expect(formatBytes(1023)).toBe('1023 ไบต์');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(2.5 * MB)).toBe('2.5 MB');
    expect(formatBytes(150 * MB)).toBe('150 MB');
    expect(formatBytes(-1)).toBe('—');
  });
  it('คำนวณเปอร์เซ็นต์ที่เปลี่ยน', () => {
    expect(sizeChangePercent(1000, 250)).toBe(-75);
    expect(sizeChangePercent(1000, 1100)).toBe(10);
    expect(sizeChangePercent(0, 10)).toBe(0);
    expect(describeSizeChange(2048, 1024)).toBe('2 KB → 1 KB (เล็กลง 50%)');
    expect(describeSizeChange(1024, 1536)).toBe('1 KB → 1.5 KB (ใหญ่ขึ้น 50%)');
  });
});

describe('outputName', () => {
  it('เปลี่ยนนามสกุลและเติม suffix', () => {
    expect(outputName('รูป ทริป.JPG', 'png')).toBe('รูป ทริป.png');
    expect(outputName('scan.final.pdf', 'pdf', '-compressed')).toBe('scan.final-compressed.pdf');
  });
  it('ลบ path และอักขระที่ใช้ในชื่อไฟล์ไม่ได้', () => {
    expect(outputName('C:\\fake\\a<b>:c.png', 'jpg')).toBe('a_b_c.jpg');
    expect(outputName('.png', 'jpg')).toBe('file.jpg');
  });
});

describe('checkFiles', () => {
  const rules = { kinds: ['jpeg', 'png'] as const, maxFiles: 2, maxFileBytes: 10 * MB };

  it('รับเฉพาะชนิด ขนาด และจำนวนที่กำหนด พร้อมบอกเหตุผล', () => {
    const result = checkFiles(
      [
        { name: 'a.jpg', size: 100, kind: 'jpeg' },
        { name: 'doc.pdf', size: 100, kind: 'pdf' },
        { name: 'big.png', size: 11 * MB, kind: 'png' },
        { name: 'empty.png', size: 0, kind: 'png' },
        { name: 'b.png', size: 100, kind: 'png' },
        { name: 'c.png', size: 100, kind: 'png' },
      ],
      rules,
    );
    expect(result.accepted).toEqual([0, 4]);
    expect(result.errors).toEqual([
      '"doc.pdf" ไม่ใช่ไฟล์ที่รองรับ (รองรับ JPG, PNG)',
      '"big.png" ใหญ่เกินไป (11 MB) สูงสุดไฟล์ละ 10 MB',
      '"empty.png" เป็นไฟล์ว่าง',
      'เลือกได้สูงสุด 2 ไฟล์ — ข้าม 1 ไฟล์',
    ]);
  });

  it('นับรวมไฟล์ที่มีอยู่แล้ว และตรวจขนาดรวม', () => {
    const result = checkFiles(
      [
        { name: 'x.png', size: 6 * MB, kind: 'png' },
        { name: 'y.png', size: 1 * MB, kind: 'png' },
      ],
      { ...rules, maxFiles: 5, maxTotalBytes: 10 * MB },
      { count: 1, bytes: 5 * MB },
    );
    expect(result.accepted).toEqual([1]);
    expect(result.errors).toEqual(['"x.png" ทำให้ขนาดรวมเกิน 10 MB']);
  });
});

describe('moveItem', () => {
  it('ย้ายรายการโดยไม่แก้รายการเดิม', () => {
    const list = ['a', 'b', 'c'];
    expect(moveItem(list, 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveItem(list, 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(list, 0, 5)).toEqual(['a', 'b', 'c']);
    expect(list).toEqual(['a', 'b', 'c']);
  });
});
