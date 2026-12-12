/**
 * Shared File UI (Browser only) — กล่องเลือก/ลากวางไฟล์, ตรวจชนิดไฟล์, ลิงก์ดาวน์โหลด
 * ใช้คู่กับ components/tool/FileDrop.astro
 * ไฟล์ทั้งหมดอยู่ในหน่วยความจำของเบราว์เซอร์ ไม่มีการอัปโหลด
 */
import { sniffKind, type FileKind } from './files';

/** อ่านส่วนหัวไฟล์เพื่อระบุชนิด (PDF อาจมีข้อมูลนำหน้าได้ถึง 1024 ไบต์) */
export async function readKind(file: Blob): Promise<FileKind | null> {
  try {
    return sniffKind(new Uint8Array(await file.slice(0, 1024).arrayBuffer()));
  } catch {
    return null;
  }
}

let windowGuard = false;

/** กันเบราว์เซอร์เปิดไฟล์แทนหน้าเว็บเมื่อปล่อยไฟล์พลาดนอกกล่อง (งานที่ทำไว้จะหาย) */
function guardWindowDrop() {
  if (windowGuard) return;
  windowGuard = true;
  const hasFiles = (event: DragEvent) => [...(event.dataTransfer?.types ?? [])].includes('Files');
  window.addEventListener('dragover', (event) => {
    if (hasFiles(event)) event.preventDefault();
  });
  window.addEventListener('drop', (event) => {
    if (hasFiles(event)) event.preventDefault();
  });
}

export function mountDropzone(zone: HTMLElement, onFiles: (files: File[]) => void) {
  const input = zone.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) return;
  guardWindowDrop();

  input.addEventListener('change', () => {
    const files = [...(input.files ?? [])];
    input.value = ''; // เลือกไฟล์เดิมซ้ำได้
    if (files.length) onFiles(files);
  });

  let depth = 0;
  zone.addEventListener('dragenter', (event) => {
    event.preventDefault();
    depth += 1;
    zone.dataset['dragging'] = 'true';
  });
  zone.addEventListener('dragover', (event) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  });
  zone.addEventListener('dragleave', () => {
    depth = Math.max(0, depth - 1);
    if (depth === 0) delete zone.dataset['dragging'];
  });
  zone.addEventListener('drop', (event) => {
    event.preventDefault();
    depth = 0;
    delete zone.dataset['dragging'];
    const files = [...(event.dataTransfer?.files ?? [])];
    if (files.length) onFiles(files);
  });
}

/** เก็บ Object URL ทั้งหมดของหน้า เพื่อคืนหน่วยความจำเมื่อล้างผลลัพธ์ */
export class UrlBag {
  private urls: string[] = [];
  add(blob: Blob): string {
    const url = URL.createObjectURL(blob);
    this.urls.push(url);
    return url;
  }
  revokeAll() {
    this.urls.forEach((url) => URL.revokeObjectURL(url));
    this.urls = [];
  }
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** แสดง Error ของช่องตั้งค่า (รูปแบบเดียวกับ tool-ui.ts) */
export function showFieldErrors(form: HTMLElement, errors: Record<string, string>, focus = true) {
  form.querySelectorAll<HTMLElement>('[data-error-for]').forEach((slot) => (slot.textContent = ''));
  form.querySelectorAll('[aria-invalid="true"]').forEach((node) => node.removeAttribute('aria-invalid'));
  let first: HTMLElement | null = null;
  for (const [name, text] of Object.entries(errors)) {
    const slot = form.querySelector<HTMLElement>(`[data-error-for="${CSS.escape(name)}"]`);
    if (slot) slot.textContent = text;
    const field = form.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`);
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      first ??= field;
    }
  }
  if (focus) first?.focus();
}

/** แสดงค่าของช่อง range ข้าง ๆ (เช่น "คุณภาพ 75%") */
export function bindRangeOutputs(root: HTMLElement) {
  root.querySelectorAll<HTMLInputElement>('input[type="range"][data-output]').forEach((range) => {
    const out = root.querySelector<HTMLElement>(`#${CSS.escape(range.dataset['output'] ?? '')}`);
    const update = () => {
      if (out) out.textContent = `${range.value}${range.dataset['unit'] ?? ''}`;
    };
    range.addEventListener('input', update);
    range.form?.addEventListener('reset', () => setTimeout(update, 0));
    update();
  });
}
