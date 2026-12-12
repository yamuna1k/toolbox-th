import { describe, expect, it } from 'vitest';
import { addMonthsClamped, calendarDiff, countWeekdays, diffDates, formatYmd, solve, type DateParts } from './logic';

const d = (iso: string): DateParts => {
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number];
  return { year, month, day };
};

describe('diffDates', () => {
  it('ทั้งปี 2026: ไม่นับ/นับวันสุดท้าย', () => {
    expect(diffDates(d('2026-01-01'), d('2026-12-31'))).toMatchObject({
      days: 364,
      weeks: 52,
      remainderDays: 0,
      years: 0,
      months: 11,
      monthDays: 30,
    });
    expect(diffDates(d('2026-01-01'), d('2026-12-31'), true)).toMatchObject({ days: 365, years: 1, months: 0, monthDays: 0 });
  });

  it('ปีอธิกสุรทิน', () => {
    expect(diffDates(d('2024-02-15'), d('2024-03-15'))).toMatchObject({ days: 29, months: 1, monthDays: 0 });
    expect(diffDates(d('2024-01-01'), d('2025-01-01')).days).toBe(366);
  });

  it('วันเดียวกัน = 0 วัน หรือ 1 วันเมื่อนับรวม', () => {
    expect(diffDates(d('2026-05-05'), d('2026-05-05')).days).toBe(0);
    expect(diffDates(d('2026-05-05'), d('2026-05-05'), true).days).toBe(1);
  });

  it('สลับวันที่ให้อัตโนมัติ', () => {
    const r = diffDates(d('2026-12-31'), d('2026-01-01'));
    expect(r.days).toBe(364);
    expect(r.swapped).toBe(true);
  });

  it('ข้ามช่วงเปลี่ยนเวลาออมแสงไม่คลาดเคลื่อน', () => {
    expect(diffDates(d('2026-03-01'), d('2026-04-01')).days).toBe(31);
    expect(diffDates(d('2026-10-01'), d('2026-11-01')).days).toBe(31);
  });
});

describe('calendarDiff / addMonthsClamped', () => {
  it('ปลายเดือนที่วันไม่ครบ', () => {
    expect(addMonthsClamped(d('2026-01-31'), 1)).toEqual(d('2026-02-28'));
    expect(addMonthsClamped(d('2024-01-31'), 1)).toEqual(d('2024-02-29'));
    expect(calendarDiff(d('2026-01-31'), d('2026-03-01'))).toEqual({ years: 0, months: 1, days: 1 });
  });
  it('ข้ามปี', () => {
    expect(calendarDiff(d('2000-06-15'), d('2026-12-12'))).toEqual({ years: 26, months: 5, days: 27 });
  });
});

describe('countWeekdays', () => {
  it('จันทร์ถึงจันทร์ถัดไป = 5 วันทำการ', () => {
    // 14 ธ.ค. 2026 เป็นวันจันทร์
    expect(countWeekdays(d('2026-12-14'), d('2026-12-21'))).toBe(5);
    expect(countWeekdays(d('2026-12-14'), d('2026-12-22'))).toBe(6);
  });
  it('เริ่มวันเสาร์', () => {
    expect(countWeekdays(d('2026-12-19'), d('2026-12-21'))).toBe(0);
    expect(countWeekdays(d('2026-12-19'), d('2026-12-22'))).toBe(1);
  });
  it('ทั้งปี 2026 มี 261 วันทำการ', () => {
    expect(countWeekdays(d('2026-01-01'), d('2027-01-01'))).toBe(261);
  });
});

describe('formatYmd', () => {
  it('ไม่แสดงส่วนที่เป็นศูนย์', () => {
    expect(formatYmd(1, 0, 0)).toBe('1 ปี');
    expect(formatYmd(0, 11, 30)).toBe('11 เดือน 30 วัน');
    expect(formatYmd(0, 0, 0)).toBe('0 วัน');
  });
});

describe('solve', () => {
  it('ตัวอย่างในหน้าเว็บ', () => {
    const out = solve({ start: '2026-01-01', end: '2026-12-31', includeEnd: '1' });
    expect(out.ok && out.rows.map((r) => r.value)).toEqual(['365 วัน', '1 ปี', '52 สัปดาห์ 1 วัน', '261 วัน']);
    const week = solve({ start: '2026-12-14', end: '2026-12-21', includeEnd: '' });
    expect(week.ok && week.rows.map((r) => r.value)).toEqual(['7 วัน', '7 วัน', '1 สัปดาห์ 0 วัน', '5 วัน']);
  });
  it('แจ้ง Error ของแต่ละช่อง', () => {
    expect(solve({ start: '', end: '2026-02-30', includeEnd: '' })).toEqual({
      ok: false,
      errors: { start: 'กรุณาเลือกวันเริ่มต้น', end: 'วันสิ้นสุดไม่มีอยู่จริงในปฏิทิน' },
    });
  });
  it('แจ้งเมื่อมีการสลับวันที่', () => {
    const out = solve({ start: '2026-12-31', end: '2026-01-01', includeEnd: '' });
    expect(out.ok && out.message?.tone).toBe('info');
  });
});
