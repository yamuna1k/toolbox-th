import { MB, formatBytes, sizeChangePercent, type FileRules } from '@/lib/files';
import type { RawValues } from '@/lib/tool-output';

export const RULES: FileRules = { kinds: ['pdf'], maxFiles: 1, maxFileBytes: 150 * MB };

export const LEVELS = {
  light: { label: 'บีบอัดน้อย (คุณภาพสูง)', quality: 0.85, maxSide: 3000 },
  recommended: { label: 'แนะนำ (สมดุล)', quality: 0.7, maxSide: 2000 },
  strong: { label: 'บีบอัดมาก (ไฟล์เล็กที่สุด)', quality: 0.5, maxSide: 1400 },
} as const;
export type Level = keyof typeof LEVELS;

export type Parsed = { ok: true; level: Level } | { ok: false; errors: Record<string, string> };

export function parseSettings(raw: RawValues): Parsed {
  const level = raw['level'] ?? '';
  return level in LEVELS ? { ok: true, level: level as Level } : { ok: false, errors: { level: 'กรุณาเลือกระดับการบีบอัด' } };
}

export interface Outcome {
  /** ไฟล์ใหม่เล็กลงจนคุ้มที่จะใช้ (อย่างน้อย 1%) */
  useful: boolean;
  lines: string[];
}

/** สรุปผลให้ผู้ใช้ — บอกตรง ๆ เมื่อบีบอัดไม่ได้ผล */
export function describeOutcome(before: number, after: number, images: number, replaced: number): Outcome {
  const pct = sizeChangePercent(before, after);
  const useful = after < before * 0.99;
  const lines = [
    useful ? `ขนาดไฟล์: ${formatBytes(before)} → ${formatBytes(after)} (เล็กลง ${Math.abs(pct)}%)` : `ขนาดไฟล์เดิม ${formatBytes(before)}`,
    images === 0 ? 'ไม่พบรูปภาพในไฟล์นี้' : `บีบอัดรูปใหม่ ${replaced} จาก ${images} รูป`,
  ];
  if (!useful) {
    lines.push(
      images === 0
        ? 'PDF ที่มีแต่ข้อความถูกบีบอัดมาแล้วโดยปกติ จึงเล็กลงไม่ได้อีก แนะนำให้ใช้ไฟล์เดิม'
        : 'บีบอัดแล้วไม่เล็กลง (รูปอาจถูกบีบอัดมาแล้ว หรือใช้ระบบสีที่เครื่องมือนี้ไม่แปลง) แนะนำให้ใช้ไฟล์เดิม หรือลองระดับ "บีบอัดมาก"',
    );
  }
  return { useful, lines };
}
