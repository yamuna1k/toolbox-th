import { formatBaht, roundTo } from '@/lib/format';
import { collect, fail, type RawValues, type ToolOutput } from '@/lib/tool-output';
import { parseNumber, parseRequiredNumber } from '@/lib/validation';

export interface CostInput {
  goods: number;
  shipping?: number;
  other?: number;
  quantity: number;
}

export interface CostResult {
  totalCost: number;
  costPerUnit: number;
  goodsPerUnit: number;
  extraPerUnit: number;
}

export function calculateCostPerUnit({ goods, shipping = 0, other = 0, quantity }: CostInput): CostResult {
  const total = goods + shipping + other;
  return {
    totalCost: roundTo(total, 2),
    costPerUnit: roundTo(total / quantity, 2),
    goodsPerUnit: roundTo(goods / quantity, 2),
    extraPerUnit: roundTo((shipping + other) / quantity, 2),
  };
}

export function solve(raw: RawValues): ToolOutput {
  const input = collect({
    goods: parseRequiredNumber(raw['goods'], { label: 'ค่าสินค้าทั้งหมด', min: 0 }),
    shipping: parseNumber(raw['shipping'], { label: 'ค่าขนส่ง', min: 0, required: false }),
    other: parseNumber(raw['other'], { label: 'ค่าใช้จ่ายอื่น', min: 0, required: false }),
    quantity: parseRequiredNumber(raw['quantity'], { label: 'จำนวนสินค้า', min: 1, integer: true, max: 100_000_000 }),
  });
  if (!input.ok) return fail(input.errors);
  const { goods, quantity } = input.values;
  const shipping = input.values.shipping ?? 0;
  const other = input.values.other ?? 0;
  if (goods + shipping + other === 0) return fail({ goods: 'ต้นทุนรวมต้องมากกว่า 0' });

  const r = calculateCostPerUnit({ goods, shipping, other, quantity });
  return {
    ok: true,
    rows: [
      { label: 'ต้นทุนต่อชิ้น', value: formatBaht(r.costPerUnit), strong: true },
      { label: 'ต้นทุนรวมทั้งหมด', value: formatBaht(r.totalCost) },
      { label: 'ค่าสินค้าต่อชิ้น', value: formatBaht(r.goodsPerUnit) },
      { label: 'ค่าขนส่งและค่าใช้จ่ายอื่นต่อชิ้น', value: formatBaht(r.extraPerUnit) },
    ],
  };
}
