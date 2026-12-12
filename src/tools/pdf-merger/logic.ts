import { MB, type FileRules } from '@/lib/files';

/** ขนาดรวมจำกัดเพื่อไม่ให้หน่วยความจำของมือถือเต็ม (ไฟล์ทั้งหมดต้องอยู่ในหน่วยความจำพร้อมกัน) */
export const RULES: FileRules = { kinds: ['pdf'], maxFiles: 30, maxFileBytes: 100 * MB, maxTotalBytes: 200 * MB };
export const MIN_FILES = 2;

/** ชื่อไฟล์ผลลัพธ์: ตามไฟล์แรก เช่น "ใบสมัคร-merged.pdf" */
export function mergedName(firstName: string | undefined): string {
  const base = (firstName ?? '')
    .replace(/^.*[\\/]/, '')
    .replace(/\.pdf$/i, '')
    .replace(/[\u0000-\u001f<>:"/\\|?*]+/g, '_')
    .trim()
    .slice(0, 100);
  return `${base || 'merged'}-merged.pdf`;
}

/** "3 ไฟล์ รวม 12 หน้า" */
export function mergeSummary(fileCount: number, pageCount: number): string {
  return `รวม ${fileCount} ไฟล์ ได้ ${pageCount} หน้า`;
}
