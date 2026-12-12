/**
 * File Tool controller (Browser only) — ระบบกลางของเครื่องมือที่รับไฟล์ (รูปภาพ, PDF)
 * ใช้คู่กับ components/tool/FileTool.astro
 *
 * จัดการให้: เลือก/ลากวางไฟล์ → ตรวจชนิดจากเนื้อไฟล์และขนาด → รายการไฟล์ (ลบ/เรียงลำดับ)
 * → ตรวจค่าตั้งค่า → เรียก run() ของเครื่องมือ → แสดงความคืบหน้าและผลลัพธ์ → ล้างทั้งหมด (คืนหน่วยความจำ)
 * แสดงผลด้วย textContent เท่านั้น
 */
import { checkFiles, formatBytes, KIND_LABEL, moveItem, type FileKind, type FileRules } from './files';
import { el, mountDropzone, readKind, showFieldErrors, UrlBag, bindRangeOutputs } from './file-ui';
import type { RawValues } from './tool-output';
import { readValues } from './tool-ui';
import { emitToolResult } from './analytics';

export interface QueueEntry {
  id: number;
  file: File;
  kind: FileKind;
  /** ข้อมูลเพิ่มเติม เช่น "12 หน้า" */
  info?: string;
}

export interface RunContext {
  progress(text: string): void;
  addResult(node: HTMLElement): void;
  urls: UrlBag;
}

export interface FileToolConfig {
  root: HTMLElement;
  rules: FileRules;
  /** จำนวนไฟล์ขั้นต่ำก่อนเริ่ม (เช่น รวม PDF ต้อง 2 ไฟล์) */
  minFiles?: number;
  reorderable?: boolean;
  /** อ่านข้อมูลประกอบของไฟล์หลังเลือก (คืนข้อความ Error ด้วยการ throw) */
  describe?(entry: QueueEntry): Promise<string | undefined>;
  /** ตรวจค่าตั้งค่า: คืน errors ของแต่ละช่อง (ว่าง = ผ่าน) */
  validate?(values: RawValues): Record<string, string>;
  /** ประมวลผล — คืนข้อความสรุปสำหรับผู้ใช้โปรแกรมอ่านหน้าจอ */
  run(entries: QueueEntry[], values: RawValues, ctx: RunContext): Promise<string>;
}

export function mountFileTool(config: FileToolConfig) {
  const { root, rules } = config;
  const zone = root.querySelector<HTMLElement>('[data-dropzone]');
  const errorsBox = root.querySelector<HTMLElement>('[data-file-errors]');
  const queueBox = root.querySelector<HTMLElement>('[data-queue]');
  const queueList = root.querySelector<HTMLElement>('[data-file-list]');
  const countEl = root.querySelector<HTMLElement>('[data-count]');
  const form = root.querySelector<HTMLFormElement>('[data-options]');
  const runButton = root.querySelector<HTMLButtonElement>('[data-run]');
  const progress = root.querySelector<HTMLElement>('[data-progress]');
  const resultsPanel = root.querySelector<HTMLElement>('[data-results-panel]');
  const results = root.querySelector<HTMLElement>('[data-results]');
  if (!zone || !form || !queueList || !results || !resultsPanel) return;

  const urls = new UrlBag();
  let entries: QueueEntry[] = [];
  let nextId = 1;
  let busy = false;

  bindRangeOutputs(form);

  function showErrors(messages: string[]) {
    if (!errorsBox) return;
    errorsBox.replaceChildren(...messages.map((m) => el('li', undefined, m)));
    errorsBox.hidden = messages.length === 0;
  }

  function clearResults() {
    results!.replaceChildren();
    resultsPanel!.hidden = true;
    urls.revokeAll();
    if (progress) progress.textContent = '';
  }

  function renderQueue(focusId?: number, focusAction?: string) {
    queueList!.replaceChildren(
      ...entries.map((entry, index) => {
        const li = el('li', 'file-item');
        li.dataset['id'] = String(entry.id);
        const main = el('div', 'file-item__main');
        main.append(el('span', 'file-item__name', entry.file.name));
        const meta = [KIND_LABEL[entry.kind], formatBytes(entry.file.size), entry.info].filter(Boolean).join(' · ');
        main.append(el('span', 'file-item__meta', meta));
        const actions = el('div', 'file-item__actions');
        if (config.reorderable) {
          actions.append(
            iconButton('up', `เลื่อน ${entry.file.name} ขึ้น`, '↑', index === 0),
            iconButton('down', `เลื่อน ${entry.file.name} ลง`, '↓', index === entries.length - 1),
          );
        }
        actions.append(iconButton('remove', `นำ ${entry.file.name} ออก`, '✕', false));
        li.append(main, actions);
        return li;
      }),
    );
    if (countEl) countEl.textContent = String(entries.length);
    if (queueBox) queueBox.hidden = entries.length === 0;
    if (focusId !== undefined && focusAction) {
      // คง Focus ไว้ที่ปุ่มเดิม ถ้าปุ่มถูกปิด (เลื่อนสุดแล้ว) ย้ายไปปุ่มทิศตรงข้าม ไม่ใช่ปุ่มลบ
      const opposite = focusAction === 'up' ? 'down' : focusAction === 'down' ? 'up' : 'remove';
      const item = `[data-id="${focusId}"]`;
      const target =
        queueList!.querySelector<HTMLButtonElement>(`${item} [data-action="${focusAction}"]:not(:disabled)`) ??
        queueList!.querySelector<HTMLButtonElement>(`${item} [data-action="${opposite}"]:not(:disabled)`) ??
        queueList!.querySelector<HTMLButtonElement>(`${item} [data-action="remove"]`);
      target?.focus();
    }
  }

  function iconButton(action: string, label: string, symbol: string, disabled: boolean) {
    const button = el('button', 'btn btn--ghost btn--icon file-item__btn', symbol);
    button.type = 'button';
    button.dataset['action'] = action;
    button.setAttribute('aria-label', label);
    button.disabled = disabled;
    return button;
  }

  queueList.addEventListener('click', (event) => {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>('[data-action]');
    const li = button?.closest<HTMLElement>('[data-id]');
    if (!button || !li || busy) return;
    const id = Number(li.dataset['id']);
    const index = entries.findIndex((e) => e.id === id);
    if (index < 0) return;
    const action = button.dataset['action'];
    if (action === 'remove') {
      entries = entries.filter((e) => e.id !== id);
      const neighbour = entries[Math.min(index, entries.length - 1)];
      renderQueue(neighbour?.id, 'remove');
      if (!neighbour) zone!.querySelector<HTMLInputElement>('input')?.focus();
    } else if (action === 'up' || action === 'down') {
      entries = moveItem(entries, index, action === 'up' ? index - 1 : index + 1);
      renderQueue(id, action);
    }
    clearResults();
  });

  function setBusy(on: boolean, text = '') {
    busy = on;
    if (on) root.setAttribute('aria-busy', 'true');
    else root.removeAttribute('aria-busy');
    if (runButton) runButton.disabled = on;
    if (progress && text) progress.textContent = text;
  }

  async function addFiles(files: File[]) {
    if (busy) return;
    // ล็อกปุ่มระหว่างอ่านไฟล์ ไม่ให้เริ่มประมวลผลด้วยรายการไฟล์ที่ยังไม่อัปเดต
    setBusy(true, 'กำลังอ่านไฟล์…');
    try {
      await readFiles(files);
    } finally {
      setBusy(false);
      if (progress?.textContent === 'กำลังอ่านไฟล์…') progress.textContent = '';
    }
  }

  async function readFiles(files: File[]) {
    const kinds = await Promise.all(files.map((file) => readKind(file)));
    const existingBytes = entries.reduce((sum, e) => sum + e.file.size, 0);
    const check = checkFiles(
      files.map((file, i) => ({ name: file.name, size: file.size, kind: kinds[i] ?? null })),
      rules,
      { count: entries.length, bytes: existingBytes },
    );
    const added: QueueEntry[] = check.accepted.map((i) => ({ id: nextId++, file: files[i]!, kind: kinds[i]! }));
    const errors = [...check.errors];

    if (config.describe) {
      for (const entry of added) {
        try {
          const info = await config.describe(entry);
          if (info) entry.info = info;
        } catch (error) {
          errors.push(`"${entry.file.name}": ${(error as Error).message}`);
          entry.id = -1;
        }
      }
    }
    entries = [...entries, ...added.filter((e) => e.id !== -1)];
    if (rules.maxFiles === 1 && entries.length > 1) entries = entries.slice(-1);
    showErrors(errors);
    clearResults();
    renderQueue();
  }

  mountDropzone(zone, (files) => void addFiles(rules.maxFiles === 1 ? files.slice(0, 1) : files));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    const values = readValues(form);
    const fieldErrors = config.validate?.(values) ?? {};
    showFieldErrors(form, fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    const min = config.minFiles ?? 1;
    if (entries.length < min) {
      showErrors([min === 1 ? 'กรุณาเลือกไฟล์ก่อน' : `กรุณาเลือกไฟล์อย่างน้อย ${min} ไฟล์`]);
      zone.querySelector<HTMLInputElement>('input')?.focus();
      return;
    }
    showErrors([]);
    clearResults();
    setBusy(true);
    resultsPanel.hidden = false;

    try {
      const summary = await config.run([...entries], values, {
        progress: (text) => {
          if (progress) progress.textContent = text;
        },
        addResult: (node) => results.append(node),
        urls,
      });
      if (progress) progress.textContent = summary;
      if (results.querySelector('a[download]')) emitToolResult('file');
    } catch (error) {
      if (progress) progress.textContent = '';
      showErrors([(error as Error).message || 'เกิดข้อผิดพลาดที่ไม่คาดคิด']);
      if (!results.childElementCount) resultsPanel.hidden = true;
    } finally {
      setBusy(false);
    }
  });

  form.addEventListener('reset', () => {
    if (busy) return;
    entries = [];
    showErrors([]);
    showFieldErrors(form, {});
    clearResults();
    renderQueue();
  });

  // เปิดหน้าอื่นหรือปิดแท็บ → คืนหน่วยความจำของไฟล์ผลลัพธ์
  window.addEventListener('pagehide', () => urls.revokeAll());
}

export interface ResultItemOptions {
  title: string;
  lines: string[];
  tone?: 'success' | 'warning' | 'danger';
  thumbUrl?: string;
  download?: { url: string; filename: string; label?: string };
}

/** แถวผลลัพธ์มาตรฐานของเครื่องมือไฟล์ */
export function resultItem(options: ResultItemOptions): HTMLElement {
  const li = el('li', 'file-result');
  if (options.tone) li.dataset['tone'] = options.tone;
  if (options.thumbUrl) {
    const img = el('img', 'file-result__thumb');
    img.src = options.thumbUrl;
    img.alt = '';
    img.width = 64;
    img.height = 64;
    img.decoding = 'async';
    li.append(img);
  }
  const body = el('div', 'file-result__body');
  body.append(el('p', 'file-result__title', options.title));
  for (const line of options.lines) body.append(el('p', 'file-result__line', line));
  li.append(body);
  if (options.download) {
    const a = el('a', 'btn btn--primary file-result__download', options.download.label ?? 'ดาวน์โหลด');
    a.href = options.download.url;
    a.download = options.download.filename;
    a.setAttribute('aria-label', `${options.download.label ?? 'ดาวน์โหลด'} ${options.download.filename}`);
    li.append(a);
  }
  return li;
}
