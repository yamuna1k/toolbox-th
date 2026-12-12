/**
 * รูปแบบผลลัพธ์กลางของเครื่องมือ (Pure — ไม่มี DOM)
 * logic.ts ของทุกเครื่องมือคืนค่า ToolOutput → tool-ui.ts แสดงผลให้อัตโนมัติ
 */
import type { Result } from './validation';

export type RawValues = Record<string, string>;

export interface ResultRow {
  label: string;
  value: string;
  /** ผลลัพธ์หลัก — แสดงตัวใหญ่ */
  strong?: boolean;
  /** คำอธิบายเพิ่มใต้ค่า */
  note?: string;
}

export type MessageTone = 'success' | 'danger' | 'info';

export type ToolOutput =
  | {
      ok: true;
      rows: ResultRow[];
      message?: { tone: MessageTone; text: string };
      /** ข้อความที่ปุ่ม "คัดลอก" จะคัดลอก (ค่าเริ่มต้น: ทุกแถว) */
      copyText?: string;
    }
  | { ok: false; errors: Record<string, string> };

export function fail(errors: Record<string, string>): ToolOutput {
  return { ok: false, errors };
}

type Values<T> = { [K in keyof T]: T[K] extends Result<infer V> ? V : never };

/**
 * รวมผลตรวจหลายช่อง: ผ่านทั้งหมด → values, ไม่ผ่าน → errors ของทุกช่องที่ผิด
 * ตัวอย่าง: collect({ price: parseRequiredNumber(raw.price, {...}) })
 */
export function collect<T extends Record<string, Result<unknown>>>(
  results: T,
): { ok: true; values: Values<T> } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const values: Record<string, unknown> = {};
  for (const [key, result] of Object.entries(results)) {
    if (result.ok) values[key] = result.value;
    else errors[key] = result.error;
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, values: values as Values<T> };
}
