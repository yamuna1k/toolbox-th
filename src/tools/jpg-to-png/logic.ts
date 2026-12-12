import { MB, type FileRules } from '@/lib/files';
import type { ImageInput, ImagePlan } from '@/lib/image';

export const RULES: FileRules = { kinds: ['jpeg'], maxFiles: 20, maxFileBytes: 30 * MB };

/** JPG → PNG: ขนาดภาพเท่าเดิม บันทึกแบบไม่เสียคุณภาพเพิ่ม */
export function plan(input: ImageInput): ImagePlan {
  return { size: { ...input.size }, format: 'png', quality: 1, background: null, notes: [] };
}
