import { formatBaht, formatNumber, roundTo } from '@/lib/format';
import { collect, fail, type RawValues, type ToolOutput } from '@/lib/tool-output';
import { parseRequiredNumber } from '@/lib/validation';

export const DEFAULT_VAT_RATE = 7;

export interface VatBreakdown {
  /** ราคาก่อน VAT */
  base: number;
  vat: number;
  /** ราคารวม VAT */
  total: number;
}

/** ราคายังไม่รวม VAT → บวก VAT เพิ่ม */
export function addVat(amount: number, rate = DEFAULT_VAT_RATE): VatBreakdown {
  const vat = roundTo((amount * rate) / 100, 2);
  return { base: roundTo(amount, 2), vat, total: roundTo(amount + vat, 2) };
}

/**
 * ราคารวม VAT แล้ว → ถอด VAT ออก
 * ปัดราคาก่อน VAT เป็นสตางค์ แล้ว VAT = ราคารวม − ราคาก่อน VAT (ผลรวมตรงกับราคาที่จ่ายเสมอ)
 */
export function extractVat(total: number, rate = DEFAULT_VAT_RATE): VatBreakdown {
  const base = roundTo((total * 100) / (100 + rate), 2);
  return { base, vat: roundTo(total - base, 2), total: roundTo(total, 2) };
}

export function solve(raw: RawValues): ToolOutput {
  const input = collect({
    amount: parseRequiredNumber(raw['amount'], { label: 'จำนวนเงิน', min: 0, exclusiveMin: true }),
    rate: parseRequiredNumber(raw['rate'], { label: 'อัตรา VAT', min: 0, exclusiveMin: true, max: 100 }),
  });
  if (!input.ok) return fail(input.errors);
  const { amount, rate } = input.values;
  const mode = raw['mode'] === 'extract' ? 'extract' : 'add';
  const r = mode === 'add' ? addVat(amount, rate) : extractVat(amount, rate);
  const rateText = formatNumber(rate, { maxDigits: 2 });
  return {
    ok: true,
    rows: [
      { label: 'ราคาก่อน VAT', value: formatBaht(r.base), strong: mode === 'extract' },
      { label: `VAT ${rateText}%`, value: formatBaht(r.vat) },
      { label: 'ราคารวม VAT', value: formatBaht(r.total), strong: mode === 'add' },
    ],
  };
}
