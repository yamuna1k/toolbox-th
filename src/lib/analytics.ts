/**
 * Google Analytics 4 — Event tracking ที่ไม่เก็บข้อมูลที่ผู้ใช้กรอก
 *
 * ส่งเฉพาะ: ชื่อเครื่องมือ (slug), หมวด, ชนิดการใช้งาน/ผลลัพธ์ (ค่าจากรายการที่กำหนดไว้)
 * และคำค้นหาในช่องค้นหาเครื่องมือของเว็บ (ตัดให้สั้น และลบตัวเลขยาว/อีเมลออก)
 * ไม่ส่งตัวเลข ข้อความ หรือชื่อไฟล์ที่ผู้ใช้ใส่ในเครื่องมือเด็ดขาด — พารามิเตอร์ที่ไม่อยู่ในรายการจะถูกทิ้ง
 *
 * ถ้า GA ไม่ได้โหลด (Development, โดเมนอื่น, ปิดไว้) ทุกฟังก์ชันไม่ทำอะไรเลย
 */

export const ANALYTICS_EVENTS = ['tool_view', 'tool_use', 'tool_result', 'search'] as const;
export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

export const INTERACTIONS = ['input', 'click', 'file'] as const;
export const RESULT_TYPES = ['calculation', 'file', 'code', 'text', 'comparison'] as const;
export type ResultType = (typeof RESULT_TYPES)[number];

export type EventParams = Record<string, string | number>;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_TERM = 50;

/**
 * คำค้นหา: ตัดช่องว่าง, ตัวพิมพ์เล็ก, สูงสุด 50 ตัวอักษร
 * ไม่ส่งถ้ามี @ (อาจเป็นอีเมล) และแทนตัวเลขที่ยาว 5 หลักขึ้นไป (อาจเป็นเบอร์โทร/เลขบัตร) ด้วย #
 */
export function sanitizeSearchTerm(raw: string): string | null {
  const term = raw.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('th');
  if (term === '' || term.includes('@')) return null;
  const masked = term.replace(/[0-9๐-๙]{5,}/g, '#');
  return Array.from(masked).slice(0, MAX_TERM).join('');
}

/** เก็บเฉพาะพารามิเตอร์ที่อนุญาตของแต่ละ Event และค่าต้องอยู่ในรูปแบบที่กำหนด */
export function cleanParams(event: AnalyticsEvent, params: Record<string, unknown>): EventParams | null {
  const out: EventParams = {};
  const slug = (key: string) => {
    const v = params[key];
    if (typeof v === 'string' && SLUG.test(v) && v.length <= 60) out[key] = v;
  };
  const oneOf = (key: string, list: readonly string[]) => {
    const v = params[key];
    if (typeof v === 'string' && list.includes(v)) out[key] = v;
  };

  if (event === 'search') {
    const term = typeof params['search_term'] === 'string' ? sanitizeSearchTerm(params['search_term']) : null;
    if (!term) return null;
    out['search_term'] = term;
    const count = params['results_count'];
    if (typeof count === 'number' && Number.isInteger(count) && count >= 0 && count < 10_000) out['results_count'] = count;
    return out;
  }

  slug('tool_slug');
  slug('tool_category');
  if (!out['tool_slug']) return null;
  if (event === 'tool_use') oneOf('interaction', INTERACTIONS);
  if (event === 'tool_result') oneOf('result_type', RESULT_TYPES);
  return out;
}

type Gtag = (command: 'event', name: string, params: EventParams) => void;

export function track(event: AnalyticsEvent, params: Record<string, unknown>): boolean {
  const gtag = (globalThis as { gtag?: Gtag }).gtag;
  if (typeof gtag !== 'function') return false;
  const clean = cleanParams(event, params);
  if (!clean) return false;
  try {
    gtag('event', event, clean);
    return true;
  } catch {
    return false;
  }
}

/* ---------- สัญญาณ "ได้ผลลัพธ์" จากเครื่องมือ ---------- */

export const RESULT_EVENT = 'toolbox:tool-result';

/** เครื่องมือเรียกเมื่อแสดงผลลัพธ์สำเร็จ — ไม่ส่งค่าผลลัพธ์ใด ๆ ส่งแค่ชนิด */
export function emitToolResult(type: ResultType) {
  if (typeof document === 'undefined') return;
  // จำไว้ด้วย เผื่อผลลัพธ์แสดงตอนโหลดหน้า ก่อนตัวนับของหน้าเครื่องมือเริ่มทำงาน
  (globalThis as { __toolboxResult?: ResultType }).__toolboxResult = type;
  document.dispatchEvent(new CustomEvent(RESULT_EVENT, { detail: { type } }));
}

/** ผลลัพธ์ที่เกิดก่อนตัวนับเริ่มทำงาน (ถ้ามี) */
export function earlierToolResult(): ResultType | null {
  return (globalThis as { __toolboxResult?: ResultType }).__toolboxResult ?? null;
}

/**
 * นับการใช้งานของหน้าเครื่องมือ 1 ครั้งต่อการเปิดหน้า:
 * tool_view → tool_use (ผู้ใช้แตะ/พิมพ์/เลือกไฟล์ครั้งแรก) → tool_result (ได้ผลลัพธ์หลังเริ่มใช้งาน)
 * ผลลัพธ์ที่แสดงเองตอนโหลดหน้า (ค่าเริ่มต้น) จะนับเมื่อผู้ใช้เริ่มใช้งานแล้วเท่านั้น
 */
export function createToolTracker(tool: { slug: string; category: string }, send: typeof track = track) {
  let used = false;
  let resulted = false;
  let pending: ResultType | null = null;
  const base = { tool_slug: tool.slug, tool_category: tool.category };

  return {
    view() {
      send('tool_view', base);
    },
    use(interaction: (typeof INTERACTIONS)[number]) {
      if (used) return;
      used = true;
      send('tool_use', { ...base, interaction });
      if (pending) this.result(pending);
    },
    result(type: ResultType) {
      if (resulted) return;
      if (!used) {
        pending = type;
        return;
      }
      resulted = true;
      send('tool_result', { ...base, result_type: type });
    },
  };
}

/** ส่ง search หลังหยุดพิมพ์ — ไม่ส่งคำเดิมซ้ำ */
export function createSearchTracker(send: typeof track = track, delay = 1200) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = '';
  return (query: string, resultsCount: number, immediate = false) => {
    if (timer) clearTimeout(timer);
    const term = sanitizeSearchTerm(query);
    if (!term || term === last) return;
    const fire = () => {
      last = term;
      send('search', { search_term: query, results_count: resultsCount });
    };
    if (immediate) fire();
    else timer = setTimeout(fire, delay);
  };
}
