/**
 * Image processing (Browser only) — ถอดรหัสรูป ย่อ/ขยาย และบันทึกใหม่ด้วย Canvas
 * ไม่มีการส่งรูปออกจากเครื่อง ไฟล์ผลลัพธ์ไม่มี EXIF (เช่น GPS) เพราะวาดใหม่ทั้งหมด
 */
import { FORMAT_LABEL, FORMAT_MIME, MAX_SOURCE_PIXELS, SAFE_CANVAS_PIXELS, capPixels, type OutputFormat, type Size } from './image';

export class ImageToolError extends Error {}

export interface DecodedImage extends Size {
  source: CanvasImageSource;
  close(): void;
}

/** ถอดรหัสรูป (หมุนตาม EXIF ให้อัตโนมัติ) */
export async function decodeImage(file: Blob): Promise<DecodedImage> {
  if ('createImageBitmap' in window) {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      /* ลองด้วย <img> ต่อ — บางเบราว์เซอร์เปิดได้เฉพาะทางนี้ (เช่น HEIC บน Safari) */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => undefined };
  } catch {
    throw new ImageToolError('เปิดรูปนี้ไม่ได้ ไฟล์อาจเสียหาย หรือเบราว์เซอร์นี้ไม่รองรับรูปแบบไฟล์นี้');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function releaseCanvas(canvas: HTMLCanvasElement) {
  // คืนหน่วยความจำทันที (สำคัญบน iPhone ที่จำกัดหน่วยความจำ Canvas รวม)
  canvas.width = 0;
  canvas.height = 0;
}

/** สร้าง Canvas แล้วตรวจว่าเบราว์เซอร์ใช้ขนาดนี้ได้จริง (เกินขีดจำกัดจะได้ Canvas ว่างโดยไม่มี Error) */
function createCanvas(size: Size): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  try {
    ctx.fillStyle = '#000';
    ctx.fillRect(size.width - 1, size.height - 1, 1, 1);
    const alpha = ctx.getImageData(size.width - 1, size.height - 1, 1, 1).data[3];
    ctx.clearRect(size.width - 1, size.height - 1, 1, 1);
    if (alpha === 255) return canvas;
  } catch {
    /* ขนาดเกินที่รองรับ */
  }
  releaseCanvas(canvas);
  return null;
}

function toBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
}

export interface RenderOptions {
  size: Size;
  format: OutputFormat;
  /** 0–1 สำหรับ JPG/WebP */
  quality: number;
  /** สีพื้นแทนส่วนโปร่งใส (null = คงความโปร่งใส) */
  background: string | null;
}

export interface RenderResult {
  blob: Blob;
  size: Size;
  /** ถูกย่อเพิ่มเพราะเกินขนาด Canvas ที่เบราว์เซอร์รองรับ */
  limited: boolean;
}

/** วาดรูปลงขนาดใหม่แล้วบันทึกเป็นไฟล์ */
export async function renderImage(image: DecodedImage, options: RenderOptions): Promise<RenderResult> {
  if (image.width * image.height > MAX_SOURCE_PIXELS) {
    throw new ImageToolError(
      `รูปนี้มี ${Math.round((image.width * image.height) / 1e6)} ล้านพิกเซล ใหญ่เกินกว่าจะประมวลผลบนเบราว์เซอร์ได้อย่างปลอดภัย (สูงสุด 100 ล้านพิกเซล)`,
    );
  }

  let size = options.size;
  let limited = false;
  let canvas = createCanvas(size);
  if (!canvas) {
    size = capPixels(size, SAFE_CANVAS_PIXELS);
    limited = true;
    canvas = createCanvas(size);
  }
  if (!canvas) throw new ImageToolError('หน่วยความจำของอุปกรณ์ไม่พอสำหรับรูปขนาดนี้ ลองลดขนาดผลลัพธ์ หรือใช้คอมพิวเตอร์');

  // ย่อทีละครึ่งเมื่อย่อมาก ๆ เพื่อลดรอยหยัก (drawImage ครั้งเดียวสุ่มตัวอย่างพิกเซลไม่พอ)
  let source: CanvasImageSource = image.source;
  let current: Size = { width: image.width, height: image.height };
  const temps: HTMLCanvasElement[] = [];
  while (current.width / 2 >= size.width && current.height / 2 >= size.height) {
    const next = { width: Math.round(current.width / 2), height: Math.round(current.height / 2) };
    const step = createCanvas(next);
    if (!step) break;
    const sctx = step.getContext('2d')!;
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(source, 0, 0, next.width, next.height);
    temps.push(step);
    source = step;
    current = next;
  }

  try {
    const ctx = canvas.getContext('2d')!;
    if (options.background) {
      ctx.fillStyle = options.background;
      ctx.fillRect(0, 0, size.width, size.height);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, size.width, size.height);

    const mime = FORMAT_MIME[options.format];
    const blob = await toBlob(canvas, mime, options.quality);
    if (!blob) throw new ImageToolError('บันทึกรูปไม่สำเร็จ หน่วยความจำอาจไม่พอ');
    if (blob.type !== mime) {
      throw new ImageToolError(
        `เบราว์เซอร์นี้บันทึกไฟล์ ${FORMAT_LABEL[options.format]} ไม่ได้ (เช่น Safari ยังไม่รองรับการสร้าง WebP) กรุณาเลือกรูปแบบอื่น`,
      );
    }
    return { blob, size, limited };
  } finally {
    temps.forEach(releaseCanvas);
    releaseCanvas(canvas);
  }
}
