import type { RawValues, ToolOutput } from '@/lib/tool-output';
import { solveLinear, type LinearUnit } from '@/lib/units';

/**
 * หน่วยความยาว (factor = เมตร)
 * นิ้ว/ฟุต/หลา/ไมล์ ตามข้อตกลงสากลปี 1959 (1 นิ้ว = 2.54 ซม. พอดี)
 * หน่วยไทย: 1 วา = 2 ม., 1 ศอก = 50 ซม., 1 คืบ = 25 ซม., 1 เส้น = 20 วา = 40 ม.
 */
export const LENGTH_UNITS: readonly LinearUnit[] = [
  { id: 'mm', label: 'มิลลิเมตร', symbol: 'มม.', factor: 0.001 },
  { id: 'cm', label: 'เซนติเมตร', symbol: 'ซม.', factor: 0.01 },
  { id: 'm', label: 'เมตร', symbol: 'ม.', factor: 1 },
  { id: 'km', label: 'กิโลเมตร', symbol: 'กม.', factor: 1000 },
  { id: 'in', label: 'นิ้ว', symbol: 'นิ้ว', factor: 0.0254 },
  { id: 'ft', label: 'ฟุต', symbol: 'ฟุต', factor: 0.3048 },
  { id: 'yd', label: 'หลา', symbol: 'หลา', factor: 0.9144 },
  { id: 'mi', label: 'ไมล์', symbol: 'ไมล์', factor: 1609.344 },
  { id: 'khuep', label: 'คืบ', symbol: 'คืบ', factor: 0.25 },
  { id: 'sok', label: 'ศอก', symbol: 'ศอก', factor: 0.5 },
  { id: 'wa', label: 'วา', symbol: 'วา', factor: 2 },
  { id: 'sen', label: 'เส้น', symbol: 'เส้น', factor: 40 },
];

export function solve(raw: RawValues): ToolOutput {
  return solveLinear(raw, LENGTH_UNITS, 'ความยาว');
}
