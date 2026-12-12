import type { RawValues, ToolOutput } from '@/lib/tool-output';
import { solveLinear, type LinearUnit } from '@/lib/units';

/**
 * หน่วยน้ำหนัก (factor = กรัม)
 * 1 ปอนด์ = 453.59237 ก. พอดี (นิยามสากล) และ 1 ออนซ์ = 1/16 ปอนด์
 * 1 ขีด = 100 ก. (หน่วยที่ใช้ซื้อขายทั่วไปในไทย)
 */
export const WEIGHT_UNITS: readonly LinearUnit[] = [
  { id: 'mg', label: 'มิลลิกรัม', symbol: 'มก.', factor: 0.001 },
  { id: 'g', label: 'กรัม', symbol: 'ก.', factor: 1 },
  { id: 'khit', label: 'ขีด', symbol: 'ขีด', factor: 100 },
  { id: 'kg', label: 'กิโลกรัม', symbol: 'กก.', factor: 1000 },
  { id: 't', label: 'ตัน (เมตริก)', symbol: 'ตัน', factor: 1_000_000 },
  { id: 'oz', label: 'ออนซ์', symbol: 'oz', factor: 28.349523125 },
  { id: 'lb', label: 'ปอนด์', symbol: 'lb', factor: 453.59237 },
];

export function solve(raw: RawValues): ToolOutput {
  return solveLinear(raw, WEIGHT_UNITS, 'น้ำหนัก');
}
