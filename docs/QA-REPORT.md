# รายงาน QA — Phase 6 (12 ธันวาคม 2569)

เว็บจริง: https://toolbox-th.toolboxth.workers.dev — ทุกผลด้านล่างมาจากการรันจริง ไม่ได้ประมาณ

## สรุปผลการทดสอบ

| หัวข้อ | วิธีตรวจ | ผล |
|---|---|---|
| Unit tests | `npm test` (Vitest) | **174/174 ผ่าน** (20 ไฟล์) |
| Typecheck | `astro check` | 0 error, 0 warning |
| Build + ตรวจ HTML/SEO | `validate-dist.mjs` (23 หน้า) | ผ่าน ไม่มี warning |
| CI บน GitHub Actions | ผลการรันบน `main` | ผ่านทุก commit |
| Lighthouse มือถือ (5 หน้า, เว็บจริง) | Lighthouse 12, Chrome headless | Performance 97–100 · Accessibility 100 · Best Practices 100 · SEO 100 |
| Lighthouse เดสก์ท็อป (5 หน้า) | เช่นเดียวกัน | Performance 99–100 · อื่น ๆ 100 |
| ขนาดหน้า | Lighthouse total-byte-weight | 12–20 KB ต่อหน้า, CLS ≈ 0 |
| Contrast (WCAG AA) | สคริปต์ตรวจทุกข้อความ ธีมสว่าง+มืด รวมสถานะผลลัพธ์/Error | ผ่านทั้งหมด (271 ข้อความใน 3 แบบหน้า) |
| คีย์บอร์ด | กด Tab/Enter/Esc จริง | Skip link, ลำดับ Focus ถูกต้อง, Focus ring 3px ทุกปุ่ม, เมนูมือถือเปิด/ปิดด้วยคีย์บอร์ดและคืน Focus |
| มือถือ | 23 หน้า × ความกว้าง 320/375 px | ไม่มีหน้าใดล้นแนวนอน |
| ค่าสุดขั้ว | รหัสผ่าน 128 ตัว, จำนวนเงินระดับ 10^15–10^20 | ไม่ล้นจอ, ไม่แสดงความแม่นยำปลอม (ดูด้านล่าง) |
| Cloudflare | `wrangler dev` + เว็บจริง | 200 ทุกหน้า, `/about` → `/about/`, 404 ของเว็บ (noindex), Security headers ครบ |
| SEO บนเว็บจริง | ตรวจ HTML ที่ deploy | Canonical/OG/Sitemap/robots ชี้โดเมนจริง, Search Console ยืนยันแล้ว |

## ปัญหาที่พบใน Phase 6 และแก้แล้ว

| ปัญหา | การแก้ |
|---|---|
| CSS แยกไฟล์บล็อกการแสดงผล (มือถือเสียได้ถึง ~300 ms) | ฝัง CSS ในหน้า (`inlineStylesheets: 'always'`) — ไม่มีไฟล์ CSS แยกแล้ว |
| ตัวเลขเกิน 10^15 แสดงหลักที่ไม่แม่นยำ เช่น `…554,211,000.00 บาท` | แสดงเฉพาะ 15 หลักที่เชื่อถือได้และไม่แสดงทศนิยม + Unit test |
| ปิด JavaScript แล้วกดคำนวณ หน้าเว็บโหลดใหม่เฉย ๆ ไม่มีคำอธิบาย | เพิ่มข้อความ `<noscript>` ในทุกหน้าเครื่องมือ |
| Dependabot เสนอ TypeScript 7 ซึ่ง `@astrojs/check` ยังไม่รองรับ (CI ไม่ผ่าน) | ตั้งให้ข้ามการอัปเดต major ของ `typescript` และ `@types/node` |

## ตรวจตาม Spec

| ข้อกำหนด | สถานะ |
|---|---|
| หน้า: แรก, เครื่องมือทั้งหมด, หมวดหมู่, เครื่องมือ, เกี่ยวกับ, ติดต่อ, นโยบายความเป็นส่วนตัว, ข้อกำหนด, 404 | ✅ ครบ |
| ภาษาไทยเป็นหลัก, Mobile-first, Dark/Light, ค้นหา, Breadcrumbs | ✅ |
| Empty / Error state | ✅ (ค้นหาไม่พบ, หมวดว่าง, Error ทุกช่องกรอก) |
| Loading state | ไม่จำเป็น — การคำนวณทั้งหมดทำทันทีบนเครื่อง ไม่มีการรอข้อมูลจากเซิร์ฟเวอร์ |
| Accessibility + คีย์บอร์ด | ✅ (ดูผลทดสอบด้านบน) |
| เครื่องมือ 12 รายการ บน Tool Registry + Component ที่ใช้ซ้ำ | ✅ |
| ทุกเครื่องมือ: Validation, Reset, มือถือ, วิธีใช้, ตัวอย่าง, FAQ, Unit test, ประมวลผลบนเบราว์เซอร์ | ✅ (ตัวเลขในตัวอย่างมี Test ยืนยัน) |
| SEO: title/description ไม่ซ้ำ, canonical, OG, Structured data, หัวข้อ, internal links, FAQ จริง | ✅ ตรวจอัตโนมัติทุก build |
| ไม่มี keyword stuffing, รีวิวปลอม, สถิติปลอม | ✅ (build ล้มเหลวถ้าพบ aggregateRating/review; "ยอดนิยม" ซ่อนจนกว่าจะมีข้อมูลจริง) |
| โฆษณา: header/content/footer, ปิดใน dev, ไม่มี Publisher ID ปลอม, ไม่รบกวนเครื่องมือ | ✅ (กันพื้นที่ล่วงหน้า, เว้นระยะจากปุ่ม) — ยังทดสอบกับโฆษณาจริงไม่ได้เพราะยังไม่มีบัญชี AdSense |
| CI: typecheck, build, tests | ✅ GitHub Actions + Cloudflare รันชุดเดียวกันก่อน deploy |
| ไม่เผยแพร่การเปลี่ยนแปลงที่ไม่ผ่านการตรวจ | ✅ Build command = `npm run validate` |
| งบ ≤ 1,000 บาท, ไม่ใช้ AI API เสียเงิน | ✅ ค่าใช้จ่ายปัจจุบัน 0 บาท |
| ไม่เก็บข้อมูลส่วนตัว, ไม่มีระบบ Login | ✅ |

## ข้อจำกัดที่ทราบ

- ทดสอบเบราว์เซอร์ด้วย Chromium (Chrome / แอป) เท่านั้น — ยังไม่ได้ทดสอบบน Safari (iPhone) และ Firefox จริง
- ยังไม่ได้ทดสอบกับ Screen reader จริง (NVDA / VoiceOver) — ตรวจผ่าน Lighthouse, โครงสร้าง ARIA และ live region เท่านั้น
- โฆษณาและ Analytics ยังไม่เปิด จึงยังวัดผลกระทบต่อความเร็ว/CLS ของโฆษณาจริงไม่ได้
- `npm audit`: 4 รายการระดับ moderate ใน dependency ตอน build (ไม่อยู่ในหน้าเว็บ) รอ Astro อัปเดต
- วันทำการในเครื่องนับวันไม่หักวันหยุดนักขัตฤกษ์ (แจ้งผู้ใช้บนหน้าแล้ว)

## ก่อนเปิดโฆษณา (ต้องทำโดยเจ้าของเว็บ)

1. ใส่อีเมลติดต่อ (`PUBLIC_CONTACT_EMAIL`) — AdSense มักดูว่ามีช่องทางติดต่อจริง
2. สมัคร AdSense และรออนุมัติ
3. เปิดระบบขอความยินยอมคุกกี้ (PDPA) เช่น Google Privacy & messaging ใน AdSense
4. ตรวจทานหน้านโยบายความเป็นส่วนตัวและข้อกำหนด (แนะนำให้ผู้รู้ด้านกฎหมายตรวจ)
