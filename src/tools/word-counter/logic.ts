/**
 * ตัวนับคำ (Pure — ไม่มี DOM)
 *
 * ภาษาไทยไม่เว้นวรรคระหว่างคำ จึงตัดคำด้วย Intl.Segmenter (พจนานุกรม ICU ในเบราว์เซอร์)
 * ผลตัดคำภาษาไทยเป็นค่าประมาณ — คำประสมบางคำอาจถูกนับเป็น 2 คำ
 */

/** ความยาวสูงสุดที่รับ (ประมาณหนังสือ 300 หน้า) — กันเบราว์เซอร์ค้างเมื่อวางข้อความใหญ่เกินไป */
export const MAX_CHARS = 1_000_000;

export interface WordFrequency {
  word: string;
  count: number;
}

export interface TextStats {
  /** ตัวอักษรทั้งหมด (สระ วรรณยุกต์ ช่องว่าง นับแยกเป็น 1 ตัว แบบเดียวกับ Microsoft Word) */
  characters: number;
  /** ตัวอักษร ไม่นับช่องว่างและการขึ้นบรรทัด */
  charactersNoSpaces: number;
  /** ช่องตัวอักษรที่ตาเห็น — สระบน/ล่างและวรรณยุกต์รวมกับพยัญชนะ เช่น "ที่" = 1 */
  graphemes: number;
  words: number;
  thaiWords: number;
  /** บรรทัดที่มีข้อความ */
  lines: number;
  /** ย่อหน้า = กลุ่มบรรทัดที่คั่นด้วยบรรทัดว่าง */
  paragraphs: number;
  /** ขนาดเมื่อบันทึกเป็น UTF-8 (ภาษาไทย 3 ไบต์ต่ออักขระ) */
  utf8Bytes: number;
  /** คำที่พบบ่อยที่สุด (อย่างน้อย 2 ครั้ง ความยาว ≥ 2) */
  topWords: WordFrequency[];
  /** true = เบราว์เซอร์ตัดคำภาษาไทยไม่ได้ (นับตามช่องว่างแทน) */
  approximateWords: boolean;
}

const THAI = /[฀-๿]/;
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

interface Segmenters {
  word: Intl.Segmenter | null;
  grapheme: Intl.Segmenter | null;
}

let cached: Segmenters | null = null;

function segmenters(): Segmenters {
  if (cached) return cached;
  const available = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function';
  cached = {
    word: available ? new Intl.Segmenter('th', { granularity: 'word' }) : null,
    grapheme: available ? new Intl.Segmenter('th', { granularity: 'grapheme' }) : null,
  };
  return cached;
}

function countCharacters(text: string): { all: number; noSpace: number } {
  let all = 0;
  let noSpace = 0;
  for (const ch of text) {
    all++;
    if (!/\s/u.test(ch)) noSpace++;
  }
  return { all, noSpace };
}

function countGraphemes(text: string, seg: Intl.Segmenter | null): number {
  if (seg) {
    let count = 0;
    for (const _ of seg.segment(text)) count++;
    return count;
  }
  // Fallback: ไม่นับเครื่องหมายกำกับที่ไม่มีความกว้าง (สระบน/ล่าง วรรณยุกต์)
  let count = 0;
  for (const ch of text) if (!/\p{Mn}/u.test(ch)) count++;
  return count;
}

function wordList(text: string, seg: Intl.Segmenter | null): string[] {
  if (seg) {
    const words: string[] = [];
    for (const s of seg.segment(text)) {
      if (s.isWordLike) words.push(s.segment);
    }
    return words;
  }
  return text.split(/\s+/u).filter((w) => LETTER_OR_DIGIT.test(w));
}

export function utf8Length(text: string): number {
  let bytes = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return bytes;
}

export function analyzeText(text: string, options: { segmenters?: Segmenters; topLimit?: number } = {}): TextStats {
  const seg = options.segmenters ?? segmenters();
  const normalized = text.replace(/\r\n?/g, '\n');
  const chars = countCharacters(normalized);
  const words = wordList(normalized, seg.word);

  const frequency = new Map<string, number>();
  let thaiWords = 0;
  for (const word of words) {
    if (THAI.test(word)) thaiWords++;
    if (Array.from(word).length < 2) continue;
    const key = word.toLocaleLowerCase('th');
    frequency.set(key, (frequency.get(key) ?? 0) + 1);
  }
  const topWords = [...frequency.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'th'))
    .slice(0, options.topLimit ?? 10)
    .map(([word, count]) => ({ word, count }));

  const lines = normalized.split('\n').filter((line) => line.trim() !== '').length;
  const paragraphs = normalized.split(/\n\s*\n/).filter((block) => block.trim() !== '').length;

  return {
    characters: chars.all,
    charactersNoSpaces: chars.noSpace,
    graphemes: countGraphemes(normalized, seg.grapheme),
    words: words.length,
    thaiWords,
    lines,
    paragraphs,
    utf8Bytes: utf8Length(normalized),
    topWords,
    approximateWords: seg.word === null && THAI.test(normalized),
  };
}
