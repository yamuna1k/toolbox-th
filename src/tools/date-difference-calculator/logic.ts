/**
 * นับจำนวนวันระหว่างวันที่ — คำนวณด้วย UTC ทั้งหมด เพื่อไม่ให้เวลาออมแสงหรือเขตเวลาทำให้คลาดเคลื่อน
 */
import { formatNumber } from '@/lib/format';
import { fail, type RawValues, type ToolOutput } from '@/lib/tool-output';
import { parseIsoDate } from '@/lib/validation';

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

const DAY_MS = 86_400_000;
const toUtc = (d: DateParts) => Date.UTC(d.year, d.month - 1, d.day);
const fromUtc = (ms: number): DateParts => {
  const date = new Date(ms);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
};

export function daysBetween(start: DateParts, end: DateParts): number {
  return Math.round((toUtc(end) - toUtc(start)) / DAY_MS);
}

export function addDays(date: DateParts, days: number): DateParts {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** บวกเดือน ถ้าวันที่ไม่มีในเดือนปลายทางให้ใช้วันสุดท้ายของเดือน (31 ม.ค. + 1 เดือน = 28/29 ก.พ.) */
export function addMonthsClamped(date: DateParts, months: number): DateParts {
  const index = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
}

/** ระยะห่างแบบปฏิทิน (ปี เดือน วัน) จาก start ถึง end (start ≤ end) */
export function calendarDiff(start: DateParts, end: DateParts): { years: number; months: number; days: number } {
  let totalMonths = (end.year - start.year) * 12 + (end.month - start.month);
  if (end.day < start.day) totalMonths -= 1;
  const anchor = addMonthsClamped(start, totalMonths);
  return { years: Math.floor(totalMonths / 12), months: totalMonths % 12, days: daysBetween(anchor, end) };
}

/** นับวันจันทร์–ศุกร์ ตั้งแต่ start ถึงก่อน endExclusive (ไม่หักวันหยุดนักขัตฤกษ์) */
export function countWeekdays(start: DateParts, endExclusive: DateParts): number {
  const total = daysBetween(start, endExclusive);
  if (total <= 0) return 0;
  const fullWeeks = Math.floor(total / 7);
  let count = fullWeeks * 5;
  const startDow = new Date(toUtc(start)).getUTCDay(); // 0 = อาทิตย์
  for (let i = 0; i < total % 7; i++) {
    const dow = (startDow + fullWeeks * 7 + i) % 7;
    if (dow !== 0 && dow !== 6) count += 1;
  }
  return count;
}

export interface DateDiff {
  days: number;
  weeks: number;
  remainderDays: number;
  years: number;
  months: number;
  monthDays: number;
  weekdays: number;
  /** ผู้ใช้ใส่วันสิ้นสุดก่อนวันเริ่มต้น (ระบบสลับให้) */
  swapped: boolean;
}

export function diffDates(a: DateParts, b: DateParts, includeEnd = false): DateDiff {
  const swapped = toUtc(b) < toUtc(a);
  const start = swapped ? b : a;
  const end = swapped ? a : b;
  const endExclusive = includeEnd ? addDays(end, 1) : end;
  const days = daysBetween(start, endExclusive);
  const cal = calendarDiff(start, endExclusive);
  return {
    days,
    weeks: Math.floor(days / 7),
    remainderDays: days % 7,
    years: cal.years,
    months: cal.months,
    monthDays: cal.days,
    weekdays: countWeekdays(start, endExclusive),
    swapped,
  };
}

export function formatYmd(years: number, months: number, days: number): string {
  const parts: string[] = [];
  if (years) parts.push(`${formatNumber(years)} ปี`);
  if (months) parts.push(`${months} เดือน`);
  if (days || parts.length === 0) parts.push(`${days} วัน`);
  return parts.join(' ');
}

function thaiDate(d: DateParts): string {
  return new Date(toUtc(d)).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function solve(raw: RawValues): ToolOutput {
  const start = parseIsoDate(raw['start'], 'วันเริ่มต้น');
  const end = parseIsoDate(raw['end'], 'วันสิ้นสุด');
  if (!start.ok || !end.ok) {
    const errors: Record<string, string> = {};
    if (!start.ok) errors['start'] = start.error;
    if (!end.ok) errors['end'] = end.error;
    return fail(errors);
  }
  const includeEnd = raw['includeEnd'] === '1';
  const r = diffDates(start.value, end.value, includeEnd);
  const [from, to] = r.swapped ? [end.value, start.value] : [start.value, end.value];

  return {
    ok: true,
    ...(r.swapped ? { message: { tone: 'info' as const, text: 'วันสิ้นสุดอยู่ก่อนวันเริ่มต้น ระบบจึงนับจากวันที่ก่อนไปหลังให้' } } : {}),
    rows: [
      {
        label: 'จำนวนวัน',
        value: `${formatNumber(r.days)} วัน`,
        strong: true,
        note: `${thaiDate(from)} – ${thaiDate(to)} (${includeEnd ? 'นับรวมวันสุดท้าย' : 'ไม่นับวันสุดท้าย'})`,
      },
      { label: 'คิดเป็นปี เดือน วัน', value: formatYmd(r.years, r.months, r.monthDays) },
      { label: 'คิดเป็นสัปดาห์', value: `${formatNumber(r.weeks)} สัปดาห์ ${r.remainderDays} วัน` },
      { label: 'วันทำการ (จันทร์–ศุกร์)', value: `${formatNumber(r.weekdays)} วัน`, note: 'ยังไม่หักวันหยุดนักขัตฤกษ์' },
    ],
  };
}
