// @ts-check
import { defineConfig } from 'astro/config';

/**
 * URL หลักของเว็บไซต์ (ใช้สร้าง Canonical URL, Open Graph และ Sitemap)
 * ตั้งค่าผ่าน Build variable `PUBLIC_SITE_URL` บน Cloudflare (ดู docs/DEPLOYMENT.md)
 * ค่าเริ่มต้นด้านล่างใช้ระหว่างพัฒนาเท่านั้น
 */
const site = (process.env.PUBLIC_SITE_URL || 'https://toolbox-th.pages.dev').replace(/\/+$/, '');

export default defineConfig({
  site,
  // Cloudflare (html_handling: auto-trailing-slash) เสิร์ฟ /path/index.html ที่ /path/ จึงใช้ trailing slash ทุกหน้าให้ตรงกับ Canonical
  trailingSlash: 'always',
  build: {
    format: 'directory',
    // ฝัง CSS ทั้งหมดในหน้า (รวมราว 4.6 KB หลังบีบอัด) — ผู้ใช้ส่วนใหญ่มาจากการค้นหาและเปิดหน้าเดียว
    // จึงคุ้มกว่าไฟล์ CSS แยกที่บล็อกการแสดงผล (Lighthouse มือถือ: ประหยัดได้ถึง ~300 ms)
    inlineStylesheets: 'always',
  },
  compressHTML: true,
  devToolbar: { enabled: false },
});
