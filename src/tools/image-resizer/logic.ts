import { MB, type FileRules } from '@/lib/files';
import {
  MAX_DIMENSION,
  isLossy,
  needsBackground,
  resizeDims,
  resolveFormat,
  type FormatChoice,
  type ImageInput,
  type ImagePlan,
  type ResizeSpec,
} from '@/lib/image';
import type { RawValues } from '@/lib/tool-output';
import { parseRequiredNumber } from '@/lib/validation';

export const RULES: FileRules = {
  kinds: ['jpeg', 'png', 'webp', 'gif', 'bmp', 'heic'],
  maxFiles: 20,
  maxFileBytes: 30 * MB,
};

export const MODES = ['width', 'height', 'fit', 'exact', 'percent'] as const;
export type Mode = (typeof MODES)[number];
export const FORMAT_CHOICES: readonly FormatChoice[] = ['same', 'jpeg', 'png', 'webp'];

/** ช่องที่ใช้ในแต่ละโหมด (ใช้ทั้งตรวจค่าและซ่อน/แสดงช่องบนหน้าเว็บ) */
export const MODE_FIELDS: Record<Mode, readonly ('width' | 'height' | 'percent')[]> = {
  width: ['width'],
  height: ['height'],
  fit: ['width', 'height'],
  exact: ['width', 'height'],
  percent: ['percent'],
};

export interface Settings {
  spec: ResizeSpec;
  format: FormatChoice;
  quality: number;
}

export type Parsed = { ok: true; settings: Settings } | { ok: false; errors: Record<string, string> };

export function parseSettings(raw: RawValues): Parsed {
  const errors: Record<string, string> = {};
  const mode = (MODES as readonly string[]).includes(raw['mode'] ?? '') ? (raw['mode'] as Mode) : null;
  if (!mode) return { ok: false, errors: { mode: 'กรุณาเลือกวิธีปรับขนาด' } };

  const px = (name: 'width' | 'height', label: string) => {
    const r = parseRequiredNumber(raw[name], { label, min: 1, max: MAX_DIMENSION, integer: true });
    if (!r.ok) errors[name] = r.error;
    return r.ok ? r.value : 0;
  };
  const fields = MODE_FIELDS[mode];
  const width = fields.includes('width') ? px('width', 'ความกว้าง') : 0;
  const height = fields.includes('height') ? px('height', 'ความสูง') : 0;
  let percent = 0;
  if (fields.includes('percent')) {
    const r = parseRequiredNumber(raw['percent'], { label: 'เปอร์เซ็นต์', min: 1, max: 1000 });
    if (r.ok) percent = r.value;
    else errors['percent'] = r.error;
  }

  const format = (FORMAT_CHOICES as readonly string[]).includes(raw['format'] ?? '') ? (raw['format'] as FormatChoice) : null;
  if (!format) errors['format'] = 'กรุณาเลือกรูปแบบไฟล์';
  const quality = parseRequiredNumber(raw['quality'], { label: 'คุณภาพ', min: 10, max: 100, integer: true });
  if (!quality.ok) errors['quality'] = quality.error;

  if (Object.keys(errors).length > 0 || !format || !quality.ok) return { ok: false, errors };

  const spec: ResizeSpec =
    mode === 'width'
      ? { mode, width }
      : mode === 'height'
        ? { mode, height }
        : mode === 'percent'
          ? { mode, percent }
          : { mode, width, height };
  return { ok: true, settings: { spec, format, quality: quality.value } };
}

export function plan(settings: Settings, input: ImageInput): ImagePlan {
  const size = resizeDims(input.size, settings.spec);
  const format = resolveFormat(settings.format, input.kind);
  const notes: string[] = [];
  if (size.width > input.size.width || size.height > input.size.height) {
    notes.push('ภาพถูกขยายใหญ่กว่าต้นฉบับ รายละเอียดจะไม่เพิ่มขึ้นและอาจดูไม่คมชัด');
  }
  if (settings.spec.mode === 'exact') {
    const before = input.size.width / input.size.height;
    const after = size.width / size.height;
    if (Math.abs(after - before) / before > 0.01) notes.push('สัดส่วนภาพเปลี่ยนจากต้นฉบับ ภาพอาจดูยืดหรือบีบ');
  }
  if (needsBackground(format) && input.kind !== 'jpeg' && input.kind !== 'heic') {
    notes.push('ส่วนที่โปร่งใส (ถ้ามี) ถูกเติมเป็นสีขาว เพราะ JPG ไม่รองรับความโปร่งใส');
  }
  return {
    size,
    format,
    quality: isLossy(format) ? settings.quality / 100 : 1,
    background: needsBackground(format) ? '#ffffff' : null,
    notes,
  };
}
