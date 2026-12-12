import { PDFDocument, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { TINY_JPEG_BASE64 } from './__fixtures__/tiny-jpeg';
import { ENCRYPTED_MESSAGE, PdfToolError, compressPdf, countPages, mergePdfs, type ImageCandidate } from './pdf';

const jpeg = Uint8Array.from(Buffer.from(TINY_JPEG_BASE64, 'base64'));

/** สร้าง PDF ที่แต่ละหน้ามีความกว้างตามที่กำหนด (ใช้ตรวจลำดับหน้า) */
async function pdfWithPages(widths: number[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const w of widths) doc.addPage([w, 500]);
  return doc.save();
}

async function pageWidths(bytes: Uint8Array): Promise<number[]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((p) => p.getWidth());
}

describe('mergePdfs', () => {
  it('ตัวอย่างบนหน้าเว็บ: ไฟล์ 3 หน้า + 2 หน้า = 5 หน้า เรียงตามลำดับไฟล์', async () => {
    const a = await pdfWithPages([100, 200, 300]);
    const b = await pdfWithPages([400, 500]);
    const merged = await mergePdfs([
      { name: 'a.pdf', bytes: a },
      { name: 'b.pdf', bytes: b },
    ]);
    expect(merged.pageCount).toBe(5);
    expect(await pageWidths(merged.bytes)).toEqual([100, 200, 300, 400, 500]);
  });

  it('สลับลำดับไฟล์แล้วหน้าเรียงตามลำดับใหม่', async () => {
    const a = await pdfWithPages([100]);
    const b = await pdfWithPages([400, 500]);
    const merged = await mergePdfs([
      { name: 'b.pdf', bytes: b },
      { name: 'a.pdf', bytes: a },
    ]);
    expect(await pageWidths(merged.bytes)).toEqual([400, 500, 100]);
  });

  it('แจ้งชื่อไฟล์ที่เสียหาย และต้องมีอย่างน้อย 2 ไฟล์', async () => {
    const a = await pdfWithPages([100]);
    await expect(
      mergePdfs([
        { name: 'a.pdf', bytes: a },
        { name: 'broken.pdf', bytes: new TextEncoder().encode('%PDF-1.7 not really') },
      ]),
    ).rejects.toThrow(/"broken\.pdf"/);
    await expect(mergePdfs([{ name: 'a.pdf', bytes: a }])).rejects.toBeInstanceOf(PdfToolError);
  });
});

describe('countPages / ไฟล์เข้ารหัส', () => {
  it('นับจำนวนหน้า', async () => {
    expect(await countPages(await pdfWithPages([100, 100, 100]))).toBe(3);
  });

  it('ไฟล์ที่เข้ารหัสได้ข้อความภาษาไทยที่อธิบายวิธีแก้', async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.context.trailerInfo.Encrypt = doc.context.register(doc.context.obj({ Filter: 'Standard', V: 2 }));
    const bytes = await doc.save();
    await expect(countPages(bytes)).rejects.toThrow(ENCRYPTED_MESSAGE);
  });
});

/* ------------------------------ บีบอัด ------------------------------ */

async function pdfWithImages() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 800]);
  const img = await doc.embedJpg(jpeg);
  page.drawImage(img, { x: 50, y: 50, width: 320, height: 240 });
  // รูป CMYK (ต้องถูกข้าม เพราะแปลงผ่าน Canvas แล้วสีจะเพี้ยน)
  const cmyk = doc.context.register(
    doc.context.stream(jpeg, { Type: 'XObject', Subtype: 'Image', Width: 32, Height: 24, ColorSpace: 'DeviceCMYK', BitsPerComponent: 8, Filter: 'DCTDecode' }),
  );
  // รูปพิกเซลดิบสีเทา (FlateDecode)
  const gray = doc.context.register(
    doc.context.flateStream(new Uint8Array(64 * 64).fill(200), {
      Type: 'XObject',
      Subtype: 'Image',
      Width: 64,
      Height: 64,
      ColorSpace: 'DeviceGray',
      BitsPerComponent: 8,
    }),
  );
  return { bytes: await doc.save(), imageRef: img.ref, cmyk, gray };
}

function streamOf(doc: PDFDocument, ref: Parameters<PDFDocument['context']['lookup']>[0]) {
  const obj = doc.context.lookup(ref);
  if (!(obj instanceof PDFRawStream)) throw new Error('not a raw stream');
  return obj;
}

describe('compressPdf', () => {
  it('แทนที่รูป JPEG/RGB ที่บีบอัดแล้วเล็กลง และข้ามรูป CMYK', async () => {
    const { bytes, imageRef, cmyk } = await pdfWithImages();
    const seen: ImageCandidate[] = [];
    const fakeJpeg = jpeg.subarray(0, 100);
    const result = await compressPdf(bytes, { quality: 0.7, maxSide: 2000, minImageBytes: 0 }, async (image) => {
      seen.push(image);
      return image.kind === 'jpeg' ? { bytes: fakeJpeg, width: 16, height: 12 } : null;
    });

    expect(result.images).toBe(3);
    expect(result.replaced).toBe(1);
    // CMYK ไม่ถูกส่งไปบีบอัดเลย
    expect(seen.map((s) => [s.kind, s.components])).toEqual([
      ['jpeg', 3],
      ['flate', 1],
    ]);

    const out = await PDFDocument.load(result.bytes);
    const replaced = streamOf(out, imageRef);
    expect(replaced.dict.lookup(PDFName.of('Width'), PDFNumber).asNumber()).toBe(16);
    expect(replaced.dict.lookup(PDFName.of('Height'), PDFNumber).asNumber()).toBe(12);
    expect(replaced.dict.lookup(PDFName.of('Filter'))).toBe(PDFName.of('DCTDecode'));
    expect(replaced.dict.lookup(PDFName.of('ColorSpace'))).toBe(PDFName.of('DeviceRGB'));
    expect([...replaced.contents]).toEqual([...fakeJpeg]);
    // รูป CMYK คงเดิม
    expect(streamOf(out, cmyk).dict.lookup(PDFName.of('ColorSpace'))).toBe(PDFName.of('DeviceCMYK'));
    // เนื้อหาหน้ายังอยู่ครบ
    expect(out.getPageCount()).toBe(1);
  });

  it('ส่งพิกเซลดิบสีเทาไปบีบอัด และแทนที่ด้วย JPEG RGB เมื่อเล็กลง', async () => {
    const { bytes, gray } = await pdfWithImages();
    const fake = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const result = await compressPdf(bytes, { quality: 0.7, maxSide: 2000, minImageBytes: 0 }, async (image) =>
      image.kind === 'flate' ? { bytes: fake, width: 64, height: 64 } : null,
    );
    expect(result.replaced).toBe(1);
    const out = await PDFDocument.load(result.bytes);
    const s = streamOf(out, gray);
    expect(s.dict.lookup(PDFName.of('Filter'))).toBe(PDFName.of('DCTDecode'));
    expect(s.dict.lookup(PDFName.of('ColorSpace'))).toBe(PDFName.of('DeviceRGB'));
  });

  it('ไม่แทนที่เมื่อผลลัพธ์ไม่เล็กลงอย่างน้อย 10% หรือบีบอัดล้มเหลว', async () => {
    const { bytes, imageRef } = await pdfWithImages();
    const result = await compressPdf(bytes, { quality: 0.7, maxSide: 2000, minImageBytes: 0 }, async (image) => {
      if (image.kind === 'flate') throw new Error('decode failed');
      return { bytes: image.bytes, width: image.width, height: image.height };
    });
    expect(result.replaced).toBe(0);
    const out = await PDFDocument.load(result.bytes);
    expect(streamOf(out, imageRef).dict.lookup(PDFName.of('Width'), PDFNumber).asNumber()).toBe(32);
  });

  it('ข้ามรูปเล็กตามค่า minImageBytes', async () => {
    const { bytes } = await pdfWithImages();
    let calls = 0;
    await compressPdf(bytes, { quality: 0.7, maxSide: 2000 }, async () => {
      calls += 1;
      return null;
    });
    expect(calls).toBe(0);
  });
});
