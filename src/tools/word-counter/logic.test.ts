import { describe, expect, it } from 'vitest';
import { analyzeText, utf8Length } from './logic';

describe('analyzeText', () => {
  it('ข้อความว่างได้ 0 ทุกค่า', () => {
    const s = analyzeText('');
    expect(s).toMatchObject({ characters: 0, charactersNoSpaces: 0, graphemes: 0, words: 0, lines: 0, paragraphs: 0, utf8Bytes: 0 });
    expect(s.topWords).toEqual([]);
  });

  it('นับคำภาษาอังกฤษตามช่องว่างและเครื่องหมาย', () => {
    const s = analyzeText('Hello, world! This is ToolBox TH.');
    expect(s.words).toBe(6);
    expect(s.thaiWords).toBe(0);
    expect(s.characters).toBe(33);
    expect(s.charactersNoSpaces).toBe(28);
  });

  it('ตัดคำภาษาไทยที่ไม่มีช่องว่าง (ตัวอย่างในหน้าเครื่องมือ)', () => {
    const s = analyzeText('ฉันกินข้าวที่ร้านอาหาร');
    expect(s.words).toBe(6);
    expect(s.thaiWords).toBe(6);
    expect(s.characters).toBe(22);
    expect(s.approximateWords).toBe(false);
  });

  it('นับสระและวรรณยุกต์แยก แต่ช่องตัวอักษรรวมเป็น 1', () => {
    const s = analyzeText('ที่');
    expect(s.characters).toBe(3);
    expect(s.graphemes).toBe(1);
    expect(s.utf8Bytes).toBe(9);
  });

  it('นับบรรทัดและย่อหน้า ไม่นับบรรทัดว่าง และรับ \\r\\n', () => {
    const s = analyzeText('บรรทัดแรก\r\nบรรทัดสอง\r\n\r\n\r\nย่อหน้าใหม่\n   \n');
    expect(s.lines).toBe(3);
    expect(s.paragraphs).toBe(2);
  });

  it('คำที่พบบ่อย: นับไม่สนตัวพิมพ์ ตัดคำ 1 ตัวอักษร และเรียงจากมากไปน้อย', () => {
    const s = analyzeText('ภาษาไทย ภาษาไทย ภาษาไทย Thai thai a a a ok');
    expect(s.topWords).toEqual([
      // จำนวนเท่ากันเรียงตามพจนานุกรมไทย (ไม่นับสระหน้า ไ → ท มาก่อน ภ)
      { word: 'ไทย', count: 3 },
      { word: 'ภาษา', count: 3 },
      { word: 'thai', count: 2 },
    ]);
  });

  it('เบราว์เซอร์เก่าที่ไม่มี Intl.Segmenter: นับตามช่องว่างและแจ้งว่าเป็นค่าประมาณ', () => {
    const s = analyzeText('สวัสดีครับ ทุกคน ที่', { segmenters: { word: null, grapheme: null } });
    expect(s.words).toBe(3);
    expect(s.approximateWords).toBe(true);
    // 20 code point ลบสระบน/ล่าง/วรรณยุกต์ 6 ตัว (ั ี ั ุ ี ่)
    expect(s.characters).toBe(20);
    expect(s.graphemes).toBe(14);
  });
});

describe('utf8Length', () => {
  it('ไบต์ตามช่วง code point', () => {
    expect(utf8Length('a')).toBe(1);
    expect(utf8Length('é')).toBe(2);
    expect(utf8Length('ก')).toBe(3);
    expect(utf8Length('😀')).toBe(4);
  });
});
