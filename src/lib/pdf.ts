/**
 * PDF processing — ใช้ pdf-lib (MIT) ทำงานได้ทั้งบนเบราว์เซอร์และ Node (Unit test)
 * โหลดแบบ dynamic import จากหน้าเครื่องมือ PDF เท่านั้น หน้าอื่นจึงไม่ต้องโหลดไลบรารีนี้
 *
 * - mergePdfs: รวมหลายไฟล์ตามลำดับ
 * - compressPdf: บีบอัดรูปภาพที่ฝังอยู่ใน PDF ใหม่ (ข้อความและเวกเตอร์ไม่ถูกแปลงเป็นภาพ)
 *   ส่วนถอดรหัส/เข้ารหัสรูปส่งเข้ามาเป็นฟังก์ชัน (Reencoder) — บนเบราว์เซอร์ใช้ Canvas, ใน Test ใช้ตัวจำลอง
 */
import { EncryptedPDFError, PDFArray, PDFBool, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFStream, type PDFDict, type PDFObject, type PDFRef } from 'pdf-lib';

export class PdfToolError extends Error {}

export const ENCRYPTED_MESSAGE =
  'ไฟล์นี้ตั้งรหัสผ่านหรือถูกเข้ารหัสไว้ กรุณาปลดรหัสผ่านด้วยโปรแกรมที่ใช้เปิดไฟล์ก่อน (ต้องเป็นเจ้าของไฟล์หรือได้รับอนุญาต)';

const INVALID_MESSAGE = 'อ่านไฟล์ PDF นี้ไม่ได้ ไฟล์อาจเสียหายหรือไม่ใช่ PDF ที่ถูกต้อง';

function isEncryptedError(error: unknown): boolean {
  // pdf-lib คอมไพล์เป็น ES5 ทำให้ instanceof กับคลาส Error ย่อยใช้ไม่ได้ในบางสภาพแวดล้อม จึงตรวจข้อความด้วย
  return error instanceof EncryptedPDFError || (error instanceof Error && /\bis encrypted\b/.test(error.message));
}

/** เปิด PDF และตรวจว่ามีหน้าเอกสารจริง (pdf-lib เปิดไฟล์ที่โครงสร้างเสียได้โดยไม่ Error ทันที) */
export async function loadPdf(bytes: Uint8Array | ArrayBuffer): Promise<PDFDocument> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (error) {
    throw new PdfToolError(isEncryptedError(error) ? ENCRYPTED_MESSAGE : INVALID_MESSAGE);
  }
  let count = 0;
  try {
    count = doc.getPageCount();
  } catch {
    throw new PdfToolError(INVALID_MESSAGE);
  }
  if (count === 0) throw new PdfToolError('ไฟล์นี้ไม่มีหน้าเอกสาร');
  return doc;
}

export async function countPages(bytes: Uint8Array | ArrayBuffer): Promise<number> {
  return (await loadPdf(bytes)).getPageCount();
}

export interface NamedPdf {
  name: string;
  bytes: Uint8Array | ArrayBuffer;
}

/** รวม PDF ตามลำดับที่ส่งมา — ทุกหน้าของไฟล์แรก ตามด้วยทุกหน้าของไฟล์ถัดไป */
export async function mergePdfs(
  inputs: readonly NamedPdf[],
  onProgress?: (index: number, total: number) => void,
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (inputs.length < 2) throw new PdfToolError('ต้องมีไฟล์อย่างน้อย 2 ไฟล์');
  const out = await PDFDocument.create();
  for (const [index, input] of inputs.entries()) {
    onProgress?.(index, inputs.length);
    let src: PDFDocument;
    try {
      src = await loadPdf(input.bytes);
    } catch (error) {
      throw new PdfToolError(`"${input.name}": ${(error as Error).message}`);
    }
    const pages = await out.copyPages(src, src.getPageIndices());
    for (const page of pages) out.addPage(page);
  }
  const bytes = await out.save({ useObjectStreams: true });
  return { bytes, pageCount: out.getPageCount() };
}

/* ---------------------------------- บีบอัด ---------------------------------- */

export interface ImageCandidate {
  /** jpeg = ข้อมูลเป็นไฟล์ JPEG อยู่แล้ว, flate = พิกเซลดิบที่บีบด้วย zlib */
  kind: 'jpeg' | 'flate';
  bytes: Uint8Array;
  width: number;
  height: number;
  /** 1 = ขาวดำ/เทา, 3 = RGB */
  components: 1 | 3;
}

export interface ReencodeOptions {
  /** 0–1 */
  quality: number;
  /** ด้านยาวสูงสุดของรูป (px) */
  maxSide: number;
}

/** แปลงรูปเป็น JPEG ใหม่ — คืน null ถ้าทำไม่ได้ (จะคงรูปเดิมไว้) */
export type Reencoder = (image: ImageCandidate, options: ReencodeOptions) => Promise<{ bytes: Uint8Array; width: number; height: number } | null>;

export interface CompressOptions extends ReencodeOptions {
  /** ข้ามรูปที่เล็กกว่านี้ (ไบต์) เพราะประหยัดได้น้อย */
  minImageBytes?: number;
}

export interface CompressResult {
  bytes: Uint8Array;
  /** จำนวนรูปทั้งหมดในไฟล์ */
  images: number;
  /** จำนวนรูปที่บีบอัดใหม่แล้วเล็กลงจึงถูกแทนที่ */
  replaced: number;
}

const N = (name: string) => PDFName.of(name);

/** ข้อมูลที่ต้องเขียนใหม่ — ค่าอื่นของรูป (เช่น SMask, Interpolate) คงไว้ */
const REPLACED_KEYS = new Set(
  ['Length', 'Filter', 'DecodeParms', 'Width', 'Height', 'ColorSpace', 'BitsPerComponent', 'Decode', 'DL'].map(N),
);

function componentsOf(colorSpace: PDFObject | undefined): 1 | 3 | null {
  if (colorSpace === N('DeviceRGB')) return 3;
  if (colorSpace === N('DeviceGray')) return 1;
  if (colorSpace instanceof PDFArray && colorSpace.size() === 2 && colorSpace.lookup(0) === N('ICCBased')) {
    const profile = colorSpace.lookup(1);
    if (profile instanceof PDFStream) {
      const n = profile.dict.lookup(N('N'));
      if (n instanceof PDFNumber && (n.asNumber() === 3 || n.asNumber() === 1)) return n.asNumber() as 1 | 3;
    }
  }
  return null;
}

/**
 * ตรวจว่ารูปนี้บีบอัดใหม่ได้อย่างปลอดภัยหรือไม่ (สีจะไม่เพี้ยน)
 * ข้ามรูปที่ใช้สี CMYK/Indexed, มี Decode/Mask แบบพิเศษ, ไม่ใช่ 8 บิต หรือบีบอัดด้วยวิธีที่ไม่รองรับ
 */
export function imageCandidate(stream: PDFRawStream): ImageCandidate | null {
  const d: PDFDict = stream.dict;
  if (d.lookup(N('Subtype')) !== N('Image')) return null;
  const imageMask = d.lookup(N('ImageMask'));
  if (imageMask instanceof PDFBool && imageMask.asBoolean()) return null;
  if (d.has(N('Mask')) || d.has(N('Decode')) || d.has(N('DecodeParms'))) return null;

  let filter = d.lookup(N('Filter'));
  if (filter instanceof PDFArray) filter = filter.size() === 1 ? filter.lookup(0) : undefined;
  const kind = filter === N('DCTDecode') ? 'jpeg' : filter === N('FlateDecode') ? 'flate' : null;
  if (!kind) return null;

  const bpc = d.lookup(N('BitsPerComponent'));
  if (!(bpc instanceof PDFNumber) || bpc.asNumber() !== 8) return null;
  const width = d.lookup(N('Width'));
  const height = d.lookup(N('Height'));
  if (!(width instanceof PDFNumber) || !(height instanceof PDFNumber)) return null;
  const components = componentsOf(d.lookup(N('ColorSpace')));
  if (!components) return null;

  return { kind, bytes: stream.contents, width: width.asNumber(), height: height.asNumber(), components };
}

export async function compressPdf(
  input: Uint8Array | ArrayBuffer,
  options: CompressOptions,
  reencode: Reencoder,
  onProgress?: (index: number, total: number) => void,
): Promise<CompressResult> {
  const doc = await loadPdf(input);
  const ctx = doc.context;
  const images: [PDFRef, PDFRawStream][] = [];
  for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream && obj.dict.lookup(N('Subtype')) === N('Image')) images.push([ref, obj]);
  }

  const minBytes = options.minImageBytes ?? 10 * 1024;
  let replaced = 0;
  for (const [index, [ref, stream]] of images.entries()) {
    onProgress?.(index, images.length);
    const candidate = imageCandidate(stream);
    if (!candidate || candidate.bytes.length < minBytes) continue;
    let result: Awaited<ReturnType<Reencoder>>;
    try {
      result = await reencode(candidate, options);
    } catch {
      result = null;
    }
    // แทนที่เฉพาะเมื่อเล็กลงอย่างน้อย 10% (คุ้มกับคุณภาพที่เสียไป)
    if (!result || result.bytes.length > candidate.bytes.length * 0.9) continue;

    const dict = ctx.obj({
      Type: 'XObject',
      Subtype: 'Image',
      Width: result.width,
      Height: result.height,
      ColorSpace: 'DeviceRGB',
      BitsPerComponent: 8,
      Filter: 'DCTDecode',
    });
    for (const [key, value] of stream.dict.entries()) {
      if (!REPLACED_KEYS.has(key) && !dict.has(key)) dict.set(key, value);
    }
    ctx.assign(ref, PDFRawStream.of(dict, result.bytes));
    replaced += 1;
  }

  const bytes = await doc.save({ useObjectStreams: true });
  return { bytes, images: images.length, replaced };
}
