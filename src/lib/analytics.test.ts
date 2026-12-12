import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanParams, createSearchTracker, createToolTracker, sanitizeSearchTerm, track } from './analytics';
import { DEFAULT_GA_ID, resolveGaId } from '@/config/site';

describe('resolveGaId', () => {
  it('ใช้ Measurement ID ที่เจ้าของเว็บให้มาเป็นค่าเริ่มต้น', () => {
    expect(DEFAULT_GA_ID).toBe('G-6602TEWY2R');
    expect(resolveGaId(undefined)).toBe('G-6602TEWY2R');
    expect(resolveGaId('  ')).toBe('G-6602TEWY2R');
  });
  it('PUBLIC_GA_ID ใช้แทนได้ / "off" ปิด / รูปแบบผิดปิด (ไม่เดา)', () => {
    expect(resolveGaId('G-ABC123XYZ')).toBe('G-ABC123XYZ');
    expect(resolveGaId('off')).toBeNull();
    expect(resolveGaId('OFF')).toBeNull();
    expect(resolveGaId('UA-123456-1')).toBeNull();
    expect(resolveGaId('g-6602tewy2r')).toBeNull();
  });
});

describe('sanitizeSearchTerm', () => {
  it('ตัดช่องว่าง ตัวพิมพ์เล็ก และจำกัด 50 ตัวอักษร', () => {
    expect(sanitizeSearchTerm('  คำนวณ   VAT ')).toBe('คำนวณ vat');
    expect(Array.from(sanitizeSearchTerm('ก'.repeat(80))!).length).toBe(50);
  });
  it('ไม่ส่งอีเมล และซ่อนตัวเลขยาว (เบอร์โทร/เลขบัตร)', () => {
    expect(sanitizeSearchTerm('me@example.com')).toBeNull();
    expect(sanitizeSearchTerm('0812345678 qr')).toBe('# qr');
    expect(sanitizeSearchTerm('๐๘๑๒๓๔๕๖๗๘')).toBe('#');
    expect(sanitizeSearchTerm('vat 7')).toBe('vat 7');
    expect(sanitizeSearchTerm('   ')).toBeNull();
  });
});

describe('cleanParams', () => {
  it('ทิ้งพารามิเตอร์ที่ไม่อยู่ในรายการ (กันข้อมูลที่ผู้ใช้กรอกหลุดไป)', () => {
    expect(
      cleanParams('tool_result', {
        tool_slug: 'vat-calculator',
        tool_category: 'business',
        result_type: 'calculation',
        value: '1,070.00',
        file_name: 'สัญญา.pdf',
      }),
    ).toEqual({ tool_slug: 'vat-calculator', tool_category: 'business', result_type: 'calculation' });
  });
  it('ค่าต้องอยู่ในรูปแบบที่กำหนด', () => {
    expect(cleanParams('tool_use', { tool_slug: 'vat-calculator', interaction: 'typed 100 baht' })).toEqual({ tool_slug: 'vat-calculator' });
    expect(cleanParams('tool_view', { tool_slug: 'ไม่ใช่ slug' })).toBeNull();
    expect(cleanParams('tool_result', { tool_slug: 'a', result_type: 'secret' })).toEqual({ tool_slug: 'a' });
  });
  it('search ส่งคำค้นที่ทำความสะอาดแล้ว + จำนวนผลลัพธ์', () => {
    expect(cleanParams('search', { search_term: ' PDF ', results_count: 2, extra: 'x' })).toEqual({ search_term: 'pdf', results_count: 2 });
    expect(cleanParams('search', { search_term: 'a@b.co', results_count: 0 })).toBeNull();
    expect(cleanParams('search', { search_term: 'qr', results_count: -1 })).toEqual({ search_term: 'qr' });
  });
});

describe('track', () => {
  afterEach(() => {
    delete (globalThis as { gtag?: unknown }).gtag;
  });
  it('ไม่มี GA (Development/โดเมนอื่น) = ไม่ทำอะไร', () => {
    expect(track('tool_view', { tool_slug: 'vat-calculator' })).toBe(false);
  });
  it('เรียก gtag ด้วยพารามิเตอร์ที่ทำความสะอาดแล้ว', () => {
    const gtag = vi.fn();
    (globalThis as { gtag?: unknown }).gtag = gtag;
    expect(track('tool_view', { tool_slug: 'vat-calculator', tool_category: 'business', price: 100 })).toBe(true);
    expect(gtag).toHaveBeenCalledWith('event', 'tool_view', { tool_slug: 'vat-calculator', tool_category: 'business' });
  });
});

describe('createToolTracker', () => {
  const setup = () => {
    const send = vi.fn((_event: string, _params: Record<string, unknown>) => true);
    return { send, t: createToolTracker({ slug: 'qr-code-generator', category: 'generator' }, send) };
  };

  it('view → use ครั้งเดียว → result ครั้งเดียว', () => {
    const { send, t } = setup();
    t.view();
    t.use('input');
    t.use('click');
    t.result('code');
    t.result('code');
    expect(send.mock.calls.map((c) => c[0])).toEqual(['tool_view', 'tool_use', 'tool_result']);
    expect(send).toHaveBeenNthCalledWith(2, 'tool_use', { tool_slug: 'qr-code-generator', tool_category: 'generator', interaction: 'input' });
    expect(send).toHaveBeenNthCalledWith(3, 'tool_result', { tool_slug: 'qr-code-generator', tool_category: 'generator', result_type: 'code' });
  });

  it('ผลลัพธ์ที่แสดงเองตอนโหลดหน้า นับเมื่อผู้ใช้เริ่มใช้งานแล้วเท่านั้น', () => {
    const { send, t } = setup();
    t.view();
    t.result('code');
    expect(send).toHaveBeenCalledTimes(1);
    t.use('click');
    expect(send.mock.calls.map((c) => c[0])).toEqual(['tool_view', 'tool_use', 'tool_result']);
  });

  it('ไม่ได้ใช้งานเลย = มีแค่ tool_view', () => {
    const { send, t } = setup();
    t.view();
    t.result('code');
    expect(send.mock.calls.map((c) => c[0])).toEqual(['tool_view']);
  });
});

describe('createSearchTracker', () => {
  it('ส่งหลังหยุดพิมพ์ ครั้งเดียวต่อคำ', () => {
    vi.useFakeTimers();
    const send = vi.fn((_event: string, _params: Record<string, unknown>) => true);
    const s = createSearchTracker(send, 1000);
    s('v', 5);
    s('va', 3);
    s('vat', 1);
    vi.advanceTimersByTime(999);
    expect(send).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(send).toHaveBeenCalledWith('search', { search_term: 'vat', results_count: 1 });
    s('VAT ', 1);
    vi.advanceTimersByTime(2000);
    expect(send).toHaveBeenCalledTimes(1);
    s('pdf', 2, true);
    expect(send).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});
