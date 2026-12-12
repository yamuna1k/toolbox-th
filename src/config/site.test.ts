import { describe, expect, it } from 'vitest';
import { parseSiteVerification } from './site';

const TOKEN = 'Ab3_dE-fGhIjKlMnOpQrStUvWxYz0123456789abcd';

describe('parseSiteVerification', () => {
  it('รับเฉพาะรหัส', () => {
    expect(parseSiteVerification(TOKEN)).toBe(TOKEN);
    expect(parseSiteVerification(`  ${TOKEN}  `)).toBe(TOKEN);
  });
  it('ดึงรหัสจากแท็กที่วางมาทั้งแท็ก', () => {
    expect(parseSiteVerification(`<meta name="google-site-verification" content="${TOKEN}" />`)).toBe(TOKEN);
  });
  it('ไม่รับค่าว่างหรือค่าที่อาจแทรก HTML', () => {
    expect(parseSiteVerification(undefined)).toBeNull();
    expect(parseSiteVerification('')).toBeNull();
    expect(parseSiteVerification('abc')).toBeNull();
    expect(parseSiteVerification('"><script>alert(1)</script>')).toBeNull();
    expect(parseSiteVerification('google1250b8b8f93ced8e.html')).toBeNull();
  });
});
