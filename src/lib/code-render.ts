/**
 * วาด QR Code / บาร์โค้ด (Browser only) เป็น SVG สำหรับแสดงผลและดาวน์โหลด และ PNG ผ่าน Canvas
 * รูปทรงทั้งหมดมาจาก SVG path เดียว (หน่วย "ช่อง") จึงคมชัดทุกขนาด
 */
import { emitToolResult } from './analytics';

const SVG_NS = 'http://www.w3.org/2000/svg';

export interface CodeDrawing {
  /** ความกว้าง/สูงในหน่วยช่อง */
  width: number;
  height: number;
  /** SVG path ของส่วนสีเข้ม */
  path: string;
  fg: string;
  bg: string;
  /** ข้อความใต้บาร์โค้ด */
  label?: { text: string; x: number; y: number; size: number };
  /** ชื่อสำหรับ Screen reader */
  title: string;
}

export function buildSvg(d: CodeDrawing): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('viewBox', `0 0 ${d.width} ${d.height}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('role', 'img');
  const title = document.createElementNS(SVG_NS, 'title');
  title.textContent = d.title;
  const bg = document.createElementNS(SVG_NS, 'rect');
  bg.setAttribute('width', String(d.width));
  bg.setAttribute('height', String(d.height));
  bg.setAttribute('fill', d.bg);
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', d.path);
  path.setAttribute('fill', d.fg);
  svg.append(title, bg, path);
  if (d.label) {
    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('x', String(d.label.x));
    text.setAttribute('y', String(d.label.y));
    text.setAttribute('font-size', String(d.label.size));
    text.setAttribute('font-family', 'Arial, Helvetica, sans-serif');
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('fill', d.fg);
    text.textContent = d.label.text;
    svg.append(text);
  }
  return svg;
}

export function svgBlob(d: CodeDrawing): Blob {
  const xml = new XMLSerializer().serializeToString(buildSvg(d));
  return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${xml}`], { type: 'image/svg+xml' });
}

/**
 * PNG ขนาดประมาณ targetWidth px — ใช้สเกลเป็นจำนวนเต็มต่อช่อง ภาพจึงไม่เบลอ (สแกนง่ายกว่า)
 */
export async function pngBlob(d: CodeDrawing, targetWidth: number): Promise<Blob> {
  const scale = Math.max(1, Math.floor(targetWidth / d.width));
  const canvas = document.createElement('canvas');
  canvas.width = d.width * scale;
  canvas.height = Math.round(d.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('เบราว์เซอร์นี้สร้างภาพไม่ได้ ลองดาวน์โหลดเป็น SVG แทน');
  ctx.fillStyle = d.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.scale(scale, scale);
  ctx.fillStyle = d.fg;
  ctx.fill(new Path2D(d.path));
  if (d.label) {
    ctx.font = `${d.label.size}px Arial, Helvetica, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(d.label.text, d.label.x, d.label.y);
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new Error('สร้างไฟล์ PNG ไม่สำเร็จ ลองเลือกขนาดเล็กลง หรือดาวน์โหลดเป็น SVG');
  return blob;
}

export interface CodeState {
  drawing: CodeDrawing;
  info: string[];
  warning?: string | undefined;
  /** ชื่อไฟล์ไม่รวมนามสกุล */
  fileBase: string;
}

/**
 * ผูกกล่อง CodeOutput.astro: แสดงตัวอย่าง/รายละเอียด และปุ่มดาวน์โหลด
 * update(null, reason) = ข้อมูลไม่ถูกต้อง → ภาพเดิมจางลงและปิดปุ่มดาวน์โหลด
 */
export function mountCodeOutput(root: HTMLElement, pngWidth: () => number) {
  const preview = root.querySelector<HTMLElement>('[data-code-preview]')!;
  const info = root.querySelector<HTMLElement>('[data-code-info]')!;
  const warning = root.querySelector<HTMLElement>('[data-code-warning]')!;
  const status = root.querySelector<HTMLElement>('[data-code-status]')!;
  const downloadError = root.querySelector<HTMLElement>('[data-download-error]')!;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-download]')];
  let state: CodeState | null = null;

  buttons.forEach((button) => {
    const label = button.textContent ?? '';
    button.addEventListener('click', async () => {
      if (!state) return;
      downloadError.textContent = '';
      const current = state;
      try {
        if (button.dataset['download'] === 'svg') {
          saveBlob(svgBlob(current.drawing), `${current.fileBase}.svg`);
        } else {
          button.disabled = true;
          button.textContent = 'กำลังสร้างไฟล์…';
          saveBlob(await pngBlob(current.drawing, pngWidth()), `${current.fileBase}.png`);
        }
        status.textContent = 'ดาวน์โหลดแล้ว';
      } catch (error) {
        downloadError.textContent = error instanceof Error ? error.message : 'ดาวน์โหลดไม่สำเร็จ';
      } finally {
        button.disabled = !state;
        button.textContent = label;
      }
    });
  });

  return {
    update(next: CodeState | null, reason = '') {
      state = next;
      buttons.forEach((b) => (b.disabled = !next));
      downloadError.textContent = '';
      if (!next) {
        if (preview.querySelector('svg')) preview.dataset['invalid'] = '';
        info.replaceChildren(...(reason ? [Object.assign(document.createElement('li'), { textContent: reason })] : []));
        warning.hidden = true;
        return;
      }
      delete preview.dataset['invalid'];
      preview.replaceChildren(buildSvg(next.drawing));
      info.replaceChildren(...next.info.map((text) => Object.assign(document.createElement('li'), { textContent: text })));
      warning.hidden = !next.warning;
      warning.textContent = next.warning ?? '';
      emitToolResult('code');
    },
  };
}

/** ดาวน์โหลดไฟล์ทันที (ไฟล์สร้างในเครื่อง ไม่ผ่านเซิร์ฟเวอร์) */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
