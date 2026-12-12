import { describe, expect, it } from 'vitest';
import {
  AMBIGUOUS,
  CHARSETS,
  entropyBits,
  generatePassword,
  poolSize,
  secureRandomInt,
  solve,
  strengthLabel,
  type CharsetKey,
} from './logic';

const ALL: CharsetKey[] = ['lower', 'upper', 'digits', 'symbols'];

describe('secureRandomInt', () => {
  it('อยู่ในช่วง 0..max-1 เสมอ', () => {
    for (let i = 0; i < 2000; i++) {
      const n = secureRandomInt(7);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(7);
    }
  });
  it('ทิ้งค่าที่ทำให้เกิด modulo bias', () => {
    const values = [0xffffffff, 5]; // ค่าแรงเกินขอบเขตสำหรับ max=3 ต้องถูกทิ้ง
    const fake = {
      getRandomValues<T extends ArrayBufferView | null>(array: T): T {
        (array as unknown as Uint32Array)[0] = values.shift()!;
        return array;
      },
    };
    expect(secureRandomInt(3, fake)).toBe(2);
  });
  it('กระจายค่าค่อนข้างเท่ากัน', () => {
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < 8000; i++) counts[secureRandomInt(4)]! += 1;
    for (const c of counts) expect(c).toBeGreaterThan(1700);
  });
  it('ไม่รับขอบเขตที่ไม่ถูกต้อง', () => {
    expect(() => secureRandomInt(0)).toThrow(RangeError);
  });
});

describe('generatePassword', () => {
  it('ความยาวถูกต้องและมีทุกกลุ่มที่เลือก', () => {
    for (let i = 0; i < 200; i++) {
      const pw = generatePassword({ length: 12, sets: ALL, excludeAmbiguous: false });
      expect(pw).toHaveLength(12);
      for (const key of ALL) expect([...pw].some((c) => CHARSETS[key].includes(c))).toBe(true);
    }
  });
  it('ใช้เฉพาะอักขระจากกลุ่มที่เลือก', () => {
    const pw = generatePassword({ length: 64, sets: ['digits'], excludeAmbiguous: false });
    expect(pw).toMatch(/^\d{64}$/);
  });
  it('ตัดอักขระที่สับสนง่ายออก', () => {
    for (let i = 0; i < 100; i++) {
      const pw = generatePassword({ length: 32, sets: ALL, excludeAmbiguous: true });
      for (const c of AMBIGUOUS) expect(pw).not.toContain(c);
    }
  });
  it('ความยาวขั้นต่ำเท่ากับจำนวนกลุ่ม', () => {
    expect(generatePassword({ length: 4, sets: ALL, excludeAmbiguous: false })).toHaveLength(4);
    expect(() => generatePassword({ length: 3, sets: ALL, excludeAmbiguous: false })).toThrow();
  });
  it('ไม่ซ้ำกันเมื่อสุ่มหลายครั้ง', () => {
    const set = new Set(Array.from({ length: 100 }, () => generatePassword({ length: 16, sets: ALL, excludeAmbiguous: false })));
    expect(set.size).toBe(100);
  });
});

describe('entropy', () => {
  it('คำนวณบิตและระดับความแข็งแรง', () => {
    expect(poolSize(ALL, false)).toBe(26 + 26 + 10 + CHARSETS.symbols.length);
    expect(entropyBits(16, 64)).toBe(96);
    expect(strengthLabel(30)).toBe('อ่อน');
    expect(strengthLabel(50)).toBe('ปานกลาง');
    expect(strengthLabel(70)).toBe('แข็งแรง');
    expect(strengthLabel(96)).toBe('แข็งแรงมาก');
  });
});

describe('solve', () => {
  it('ค่าเริ่มต้น 16 ตัว ทุกกลุ่ม → แข็งแรงมาก', () => {
    const out = solve({ length: '16', lower: '1', upper: '1', digits: '1', symbols: '1', excludeAmbiguous: '' });
    expect(out.ok && out.rows[0]?.value).toHaveLength(16);
    expect(out.ok && out.rows[1]?.value).toBe('แข็งแรงมาก');
    expect(out.ok && out.rows[1]?.note).toBe('ประมาณ 103 บิต'); // ตรงกับตัวอย่างในหน้าเว็บ
    expect(out.ok && out.copyText).toBe(out.ok && out.rows[0]?.value);
  });
  it('PIN ตัวเลข 6 หลัก → อ่อน', () => {
    const out = solve({ length: '6', lower: '', upper: '', digits: '1', symbols: '', excludeAmbiguous: '' });
    expect(out.ok && out.rows[0]?.value).toMatch(/^\d{6}$/);
    expect(out.ok && out.rows[1]?.value).toBe('อ่อน');
    expect(out.ok && out.rows[1]?.note).toBe('ประมาณ 20 บิต');
  });
  it('ตรวจข้อมูล', () => {
    expect(solve({ length: '16', lower: '', upper: '', digits: '', symbols: '' })).toEqual({
      ok: false,
      errors: { sets: 'กรุณาเลือกชนิดอักขระอย่างน้อย 1 แบบ' },
    });
    expect(solve({ length: '3', lower: '1' })).toEqual({ ok: false, errors: { length: 'ความยาวต้องไม่น้อยกว่า 4' } });
    expect(solve({ length: '200', lower: '1' }).ok).toBe(false);
  });
});
