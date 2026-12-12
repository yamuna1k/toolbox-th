import { describe, expect, it } from 'vitest';
import { parseSettings, plan } from './logic';

describe('png-to-jpg', () => {
  it('ค่าเริ่มต้น: คุณภาพ 90% พื้นขาว ขนาดภาพเท่าเดิม', () => {
    const parsed = parseSettings({ quality: '90', background: '#FFFFFF' });
    expect(parsed).toEqual({ ok: true, settings: { quality: 90, background: '#ffffff' } });
    if (!parsed.ok) return;
    expect(plan(parsed.settings, { size: { width: 1080, height: 1080 }, kind: 'png' })).toEqual({
      size: { width: 1080, height: 1080 },
      format: 'jpeg',
      quality: 0.9,
      background: '#ffffff',
      notes: [],
    });
  });
  it('เลือกพื้นสีอื่นแทนส่วนโปร่งใสได้ ค่าสีที่ไม่ถูกต้องกลับเป็นสีขาว', () => {
    expect(parseSettings({ quality: '80', background: '#1e293b' })).toEqual({ ok: true, settings: { quality: 80, background: '#1e293b' } });
    expect(parseSettings({ quality: '80', background: 'url(x)' })).toEqual({ ok: true, settings: { quality: 80, background: '#ffffff' } });
  });
  it('ปฏิเสธคุณภาพนอกช่วง', () => {
    expect(parseSettings({ quality: '101', background: '#ffffff' })).toEqual({ ok: false, errors: { quality: 'คุณภาพต้องไม่เกิน 100' } });
  });
});
