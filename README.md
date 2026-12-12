# ToolBox TH

เว็บไซต์รวมเครื่องมือออนไลน์ฟรี (Static site — Astro + TypeScript) Deploy บน Cloudflare Pages

## ความต้องการ

- Node.js 22.23.4 ขึ้นไป (แนะนำ 24 LTS, ดู `.nvmrc`)
- npm 9.6.5 ขึ้นไป

## คำสั่ง

| คำสั่ง | ทำอะไร |
|---|---|
| `npm install` | ติดตั้ง Dependencies |
| `npm run dev` | รันเว็บสำหรับพัฒนาที่ http://localhost:4321 |
| `npm run check` | ตรวจ TypeScript และไฟล์ .astro |
| `npm test` | รัน Unit Tests (Vitest) |
| `npm run build` | สร้างเว็บไซต์ลง `dist/` |
| `npm run preview` | เปิดดูผลลัพธ์จาก `dist/` |
| `npm run validate` | check + test + build + ตรวจ HTML/ลิงก์เสีย — **ต้องผ่านก่อน Deploy** |

## การตั้งค่า

คัดลอก `.env.example` เป็น `.env` แล้วกรอกค่าที่ต้องการ (ทุกค่าเป็นทางเลือก)
บน Cloudflare Pages ให้ตั้งใน Settings → Environment variables

## Deploy

GitHub Actions ตรวจทุก Push/Pull Request และ Cloudflare Workers (static assets, ตั้งค่าใน `wrangler.jsonc`) Deploy เฉพาะเมื่อ `npm run validate` ผ่าน
ขั้นตอนทั้งหมด (ฟรี ไม่ต้องใช้ API Token): [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

## โครงสร้างและการเพิ่มเครื่องมือ

ดู [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## Dependencies ที่ส่งถึงผู้ใช้

`pdf-lib` 1.17.1 (MIT) และไลบรารีประกอบ (pako — MIT/Zlib, @pdf-lib/* — MIT, tslib — 0BSD) โหลดเฉพาะหน้าเครื่องมือ PDF และ `uqr` 0.1.3 (MIT) โหลดเฉพาะหน้าสร้าง QR Code
`@zxing/library` (Apache-2.0) เป็น devDependency ใช้ในเทสต์เพื่อสแกน QR/บาร์โค้ดที่สร้างกลับ ไม่ถูกส่งไปกับหน้าเว็บ
ข้อความสัญญาอนุญาตอยู่ที่ `public/third-party-licenses.txt` (ลิงก์จากหน้าเกี่ยวกับเรา) — เมื่ออัปเดตเวอร์ชันให้อัปเดตไฟล์นี้ด้วย

## ช่องโหว่ที่ทราบ

`npm audit` รายงาน 4 รายการระดับ moderate จาก `svgo`/`css-what` ซึ่ง Astro ใช้ตอน Build เท่านั้น (ไม่อยู่ในหน้าเว็บที่ผู้ใช้โหลด)
การแก้ต้องลดเวอร์ชัน Astro จึงรอการอัปเดตจากต้นทาง — CI แจ้งเตือนอัตโนมัติถ้าพบระดับ high ขึ้นไป
