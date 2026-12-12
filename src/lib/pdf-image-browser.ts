/**
 * Reencoder สำหรับ compressPdf บนเบราว์เซอร์ — ถอดรหัสรูปใน PDF แล้วบันทึกเป็น JPEG ใหม่ด้วย Canvas
 * คืน null เมื่อทำไม่ได้ (compressPdf จะคงรูปเดิมไว้)
 */
import { SAFE_CANVAS_PIXELS, capPixels, fitWithin } from './image';
import type { ImageCandidate, ReencodeOptions } from './pdf';

async function inflate(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    // PDF FlateDecode = zlib ซึ่งตรงกับรูปแบบ "deflate" ของ DecompressionStream
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

async function toSource(image: ImageCandidate): Promise<CanvasImageSource | null> {
  if (image.kind === 'jpeg') {
    try {
      // รูปใน PDF แสดงตามพิกเซลจริง ไม่สนใจ EXIF orientation
      return await createImageBitmap(new Blob([image.bytes as BlobPart], { type: 'image/jpeg' }), { imageOrientation: 'none' });
    } catch {
      return null;
    }
  }
  const raw = await inflate(image.bytes);
  const pixels = image.width * image.height;
  if (!raw || raw.length < pixels * image.components || pixels > SAFE_CANVAS_PIXELS) return null;
  const rgba = new Uint8ClampedArray(pixels * 4);
  for (let i = 0, j = 0; i < pixels; i += 1, j += image.components) {
    const r = raw[j]!;
    rgba[i * 4] = r;
    rgba[i * 4 + 1] = image.components === 3 ? raw[j + 1]! : r;
    rgba[i * 4 + 2] = image.components === 3 ? raw[j + 2]! : r;
    rgba[i * 4 + 3] = 255;
  }
  try {
    return await createImageBitmap(new ImageData(rgba, image.width, image.height));
  } catch {
    return null;
  }
}

export async function reencodeInBrowser(image: ImageCandidate, options: ReencodeOptions) {
  const source = await toSource(image);
  if (!source) return null;
  const size = capPixels(fitWithin({ width: image.width, height: image.height }, options.maxSide, options.maxSide), SAFE_CANVAS_PIXELS);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size.width, size.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', options.quality));
    if (!blob || blob.type !== 'image/jpeg') return null;
    return { bytes: new Uint8Array(await blob.arrayBuffer()), width: size.width, height: size.height };
  } finally {
    if ('close' in source && typeof source.close === 'function') source.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}
