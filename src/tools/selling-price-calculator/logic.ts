import { formatBaht, formatPercent, roundTo } from '@/lib/format';
import { collect, fail, type RawValues, type ToolOutput } from '@/lib/tool-output';
import { parseNumber, parseRequiredNumber } from '@/lib/validation';

export type PricingMode = 'margin' | 'markup';

export interface PriceResult {
  price: number;
  /** ราคาปัดขึ้นเป็นบาทเต็ม */
  roundedPrice: number;
  fee: number;
  profit: number;
  /** Margin จริงหลังหักค่าธรรมเนียม (% ของราคาขาย) */
  netMargin: number;
}

/**
 * หาราคาขายจากต้นทุน
 * - margin: ต้องการกำไร = target% ของราคาขาย  → ราคา = ต้นทุน ÷ (1 − (target + fee) ÷ 100)
 * - markup: ต้องการกำไร = target% ของต้นทุน   → ราคา = ต้นทุน × (1 + target ÷ 100) ÷ (1 − fee ÷ 100)
 * fee = ค่าธรรมเนียมแพลตฟอร์ม/บัตรเครดิต เป็น % ของราคาขาย
 */
export function calculatePrice(cost: number, mode: PricingMode, target: number, feePercent = 0): PriceResult {
  const price =
    mode === 'margin'
      ? cost / (1 - (target + feePercent) / 100)
      : (cost * (1 + target / 100)) / (1 - feePercent / 100);
  const fee = (price * feePercent) / 100;
  const profit = price - cost - fee;
  return {
    price: roundTo(price, 2),
    roundedPrice: Math.ceil(roundTo(price, 2)),
    fee: roundTo(fee, 2),
    profit: roundTo(profit, 2),
    netMargin: roundTo((profit / price) * 100, 2),
  };
}

export function solve(raw: RawValues): ToolOutput {
  const mode: PricingMode = raw['mode'] === 'markup' ? 'markup' : 'margin';
  const input = collect({
    cost: parseRequiredNumber(raw['cost'], { label: 'ต้นทุนต่อชิ้น', min: 0, exclusiveMin: true }),
    target: parseRequiredNumber(raw['target'], {
      label: mode === 'margin' ? 'กำไรที่ต้องการ (Margin)' : 'กำไรที่ต้องการ (Markup)',
      min: 0,
      max: mode === 'margin' ? 99.99 : 100_000,
    }),
    fee: parseNumber(raw['fee'], { label: 'ค่าธรรมเนียม', min: 0, max: 99.99, required: false }),
  });
  if (!input.ok) return fail(input.errors);
  const { cost, target } = input.values;
  const fee = input.values.fee ?? 0;
  if (mode === 'margin' && target + fee >= 100) {
    return fail({ target: 'Margin รวมกับค่าธรรมเนียมต้องน้อยกว่า 100%' });
  }

  const r = calculatePrice(cost, mode, target, fee);
  const rows = [
    { label: 'ราคาขายที่ควรตั้ง', value: formatBaht(r.price), strong: true },
    { label: 'ปัดขึ้นเป็นบาทเต็ม', value: formatBaht(r.roundedPrice) },
    { label: 'กำไรต่อชิ้น', value: formatBaht(r.profit) },
  ];
  if (fee > 0) rows.push({ label: `ค่าธรรมเนียม ${formatPercent(fee)}`, value: formatBaht(r.fee) });
  rows.push({ label: 'Margin สุทธิ', value: formatPercent(r.netMargin) });
  return { ok: true, rows };
}
