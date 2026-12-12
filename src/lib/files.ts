/**
 * Shared file utilities (Pure — ทดสอบได้ใน Node)
 * ใช้ร่วมกันโดยเครื่องมือรูปภาพและ PDF: ตรวจชนิดไฟล์จาก "เนื้อไฟล์" (ไม่เชื่อนามสกุล),
 * ตรวจขนาด/จำนวน, ตั้งชื่อไฟล์ผลลัพธ์ และแสดงขนาดไฟล์
 */

export type FileKind = 'jpeg' | 'png' | 'webp' | 'gif' | 'bmp' | 'heic' | 'pdf';

export const KIND_LABEL: Record<FileKind, string> = {
  jpeg: 'JPG',
  png: 'PNG',
  webp: 'WebP',
  gif: 'GIF',
  bmp: 'BMP',
  heic: 'HEIC',
  pdf: 'PDF',
};

/** จำนวนไบต์แรกที่ต้องอ่านเพื่อระบุชนิดไฟล์ */
export const SNIFF_BYTES = 32;

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

/** ระบุชนิดไฟล์จาก Magic bytes — คืน null ถ้าไม่รู้จัก */
export function sniffKind(head: Uint8Array): FileKind | null {
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'jpeg';
  if (head.length >= 8 && ascii(head, 0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (head.length >= 12 && ascii(head, 0, 4) === 'RIFF' && ascii(head, 8, 4) === 'WEBP') return 'webp';
  if (head.length >= 6 && (ascii(head, 0, 6) === 'GIF87a' || ascii(head, 0, 6) === 'GIF89a')) return 'gif';
  if (head.length >= 2 && ascii(head, 0, 2) === 'BM') return 'bmp';
  if (head.length >= 12 && ascii(head, 4, 4) === 'ftyp') {
    const brand = ascii(head, 8, 4);
    if (['heic', 'heix', 'hevc', 'heim', 'heis', 'mif1', 'msf1'].includes(brand)) return 'heic';
  }
  // PDF: "%PDF-" อาจมีข้อมูลขยะนำหน้าได้ไม่เกิน 1024 ไบต์ตามสเปก — ตรวจในส่วนที่อ่านมา
  const text = ascii(head, 0, head.length);
  if (text.includes('%PDF-')) return 'pdf';
  return null;
}

const UNITS = ['ไบต์', 'KB', 'MB', 'GB'] as const;

/** 1536 → "1.5 KB" (ฐาน 1024 เหมือนที่ระบบปฏิบัติการส่วนใหญ่แสดง) */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} ไบต์`;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${Number(value.toFixed(digits)).toLocaleString('en-US')} ${UNITS[unit]}`;
}

/** เปอร์เซ็นต์ที่เปลี่ยนไป: ติดลบ = เล็กลง เช่น 1000 → 250 = -75 */
export function sizeChangePercent(before: number, after: number): number {
  if (before <= 0) return 0;
  return Math.round(((after - before) / before) * 1000) / 10;
}

/** ข้อความสรุปขนาด เช่น "2.4 MB → 612 KB (เล็กลง 75.1%)" */
export function describeSizeChange(before: number, after: number): string {
  const pct = sizeChangePercent(before, after);
  const change = pct < 0 ? `เล็กลง ${Math.abs(pct)}%` : pct > 0 ? `ใหญ่ขึ้น ${pct}%` : 'เท่าเดิม';
  return `${formatBytes(before)} → ${formatBytes(after)} (${change})`;
}

/**
 * ชื่อไฟล์ผลลัพธ์: ตัดนามสกุลเดิม ลบอักขระที่ใช้ไม่ได้ในชื่อไฟล์ เติม suffix และนามสกุลใหม่
 * outputName('รูป ทริป.JPG', 'png') → 'รูป ทริป.png'
 */
export function outputName(original: string, ext: string, suffix = ''): string {
  const base = original
    .replace(/^.*[\\/]/, '')
    .replace(/\.[^.]{1,5}$/, '')
    .replace(/[\u0000-\u001f<>:"/\\|?*]+/g, '_')
    .trim()
    .slice(0, 120);
  return `${base || 'file'}${suffix}.${ext}`;
}

export interface FileRules {
  kinds: readonly FileKind[];
  maxFiles: number;
  maxFileBytes: number;
  /** ขนาดรวมสูงสุดของทุกไฟล์ (ถ้ามี) */
  maxTotalBytes?: number;
}

export interface CandidateFile {
  name: string;
  size: number;
  kind: FileKind | null;
}

export interface FileCheck {
  /** index ของไฟล์ที่รับได้ (ตามลำดับที่เลือก) */
  accepted: number[];
  /** ข้อความแจ้งไฟล์ที่ไม่รับ (ภาษาไทย พร้อมชื่อไฟล์) */
  errors: string[];
}

export function kindList(kinds: readonly FileKind[]): string {
  return [...new Set(kinds.map((k) => KIND_LABEL[k]))].join(', ');
}

/** ตรวจไฟล์ที่ผู้ใช้เลือก โดยนับรวมไฟล์ที่มีอยู่แล้วในรายการ */
export function checkFiles(
  files: readonly CandidateFile[],
  rules: FileRules,
  existing: { count: number; bytes: number } = { count: 0, bytes: 0 },
): FileCheck {
  const accepted: number[] = [];
  const errors: string[] = [];
  let count = existing.count;
  let total = existing.bytes;
  let skippedForCount = 0;

  files.forEach((file, index) => {
    if (file.size === 0) {
      errors.push(`"${file.name}" เป็นไฟล์ว่าง`);
      return;
    }
    if (!file.kind || !rules.kinds.includes(file.kind)) {
      errors.push(`"${file.name}" ไม่ใช่ไฟล์ที่รองรับ (รองรับ ${kindList(rules.kinds)})`);
      return;
    }
    if (file.size > rules.maxFileBytes) {
      errors.push(`"${file.name}" ใหญ่เกินไป (${formatBytes(file.size)}) สูงสุดไฟล์ละ ${formatBytes(rules.maxFileBytes)}`);
      return;
    }
    if (count >= rules.maxFiles) {
      skippedForCount += 1;
      return;
    }
    if (rules.maxTotalBytes !== undefined && total + file.size > rules.maxTotalBytes) {
      errors.push(`"${file.name}" ทำให้ขนาดรวมเกิน ${formatBytes(rules.maxTotalBytes)}`);
      return;
    }
    accepted.push(index);
    count += 1;
    total += file.size;
  });

  if (skippedForCount > 0) {
    errors.push(`เลือกได้สูงสุด ${rules.maxFiles} ไฟล์ — ข้าม ${skippedForCount} ไฟล์`);
  }
  return { accepted, errors };
}

/** ย้ายรายการขึ้น/ลง (ใช้เรียงลำดับไฟล์) — คืนรายการใหม่ ไม่แก้ของเดิม */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length || to < 0 || to >= list.length || from === to) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item as T);
  return next;
}

export const MB = 1024 * 1024;
