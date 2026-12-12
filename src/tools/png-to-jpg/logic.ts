import { MB, type FileRules } from '@/lib/files';
import { parseHexColor, type ImageInput, type ImagePlan } from '@/lib/image';
import type { RawValues } from '@/lib/tool-output';
import { parseRequiredNumber } from '@/lib/validation';

export const RULES: FileRules = { kinds: ['png'], maxFiles: 20, maxFileBytes: 30 * MB };

export interface Settings {
  quality: number;
  /** สีแทนส่วนโปร่งใส #rrggbb */
  background: string;
}

export type Parsed = { ok: true; settings: Settings } | { ok: false; errors: Record<string, string> };

export function parseSettings(raw: RawValues): Parsed {
  const quality = parseRequiredNumber(raw['quality'], { label: 'คุณภาพ', min: 10, max: 100, integer: true });
  if (!quality.ok) return { ok: false, errors: { quality: quality.error } };
  return { ok: true, settings: { quality: quality.value, background: parseHexColor(raw['background']) } };
}

export function plan(settings: Settings, input: ImageInput): ImagePlan {
  return {
    size: { ...input.size },
    format: 'jpeg',
    quality: settings.quality / 100,
    background: settings.background,
    notes: [],
  };
}
