/**
 * ส่วนกลางของตัวสร้าง QR Code และบาร์โค้ด (Pure — ไม่มี DOM)
 * สี, ความต่างของสี (contrast) และชื่อไฟล์
 */
export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** ค่าความสว่างสัมพัทธ์ตาม WCAG */
function luminance(hex: string): number | null {
  if (!HEX_COLOR.test(hex)) return null;
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number | null {
  const la = luminance(a);
  const lb = luminance(b);
  if (la === null || lb === null) return null;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** ขั้นต่ำที่แอปสแกนทั่วไปอ่านได้ (ต่ำกว่านี้ไม่ยอมให้สร้าง) */
export const MIN_SCAN_CONTRAST = 3;

export interface ColorCheck {
  error?: string;
  warning?: string;
}

/** ตรวจว่าสีแท่ง/จุด (fg) กับพื้น (bg) สแกนได้ */
export function checkCodeColors(fg: string, bg: string): ColorCheck {
  const ratio = contrastRatio(fg, bg);
  if (ratio === null) return { error: 'รูปแบบสีไม่ถูกต้อง (ต้องเป็น #RRGGBB)' };
  if (ratio < MIN_SCAN_CONTRAST) {
    return { error: `สีจุดกับสีพื้นใกล้กันเกินไป (ความต่าง ${ratio.toFixed(1)}:1) กล้องจะอ่านไม่ได้ ควรใช้สีเข้มบนพื้นสว่าง` };
  }
  const result: ColorCheck = {};
  if ((luminance(fg) ?? 0) > (luminance(bg) ?? 0)) {
    result.warning = 'สีจุดสว่างกว่าสีพื้น (กลับสี) แอปสแกนบางตัวอ่านไม่ได้ แนะนำสีเข้มบนพื้นสว่าง';
  } else if (ratio < 7) {
    result.warning = `ความต่างของสี ${ratio.toFixed(1)}:1 ค่อนข้างต่ำ ควรทดลองสแกนก่อนพิมพ์จริง`;
  }
  return result;
}

/** ชื่อไฟล์ (ไม่รวมนามสกุล) จากข้อความ — ตัดอักขระที่ใช้ในชื่อไฟล์ไม่ได้ และยาวไม่เกิน 40 ตัวอักษร */
export function codeFileBase(prefix: string, text: string): string {
  const base = text
    .replace(/^[a-z]+:\/*/i, '')
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const short = Array.from(base).slice(0, 40).join('');
  return `${prefix}${short ? `-${short}` : ''}`;
}
