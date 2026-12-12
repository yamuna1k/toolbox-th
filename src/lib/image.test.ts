import { describe, expect, it } from 'vitest';
import { SAFE_CANVAS_PIXELS, capPixels, fitWithin, formatSize, parseHexColor, resizeDims, resolveFormat } from './image';

describe('fitWithin', () => {
  it('ย่อให้อยู่ในกรอบโดยรักษาสัดส่วน', () => {
    expect(fitWithin({ width: 3000, height: 2000 }, 1600, 1600)).toEqual({ width: 1600, height: 1067 });
    expect(fitWithin({ width: 2000, height: 3000 }, 1600, 1600)).toEqual({ width: 1067, height: 1600 });
  });
  it('ไม่ขยายรูปเล็ก เว้นแต่อนุญาต', () => {
    expect(fitWithin({ width: 800, height: 600 }, 1600, 1600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin({ width: 800, height: 600 }, 1600, 1600, true)).toEqual({ width: 1600, height: 1200 });
  });
});

describe('capPixels', () => {
  it('รูป 24 ล้านพิกเซลถูกย่อให้ไม่เกินขีดจำกัด Canvas โดยสัดส่วนเดิม', () => {
    const out = capPixels({ width: 6000, height: 4000 }, SAFE_CANVAS_PIXELS);
    expect(out.width * out.height).toBeLessThanOrEqual(SAFE_CANVAS_PIXELS);
    expect(out.width / out.height).toBeCloseTo(1.5, 2);
    expect(out.width).toBeGreaterThan(5000);
  });
  it('รูปที่ไม่เกินคืนค่าเดิม', () => {
    expect(capPixels({ width: 4000, height: 3000 }, SAFE_CANVAS_PIXELS)).toEqual({ width: 4000, height: 3000 });
  });
});

describe('resizeDims', () => {
  const photo = { width: 4000, height: 3000 };
  it('กำหนดความกว้าง ความสูงคำนวณตามสัดส่วน', () => {
    expect(resizeDims(photo, { mode: 'width', width: 1200 })).toEqual({ width: 1200, height: 900 });
  });
  it('กำหนดความสูง', () => {
    expect(resizeDims(photo, { mode: 'height', height: 600 })).toEqual({ width: 800, height: 600 });
  });
  it('พอดีกรอบ (ขยายได้) และบังคับขนาด', () => {
    expect(resizeDims(photo, { mode: 'fit', width: 400, height: 400 })).toEqual({ width: 400, height: 300 });
    expect(resizeDims({ width: 200, height: 100 }, { mode: 'fit', width: 400, height: 400 })).toEqual({ width: 400, height: 200 });
    expect(resizeDims(photo, { mode: 'exact', width: 400, height: 400 })).toEqual({ width: 400, height: 400 });
  });
  it('เปอร์เซ็นต์ และไม่ต่ำกว่า 1 พิกเซล', () => {
    expect(resizeDims({ width: 1080, height: 1920 }, { mode: 'percent', percent: 50 })).toEqual({ width: 540, height: 960 });
    expect(resizeDims({ width: 10, height: 1 }, { mode: 'percent', percent: 10 })).toEqual({ width: 1, height: 1 });
  });
});

describe('resolveFormat', () => {
  it('"เหมือนต้นฉบับ" ใช้รูปแบบที่เบราว์เซอร์บันทึกได้', () => {
    expect(resolveFormat('same', 'jpeg')).toBe('jpeg');
    expect(resolveFormat('same', 'png')).toBe('png');
    expect(resolveFormat('same', 'webp')).toBe('webp');
    expect(resolveFormat('same', 'gif')).toBe('png');
    expect(resolveFormat('same', 'heic')).toBe('jpeg');
    expect(resolveFormat('webp', 'png')).toBe('webp');
  });
});

describe('helpers', () => {
  it('formatSize และ parseHexColor', () => {
    expect(formatSize({ width: 1920, height: 1080 })).toBe('1,920 × 1,080 px');
    expect(parseHexColor('#FFAA00')).toBe('#ffaa00');
    expect(parseHexColor('red')).toBe('#ffffff');
    expect(parseHexColor(undefined, '#000000')).toBe('#000000');
  });
});
