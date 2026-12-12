/**
 * Shared Tool UI (Browser only) — ผูกฟอร์มของเครื่องมือเข้ากับฟังก์ชัน solve()
 * จัดการให้อัตโนมัติ: อ่านค่า, แสดง Error ข้างช่อง, แสดงผลลัพธ์, ปุ่มล้างค่า, คัดลอก, ปุ่ม ±
 * แสดงผลด้วย textContent เท่านั้น (ไม่มี innerHTML → ไม่มีความเสี่ยง XSS)
 */
import type { RawValues, ToolOutput } from './tool-output';
import { emitToolResult } from './analytics';

export function readValues(form: HTMLFormElement): RawValues {
  const values: RawValues = {};
  for (const el of Array.from(form.elements)) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) continue;
    if (!el.name) continue;
    if (el instanceof HTMLInputElement && el.type === 'checkbox') {
      values[el.name] = el.checked ? '1' : '';
    } else if (el instanceof HTMLInputElement && el.type === 'radio') {
      if (el.checked) values[el.name] = el.value;
      else values[el.name] ??= '';
    } else {
      values[el.name] = el.value;
    }
  }
  return values;
}

export interface MountOptions {
  /** คำนวณทันทีที่พิมพ์ (Error จะแสดงหลังกดปุ่มคำนวณครั้งแรกเท่านั้น) */
  live?: boolean;
  /** คำนวณตั้งแต่โหลดหน้า (เช่น ค่าเริ่มต้นมีความหมาย) */
  runOnLoad?: boolean;
}

let negateBound = false;

/** ปุ่ม ± สำหรับช่องที่รับค่าติดลบ (แป้นตัวเลขบน iOS ไม่มีเครื่องหมายลบ) */
function bindNegateButtons() {
  if (negateBound) return;
  negateBound = true;
  document.addEventListener('click', (event) => {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>('[data-negate]');
    const id = button?.dataset['negate'];
    if (!id) return;
    const input = document.getElementById(id);
    if (!(input instanceof HTMLInputElement)) return;
    const value = input.value.trim();
    input.value = value.startsWith('-') ? value.slice(1) : `-${value}`;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  });
}

export function mountToolForm(form: HTMLFormElement, solve: (values: RawValues) => ToolOutput, options: MountOptions = {}) {
  const panel = form.querySelector<HTMLElement>('[data-result-panel]');
  const list = form.querySelector<HTMLElement>('[data-result]');
  const message = form.querySelector<HTMLElement>('[data-result-message]');
  const formError = form.querySelector<HTMLElement>('[data-form-error]');
  const announce = form.querySelector<HTMLElement>('[data-announce]');
  const copyButton = form.querySelector<HTMLButtonElement>('[data-copy]');
  let attempted = false;
  let copyText = '';

  bindNegateButtons();

  function clearErrors() {
    form.querySelectorAll<HTMLElement>('[data-error-for]').forEach((el) => (el.textContent = ''));
    form.querySelectorAll('[aria-invalid="true"]').forEach((el) => el.removeAttribute('aria-invalid'));
    if (formError) {
      formError.textContent = '';
      formError.hidden = true;
    }
  }

  function hideResult() {
    if (panel) panel.hidden = true;
    list?.replaceChildren();
    copyText = '';
    if (announce) announce.textContent = '';
  }

  function showErrors(errors: Record<string, string>, focus: boolean) {
    clearErrors();
    let first: HTMLElement | null = null;
    for (const [name, text] of Object.entries(errors)) {
      const slot = form.querySelector<HTMLElement>(`[data-error-for="${CSS.escape(name)}"]`);
      const field = form.elements.namedItem(name);
      if (slot) {
        slot.textContent = text;
      } else if (formError) {
        formError.textContent = text;
        formError.hidden = false;
      }
      if (field instanceof HTMLElement) {
        field.setAttribute('aria-invalid', 'true');
        first ??= field;
      }
    }
    if (focus) (first ?? formError)?.focus();
  }

  function showResult(output: Extract<ToolOutput, { ok: true }>) {
    clearErrors();
    if (!panel || !list) return;
    const fragment = document.createDocumentFragment();
    for (const row of output.rows) {
      const item = document.createElement('div');
      item.className = row.strong ? 'result__row result__row--strong' : 'result__row';
      const dt = document.createElement('dt');
      dt.textContent = row.label;
      const dd = document.createElement('dd');
      const value = document.createElement('span');
      value.className = 'result__value';
      value.textContent = row.value;
      dd.append(value);
      if (row.note) {
        const note = document.createElement('span');
        note.className = 'result__note';
        note.textContent = row.note;
        dd.append(note);
      }
      item.append(dt, dd);
      fragment.append(item);
    }
    list.replaceChildren(fragment);

    if (message) {
      message.hidden = !output.message;
      message.textContent = output.message?.text ?? '';
      message.dataset['tone'] = output.message?.tone ?? '';
    }
    panel.hidden = false;
    copyText = output.copyText ?? output.rows.map((r) => `${r.label}: ${r.value}`).join('\n');
    if (announce) {
      const main = output.rows.find((r) => r.strong) ?? output.rows[0];
      announce.textContent = main ? `${main.label} ${main.value}` : '';
    }
    emitToolResult('calculation');
  }

  function run(trigger: 'submit' | 'live') {
    const output = solve(readValues(form));
    if (output.ok) {
      showResult(output);
    } else if (trigger === 'submit' || attempted) {
      showErrors(output.errors, trigger === 'submit');
      hideResult();
    } else {
      hideResult();
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    attempted = true;
    run('submit');
  });

  if (options.live) {
    form.addEventListener('input', () => run('live'));
    form.addEventListener('change', () => run('live'));
  }

  form.addEventListener('reset', () => {
    attempted = false;
    // รอให้เบราว์เซอร์คืนค่าเริ่มต้นของช่องก่อน
    setTimeout(() => {
      clearErrors();
      hideResult();
      if (options.runOnLoad) run('live');
    }, 0);
  });

  copyButton?.addEventListener('click', async () => {
    if (!copyText) return;
    const label = copyButton.dataset['label'] ?? copyButton.textContent ?? '';
    copyButton.dataset['label'] = label;
    try {
      await navigator.clipboard.writeText(copyText);
      copyButton.textContent = 'คัดลอกแล้ว ✓';
    } catch {
      copyButton.textContent = 'คัดลอกไม่สำเร็จ';
    }
    setTimeout(() => (copyButton.textContent = label), 2000);
  });

  if (options.runOnLoad) run('live');

  return { run: () => run('submit') };
}
