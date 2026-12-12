import { MB, type FileRules } from '@/lib/files';
import {
  fitWithin,
  isLossy,
  needsBackground,
  resolveFormat,
  type FormatChoice,
  type ImageInput,
  type ImagePlan,
} from '@/lib/image';
import type { RawValues } from '@/lib/tool-output';
import { parseRequiredNumber } from '@/lib/validation';

export const RULES: FileRules = {
  kinds: ['jpeg', 'png', 'webp', 'gif', 'bmp', 'heic'],
  maxFiles: 20,
  maxFileBytes: 30 * MB,
};

export const FORMAT_CHOICES: readonly FormatChoice[] = ['same', 'jpeg', 'webp', 'png'];
/** ด้านยาวสูงสุด (px) — 0 = ไม่ย่อ */
export const MAX_SIDE_CHOICES = [0, 3840, 2560, 1920, 1280, 800] as const;

export interface Settings {
  format: FormatChoice;
  /** 10–100 */
  quality: number;
  /** null = ไม่ย่อขนาดภาพ */
  maxSide: number | null;
}

export type Parsed = { ok: true; settings: Settings } | { ok: false; errors: Record<string, string> };

export function parseSettings(raw: RawValues): Parsed {
  const errors: Record<string, string> = {};
  const format = (FORMAT_CHOICES as readonly string[]).includes(raw['format'] ?? '') ? (raw['format'] as FormatChoice) : null;
  if (!format) errors['format'] = 'กรุณาเลือกรูปแบบไฟล์';

  const quality = parseRequiredNumber(raw['quality'], { label: 'คุณภาพ', min: 10, max: 100, integer: true });
  if (!quality.ok) errors['quality'] = quality.error;

  const side = Number(raw['maxSide']);
  const maxSide = (MAX_SIDE_CHOICES as readonly number[]).includes(side) ? side : null;
  if (maxSide === null) errors['maxSide'] = 'กรุณาเลือกขนาดภาพ';

  if (Object.keys(errors).length > 0 || !format || !quality.ok || maxSide === null) return { ok: false, errors };
  return { ok: true, settings: { format, quality: quality.value, maxSide: maxSide === 0 ? null : maxSide } };
}

export function plan(settings: Settings, input: ImageInput): ImagePlan {
  const format = resolveFormat(settings.format, input.kind);
  const size = settings.maxSide ? fitWithin(input.size, settings.maxSide, settings.maxSide) : { ...input.size };
  const notes: string[] = [];
  if (!isLossy(format)) {
    notes.push('PNG ไม่มีการตั้งคุณภาพ ไฟล์จะเล็กลงได้จากการย่อขนาดภาพหรือเปลี่ยนเป็น WebP/JPG');
  }
  if (needsBackground(format) && (input.kind === 'png' || input.kind === 'webp' || input.kind === 'gif')) {
    notes.push('ส่วนที่โปร่งใส (ถ้ามี) ถูกเติมเป็นสีขาว เพราะ JPG ไม่รองรับความโปร่งใส');
  }
  return {
    size,
    format,
    quality: settings.quality / 100,
    background: needsBackground(format) ? '#ffffff' : null,
    notes,
  };
}
