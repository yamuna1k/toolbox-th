// @ts-check
import { defineConfig } from 'astro/config';

/**
 * URL หลักของเว็บไซต์ (ใช้สร้าง Canonical URL, Open Graph และ Sitemap)
 * ตั้งค่าผ่าน Environment Variable `PUBLIC_SITE_URL` บน Cloudflare Pages
 * เมื่อมีโดเมนจริง ค่าเริ่มต้นด้านล่างใช้ระหว่างพัฒนาเท่านั้น
 */
const site = (process.env.PUBLIC_SITE_URL || 'https://toolbox-th.pages.dev').replace(/\/+$/, '');

export default defineConfig({
  site,
  // Cloudflare Pages เสิร์ฟ /path/index.html ที่ /path/ จึงใช้ trailing slash ทุกหน้าให้ตรงกับ Canonical
  trailingSlash: 'always',
  build: {
    format: 'directory',
    // CSS ขนาดเล็กให้ฝังในหน้า ลด Request ที่บล็อกการแสดงผล
    inlineStylesheets: 'auto',
  },
  compressHTML: true,
  devToolbar: { enabled: false },
});
