/**
 * เปรียบเทียบข้อความ (Pure — ไม่มี DOM)
 *
 * 1. เทียบทีละบรรทัดด้วยอัลกอริทึม Myers (ได้จำนวนการแก้ไขน้อยที่สุด)
 * 2. บรรทัดที่ถูกแก้ไข จับคู่บรรทัดเก่า/ใหม่แล้วเทียบระดับคำ เพื่อไฮไลต์เฉพาะส่วนที่เปลี่ยน
 *    (ภาษาไทยตัดคำด้วย Intl.Segmenter)
 */

export type Op = '=' | '-' | '+';

/** จำนวนบรรทัดสูงสุดต่อฝั่ง */
export const MAX_LINES = 20_000;
/** จำนวนอักขระสูงสุดต่อฝั่ง */
export const MAX_CHARS = 1_000_000;
/** ถ้าต่างกันเกินจำนวนนี้ (บรรทัด) จะไม่หาผลต่างที่สั้นที่สุด แต่แสดงช่วงที่ต่างทั้งก้อนแทน */
export const MAX_EDIT_DISTANCE = 2_000;
/** จำนวนชิ้นคำสูงสุดต่อคู่บรรทัดที่จะเทียบระดับคำ */
const MAX_INLINE_TOKENS = 3_000;

/**
 * Myers O((N+M)·D) — คืนลำดับการแก้ไข หรือ null ถ้าระยะห่างเกิน maxD
 */
export function myers<T>(a: readonly T[], b: readonly T[], maxD = Infinity): Op[] | null {
  const n = a.length;
  const m = b.length;
  const max = n + m;
  const off = max + 1;
  const v = new Int32Array(2 * max + 3);
  const trace: Int32Array[] = [];
  const limit = Math.min(max, maxD);

  for (let d = 0; d <= limit; d++) {
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1]! < v[off + k + 1]!) ? v[off + k + 1]! : v[off + k - 1]! + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      v[off + k] = x;
      if (x >= n && y >= m) {
        trace.push(v.slice(off - d, off + d + 1));
        return backtrack(trace, n, m);
      }
    }
    trace.push(v.slice(off - d, off + d + 1));
  }
  return null;
}

function backtrack(trace: Int32Array[], n: number, m: number): Op[] {
  const ops: Op[] = [];
  let x = n;
  let y = m;
  for (let d = trace.length - 1; d > 0; d--) {
    const prev = trace[d - 1]!;
    const get = (k: number) => prev[k + d - 1]!;
    const k = x - y;
    const prevK = k === -d || (k !== d && get(k - 1) < get(k + 1)) ? k + 1 : k - 1;
    const prevX = get(prevK);
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      ops.push('=');
      x--;
      y--;
    }
    if (x === prevX) {
      ops.push('+');
      y--;
    } else {
      ops.push('-');
      x--;
    }
  }
  while (x > 0 && y > 0) {
    ops.push('=');
    x--;
    y--;
  }
  return ops.reverse();
}

/**
 * ผลต่างของ 2 ลำดับ — ตัดส่วนหัว/ท้ายที่เหมือนกันก่อน (เร็วขึ้นมากกับเอกสารที่แก้นิดเดียว)
 * approximate = true เมื่อต่างกันมากเกิน maxD จึงแสดงช่วงกลางเป็นลบทั้งหมด + เพิ่มทั้งหมด
 */
export function diffSequence<T>(a: readonly T[], b: readonly T[], maxD = MAX_EDIT_DISTANCE): { ops: Op[]; approximate: boolean } {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const middle = myers(a.slice(start, endA), b.slice(start, endB), maxD);
  const approximate = middle === null;
  const ops: Op[] = [
    ...Array<Op>(start).fill('='),
    ...(middle ?? [...Array<Op>(endA - start).fill('-'), ...Array<Op>(endB - start).fill('+')]),
    ...Array<Op>(a.length - endA).fill('='),
  ];
  return { ops, approximate };
}

export interface DiffOptions {
  ignoreCase?: boolean;
  /** ไม่สนช่องว่างหัว/ท้ายบรรทัด และช่องว่างซ้ำ */
  ignoreWhitespace?: boolean;
}

export interface Part {
  text: string;
  changed: boolean;
}

export interface DiffLine {
  type: 'equal' | 'delete' | 'insert';
  /** เลขบรรทัดในข้อความเดิม */
  oldNo?: number;
  /** เลขบรรทัดในข้อความใหม่ */
  newNo?: number;
  text: string;
  /** ไฮไลต์ระดับคำ (เฉพาะบรรทัดที่ถูกแก้ไข) */
  parts?: Part[];
}

export interface DiffResult {
  lines: DiffLine[];
  added: number;
  removed: number;
  unchanged: number;
  identical: boolean;
  approximate: boolean;
}

export function splitLines(text: string): string[] {
  if (text === '') return [];
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  // บรรทัดว่างหลังขึ้นบรรทัดสุดท้าย ไม่ถือเป็นบรรทัด
  if (lines.at(-1) === '') lines.pop();
  return lines;
}

function lineKey(line: string, options: DiffOptions): string {
  let key = line;
  if (options.ignoreWhitespace) key = key.trim().replace(/\s+/g, ' ');
  if (options.ignoreCase) key = key.toLocaleLowerCase();
  return key;
}

/** แปลงข้อความเป็นรหัสตัวเลข เทียบเร็วกว่าเทียบสตริง */
function toIds(keys: string[], table: Map<string, number>): number[] {
  return keys.map((key) => {
    let id = table.get(key);
    if (id === undefined) {
      id = table.size;
      table.set(key, id);
    }
    return id;
  });
}

let wordSegmenter: Intl.Segmenter | null | undefined;

/** แยกเป็นชิ้นคำ + ช่องว่าง + เครื่องหมาย (ต่อกันแล้วได้ข้อความเดิมครบทุกตัวอักษร) */
export function tokenize(text: string): string[] {
  if (wordSegmenter === undefined) {
    wordSegmenter = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
  }
  if (wordSegmenter) return Array.from(wordSegmenter.segment(text), (s) => s.segment);
  return text.match(/\s+|[\p{L}\p{N}\p{M}_]+|[^\s\p{L}\p{N}\p{M}_]/gu) ?? [];
}

function mergeParts(parts: Part[]): Part[] {
  const merged: Part[] = [];
  for (const part of parts) {
    const last = merged.at(-1);
    if (last && last.changed === part.changed) last.text += part.text;
    else merged.push({ ...part });
  }
  return merged;
}

/** ไฮไลต์ระดับคำระหว่างบรรทัดเก่ากับบรรทัดใหม่ */
export function inlineDiff(oldLine: string, newLine: string, options: DiffOptions = {}): { old: Part[]; new: Part[] } | null {
  const a = tokenize(oldLine);
  const b = tokenize(newLine);
  if (a.length + b.length > MAX_INLINE_TOKENS) return null;
  const table = new Map<string, number>();
  const norm = (t: string) => (/^\s+$/.test(t) && options.ignoreWhitespace ? ' ' : options.ignoreCase ? t.toLocaleLowerCase() : t);
  const { ops } = diffSequence(toIds(a.map(norm), table), toIds(b.map(norm), table), 500);
  const oldParts: Part[] = [];
  const newParts: Part[] = [];
  let i = 0;
  let j = 0;
  for (const op of ops) {
    if (op === '=') {
      oldParts.push({ text: a[i++]!, changed: false });
      newParts.push({ text: b[j++]!, changed: false });
    } else if (op === '-') {
      oldParts.push({ text: a[i++]!, changed: true });
    } else {
      newParts.push({ text: b[j++]!, changed: true });
    }
  }
  return { old: mergeParts(oldParts), new: mergeParts(newParts) };
}

export function diffText(oldText: string, newText: string, options: DiffOptions = {}): DiffResult {
  const a = splitLines(oldText);
  const b = splitLines(newText);
  const table = new Map<string, number>();
  const { ops, approximate } = diffSequence(
    toIds(a.map((l) => lineKey(l, options)), table),
    toIds(b.map((l) => lineKey(l, options)), table),
  );

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;
  let unchanged = 0;
  let k = 0;
  while (k < ops.length) {
    if (ops[k] === '=') {
      // บรรทัดที่ถือว่าเหมือนกัน (เมื่อไม่สนช่องว่าง/ตัวพิมพ์) แสดงตามข้อความใหม่
      lines.push({ type: 'equal', oldNo: i + 1, newNo: j + 1, text: b[j]! });
      i++;
      j++;
      unchanged++;
      k++;
      continue;
    }
    // กลุ่มที่เปลี่ยน: ลบต่อเนื่อง + เพิ่มต่อเนื่อง (ลำดับใดก็ได้)
    const deleted: string[] = [];
    const inserted: string[] = [];
    while (k < ops.length && ops[k] !== '=') {
      if (ops[k] === '-') deleted.push(a[i + deleted.length]!);
      else inserted.push(b[j + inserted.length]!);
      k++;
    }
    const pairs = approximate ? 0 : Math.min(deleted.length, inserted.length);
    const inline = Array.from({ length: pairs }, (_, p) => inlineDiff(deleted[p]!, inserted[p]!, options));
    deleted.forEach((text, p) => {
      const parts = inline[p]?.old;
      lines.push({ type: 'delete', oldNo: i + p + 1, text, ...(parts ? { parts } : {}) });
    });
    inserted.forEach((text, p) => {
      const parts = inline[p]?.new;
      lines.push({ type: 'insert', newNo: j + p + 1, text, ...(parts ? { parts } : {}) });
    });
    i += deleted.length;
    j += inserted.length;
    removed += deleted.length;
    added += inserted.length;
  }

  return { lines, added, removed, unchanged, identical: added === 0 && removed === 0, approximate };
}

export type DisplayItem = DiffLine | { type: 'skip'; count: number; from: number };

/** ซ่อนบรรทัดที่ไม่เปลี่ยนที่อยู่ห่างจากจุดที่แก้ไขเกิน context บรรทัด */
export function collapseUnchanged(lines: DiffLine[], context = 2): DisplayItem[] {
  const keep = new Array<boolean>(lines.length).fill(false);
  lines.forEach((line, index) => {
    if (line.type === 'equal') return;
    for (let d = Math.max(0, index - context); d <= Math.min(lines.length - 1, index + context); d++) keep[d] = true;
  });
  const items: DisplayItem[] = [];
  let index = 0;
  while (index < lines.length) {
    if (keep[index]) {
      items.push(lines[index]!);
      index++;
      continue;
    }
    const from = index;
    while (index < lines.length && !keep[index]) index++;
    const count = index - from;
    // ซ่อนแค่ 1 บรรทัดไม่คุ้ม แสดงไปเลย
    if (count === 1) items.push(lines[from]!);
    else items.push({ type: 'skip', count, from });
  }
  return items;
}

export function checkInput(oldText: string, newText: string): string | null {
  for (const [label, text] of [
    ['ข้อความเดิม', oldText],
    ['ข้อความใหม่', newText],
  ] as const) {
    if (text.length > MAX_CHARS) return `${label}ยาวเกิน ${MAX_CHARS.toLocaleString('th-TH')} ตัวอักษร`;
    if (splitLines(text).length > MAX_LINES) return `${label}มีเกิน ${MAX_LINES.toLocaleString('th-TH')} บรรทัด`;
  }
  if (oldText === '' && newText === '') return 'กรุณาใส่ข้อความอย่างน้อย 1 ฝั่ง';
  return null;
}
