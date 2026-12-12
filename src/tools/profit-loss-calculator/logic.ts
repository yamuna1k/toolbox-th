import { formatBaht, formatPercent, roundTo } from '@/lib/format';
import { collect, fail, type RawValues, type ToolOutput } from '@/lib/tool-output';
import { parseRequiredNumber } from '@/lib/validation';

export interface ProfitResult {
  profitPerUnit: number;
  totalProfit: number;
  revenue: number;
  totalCost: number;
  /** กำไรขั้นต้นเทียบราคาขาย (%) — null ถ้าราคาขายเป็น 0 */
  margin: number | null;
  /** กำไรเทียบต้นทุน (%) — null ถ้าต้นทุนเป็น 0 */
  markup: number | null;
}

export function calculateProfit(cost: number, price: number, quantity = 1): ProfitResult {
  const profitPerUnit = price - cost;
  return {
    profitPerUnit: roundTo(profitPerUnit, 2),
    totalProfit: roundTo(profitPerUnit * quantity, 2),
    revenue: roundTo(price * quantity, 2),
    totalCost: roundTo(cost * quantity, 2),
    margin: price === 0 ? null : roundTo((profitPerUnit / price) * 100, 2),
    markup: cost === 0 ? null : roundTo((profitPerUnit / cost) * 100, 2),
  };
}

export function solve(raw: RawValues): ToolOutput {
  const input = collect({
    cost: parseRequiredNumber(raw['cost'], { label: 'ต้นทุนต่อชิ้น', min: 0 }),
    price: parseRequiredNumber(raw['price'], { label: 'ราคาขายต่อชิ้น', min: 0 }),
    quantity: parseRequiredNumber(raw['quantity'], { label: 'จำนวนที่ขาย', min: 1, integer: true, max: 100_000_000 }),
  });
  if (!input.ok) return fail(input.errors);
  const { cost, price, quantity } = input.values;
  const r = calculateProfit(cost, price, quantity);
  const status = r.totalProfit > 0 ? 'กำไร' : r.totalProfit < 0 ? 'ขาดทุน' : 'เท่าทุน';

  return {
    ok: true,
    message: {
      tone: r.totalProfit > 0 ? 'success' : r.totalProfit < 0 ? 'danger' : 'info',
      text: r.totalProfit === 0 ? 'เท่าทุน (ไม่มีกำไรและไม่ขาดทุน)' : `${status} ${formatBaht(Math.abs(r.totalProfit))}`,
    },
    rows: [
      // ป้ายบอก "กำไร/ขาดทุน" อยู่แล้ว จึงแสดงจำนวนเงินเป็นค่าบวก (ไม่ใช่ "ขาดทุน -200")
      { label: `${status}รวม`, value: formatBaht(Math.abs(r.totalProfit)), strong: true },
      { label: `${status}ต่อชิ้น`, value: formatBaht(Math.abs(r.profitPerUnit)) },
      { label: 'รายได้รวม', value: formatBaht(r.revenue) },
      { label: 'ต้นทุนรวม', value: formatBaht(r.totalCost) },
      { label: 'อัตรากำไรขั้นต้น (Margin)', value: r.margin === null ? '—' : formatPercent(r.margin), note: 'กำไร ÷ ราคาขาย' },
      { label: 'อัตรากำไรจากต้นทุน (Markup)', value: r.markup === null ? '—' : formatPercent(r.markup), note: 'กำไร ÷ ต้นทุน' },
    ],
  };
}
