import { describe, expect, it } from 'vitest';
import { checkInput, collapseUnchanged, diffSequence, diffText, inlineDiff, myers, splitLines, tokenize, type Op } from './logic';

/** สร้างลำดับเดิมและใหม่กลับจาก ops — ต้องได้ตรงกับต้นฉบับ */
function apply<T>(a: T[], b: T[], ops: Op[]) {
  const fromA: T[] = [];
  const fromB: T[] = [];
  let i = 0;
  let j = 0;
  for (const op of ops) {
    if (op === '=') {
      expect(a[i]).toBe(b[j]);
      fromA.push(a[i++]!);
      fromB.push(b[j++]!);
    } else if (op === '-') fromA.push(a[i++]!);
    else fromB.push(b[j++]!);
  }
  return { fromA, fromB };
}

/** ระยะแก้ไขน้อยที่สุด (ลบ+เพิ่ม) ด้วย Dynamic Programming — ใช้ตรวจ Myers แบบอิสระ */
function editDistance<T>(a: T[], b: T[]): number {
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i]![0] = i;
  for (let j = 0; j <= b.length; j++) dp[0]![j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i]![j] = a[i - 1] === b[j - 1] ? dp[i - 1]![j - 1]! : 1 + Math.min(dp[i - 1]![j]!, dp[i]![j - 1]!);
  return dp[a.length]![b.length]!;
}

function seeded(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
}

describe('myers', () => {
  it('ได้ผลที่ประกอบกลับเป็นต้นฉบับ และจำนวนการแก้ไขน้อยที่สุดเท่ากับ DP (สุ่ม 300 กรณี)', () => {
    const rand = seeded(42);
    for (let t = 0; t < 300; t++) {
      const a = Array.from({ length: Math.floor(rand() * 15) }, () => Math.floor(rand() * 4));
      const b = Array.from({ length: Math.floor(rand() * 15) }, () => Math.floor(rand() * 4));
      const ops = myers(a, b)!;
      const { fromA, fromB } = apply(a, b, ops);
      expect(fromA).toEqual(a);
      expect(fromB).toEqual(b);
      expect(ops.filter((o) => o !== '=').length).toBe(editDistance(a, b));
    }
  });

  it('คืน null เมื่อเกินระยะที่กำหนด', () => {
    expect(myers([1, 2, 3], [4, 5, 6], 2)).toBeNull();
    expect(myers([], [])).toEqual([]);
  });
});

describe('diffSequence', () => {
  it('ตัดหัวท้ายที่เหมือนกันแล้วยังได้ผลถูกต้อง', () => {
    const a = [1, 2, 3, 4, 5];
    const b = [1, 2, 9, 4, 5];
    const { ops, approximate } = diffSequence(a, b);
    expect(ops).toEqual(['=', '=', '-', '+', '=', '=']);
    expect(approximate).toBe(false);
  });

  it('ต่างกันมากเกินขีดจำกัด: แสดงทั้งช่วงเป็นลบ+เพิ่ม และบอกว่าเป็นค่าประมาณ', () => {
    const { ops, approximate } = diffSequence([0, 1, 2, 9], [0, 3, 4, 9], 1);
    expect(approximate).toBe(true);
    expect(ops).toEqual(['=', '-', '-', '+', '+', '=']);
  });
});

describe('diffText', () => {
  it('ตัวอย่างในหน้าเครื่องมือ: แก้ 1 บรรทัด เพิ่ม 1 บรรทัด', () => {
    const oldText = 'ราคา 100 บาท\nส่งฟรี\nติดต่อ 02-123-4567';
    const newText = 'ราคา 120 บาท\nส่งฟรี\nติดต่อ 02-123-4567\nเปิดทุกวัน';
    const r = diffText(oldText, newText);
    expect(r).toMatchObject({ added: 2, removed: 1, unchanged: 2, identical: false, approximate: false });
    expect(r.lines.map((l) => [l.type, l.oldNo, l.newNo])).toEqual([
      ['delete', 1, undefined],
      ['insert', undefined, 1],
      ['equal', 2, 2],
      ['equal', 3, 3],
      ['insert', undefined, 4],
    ]);
    // ไฮไลต์เฉพาะตัวเลขที่เปลี่ยน
    expect(r.lines[0]!.parts).toEqual([
      { text: 'ราคา ', changed: false },
      { text: '100', changed: true },
      { text: ' บาท', changed: false },
    ]);
    expect(r.lines[1]!.parts?.filter((p) => p.changed).map((p) => p.text)).toEqual(['120']);
    expect(r.lines[4]!.parts).toBeUndefined();
  });

  it('ข้อความเหมือนกัน', () => {
    expect(diffText('ก\nข', 'ก\r\nข\r\n')).toMatchObject({ identical: true, unchanged: 2 });
  });

  it('ไม่สนตัวพิมพ์และช่องว่างตามตัวเลือก', () => {
    expect(diffText('Hello  World ', 'hello world').identical).toBe(false);
    expect(diffText('Hello  World ', 'hello world', { ignoreCase: true, ignoreWhitespace: true }).identical).toBe(true);
  });

  it('ฝั่งหนึ่งว่าง = เพิ่ม/ลบทั้งหมด', () => {
    expect(diffText('', 'a\nb')).toMatchObject({ added: 2, removed: 0 });
    expect(diffText('a\nb', '')).toMatchObject({ added: 0, removed: 2 });
  });

  it('เอกสารยาว 20,000 บรรทัดที่แก้ไม่กี่จุด ทำงานเร็ว', () => {
    const a = Array.from({ length: 20_000 }, (_, i) => `บรรทัดที่ ${i}`);
    const b = [...a];
    b[100] = 'แก้ไข';
    b.splice(15_000, 1);
    const started = performance.now();
    const r = diffText(a.join('\n'), b.join('\n'));
    expect(performance.now() - started).toBeLessThan(2000);
    expect(r).toMatchObject({ added: 1, removed: 2, approximate: false });
  });
});

describe('inlineDiff / tokenize', () => {
  it('ตัดคำไทยเป็นชิ้น และต่อกลับได้ข้อความเดิม', () => {
    const text = 'ฉันกินข้าว, ok!';
    const tokens = tokenize(text);
    expect(tokens.join('')).toBe(text);
    expect(tokens).toContain('ข้าว');
  });

  it('ไฮไลต์คำไทยที่เปลี่ยนในประโยคที่ไม่มีช่องว่าง', () => {
    const r = inlineDiff('ฉันกินข้าวที่บ้าน', 'ฉันกินก๋วยเตี๋ยวที่บ้าน')!;
    expect(r.old.filter((p) => p.changed).map((p) => p.text)).toEqual(['ข้าว']);
    expect(r.new.map((p) => p.text).join('')).toBe('ฉันกินก๋วยเตี๋ยวที่บ้าน');
  });
});

describe('collapseUnchanged', () => {
  it('ซ่อนบรรทัดที่ไม่เปลี่ยนและอยู่ห่างจากจุดแก้ไข', () => {
    const old = Array.from({ length: 10 }, (_, i) => `l${i}`);
    const neu = [...old];
    neu[5] = 'changed';
    const items = collapseUnchanged(diffText(old.join('\n'), neu.join('\n')).lines, 2);
    expect(items.map((i) => (i.type === 'skip' ? `skip${i.count}` : i.type))).toEqual([
      'skip3',
      'equal',
      'equal',
      'delete',
      'insert',
      'equal',
      'equal',
      'skip2',
    ]);
  });

  it('ไม่ซ่อนถ้ามีแค่ 1 บรรทัด', () => {
    const items = collapseUnchanged(diffText('a\nb\nc\nd', 'a\nb\nc\nX').lines, 2);
    expect(items.some((i) => i.type === 'skip')).toBe(false);
  });
});

describe('checkInput / splitLines', () => {
  it('ตรวจค่าว่างและขนาด', () => {
    expect(checkInput('', '')).toMatch(/อย่างน้อย/);
    expect(checkInput('a', '')).toBeNull();
    expect(checkInput('\n'.repeat(20_001), '')).toMatch(/บรรทัด/);
  });

  it('ไม่นับบรรทัดว่างท้ายข้อความ', () => {
    expect(splitLines('a\nb\n')).toEqual(['a', 'b']);
    expect(splitLines('')).toEqual([]);
    expect(splitLines('\n')).toEqual(['']);
  });
});
