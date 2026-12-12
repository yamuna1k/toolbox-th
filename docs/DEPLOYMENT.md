# การ Deploy — GitHub + Cloudflare Workers

ค่าใช้จ่าย: **0 บาท** (GitHub Free + Cloudflare Workers Free — คำขอไฟล์ static ไม่นับโควตา) — ไม่ต้องสร้าง API Token หรือ Secret ใด ๆ

เว็บนี้เป็น static ทั้งหมด Cloudflare เสิร์ฟไฟล์ใน `dist/` ตาม `wrangler.jsonc` (ไม่มีโค้ดฝั่ง Server)
`_headers`, หน้า 404 และการเติม `/` ท้าย URL ทดสอบแล้วด้วย `wrangler dev`

## ภาพรวม

```
แก้โค้ด ─► git push ─┬─► GitHub Actions (CI): check → test → build → ตรวจ HTML/SEO   [แจ้งผลใน GitHub]
                     └─► Cloudflare Workers Builds: npm run validate (ชุดเดียวกัน) ─► ผ่าน = wrangler deploy / ไม่ผ่าน = เว็บเดิมยังออนไลน์
```

**ด่านป้องกันการเผยแพร่โค้ดที่ไม่ผ่านการตรวจ:** Cloudflare ใช้ `npm run validate` เป็นคำสั่ง Build
ถ้า Typecheck, Test, Build หรือการตรวจ HTML ไม่ผ่าน การ Build จะล้มเหลวและ **ไม่มีการ Deploy** — เว็บไซต์เวอร์ชันก่อนหน้ายังให้บริการตามปกติ

## ครั้งแรก (ทำครั้งเดียว)

### 1. ติดตั้ง Git

```powershell
winget install --id Git.Git -e
```

ปิดแล้วเปิด Terminal ใหม่ แล้วตั้งชื่อผู้ commit:

```powershell
git config --global user.name "ชื่อของคุณ"
git config --global user.email "อีเมลที่ใช้กับ GitHub"
```

### 2. สร้าง Repository บน GitHub

1. ไปที่ https://github.com/new
2. ตั้งชื่อ เช่น `toolbox-th` — เลือก Public หรือ Private ก็ได้ (**ไม่ต้อง**ติ๊กสร้าง README / .gitignore)
3. กด Create repository

### 3. Push โค้ดขึ้น GitHub

ในโฟลเดอร์โปรเจกต์:

```powershell
git init -b main
git add .
git commit -m "ToolBox TH: เว็บไซต์และเครื่องมือ 12 รายการ"
git remote add origin https://github.com/<ชื่อผู้ใช้>/toolbox-th.git
git push -u origin main
```

ตรวจก่อน commit ว่า `git status` **ไม่มี** `.env`, `node_modules/` หรือ `dist/` (`.gitignore` กันไว้แล้ว)

เปิดแท็บ **Actions** ใน GitHub — Workflow "CI" ควรขึ้นเครื่องหมายถูกสีเขียวภายในไม่กี่นาที

### 4. เชื่อม Cloudflare

1. สมัคร/เข้าสู่ระบบ https://dash.cloudflare.com (แผนฟรี)
2. **Workers & Pages** → **Create** → **Import a repository** → อนุญาต GitHub แล้วเลือก `toolbox-th`
3. หน้า **Set up your application**:

   | ช่อง | ค่า |
   |---|---|
   | Project name | `toolbox-th` (ต้องตรงกับ `name` ใน `wrangler.jsonc`) |
   | Build command | `npm run validate` ← **สำคัญ** (ไม่ใช่ `npm run build`) |
   | Deploy command | `npx wrangler deploy` (ค่าเริ่มต้น) |
   | Preview / Non-production branch command | ค่าเริ่มต้น |

4. เปิด **Advanced settings** → **Build variables** เพิ่ม:

   | ชื่อ | ค่า |
   |---|---|
   | `NODE_VERSION` | `24` |

5. กด **Deploy** — ครั้งแรกจะได้ URL รูปแบบ `https://toolbox-th.<ชื่อบัญชี>.workers.dev`
6. ไปที่โปรเจกต์ → **Settings** → **Build** → **Variables and secrets** (Build variables) เพิ่ม
   `PUBLIC_SITE_URL` = URL ที่ได้จากข้อ 5 (ไม่มี `/` ท้าย) แล้ว Deploy ใหม่ (Deployments → Retry/Redeploy หรือ push commit ใหม่)

> Canonical URL, Sitemap และ Open Graph ใช้ `PUBLIC_SITE_URL` ทั้งหมด — Deploy แรก (ก่อนตั้งค่า) จะชี้ไป `toolbox-th.pages.dev` ซึ่งไม่ใช่เว็บของคุณ อย่าส่ง Sitemap ให้ Google จนกว่าจะแก้แล้ว
> ค่าอื่นใน `.env.example` (AdSense, GA, อีเมลติดต่อ) เว้นว่างได้ — ระบบจะไม่แสดงส่วนนั้น ตั้งเป็น Build variables เช่นกันเมื่อพร้อม

### 5. ตั้งกฎป้องกัน Branch (แนะนำ)

GitHub → Settings → Branches → **Add branch ruleset** สำหรับ `main`:
- Require a pull request before merging
- Require status checks to pass → เลือก **Typecheck, test และ build**

เหมาะเมื่อมีผู้ร่วมพัฒนาหลายคน หรือเมื่อใช้ Pull Request จาก Dependabot

## หลัง Deploy ครั้งแรก — ตรวจสอบ

- [ ] เปิดหน้าแรก หน้าเครื่องมือ และ `/ไม่มีหน้านี้/` (ต้องเห็นหน้า 404 ของเว็บ)
- [ ] `https://<โดเมน>/sitemap.xml` และ `/robots.txt` แสดง URL โดเมนจริง (ไม่ใช่ค่าเริ่มต้น)
- [ ] ดู Source ของหน้าเครื่องมือ: `<link rel="canonical">` และ `og:image` ชี้โดเมนจริง
- [ ] ทดสอบแชร์ลิงก์เครื่องมือใน LINE / Facebook ว่าภาพตัวอย่างขึ้น (Facebook ใช้ https://developers.facebook.com/tools/debug/ ล้าง cache ได้)
- [ ] ส่ง Sitemap ใน [Google Search Console](https://search.google.com/search-console) (ฟรี):
  1. เพิ่ม Property แบบ **URL prefix** = URL หน้าแรก (เช่น `https://toolbox-th.toolboxth.workers.dev/`) — ไม่ใช่ URL ของ sitemap
  2. ยืนยันด้วย **แท็ก HTML**: คัดลอกแท็ก `<meta name="google-site-verification" ...>` ไปใส่ Build variable `PUBLIC_GOOGLE_SITE_VERIFICATION` แล้ว Build ใหม่ จากนั้นกดยืนยัน
     (ไม่ใช้วิธีไฟล์ HTML เพราะ Cloudflare redirect `/xxx.html` → `/xxx` ทำให้ยืนยันไม่ผ่าน)
  3. เมนู **Sitemaps** → ใส่ `sitemap.xml` → ส่ง

## การทำงานประจำวัน

| ต้องการ | ทำอย่างไร |
|---|---|
| อัปเดตเว็บ | `npm run validate` ในเครื่องให้ผ่าน → `git commit` → `git push` |
| ลองก่อนเผยแพร่ | Push ไป branch อื่น → Cloudflare อัปโหลดเป็นเวอร์ชัน Preview พร้อม URL แยก (Canonical ยังชี้โดเมนหลัก จึงไม่แย่งอันดับกัน) |
| ย้อนเวอร์ชัน | Cloudflare → โปรเจกต์ → **Deployments** → เลือกเวอร์ชันก่อนหน้า → **Rollback** |
| อัปเดต dependencies | Dependabot เปิด Pull Request ให้ทุกสัปดาห์ → รอ CI ผ่านแล้วค่อย Merge |

## ใช้โดเมนของตัวเอง (ไม่บังคับ — ค่าโดเมนประมาณ 300–500 บาท/ปี)

1. เพิ่มโดเมนเข้า Cloudflare (DNS) → โปรเจกต์ Worker → **Settings** → **Domains & Routes** → **Add** → **Custom domain**
2. แก้ `PUBLIC_SITE_URL` เป็นโดเมนใหม่ แล้ว Deploy ใหม่
3. เพิ่มโดเมนใหม่ใน Google Search Console และส่ง Sitemap อีกครั้ง

## Google Analytics 4

เปิดใช้แล้ว: Measurement ID อยู่ใน `DEFAULT_GA_ID` (`src/config/site.ts`) — ตั้ง Build variable `PUBLIC_GA_ID` เพื่อเปลี่ยน หรือ `off` เพื่อปิด
GA โหลดเฉพาะเมื่อเปิดจากโดเมนของ `PUBLIC_SITE_URL` (Build ทดสอบในเครื่องจึงไม่ถูกนับ) และโหลดครั้งเดียวต่อหน้า

Event ที่ส่ง (ไม่มีค่าที่ผู้ใช้กรอก — `src/lib/analytics.ts` ทิ้งพารามิเตอร์ที่ไม่อยู่ในรายการ):

| Event | เมื่อไร | พารามิเตอร์ |
| --- | --- | --- |
| `tool_view` | เปิดหน้าเครื่องมือ | `tool_slug`, `tool_category` |
| `tool_use` | พิมพ์/แตะ/เลือกไฟล์ในเครื่องมือครั้งแรก (1 ครั้งต่อการเปิดหน้า) | + `interaction` (input, click, file) |
| `tool_result` | ได้ผลลัพธ์หลังเริ่มใช้งาน (1 ครั้งต่อการเปิดหน้า) | + `result_type` (calculation, file, code, text, comparison) |
| `search` | หยุดพิมพ์ในช่องค้นหาของ `/tools/` 1.2 วินาที หรือเปิดลิงก์ค้นหา | `search_term` (ตัดให้สั้น, ไม่มีอีเมล, ตัวเลข ≥5 หลักเป็น #), `results_count` |

คำค้นหาใน URL ของ `/tools/` อยู่หลัง `#` (`/tools/#q=pdf`) ซึ่งไม่ถูกส่งให้ GA — ลิงก์เดิมแบบ `?q=` ยังใช้ได้ (ถูกย้ายไปหลัง # ก่อน GA ทำงาน)

**ตั้งค่าใน GA (ครั้งเดียว):**
1. Admin → Custom definitions → สร้าง Custom dimension (Event scope): `tool_slug`, `tool_category`, `interaction`, `result_type` — เพื่อดูแยกตามเครื่องมือในรายงาน
2. Admin → Data streams → เว็บ → Enhanced measurement: ปิด **Site search** (เว็บส่ง `search` เองแล้ว) และ **Page changes based on browser history events**
3. Admin → Data streams → เว็บ → Redact data: เปิด Email และใส่ query parameter `q` (กันอีกชั้น)

ตรวจว่าทำงาน: เปิดเว็บจริงบนมือถือ → GA → Reports → **Realtime** ควรเห็นผู้ใช้ และ Event `tool_view` ภายใน 1 นาที

## ก่อนเปิดโฆษณา

ตั้งค่า `PUBLIC_ADSENSE_*` ใน Environment variables ของ Cloudflare **หลังจาก**:
1. บัญชี AdSense ได้รับอนุมัติแล้ว (ใช้ Publisher ID จริงเท่านั้น — ระบบไม่ยอมรับรูปแบบที่ผิด)
2. มีระบบขอความยินยอมคุกกี้ตาม PDPA (เช่น Google Privacy & messaging ใน AdSense ซึ่งฟรี)
3. ตรวจทานหน้า `/privacy/` ให้ตรงกับบริการที่เปิดใช้จริง

## ทางเลือก: Deploy จาก GitHub Actions แทน

ถ้าต้องการให้ Deploy เกิดขึ้นเฉพาะหลัง CI ผ่านใน GitHub (แทนการให้ Cloudflare Build เอง) ต้องสร้าง Cloudflare API Token
แล้วเพิ่มขั้น `wrangler pages deploy dist` ใน Workflow — วิธีปัจจุบันปลอดภัยเท่ากันโดยไม่ต้องจัดการ Token จึงยังไม่ได้ตั้งค่าไว้
