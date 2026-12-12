import { describe, expect, it } from 'vitest';
import { buildSearchText, matchesQuery, normalizeSearch, rankItems, scoreMatch, tokenize } from './search';

describe('normalizeSearch', () => {
  it('แปลงเป็นตัวพิมพ์เล็กและตัดช่องว่างซ้ำ', () => {
    expect(normalizeSearch('  VAT   Calculator ')).toBe('vat calculator');
  });
  it('แปลงเลขไทยและตัดอักขระความกว้างศูนย์', () => {
    expect(normalizeSearch('ภาษี ๗%​')).toBe('ภาษี 7%');
  });
});

describe('tokenize / matchesQuery', () => {
  it('คำค้นว่างไม่มี token และตรงทุกรายการ', () => {
    expect(tokenize('   ')).toEqual([]);
    expect(matchesQuery('อะไรก็ได้', '')).toBe(true);
  });
  it('ค้นหาภาษาไทยแบบ substring', () => {
    expect(matchesQuery('เครื่องคำนวณส่วนลด', 'ส่วนลด')).toBe(true);
    expect(matchesQuery('เครื่องคำนวณส่วนลด', 'ภาษี')).toBe(false);
  });
  it('ทุกคำในคำค้นต้องพบ', () => {
    expect(matchesQuery('คำนวณ vat 7%', 'vat 7')).toBe(true);
    expect(matchesQuery('คำนวณ vat 7%', 'vat 10')).toBe(false);
  });
  it('ไม่สนตัวพิมพ์ใหญ่เล็ก', () => {
    expect(matchesQuery('VAT Calculator', 'vat')).toBe(true);
  });
});

describe('buildSearchText', () => {
  it('รวมทุกฟิลด์และ normalize', () => {
    expect(buildSearchText({ name: 'คำนวณ VAT', summary: 'ภาษี', category: 'เครื่องคิดเลข', terms: ['Tax'] })).toBe(
      'คำนวณ vat ภาษี เครื่องคิดเลข tax',
    );
  });
});

describe('scoreMatch / rankItems', () => {
  const items = [
    { name: 'แปลงหน่วยความยาว', summary: 'เมตร ฟุต นิ้ว', category: 'แปลงหน่วย' },
    { name: 'เครื่องคำนวณส่วนลด', summary: 'ราคาหลังลด', category: 'เครื่องคิดเลข', terms: ['sale'] },
    { name: 'ส่วนลดหลายชั้น', summary: 'ลดซ้อน', category: 'เครื่องคิดเลข' },
  ];

  it('ไม่ตรงได้ 0', () => {
    expect(scoreMatch(items[0]!, 'ภาษี')).toBe(0);
  });

  it('ชื่อที่ขึ้นต้นด้วยคำค้นได้อันดับแรก', () => {
    expect(rankItems(items, 'ส่วนลด', (i) => i).map((i) => i.name)).toEqual(['ส่วนลดหลายชั้น', 'เครื่องคำนวณส่วนลด']);
  });

  it('ค้นจากคำค้นเพิ่มเติมและคำอธิบายได้', () => {
    expect(rankItems(items, 'sale', (i) => i).map((i) => i.name)).toEqual(['เครื่องคำนวณส่วนลด']);
    expect(rankItems(items, 'นิ้ว', (i) => i).map((i) => i.name)).toEqual(['แปลงหน่วยความยาว']);
  });

  it('คำค้นว่างคืนทุกรายการตามลำดับเดิม', () => {
    expect(rankItems(items, '', (i) => i)).toHaveLength(3);
  });
});
