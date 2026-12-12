/**
 * ตัวสร้าง QR Code (Pure — ไม่มี DOM)
 * เข้ารหัสด้วย uqr (MIT, พอร์ตจาก QR Code generator ของ Project Nayuki) — ข้อความไทยเข้ารหัสแบบ UTF-8
 */
import { encode } from 'uqr';
import type { RawValues } from '@/lib/tool-output';

export type QrType = 'text' | 'wifi' | 'phone' | 'email';
export type Ecc = 'L' | 'M' | 'Q' | 'H';
export const ECC_LEVELS: readonly Ecc[] = ['L', 'M', 'Q', 'H'];

/** ขอบว่างรอบ QR ตามมาตรฐาน (4 ช่อง) — ถ้าน้อยกว่านี้บางแอปสแกนไม่ติด */
export const QUIET_ZONE = 4;
export const MAX_TEXT = 2000;
export const PNG_SIZES = [256, 512, 1024, 2048] as const;

export type PayloadResult = { ok: true; payload: string; notes: string[] } | { ok: false; errors: Record<string, string> };

/** Escape อักขระพิเศษของรูปแบบ WIFI: ตามที่แอปสแกน (ZXing) กำหนด */
export function escapeWifi(value: string): string {
  return value.replace(/([\\;,":])/g, '\\$1');
}

function utf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function buildPayload(raw: RawValues): PayloadResult {
  const type = (raw['type'] ?? 'text') as QrType;
  const errors: Record<string, string> = {};
  const notes: string[] = [];

  if (type === 'wifi') {
    const ssid = raw['ssid'] ?? '';
    const security = raw['security'] === 'WEP' || raw['security'] === 'nopass' ? raw['security'] : 'WPA';
    const password = raw['password'] ?? '';
    if (ssid === '') errors['ssid'] = 'กรุณากรอกชื่อ Wi-Fi';
    else if (utf8Bytes(ssid) > 32) errors['ssid'] = 'ชื่อ Wi-Fi ยาวเกิน 32 ไบต์ (ภาษาไทยได้ประมาณ 10 ตัวอักษร)';
    if (security !== 'nopass') {
      if (password === '') errors['password'] = 'กรุณากรอกรหัสผ่าน Wi-Fi';
      else if (security === 'WPA' && (password.length < 8 || password.length > 63))
        errors['password'] = 'รหัสผ่าน WPA/WPA2/WPA3 ต้องยาว 8–63 ตัวอักษร';
    }
    if (Object.keys(errors).length) return { ok: false, errors };
    const parts = [`T:${security}`, `S:${escapeWifi(ssid)}`];
    if (security !== 'nopass') parts.push(`P:${escapeWifi(password)}`);
    if (raw['hidden']) parts.push('H:true');
    return { ok: true, payload: `WIFI:${parts.join(';')};;`, notes };
  }

  if (type === 'phone') {
    const phone = (raw['phone'] ?? '').replace(/[\s\-().]/g, '');
    if (phone === '') errors['phone'] = 'กรุณากรอกเบอร์โทร';
    else if (!/^\+?\d{3,15}$/.test(phone)) errors['phone'] = 'เบอร์โทรต้องเป็นตัวเลข 3–15 หลัก (ขึ้นต้นด้วย + ได้)';
    if (Object.keys(errors).length) return { ok: false, errors };
    return { ok: true, payload: `tel:${phone}`, notes };
  }

  if (type === 'email') {
    const email = (raw['email'] ?? '').trim();
    if (email === '') errors['email'] = 'กรุณากรอกอีเมล';
    else if (!EMAIL.test(email)) errors['email'] = 'รูปแบบอีเมลไม่ถูกต้อง เช่น shop@example.com';
    if (Object.keys(errors).length) return { ok: false, errors };
    const query = [
      ['subject', (raw['subject'] ?? '').trim()],
      ['body', (raw['body'] ?? '').trim()],
    ]
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}=${encodeURIComponent(v!)}`)
      .join('&');
    return { ok: true, payload: `mailto:${email}${query ? `?${query}` : ''}`, notes };
  }

  const text = raw['text'] ?? '';
  if (text.trim() === '') errors['text'] = 'กรุณากรอกข้อความหรือลิงก์';
  else if (text.length > MAX_TEXT) errors['text'] = `ข้อความยาวเกิน ${MAX_TEXT.toLocaleString('th-TH')} ตัวอักษร`;
  if (Object.keys(errors).length) return { ok: false, errors };
  const trimmed = text.trim();
  if (/^www\.[^\s]+\.[^\s]+$/i.test(trimmed)) {
    notes.push('ลิงก์ไม่มี https:// นำหน้า แอปสแกนบางตัวจะแสดงเป็นข้อความแทนการเปิดเว็บ แนะนำให้เติม https://');
  }
  return { ok: true, payload: trimmed, notes };
}

export interface QrMatrix {
  /** ตารางจุด true = สีเข้ม (ไม่รวมขอบว่าง) */
  modules: boolean[][];
  size: number;
  version: number;
}

export function encodeQr(payload: string, ecc: Ecc): { ok: true; qr: QrMatrix } | { ok: false; error: string } {
  try {
    const result = encode(payload, { ecc, border: 0 });
    return { ok: true, qr: { modules: result.data, size: result.size, version: result.version } };
  } catch {
    return {
      ok: false,
      error: 'ข้อมูลยาวเกินกว่าที่ QR Code จะเก็บได้ ลองลดความยาว หรือเลือกระดับกู้ข้อมูลต่ำลง (L) — ภาษาไทยใช้พื้นที่มากกว่าภาษาอังกฤษ 3 เท่า',
    };
  }
}

/**
 * SVG path ของจุดสีเข้ม (รวมจุดที่ติดกันในแถวเป็นสี่เหลี่ยมเดียว ไฟล์เล็กและไม่มีเส้นรอยต่อ)
 * พิกัดเป็นหน่วย "ช่อง" และเลื่อนตามขอบว่าง
 */
export function qrPath(modules: boolean[][], margin = QUIET_ZONE): string {
  const parts: string[] = [];
  modules.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < row.length && row[x]) x++;
      parts.push(`M${start + margin} ${y + margin}h${x - start}v1h${start - x}z`);
    }
  });
  return parts.join('');
}

export function describeQr(qr: QrMatrix, payload: string, ecc: Ecc): string[] {
  const recover: Record<Ecc, string> = { L: '7%', M: '15%', Q: '25%', H: '30%' };
  return [
    `เวอร์ชัน ${qr.version} (${qr.size} × ${qr.size} ช่อง)`,
    `ข้อมูล ${utf8Bytes(payload).toLocaleString('th-TH')} ไบต์ · กู้ข้อมูลได้เมื่อเสียหายถึง ${recover[ecc]}`,
  ];
}
