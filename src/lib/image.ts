/**
 * Image math (Pure — ทดสอบได้ใน Node): คำนวณขนาดพิกเซล รูปแบบไฟล์ผลลัพธ์
 * งานที่ต้องใช้ Canvas อยู่ใน image-browser.ts
 */
import type { FileKind } from './files';

export type OutputFormat = 'jpeg' | 'png' | 'webp';
export type FormatChoice = 'same' | OutputFormat;

export const FORMAT_MIME: Record<OutputFormat, string> = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
export const FORMAT_EXT: Record<OutputFormat, string> = { jpeg: 'jpg', png: 'png', webp: 'webp' };
export const FORMAT_LABEL: Record<OutputFormat, string> = { jpeg: 'JPG', png: 'PNG', webp: 'WebP' };

/** รูปต้นฉบับที่ใหญ่กว่านี้ไม่ประมวลผล (ใช้หน่วยความจำ ~400 MB ขึ้นไป) */
export const MAX_SOURCE_PIXELS = 100_000_000;
/** ขนาด Canvas ที่ทุกเบราว์เซอร์รองรับ (Safari บน iPhone/iPad จำกัดราว 16.7 ล้านพิกเซล) */
export const SAFE_CANVAS_PIXELS = 16_777_216;
/** ความกว้าง/สูงสูงสุดที่รับจากผู้ใช้ */
export const MAX_DIMENSION = 16_384;

export interface Size {
  width: number;
  height: number;
}

const clampPx = (n: number) => Math.max(1, Math.round(n));

/** ย่อให้อยู่ในกรอบ maxW × maxH โดยรักษาสัดส่วน (ไม่ขยาย ยกเว้น allowUpscale) */
export function fitWithin(size: Size, maxW: number, maxH: number, allowUpscale = false): Size {
  const scale = Math.min(maxW / size.width, maxH / size.height);
  if (scale >= 1 && !allowUpscale) return { ...size };
  return { width: clampPx(size.width * scale), height: clampPx(size.height * scale) };
}

/** ย่อให้จำนวนพิกเซลรวมไม่เกิน limit โดยรักษาสัดส่วน */
export function capPixels(size: Size, limit: number): Size {
  const pixels = size.width * size.height;
  if (pixels <= limit) return { ...size };
  const scale = Math.sqrt(limit / pixels);
  let width = Math.max(1, Math.floor(size.width * scale));
  let height = Math.max(1, Math.floor(size.height * scale));
  while (width * height > limit) {
    if (width >= height) width -= 1;
    else height -= 1;
  }
  return { width, height };
}

export type ResizeSpec =
  | { mode: 'width'; width: number }
  | { mode: 'height'; height: number }
  | { mode: 'fit'; width: number; height: number }
  | { mode: 'exact'; width: number; height: number }
  | { mode: 'percent'; percent: number };

/** คำนวณขนาดใหม่ตามวิธีที่เลือก */
export function resizeDims(size: Size, spec: ResizeSpec): Size {
  switch (spec.mode) {
    case 'width':
      return { width: clampPx(spec.width), height: clampPx((size.height * spec.width) / size.width) };
    case 'height':
      return { width: clampPx((size.width * spec.height) / size.height), height: clampPx(spec.height) };
    case 'fit':
      return fitWithin(size, spec.width, spec.height, true);
    case 'exact':
      return { width: clampPx(spec.width), height: clampPx(spec.height) };
    case 'percent':
      return { width: clampPx((size.width * spec.percent) / 100), height: clampPx((size.height * spec.percent) / 100) };
  }
}

/**
 * รูปแบบไฟล์ผลลัพธ์เมื่อเลือก "เหมือนต้นฉบับ"
 * เบราว์เซอร์บันทึกได้เฉพาะ JPG, PNG และ WebP — GIF/BMP บันทึกเป็น PNG (ไม่เสียคุณภาพ), HEIC เป็น JPG
 */
export function resolveFormat(choice: FormatChoice, kind: FileKind): OutputFormat {
  if (choice !== 'same') return choice;
  if (kind === 'jpeg' || kind === 'heic') return 'jpeg';
  if (kind === 'webp') return 'webp';
  return 'png';
}

/** รูปแบบที่ไม่มีความโปร่งใส ต้องเติมสีพื้นหลัง */
export function needsBackground(format: OutputFormat): boolean {
  return format === 'jpeg';
}

/** รูปแบบที่ปรับคุณภาพได้ */
export function isLossy(format: OutputFormat): boolean {
  return format !== 'png';
}

export function formatSize(size: Size): string {
  return `${size.width.toLocaleString('en-US')} × ${size.height.toLocaleString('en-US')} px`;
}

/** แผนการประมวลผลรูป 1 ไฟล์ — logic.ts ของเครื่องมือรูปภาพคืนค่านี้ (ทดสอบได้โดยไม่ต้องใช้ Canvas) */
export interface ImagePlan {
  size: Size;
  format: OutputFormat;
  /** 0–1 */
  quality: number;
  /** สีพื้นแทนส่วนโปร่งใส (null = คงความโปร่งใส) */
  background: string | null;
  /** หมายเหตุที่ต้องแจ้งผู้ใช้ เช่น "ขยายรูปเกินขนาดเดิม" */
  notes: string[];
}

export interface ImageInput {
  size: Size;
  kind: FileKind;
}

/** #RRGGBB เท่านั้น (ค่าจาก <input type="color">) */
export function parseHexColor(value: string | undefined, fallback = '#ffffff'): string {
  return value && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
}
