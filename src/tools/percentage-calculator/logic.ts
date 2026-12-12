import { formatNumber, formatPercent, roundTo } from '@/lib/format';
import { collect, fail, type RawValues, type ToolOutput } from '@/lib/tool-output';
import { parseRequiredNumber } from '@/lib/validation';

/** X% ของ Y */
export function percentOf(percent: number, value: number): number {
  return (value * percent) / 100;
}

/** part เป็นกี่ % ของ whole (whole ≠ 0) */
export function whatPercent(part: number, whole: number): number {
  return (part / whole) * 100;
}

/** เปลี่ยนแปลงจาก from เป็น to กี่ % (from ≠ 0) */
export function percentChange(from: number, to: number): number {
  return ((to - from) / Math.abs(from)) * 100;
}

const num = (v: number) => formatNumber(v, { maxDigits: 4 });

export function solveOf(raw: RawValues): ToolOutput {
  const input = collect({
    percent: parseRequiredNumber(raw['percent'], { label: 'เปอร์เซ็นต์' }),
    value: parseRequiredNumber(raw['value'], { label: 'จำนวน' }),
  });
  if (!input.ok) return fail(input.errors);
  const { percent, value } = input.values;
  const result = percentOf(percent, value);
  return {
    ok: true,
    rows: [
      { label: `${num(percent)}% ของ ${num(value)}`, value: num(result), strong: true },
      { label: 'คงเหลือเมื่อหักออก', value: num(roundTo(value - result, 10)) },
      { label: 'เมื่อบวกเพิ่ม', value: num(roundTo(value + result, 10)) },
    ],
  };
}

export function solveWhat(raw: RawValues): ToolOutput {
  const input = collect({
    part: parseRequiredNumber(raw['part'], { label: 'จำนวนที่ต้องการเทียบ' }),
    whole: parseRequiredNumber(raw['whole'], { label: 'จำนวนทั้งหมด' }),
  });
  if (!input.ok) return fail(input.errors);
  const { part, whole } = input.values;
  if (whole === 0) return fail({ whole: 'จำนวนทั้งหมดต้องไม่เป็น 0' });
  return {
    ok: true,
    rows: [{ label: `${num(part)} เทียบกับ ${num(whole)}`, value: formatPercent(whatPercent(part, whole)), strong: true }],
  };
}

export function solveChange(raw: RawValues): ToolOutput {
  const input = collect({
    from: parseRequiredNumber(raw['from'], { label: 'ค่าเดิม' }),
    to: parseRequiredNumber(raw['to'], { label: 'ค่าใหม่' }),
  });
  if (!input.ok) return fail(input.errors);
  const { from, to } = input.values;
  if (from === 0) return fail({ from: 'ค่าเดิมต้องไม่เป็น 0 (หาร 0 ไม่ได้)' });
  const change = percentChange(from, to);
  const diff = roundTo(to - from, 10);
  const word = change > 0 ? 'เพิ่มขึ้น' : change < 0 ? 'ลดลง' : 'ไม่เปลี่ยนแปลง';
  return {
    ok: true,
    rows: [
      { label: word, value: formatPercent(Math.abs(change)), strong: true },
      { label: 'ผลต่าง', value: `${diff > 0 ? '+' : ''}${num(diff)}` },
    ],
    message: { tone: change > 0 ? 'success' : change < 0 ? 'danger' : 'info', text: `จาก ${num(from)} เป็น ${num(to)} ${word}` },
  };
}
