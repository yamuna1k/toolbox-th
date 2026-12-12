import { describe, expect, it } from 'vitest';
import { scanQr } from '@/lib/__fixtures__/scan';
import { buildPayload, describeQr, encodeQr, escapeWifi, qrPath, type Ecc } from './logic';

function roundTrip(payload: string, ecc: Ecc = 'M') {
  const result = encodeQr(payload, ecc);
  if (!result.ok) throw new Error(result.error);
  return { text: scanQr(result.qr.modules), qr: result.qr };
}

describe('encodeQr + สแกนด้วยตัวอ่านอิสระ (ZXing)', () => {
  it.each([
    ['ลิงก์', 'https://toolbox-th.toolboxth.workers.dev/tools/qr-code-generator/'],
    ['ภาษาไทย (UTF-8)', 'สวัสดีครับ ร้านเปิด 8:00–20:00 น.'],
    ['ตัวเลข', '0812345678'],
    ['อีโมจิ', 'ขอบคุณ 🙏'],
  ])('%s', (_label, payload) => {
    for (const ecc of ['L', 'M', 'Q', 'H'] as const) expect(roundTrip(payload, ecc).text).toBe(payload);
  });

  it('ตัวอย่างในหน้าเครื่องมือ: ลิงก์สั้นได้เวอร์ชัน 2 ที่ระดับ M', () => {
    const { qr } = roundTrip('https://example.com', 'M');
    expect(qr.version).toBe(2);
    expect(qr.size).toBe(25);
  });

  it('ข้อมูลยาวเกินความจุ: แจ้ง Error ภาษาไทย ไม่ throw', () => {
    const result = encodeQr('ก'.repeat(1500), 'H');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/ยาวเกิน/);
    expect(encodeQr('ก'.repeat(900), 'L').ok).toBe(true);
  });
});

describe('buildPayload', () => {
  it('Wi-Fi WPA พร้อม escape อักขระพิเศษ และสแกนกลับได้ตรง', () => {
    const r = buildPayload({ type: 'wifi', ssid: 'Cafe;Free', security: 'WPA', password: 'pass:1234', hidden: '' });
    expect(r).toEqual({ ok: true, payload: 'WIFI:T:WPA;S:Cafe\\;Free;P:pass\\:1234;;', notes: [] });
    if (r.ok) expect(roundTrip(r.payload).text).toBe(r.payload);
  });

  it('Wi-Fi ไม่มีรหัสผ่าน / ซ่อนชื่อเครือข่าย / ชื่อภาษาไทย', () => {
    expect(buildPayload({ type: 'wifi', ssid: 'ร้านกาแฟ', security: 'nopass', password: 'ignored', hidden: '1' })).toMatchObject({
      ok: true,
      payload: 'WIFI:T:nopass;S:ร้านกาแฟ;H:true;;',
    });
  });

  it('Wi-Fi ตรวจค่า', () => {
    expect(buildPayload({ type: 'wifi', ssid: '', security: 'WPA', password: '' })).toEqual({
      ok: false,
      errors: { ssid: 'กรุณากรอกชื่อ Wi-Fi', password: 'กรุณากรอกรหัสผ่าน Wi-Fi' },
    });
    expect(buildPayload({ type: 'wifi', ssid: 'a', security: 'WPA', password: '1234567' })).toMatchObject({ ok: false });
    expect(buildPayload({ type: 'wifi', ssid: 'ก'.repeat(11), security: 'nopass' })).toMatchObject({ ok: false });
  });

  it('escapeWifi', () => {
    expect(escapeWifi('a\\b;c,d"e:f')).toBe('a\\\\b\\;c\\,d\\"e\\:f');
  });

  it('เบอร์โทร: ตัดขีดและช่องว่าง', () => {
    expect(buildPayload({ type: 'phone', phone: '081-234 5678' })).toMatchObject({ ok: true, payload: 'tel:0812345678' });
    expect(buildPayload({ type: 'phone', phone: '+66 81 234 5678' })).toMatchObject({ ok: true, payload: 'tel:+66812345678' });
    expect(buildPayload({ type: 'phone', phone: 'abc' })).toMatchObject({ ok: false });
  });

  it('อีเมล: เข้ารหัสหัวเรื่องภาษาไทย', () => {
    expect(buildPayload({ type: 'email', email: 'shop@example.com', subject: 'สั่งซื้อ', body: '' })).toMatchObject({
      ok: true,
      payload: 'mailto:shop@example.com?subject=%E0%B8%AA%E0%B8%B1%E0%B9%88%E0%B8%87%E0%B8%8B%E0%B8%B7%E0%B9%89%E0%B8%AD',
    });
    expect(buildPayload({ type: 'email', email: 'not-an-email' })).toMatchObject({ ok: false });
  });

  it('ข้อความ: ตัดช่องว่างหัวท้าย และแนะนำให้เติม https://', () => {
    const r = buildPayload({ type: 'text', text: '  www.example.com ' });
    expect(r).toMatchObject({ ok: true, payload: 'www.example.com' });
    if (r.ok) expect(r.notes[0]).toMatch(/https:\/\//);
    expect(buildPayload({ type: 'text', text: '   ' })).toMatchObject({ ok: false });
    expect(buildPayload({ type: 'text', text: 'a'.repeat(2001) })).toMatchObject({ ok: false });
  });
});

describe('qrPath / describeQr', () => {
  it('รวมจุดติดกันเป็นสี่เหลี่ยมเดียว และเลื่อนตามขอบว่าง', () => {
    expect(
      qrPath(
        [
          [true, true, false],
          [false, true, true],
        ],
        4,
      ),
    ).toBe('M4 4h2v1h-2zM5 5h2v1h-2z');
  });

  it('คำอธิบาย', () => {
    const { qr } = roundTrip('https://example.com', 'M');
    expect(describeQr(qr, 'https://example.com', 'M')).toEqual([
      'เวอร์ชัน 2 (25 × 25 ช่อง)',
      'ข้อมูล 19 ไบต์ · กู้ข้อมูลได้เมื่อเสียหายถึง 15%',
    ]);
  });
});
