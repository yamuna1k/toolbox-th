#!/usr/bin/env node
/**
 * Build Validation — ตรวจไฟล์ใน dist/ หลัง `astro build` ก่อนอนุญาตให้ Deploy
 * - ทุกหน้ามี <html lang>, <title>, meta description, canonical และ <h1> เพียง 1 อัน
 * - Title และ Description ไม่ซ้ำกันระหว่างหน้า
 * - ลิงก์ภายใน (href="/...") ต้องชี้ไปยังไฟล์ที่มีอยู่จริง (กัน Broken Links)
 * - ไม่มี Publisher ID ปลอมหรือ placeholder หลุดไปใน HTML
 * - SEO: canonical ตรงกับ URL, Open Graph ตรงกับ title/description, หัวข้อไม่ข้ามระดับ,
 *   JSON-LD อ่านได้ ไม่มีรีวิวปลอม และ FAQ ใน Structured Data ตรงกับข้อความบนหน้า
 * ไม่มี dependency ภายนอก — ใช้ regex กับ HTML ที่ Astro สร้าง (โครงสร้างคาดเดาได้)
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath ใช้ได้ทั้ง Windows และ Linux (CI / Cloudflare) และรองรับ path ที่มีช่องว่าง
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const errors = [];
const warnings = [];

if (!existsSync(DIST)) {
  console.error('ไม่พบโฟลเดอร์ dist/ — รัน `npm run build` ก่อน');
  process.exit(1);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const files = walk(DIST);
const htmlFiles = files.filter((f) => f.endsWith('.html'));
const toUrlPath = (file) => '/' + relative(DIST, file).split(sep).join('/');

function decode(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function resolves(href) {
  const clean = decode(href).split(/[?#]/)[0] ?? '';
  if (clean === '') return true;
  const target = join(DIST, decodeURIComponent(clean));
  if (clean.endsWith('/')) return existsSync(join(target, 'index.html'));
  return existsSync(target) || existsSync(join(target, 'index.html'));
}

const seenTitles = new Map();
const seenDescriptions = new Map();

for (const file of htmlFiles) {
  const page = toUrlPath(file);
  const html = readFileSync(file, 'utf8');
  const isNotFound = page === '/404.html';

  if (!/<html[^>]*\blang="[a-z-]+"/i.test(html)) errors.push(`${page}: ไม่มี <html lang>`);

  const title = html.match(/<title>([^<]*)<\/title>/)?.[1]?.trim();
  if (!title) errors.push(`${page}: ไม่มี <title>`);
  else if (!isNotFound) {
    if (seenTitles.has(title)) errors.push(`${page}: title ซ้ำกับ ${seenTitles.get(title)}`);
    seenTitles.set(title, page);
  }

  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1]?.trim();
  if (!description) errors.push(`${page}: ไม่มี meta description`);
  else if (!isNotFound) {
    if (seenDescriptions.has(description)) errors.push(`${page}: description ซ้ำกับ ${seenDescriptions.get(description)}`);
    seenDescriptions.set(description, page);
  }

  if (!/<link rel="canonical" href="https?:\/\/[^"]+"/.test(html)) errors.push(`${page}: ไม่มี canonical URL`);

  const h1Count = (html.match(/<h1[\s>]/g) ?? []).length;
  if (h1Count !== 1) errors.push(`${page}: ต้องมี <h1> 1 อัน (พบ ${h1Count})`);

  if (/ca-pub-0{16}|ca-pub-x+|data-ad-client="ca-pub-(?!\d{16}")/i.test(html)) {
    errors.push(`${page}: พบ AdSense Publisher ID ที่ไม่ถูกต้อง`);
  }

  const hrefs = new Set([...html.matchAll(/\shref="(\/[^"]*)"/g)].map((m) => m[1]));
  for (const href of hrefs) {
    if (href.startsWith('//')) continue;
    if (!resolves(href)) errors.push(`${page}: ลิงก์เสีย → ${href}`);
  }

  const ogImage = html.match(/<meta property="og:image" content="https?:\/\/[^/"]+(\/[^"]*)"/)?.[1];
  if (ogImage && !resolves(ogImage)) errors.push(`${page}: ไม่พบภาพ Open Graph → ${ogImage}`);

  for (const match of html.matchAll(/\ssrc="(\/[^"]*)"/g)) {
    if (!match[1].startsWith('//') && !resolves(match[1])) errors.push(`${page}: ไฟล์ไม่พบ → ${match[1]}`);
  }

  if (/<img(?![^>]*\balt=)[^>]*>/i.test(html)) warnings.push(`${page}: มี <img> ที่ไม่มี alt`);

  if (!isNotFound) checkSeo(page, html, title, description);
}

/** ความยาวที่มองเห็น — ไม่นับสระบน/ล่างและวรรณยุกต์ภาษาไทยซึ่งไม่กินพื้นที่ */
function visibleLength(text) {
  return [...decode(text).replace(/[ัิ-ฺ็-๎]/g, '')].length;
}

function checkSeo(page, html, title, description) {
  const pagePath = page.replace(/index\.html$/, '');
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (canonical && new URL(canonical).pathname !== pagePath) {
    errors.push(`${page}: canonical (${new URL(canonical).pathname}) ไม่ตรงกับ URL ของหน้า`);
  }
  const meta = (attr, key) => html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1];
  if (meta('property', 'og:url') !== canonical) errors.push(`${page}: og:url ไม่ตรงกับ canonical`);
  if (meta('property', 'og:title') !== title) errors.push(`${page}: og:title ไม่ตรงกับ <title>`);
  if (meta('property', 'og:description') !== description) errors.push(`${page}: og:description ไม่ตรงกับ meta description`);
  if (!meta('name', 'twitter:image')) errors.push(`${page}: ไม่มี twitter:image`);

  if (title && visibleLength(title) > 70) warnings.push(`${page}: title ยาว ${visibleLength(title)} ตัวอักษร (อาจถูกตัดในผลการค้นหา)`);
  if (description) {
    const len = [...decode(description)].length;
    if (len < 50 || len > 170) warnings.push(`${page}: description ยาว ${len} ตัวอักษร (แนะนำ 50–170)`);
  }

  // หัวข้อต้องไม่ข้ามระดับ เช่น h2 → h4
  const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
  levels.forEach((level, i) => {
    if (i > 0 && level > levels[i - 1] + 1) errors.push(`${page}: หัวข้อข้ามระดับ h${levels[i - 1]} → h${level}`);
  });

  // Structured Data: JSON ถูกต้อง, ไม่มีรีวิว/คะแนนปลอม, FAQ ตรงกับข้อความที่แสดงบนหน้า
  for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let data;
    try {
      data = JSON.parse(match[1]);
    } catch {
      errors.push(`${page}: JSON-LD อ่านไม่ได้`);
      continue;
    }
    const items = Array.isArray(data) ? data : [data];
    if (/"(aggregateRating|review)"/.test(match[1])) errors.push(`${page}: JSON-LD มี aggregateRating/review (ไม่มีระบบรีวิวจริง)`);
    for (const item of items) {
      if (item['@context'] !== 'https://schema.org') errors.push(`${page}: JSON-LD ${item['@type']} ไม่มี @context`);
      if (item['@type'] !== 'FAQPage') continue;
      const visible = new Set([...html.matchAll(/<summary[^>]*>([\s\S]*?)<\/summary>/g)].map((m) => decode(m[1]).trim()));
      for (const q of item.mainEntity ?? []) {
        if (!visible.has(q.name)) errors.push(`${page}: คำถามใน FAQPage ไม่แสดงบนหน้า → ${q.name}`);
        if (!decode(html).includes(q.acceptedAnswer?.text ?? '\u0000')) errors.push(`${page}: คำตอบใน FAQPage ไม่ตรงกับหน้า → ${q.name}`);
      }
    }
  }
}

// Sitemap: ทุก URL ต้องมีหน้าจริงและไม่ใช่ noindex; หน้าที่ index ได้ควรอยู่ใน Sitemap
const sitemapFile = join(DIST, 'sitemap.xml');
if (!existsSync(sitemapFile)) {
  errors.push('ไม่มี sitemap.xml');
} else {
  const xml = readFileSync(sitemapFile, 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]));
  const inSitemap = new Set();
  for (const loc of locs) {
    const path = new URL(loc).pathname;
    inSitemap.add(path);
    const file = join(DIST, decodeURIComponent(path), path.endsWith('/') ? 'index.html' : '');
    if (!existsSync(file)) errors.push(`sitemap.xml: ไม่มีหน้า ${path}`);
    else if (/<meta name="robots" content="noindex/.test(readFileSync(file, 'utf8')))
      errors.push(`sitemap.xml: ${path} เป็น noindex แต่อยู่ใน Sitemap`);
  }
  for (const file of htmlFiles) {
    const page = toUrlPath(file).replace(/index\.html$/, '');
    if (page === '/404.html') continue;
    const html = readFileSync(file, 'utf8');
    if (!/<meta name="robots" content="noindex/.test(html) && !inSitemap.has(page)) {
      warnings.push(`${page} index ได้แต่ไม่อยู่ใน sitemap.xml`);
    }
  }
  console.log(`sitemap.xml มี ${locs.length} URL`);
}
if (!existsSync(join(DIST, 'robots.txt'))) errors.push('ไม่มี robots.txt');

// ตั้งค่า Google Search Console แล้วแต่แท็กไม่ขึ้น (รูปแบบผิด) → แจ้งชัด ๆ แทนการเงียบหาย
const verification = (process.env.PUBLIC_GOOGLE_SITE_VERIFICATION ?? '').trim();
if (verification) {
  const home = readFileSync(join(DIST, 'index.html'), 'utf8');
  const tag = home.match(/<meta name="google-site-verification" content="([^"]+)"/)?.[1];
  if (!tag) {
    errors.push(
      'ตั้ง PUBLIC_GOOGLE_SITE_VERIFICATION แล้วแต่รูปแบบไม่ถูกต้อง จึงไม่ได้ใส่แท็กในหน้าเว็บ — ' +
        'วางแท็ก <meta name="google-site-verification" content="..."> ทั้งแท็ก หรือเฉพาะค่า content',
    );
  } else {
    console.log(`Google Search Console: ใส่แท็กยืนยันแล้ว (${tag.slice(0, 6)}…)`);
  }
}

for (const required of ['index.html', '404.html']) {
  if (!existsSync(join(DIST, required))) errors.push(`ไม่มีไฟล์ ${required}`);
}

console.log(`ตรวจสอบ ${htmlFiles.length} หน้า HTML ใน dist/`);
for (const w of warnings) console.warn(`  ⚠ ${w}`);
if (errors.length > 0) {
  console.error(`\nพบปัญหา ${errors.length} รายการ:`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log('✓ ผ่านการตรวจสอบทั้งหมด');
