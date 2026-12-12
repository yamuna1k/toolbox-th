/**
 * ประมวลผลรูปหลายไฟล์ตามลำดับ (Browser only) — ใช้ร่วมกันโดยเครื่องมือรูปภาพทุกตัว
 * ทำทีละไฟล์เพื่อไม่ให้หน่วยความจำพุ่ง และคืนหน่วยความจำของรูปต้นฉบับทันทีหลังใช้
 */
import { describeSizeChange, outputName } from './files';
import type { QueueEntry, RunContext } from './file-tool';
import { resultItem } from './file-tool';
import { FORMAT_EXT, FORMAT_LABEL, formatSize, type ImageInput, type ImagePlan } from './image';
import { decodeImage, ImageToolError, renderImage } from './image-browser';

export interface ImageBatchOptions {
  plan(input: ImageInput): ImagePlan;
  /** ต่อท้ายชื่อไฟล์ เช่น "-compressed" */
  suffix: string;
  /** เตือนเมื่อไฟล์ใหม่ใหญ่กว่าต้นฉบับ (เครื่องมือลดขนาด) */
  warnIfLarger?: boolean;
}

export async function runImageBatch(entries: QueueEntry[], ctx: RunContext, options: ImageBatchOptions): Promise<string> {
  let done = 0;
  let failed = 0;
  let before = 0;
  let after = 0;

  for (const [index, entry] of entries.entries()) {
    ctx.progress(`กำลังประมวลผล ${index + 1}/${entries.length}: ${entry.file.name}`);
    // ให้เบราว์เซอร์วาดข้อความความคืบหน้าก่อนเริ่มงานหนัก
    await new Promise((resolve) => setTimeout(resolve, 0));
    try {
      const image = await decodeImage(entry.file);
      let plan: ImagePlan;
      let rendered;
      try {
        plan = options.plan({ size: { width: image.width, height: image.height }, kind: entry.kind });
        rendered = await renderImage(image, plan);
      } finally {
        image.close();
      }

      const filename = outputName(entry.file.name, FORMAT_EXT[plan.format], options.suffix);
      const url = ctx.urls.add(rendered.blob);
      const larger = rendered.blob.size >= entry.file.size;
      const lines = [
        `ขนาดไฟล์: ${describeSizeChange(entry.file.size, rendered.blob.size)}`,
        `ขนาดภาพ: ${formatSize({ width: image.width, height: image.height })} → ${formatSize(rendered.size)} · ${FORMAT_LABEL[plan.format]}`,
        ...plan.notes,
      ];
      if (rendered.limited) {
        lines.push('ย่อลงเพิ่มเติมเพราะเกินขนาดภาพที่เบราว์เซอร์นี้ประมวลผลได้');
      }
      if (options.warnIfLarger && larger) {
        lines.push('ไฟล์ใหม่ไม่เล็กกว่าต้นฉบับ แนะนำให้ใช้ไฟล์เดิม หรือลดคุณภาพ/ขนาดภาพ หรือเปลี่ยนเป็น WebP');
      }
      ctx.addResult(
        resultItem({
          title: filename,
          lines,
          tone: options.warnIfLarger && larger ? 'warning' : 'success',
          thumbUrl: url,
          download: { url, filename },
        }),
      );
      done += 1;
      before += entry.file.size;
      after += rendered.blob.size;
    } catch (error) {
      failed += 1;
      const message =
        error instanceof ImageToolError ? error.message : 'ประมวลผลไม่สำเร็จ หน่วยความจำอาจไม่พอ ลองไฟล์ที่เล็กลงหรือทีละไฟล์';
      ctx.addResult(resultItem({ title: entry.file.name, lines: [message], tone: 'danger' }));
    }
  }

  const total = done > 1 ? ` รวม ${describeSizeChange(before, after)}` : '';
  return failed > 0 ? `เสร็จ ${done} ไฟล์ ไม่สำเร็จ ${failed} ไฟล์${total}` : `เสร็จแล้ว ${done} ไฟล์${total}`;
}
