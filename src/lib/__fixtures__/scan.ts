/**
 * ใช้ในเทสต์เท่านั้น: อ่าน QR Code / บาร์โค้ดที่เราสร้าง ด้วยตัวอ่านอิสระ (ZXing, Apache-2.0)
 * เพื่อยืนยันว่ากล้องสแกนได้จริงและได้ข้อมูลตรงกับที่ใส่ — ไม่ได้ถูกรวมไปกับหน้าเว็บ
 */
import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  MultiFormatOneDReader,
  QRCodeReader,
  RGBLuminanceSource,
} from '@zxing/library';

/** แปลงตารางจุดเป็นภาพขาวดำ (มีขอบว่าง) */
function rasterize(modules: boolean[][], margin = 4, scale = 4) {
  const size = modules.length + margin * 2;
  const width = size * scale;
  const pixels = new Uint8ClampedArray(width * width).fill(255);
  modules.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (!dark) return;
      for (let dy = 0; dy < scale; dy++)
        for (let dx = 0; dx < scale; dx++) pixels[((y + margin) * scale + dy) * width + (x + margin) * scale + dx] = 0;
    }),
  );
  return { pixels, width, height: width };
}

export function scanQr(modules: boolean[][]): string {
  const { pixels, width, height } = rasterize(modules);
  const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(pixels, width, height)));
  return new QRCodeReader().decode(bitmap).getText();
}

/**
 * อ่านบาร์โค้ดจากความกว้างแท่ง (แท่ง, ช่องว่าง, แท่ง, …) — เติมขอบว่าง 10 ช่องสองข้าง
 */
export function scanBars(widths: number[], format: 'CODE_128' | 'EAN_13'): string {
  const quiet = 10;
  const scale = 3;
  const modules: boolean[] = [...Array<boolean>(quiet).fill(false)];
  widths.forEach((w, i) => modules.push(...Array<boolean>(w).fill(i % 2 === 0)));
  modules.push(...Array<boolean>(quiet).fill(false));
  const width = modules.length * scale;
  const height = 40;
  const pixels = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) pixels[y * width + x] = modules[Math.floor(x / scale)] ? 0 : 255;
  const hints = new Map<DecodeHintType, unknown>([
    [DecodeHintType.POSSIBLE_FORMATS, [format === 'EAN_13' ? BarcodeFormat.EAN_13 : BarcodeFormat.CODE_128]],
  ]);
  const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(pixels, width, height)));
  return new MultiFormatOneDReader(hints).decode(bitmap, hints).getText();
}
