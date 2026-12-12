import { describe, expect, it } from 'vitest';
import { parseSlugList, pushRecent, toggleSlug } from './user-tools';

const valid = new Set(['vat-calculator', 'image-resizer', 'pdf-merger']);

describe('parseSlugList', () => {
  it('รับเฉพาะ slug ที่มีอยู่จริง ไม่ซ้ำ และจำกัดจำนวน', () => {
    const raw = JSON.stringify(['pdf-merger', 'ghost-tool', 'pdf-merger', 'vat-calculator', 'image-resizer']);
    expect(parseSlugList(raw, valid, 2)).toEqual(['pdf-merger', 'vat-calculator']);
  });
  it('ข้อมูลเสียหรือรูปแบบผิดคืนรายการว่าง ไม่ throw', () => {
    expect(parseSlugList(null, valid, 5)).toEqual([]);
    expect(parseSlugList('{not json', valid, 5)).toEqual([]);
    expect(parseSlugList('{"a":1}', valid, 5)).toEqual([]);
    expect(parseSlugList('[1, null, "<script>", "VAT-CALCULATOR"]', valid, 5)).toEqual([]);
  });
});

describe('toggleSlug / pushRecent', () => {
  it('กดครั้งแรกเพิ่มไว้หน้าสุด กดซ้ำเอาออก', () => {
    const added = toggleSlug(['vat-calculator'], 'pdf-merger');
    expect(added).toEqual(['pdf-merger', 'vat-calculator']);
    expect(toggleSlug(added, 'pdf-merger')).toEqual(['vat-calculator']);
  });
  it('รายการโปรดไม่เกินจำนวนสูงสุด', () => {
    expect(toggleSlug(['a', 'b'], 'c', 2)).toEqual(['c', 'a']);
  });
  it('ใช้ล่าสุด: ย้ายขึ้นหน้าสุดโดยไม่ซ้ำ และตัดรายการเก่าเกินจำนวน', () => {
    expect(pushRecent(['a', 'b', 'c'], 'c')).toEqual(['c', 'a', 'b']);
    expect(pushRecent(['a', 'b', 'c'], 'd', 3)).toEqual(['d', 'a', 'b']);
  });
});
