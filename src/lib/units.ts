/**
 * Shared unit conversion — ใช้กับหน่วยที่แปลงแบบเชิงเส้น (ความยาว, น้ำหนัก)
 * factor = จำนวนหน่วยฐานต่อ 1 หน่วยนั้น (ความยาวฐาน = เมตร, น้ำหนักฐาน = กรัม)
 */
import { collect, fail, type RawValues, type ToolOutput } from './tool-output';
import { parseRequiredNumber } from './validation';

export interface LinearUnit {
  id: string;
  /** ชื่อเต็มภาษาไทย */
  label: string;
  /** ชื่อย่อที่แสดงหลังตัวเลข */
  symbol: string;
  factor: number;
}

export function convertLinear(value: number, from: LinearUnit, to: LinearUnit): number {
  return Number(((value * from.factor) / to.factor).toPrecision(15));
}

/** แสดงค่าที่แปลงแล้ว: ทศนิยมสูงสุด 6 ตำแหน่ง, ใช้รูปแบบ e กับค่าที่ใหญ่/เล็กมาก */
export function formatMeasure(value: number, maxDigits = 6): string {
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e12 || abs < 10 ** -maxDigits) {
    return value.toExponential(6).replace(/\.?0+e/, 'e');
  }
  return value.toLocaleString('en-US', { maximumFractionDigits: maxDigits });
}

export function findUnit<T extends { id: string }>(units: readonly T[], id: string | undefined): T | undefined {
  return units.find((u) => u.id === id);
}

/** solve() มาตรฐานของตัวแปลงหน่วยเชิงเส้น: ค่า + หน่วยต้นทาง + หน่วยปลายทาง → ผลลัพธ์ + ตารางทุกหน่วย */
export function solveLinear(raw: RawValues, units: readonly LinearUnit[], label = 'ค่าที่ต้องการแปลง'): ToolOutput {
  const input = collect({ value: parseRequiredNumber(raw['value'], { label, min: 0 }) });
  if (!input.ok) return fail(input.errors);
  const from = findUnit(units, raw['from']);
  const to = findUnit(units, raw['to']);
  if (!from) return fail({ from: 'กรุณาเลือกหน่วยต้นทาง' });
  if (!to) return fail({ to: 'กรุณาเลือกหน่วยปลายทาง' });

  const { value } = input.values;
  const main = `${formatMeasure(convertLinear(value, from, to))} ${to.symbol}`;
  return {
    ok: true,
    copyText: main,
    rows: [
      { label: `${formatMeasure(value)} ${from.label} เท่ากับ`, value: main, strong: true },
      ...units
        .filter((u) => u.id !== to.id && u.id !== from.id)
        .map((u) => ({ label: u.label, value: `${formatMeasure(convertLinear(value, from, u))} ${u.symbol}` })),
    ],
  };
}
