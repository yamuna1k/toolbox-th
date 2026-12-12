import { formatNumber } from '@/lib/format';
import { collect, fail, type RawValues, type ToolOutput } from '@/lib/tool-output';
import { findUnit } from '@/lib/units';
import { parseRequiredNumber } from '@/lib/validation';

export type TempUnitId = 'c' | 'f' | 'k';

export const TEMPERATURE_UNITS: readonly { id: TempUnitId; label: string; symbol: string; absoluteZero: number }[] = [
  { id: 'c', label: 'องศาเซลเซียส', symbol: '°C', absoluteZero: -273.15 },
  { id: 'f', label: 'องศาฟาเรนไฮต์', symbol: '°F', absoluteZero: -459.67 },
  { id: 'k', label: 'เคลวิน', symbol: 'K', absoluteZero: 0 },
];

export function toCelsius(value: number, unit: TempUnitId): number {
  if (unit === 'f') return ((value - 32) * 5) / 9;
  if (unit === 'k') return value - 273.15;
  return value;
}

export function fromCelsius(celsius: number, unit: TempUnitId): number {
  if (unit === 'f') return (celsius * 9) / 5 + 32;
  if (unit === 'k') return celsius + 273.15;
  return celsius;
}

export function convertTemperature(value: number, from: TempUnitId, to: TempUnitId): number {
  return Number(fromCelsius(toCelsius(value, from), to).toPrecision(12));
}

const show = (v: number) => formatNumber(v, { maxDigits: 2 });

export function solve(raw: RawValues): ToolOutput {
  const input = collect({ value: parseRequiredNumber(raw['value'], { label: 'อุณหภูมิ' }) });
  if (!input.ok) return fail(input.errors);
  const from = findUnit(TEMPERATURE_UNITS, raw['from']);
  const to = findUnit(TEMPERATURE_UNITS, raw['to']);
  if (!from) return fail({ from: 'กรุณาเลือกหน่วยต้นทาง' });
  if (!to) return fail({ to: 'กรุณาเลือกหน่วยปลายทาง' });

  const { value } = input.values;
  if (value < from.absoluteZero) {
    return fail({ value: `อุณหภูมิต่ำกว่าศูนย์สัมบูรณ์ไม่ได้ (ต่ำสุด ${show(from.absoluteZero)} ${from.symbol})` });
  }

  const main = `${show(convertTemperature(value, from.id, to.id))} ${to.symbol}`;
  return {
    ok: true,
    copyText: main,
    rows: [
      { label: `${show(value)} ${from.symbol} เท่ากับ`, value: main, strong: true },
      ...TEMPERATURE_UNITS.filter((u) => u.id !== from.id && u.id !== to.id).map((u) => ({
        label: u.label,
        value: `${show(convertTemperature(value, from.id, u.id))} ${u.symbol}`,
      })),
    ],
  };
}
