import { formatBaht, formatPercent, roundTo } from '@/lib/format';
import { collect, fail, type RawValues, type ToolOutput } from '@/lib/tool-output';
import { parseNumber, parseRequiredNumber } from '@/lib/validation';

export interface DiscountResult {
  finalPrice: number;
  saved: number;
  /** ส่วนลดรวมจริงเป็น % ของราคาเดิม */
  effectivePercent: number;
}

/**
 * ราคาหลังลด รองรับส่วนลดซ้อน 2 ชั้น (ลดเพิ่มจากราคาที่ลดแล้ว)
 * ปัดเศษเป็นสตางค์ (2 ตำแหน่ง)
 */
export function applyDiscount(price: number, discount: number, extra = 0): DiscountResult {
  const finalPrice = roundTo(price * (1 - discount / 100) * (1 - extra / 100), 2);
  const saved = roundTo(price - finalPrice, 2);
  const effectivePercent = price === 0 ? 0 : roundTo((saved / price) * 100, 4);
  return { finalPrice, saved, effectivePercent };
}

export function solve(raw: RawValues): ToolOutput {
  const input = collect({
    price: parseRequiredNumber(raw['price'], { label: 'ราคาเดิม', min: 0, exclusiveMin: true }),
    discount: parseRequiredNumber(raw['discount'], { label: 'ส่วนลด', min: 0, max: 100 }),
    extra: parseNumber(raw['extra'], { label: 'ส่วนลดเพิ่ม', min: 0, max: 100, required: false }),
  });
  if (!input.ok) return fail(input.errors);
  const { price, discount } = input.values;
  const extra = input.values.extra ?? 0;
  const r = applyDiscount(price, discount, extra);

  const rows = [
    { label: 'ราคาหลังลด', value: formatBaht(r.finalPrice), strong: true },
    { label: 'ประหยัดได้', value: formatBaht(r.saved) },
  ];
  if (extra > 0) {
    rows.push({
      label: 'คิดเป็นส่วนลดรวม',
      value: formatPercent(r.effectivePercent),
      note: `ไม่ใช่ ${formatPercent(discount + extra)} เพราะส่วนลดเพิ่มคิดจากราคาที่ลดแล้ว`,
    } as (typeof rows)[number]);
  }
  return { ok: true, rows };
}
