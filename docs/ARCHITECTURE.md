# ToolBox TH — Architecture

## หลักการ

| หลักการ | การตัดสินใจ | เหตุผล |
|---|---|---|
| Static-first | Astro สร้าง HTML ล่วงหน้าทุกหน้า (`output: static`) | โหลดเร็ว, SEO ดี, Hosting ฟรีบน Cloudflare Pages, ไม่มี Server ให้ดูแล |
| ไม่มี Backend / Database | เครื่องมือทั้งหมดคำนวณและประมวลผลไฟล์ใน Browser (ไม่อัปโหลดไฟล์) | ค่าใช้จ่าย 0 บาท, ไม่เก็บข้อมูลผู้ใช้, ขยายรองรับผู้ชมจำนวนมากผ่าน CDN |
| Registry-driven | เครื่องมือทุกตัวลงทะเบียนใน `src/tools/registry.ts` | หน้า, Sitemap, Search, Category, Structured Data สร้างจาก Registry — เพิ่มเครื่องมือไม่ต้องแก้ระบบ |
| Logic แยกจาก UI | สูตรคำนวณเป็น Pure TypeScript function | ทดสอบด้วย Unit Test ได้ 100% โดยไม่ต้องเปิด Browser |
| Dependency น้อยที่สุด | Runtime: `astro` + `pdf-lib` (MIT, dynamic import เฉพาะหน้า PDF) + `uqr` (MIT, เฉพาะหน้า QR) | ลดความเสี่ยงด้านความปลอดภัยและงานอัปเดต — รูปภาพใช้ Canvas ของ Browser ไม่มีไลบรารีเพิ่ม |
| ไม่ใช้ Tailwind | CSS ธรรมดา + Design Tokens (CSS variables) | Component ไม่มาก, ไม่ต้องมี Build step เพิ่ม, Dark mode ทำง่ายด้วย variables |
| ฟอนต์ระบบ | ไม่โหลด Web font | ไม่มี Request ภายนอก, ไม่มี Layout shift, ทุก OS มีฟอนต์ไทยในตัว |

## โครงสร้างโฟลเดอร์

```
src/
├── config/site.ts         # ชื่อเว็บ, URL, การตั้งค่าโฆษณา/Analytics (อ่านจาก env)
├── i18n/ui.ts             # ข้อความ UI ภาษาไทย (+ โครงสำหรับภาษาอังกฤษ)
├── styles/global.css      # Design System: tokens, reset, utilities, buttons, forms
├── lib/                   # Shared logic (ไม่มี DOM) + Unit tests
│   ├── validation.ts      # parseNumber, parseIsoDate — ตรวจ Input พร้อม Error ภาษาไทย
│   ├── format.ts          # roundTo, formatNumber, formatBaht, formatPercent
│   ├── user-tools.ts      # รายการโปรด / ใช้ล่าสุด (localStorage)
│   ├── files.ts, image.ts # ตรวจไฟล์ (magic bytes), คำนวณขนาดภาพ — Pure + Test
│   ├── pdf.ts             # รวม/บีบอัด PDF ด้วย pdf-lib — Test ด้วย PDF จริง
│   └── file-tool.ts, file-ui.ts, image-browser.ts, image-batch.ts, pdf-image-browser.ts  # ส่วนที่ใช้ DOM/Canvas
│   └── seo.ts             # title, canonical, JSON-LD builders
├── tools/
│   ├── types.ts           # Type ของ Tool / Category (Shared Tool Metadata)
│   ├── categories.ts      # 11 หมวด (หมวดที่ยังไม่มีเครื่องมือไม่สร้างหน้าและไม่แสดงในเมนู)
│   ├── registry.ts        # Tool Registry + helper + validateRegistry()
│   └── <slug>/            # meta.ts, logic.ts, logic.test.ts, Tool.astro
├── components/            # Reusable UI
│   ├── Seo.astro          # Shared SEO Component
│   ├── Header / Footer / ThemeToggle / Breadcrumbs
│   ├── AdSlot.astro       # ตำแหน่งโฆษณา (ปิดอัตโนมัติใน Dev / ไม่มี ID)
│   ├── ToolCard / CategoryCard / EmptyState / Icon
├── layouts/
│   ├── BaseLayout.astro   # Shared Layout ทุกหน้า
│   └── ToolLayout.astro   # Template หน้าเครื่องมือ (วิธีใช้, สูตร, ตัวอย่าง, FAQ, Related, JSON-LD)
└── pages/                 # Route ของเว็บ
scripts/
├── validate-dist.mjs      # ตรวจ HTML หลัง Build: SEO, ลิงก์เสีย, Ad ID ปลอม (ดูหัวข้อ SEO)
├── generate-og-images.ps1 # สร้างภาพแชร์ลิงก์ทุกหน้า + apple-touch-icon (Windows)
└── og-images.json         # บันทึกว่าภาพ OG สร้างจากข้อความใด (ใช้ตรวจภาพล้าสมัย)
public/
├── _headers               # Security headers + cache
├── _redirects             # 301 จาก URL หมวดเดิม (finance, unit-converter)
├── third-party-licenses.txt # สัญญาอนุญาตของไลบรารีที่ส่งให้ผู้ใช้
├── favicon.svg
├── apple-touch-icon.png
├── og-default.png
└── og/<tool-slug>.png     # ภาพแชร์ลิงก์ของแต่ละเครื่องมือ
```

## URL

| หน้า | URL |
|---|---|
| หน้าแรก | `/` |
| เครื่องมือทั้งหมด | `/tools/` |
| หมวดหมู่ | `/category/<category-slug>/` |
| เครื่องมือ | `/tools/<tool-slug>/` |
| เกี่ยวกับ / ติดต่อ / นโยบาย / ข้อกำหนด | `/about/`, `/contact/`, `/privacy/`, `/terms/` |

ทุก URL ลงท้ายด้วย `/` (`trailingSlash: 'always'`) ให้ตรงกับวิธีที่ Cloudflare Pages เสิร์ฟไฟล์ และ Canonical URL

ภาษาอังกฤษในอนาคต: เพิ่มคำแปลใน `content.en` ของ Registry และ `i18n/ui.ts` แล้วเปิด `i18n` routing ของ Astro (`/en/...`) โดยภาษาไทยยังอยู่ที่ root

## การเพิ่มเครื่องมือใหม่

ชื่อโฟลเดอร์ต้องตรงกับ `slug` — Registry ค้นหา `src/tools/*/meta.ts` และหน้า `/tools/[slug]/` ค้นหา `Tool.astro` ให้อัตโนมัติ ไม่ต้องแก้ไฟล์กลาง

1. `src/tools/<slug>/logic.ts` — export `solve(raw: RawValues): ToolOutput` เป็น Pure function (ไม่แตะ DOM) + `logic.test.ts`
2. `src/tools/<slug>/meta.ts` — `Tool` object (ชื่อ, คำอธิบาย 50–170 ตัวอักษร, วิธีใช้, ตัวอย่าง, FAQ) **ตัวเลขในตัวอย่างต้องตรงกับผลจริง** — ควรมี Test ยืนยัน
3. `src/tools/<slug>/Tool.astro` — ประกอบจาก `components/tool/*` แล้วเรียก `mountToolForm(form, solve, { live: true })`
4. เพิ่มคำแนะนำของเครื่องมือใน `guide` ของหมวดใน `categories.ts`
5. รัน `scripts/generate-og-images.ps1` เพื่อสร้างภาพแชร์ลิงก์ (รันใหม่เมื่อแก้ `name` หรือ `summary`)
6. `npm run validate` — ตรวจ Registry, Test, Type, Build และลิงก์ให้อัตโนมัติ (`registry.test.ts` ยืนยันว่าทุกเครื่องมือมีครบ 4 ไฟล์, มีคำแนะนำในหมวด และภาพ OG ตรงกับชื่อปัจจุบัน)

### ชั้นของระบบเครื่องมือ

| ไฟล์ | หน้าที่ |
| --- | --- |
| `lib/validation.ts` | แปลงข้อความที่ผู้ใช้พิมพ์เป็นตัวเลข/วันที่ (รับ `,` และเลขไทย) พร้อม Error ภาษาไทย |
| `lib/tool-output.ts` | ชนิดข้อมูลผลลัพธ์ `ToolOutput` (rows, message, copyText หรือ errors) |
| `lib/tool-ui.ts` | ผูกฟอร์มกับ `solve`: คำนวณสด, แสดง Error หลังกดคำนวณครั้งแรก, ล้างค่า, ปุ่ม ±, คัดลอก, ประกาศผลให้ Screen reader — แสดงผลผ่าน `textContent` เท่านั้น |
| `lib/units.ts` | ตัวแปลงหน่วยแบบอัตราส่วนคงที่ (ความยาว, น้ำหนัก) |
| `components/tool/*` | `ToolForm`, `NumberField`, `SelectField`, `UnitConverterForm` |

เครื่องคิดเลขใช้ Parser ของตัวเอง (ไม่ใช้ `eval`) และเครื่องสร้างรหัสผ่านใช้ `crypto.getRandomValues` + rejection sampling (ไม่ใช้ `Math.random`)

### เครื่องมือแบบไฟล์ (PDF / รูปภาพ)

| ไฟล์ | หน้าที่ |
| --- | --- |
| `components/tool/FileTool.astro` | กล่องเลือก/ลากไฟล์, รายการไฟล์ (เรียงลำดับด้วยปุ่ม ↑ ↓ ใช้คีย์บอร์ดได้), ฟอร์มตั้งค่า (slot), ความคืบหน้า, ผลลัพธ์ |
| `lib/file-tool.ts` | `mountFileTool({ rules, minFiles, reorderable, describe, validate, run })` — ตรวจไฟล์ด้วย magic bytes ไม่เชื่อนามสกุล, ล็อกปุ่มระหว่างทำงาน, ปล่อย Object URL เมื่อออกจากหน้า |
| `lib/image-browser.ts` | ถอดรหัสภาพ (หมุนตาม EXIF), ย่อแบบทีละครึ่งให้คมชัด, จำกัดพิกเซลไม่ให้เกินขีดจำกัด Canvas ของ iOS (16.7 ล้านพิกเซล), ไฟล์ผลลัพธ์ไม่มี EXIF |
| `lib/pdf.ts` | รวม PDF (`copyPages`) และบีบอัดเฉพาะรูปภาพ JPEG/Flate 8-bit RGB/Gray ที่ได้ไฟล์เล็กลง ≥10% — ข้อความ ฟอนต์ และเวกเตอร์ไม่ถูกแตะ |

ข้อจำกัดที่ทราบ: ไม่มีปุ่ม "ดาวน์โหลดทั้งหมด" (zip), รูปใน PDF แบบ CMYK/มี Predictor/มี Mask ไม่ถูกบีบอัด, Safari ไม่รองรับการเข้ารหัส WebP, HEIC เปิดได้เฉพาะ Browser ที่รองรับ, บุ๊กมาร์กและลายเซ็นดิจิทัลหายหลังรวม/บีบอัด, PDF ที่มีรหัสผ่านต้องปลดก่อน

### QR Code / บาร์โค้ด

| ไฟล์ | หน้าที่ |
| --- | --- |
| `tools/qr-code-generator/logic.ts` | สร้างข้อมูล (ข้อความ, Wi-Fi, tel:, mailto:) + เข้ารหัสด้วย `uqr` + แปลงเป็น SVG path |
| `tools/barcode-generator/logic.ts` | Code 128 (ชุด B/C อัตโนมัติ) และ EAN-13 เขียนเอง ไม่ใช้ไลบรารี |
| `lib/code-image.ts` | ตรวจความต่างของสี (สแกนได้), ชื่อไฟล์ |
| `lib/code-render.ts`, `components/tool/CodeOutput.astro` | ภาพตัวอย่าง SVG, ดาวน์โหลด PNG (สเกลจำนวนเต็มต่อช่อง ภาพคม) และ SVG |
| `lib/__fixtures__/scan.ts` | **เทสต์เท่านั้น:** สแกนผลลัพธ์กลับด้วย ZXing เพื่อยืนยันว่าอ่านได้จริงและข้อมูลตรง |

## รายการโปรด / ใช้ล่าสุด

เก็บเฉพาะ slug ของเครื่องมือใน `localStorage` (`toolbox-favorites` สูงสุด 30, `toolbox-recent` สูงสุด 8) ไม่มีบัญชีผู้ใช้และไม่ส่งไป Server
ค่าที่อ่านกลับถูกตรวจกับ Registry ทุกครั้ง (`parseSlugList`) — แสดงบนหน้าแรก (`UserTools.astro`) และตัวกรอง "รายการโปรด" ใน `/tools/`
## ค้นหา (Search)

- `lib/search.ts` — normalize (ตัวพิมพ์เล็ก, เลขไทย), แยกคำด้วยช่องว่าง, ทุกคำต้องพบ (substring เหมาะกับภาษาไทยที่ไม่มีเว้นวรรค)
- `components/SearchBox.astro` — ฟอร์ม GET ไป `/tools/?q=` ใช้ได้แม้ไม่มี JavaScript; กด `/` เพื่อโฟกัส
- `/tools/` มีการ์ดครบทุกตัวใน HTML แล้วกรองฝั่ง Browser ตาม `?q=` และ `?category=` (ซิงก์กับ URL แชร์ลิงก์ได้)
- ไม่ต้องมี Search index แยก ไม่ต้องใช้บริการค้นหาภายนอก (รองรับได้หลายร้อยเครื่องมือ ถ้าเกินนั้นค่อยพิจารณา JSON index)

## หน้าแรก: แนะนำ / ยอดนิยม / ล่าสุด

| ส่วน | แหล่งข้อมูล |
|---|---|
| เครื่องมือแนะนำ | `featured: true` ใน Registry — ระบุบนหน้าว่าทีมงานคัดเลือก |
| เครื่องมือยอดนิยม | `src/tools/popular.ts` จากสถิติ Google Analytics จริงเท่านั้น — ว่าง = ไม่แสดงส่วนนี้ |
| เพิ่มล่าสุด | `added` ใน Registry |

## SEO

| สิ่งที่ทำ | ที่มา |
|---|---|
| Title, Description, Canonical, Open Graph, Twitter Card | `components/Seo.astro` — ชื่อเว็บต่อท้ายอัตโนมัติ (ยกเว้นชื่อที่มีชื่อเว็บอยู่แล้ว เช่นหน้าแรก) |
| ภาพแชร์ลิงก์ | หน้าเครื่องมือใช้ `/og/<slug>.png` หน้าอื่นใช้ `/og-default.png` |
| Structured Data | `WebSite` (หน้าแรก), `BreadcrumbList` (ทุกหน้าย่อย), `ItemList` (รายการเครื่องมือ), `WebApplication` + `FAQPage` (หน้าเครื่องมือ), `FAQPage` (หน้าหมวด) |
| Internal links | Breadcrumbs, เครื่องมือที่เกี่ยวข้อง (`related`), "ควรใช้เครื่องมือไหน" ในหน้าหมวด, หมวดหมู่อื่น, Footer |

**ไม่ใส่** `aggregateRating` / `review` (ไม่มีระบบรีวิวจริง) และไม่ใช้ meta keywords
ข้อจำกัดที่ควรรู้: Google แสดง FAQ Rich Result เฉพาะเว็บราชการ/สุขภาพที่มีชื่อเสียง (ตั้งแต่ 2023) และ Rich Result ของซอฟต์แวร์ต้องมีคะแนนรีวิว — Structured Data ที่ใส่จึงช่วยให้ Search Engine เข้าใจหน้า แต่ไม่รับประกันการแสดงผลพิเศษ

`validate-dist.mjs` ตรวจทุกครั้งที่ Build:
- Error: canonical ไม่ตรงกับ URL, og:url/og:title/og:description ไม่ตรง, ไม่มี twitter:image, หัวข้อข้ามระดับ, JSON-LD อ่านไม่ได้หรือไม่มี `@context`, มี `aggregateRating`/`review`, คำถาม/คำตอบใน `FAQPage` ไม่ตรงกับข้อความที่แสดงบนหน้า
- Warning: title ยาวเกิน 70 ตัวอักษรที่มองเห็น (ไม่นับสระบน/ล่างและวรรณยุกต์), description นอกช่วง 50–170

## Sitemap / Robots

`/sitemap.xml` และ `/robots.txt` สร้างจาก Registry ทุกครั้งที่ Build (`lib/sitemap.ts`)
หน้าหมวดที่ยังไม่มีเครื่องมือตั้ง `noindex` และไม่อยู่ใน Sitemap — `validate-dist.mjs` ตรวจให้ว่า Sitemap กับ noindex สอดคล้องกัน

## Analytics

GA4 โหลดใน `BaseLayout` ครั้งเดียว เฉพาะโดเมนจริง Event อยู่ใน `lib/analytics.ts` (รายละเอียดและการตั้งค่า GA: [DEPLOYMENT.md](DEPLOYMENT.md#google-analytics-4))
เครื่องมือแจ้งว่า "ได้ผลลัพธ์" ผ่าน `emitToolResult()` (มีใน `tool-ui`, `file-tool`, `code-render` แล้ว) — เครื่องมือแบบเขียน UI เองต้องเรียกเองเมื่อแสดงผลสำเร็จ

## โฆษณา

`AdSlot` แสดงโฆษณาเฉพาะเมื่อ **ทั้งสอง** เงื่อนไขเป็นจริง: Production build และ `PUBLIC_ADSENSE_CLIENT` อยู่ในรูปแบบ `ca-pub-` + 16 หลัก พร้อม Slot ID ของตำแหน่งนั้น
ไม่เช่นนั้นจะไม่ render อะไรเลยและไม่โหลดสคริปต์ AdSense — ไม่มีโฆษณาปลอมและไม่มี Publisher ID ปลอมในโค้ด
ตำแหน่ง: ใต้ Header, หลังกล่องเครื่องมือ (ก่อนเนื้อหาอธิบาย), ก่อน Footer — ไม่วางแทรกระหว่างช่องกรอกกับปุ่ม

## ความปลอดภัย

- ไม่มีการรับข้อมูลเข้า Server; ทุกค่าที่ผู้ใช้กรอกผ่าน `lib/validation.ts`
- ผลลัพธ์ที่แสดงใน DOM ใช้ `textContent` (ห้ามใช้ `innerHTML` กับข้อมูลผู้ใช้)
- JSON-LD ผ่าน `serializeJsonLd()` ที่ escape `<`, `>`, `&`
- Security headers ใน `public/_headers`
