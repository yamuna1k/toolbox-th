# การ Deploy — GitHub + Cloudflare Pages

ค่าใช้จ่าย: **0 บาท** (GitHub Free + Cloudflare Pages Free) — ไม่ต้องสร้าง API Token หรือ Secret ใด ๆ

## ภาพรวม

```
แก้โค้ด ─► git push ─┬─► GitHub Actions (CI): check → test → build → ตรวจ HTML/SEO   [แจ้งผลใน GitHub]
                     └─► Cloudflare Pages: npm run validate (ชุดเดียวกัน) ─► ผ่าน = Deploy / ไม่ผ่าน = เว็บเดิมยังออนไลน์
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

### 4. เชื่อม Cloudflare Pages

1. สมัคร/เข้าสู่ระบบ https://dash.cloudflare.com (แผนฟรี)
2. **Workers & Pages** → **Create** → แท็บ **Pages** → **Connect to Git** → อนุญาต GitHub แล้วเลือก Repository `toolbox-th`
3. ตั้งค่า Build:

   | ช่อง | ค่า |
   |---|---|
   | Production branch | `main` |
   | Framework preset | `Astro` |
   | Build command | `npm run validate` ← **สำคัญ** (ไม่ใช่ `npm run build`) |
   | Build output directory | `dist` |

4. **Environment variables** (Production และ Preview):

   | ชื่อ | ค่า |
   |---|---|
   | `NODE_VERSION` | `24` |
   | `PUBLIC_SITE_URL` | URL จริงของเว็บ เช่น `https://toolbox-th.pages.dev` (ไม่มี `/` ท้าย) |

   ค่าอื่นใน `.env.example` (AdSense, GA, อีเมลติดต่อ) เว้นว่างได้ — ระบบจะไม่แสดงส่วนนั้น
5. กด **Save and Deploy**

> ถ้าชื่อ `toolbox-th` ถูกใช้แล้ว Cloudflare จะให้ URL อื่น (เช่น `toolbox-th-abc.pages.dev`)
> ให้แก้ `PUBLIC_SITE_URL` ให้ตรง แล้วกด **Retry deployment** — Canonical URL, Sitemap และ Open Graph ใช้ค่านี้ทั้งหมด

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
- [ ] ส่ง Sitemap ใน [Google Search Console](https://search.google.com/search-console) (ฟรี)

## การทำงานประจำวัน

| ต้องการ | ทำอย่างไร |
|---|---|
| อัปเดตเว็บ | `npm run validate` ในเครื่องให้ผ่าน → `git commit` → `git push` |
| ลองก่อนเผยแพร่ | Push ไป branch อื่น → Cloudflare สร้าง Preview URL ให้ (ใส่ `noindex` อัตโนมัติ ไม่ถูก Google เก็บ) |
| ย้อนเวอร์ชัน | Cloudflare → โปรเจกต์ → **Deployments** → เลือกเวอร์ชันก่อนหน้า → **Rollback** |
| อัปเดต dependencies | Dependabot เปิด Pull Request ให้ทุกสัปดาห์ → รอ CI ผ่านแล้วค่อย Merge |

## ใช้โดเมนของตัวเอง (ไม่บังคับ — ค่าโดเมนประมาณ 300–500 บาท/ปี)

1. Cloudflare Pages → โปรเจกต์ → **Custom domains** → เพิ่มโดเมน แล้วทำตามขั้นตอน DNS
2. แก้ `PUBLIC_SITE_URL` เป็นโดเมนใหม่ แล้ว Deploy ใหม่
3. เพิ่มโดเมนใหม่ใน Google Search Console และส่ง Sitemap อีกครั้ง

## ก่อนเปิดโฆษณา / Analytics

ตั้งค่า `PUBLIC_ADSENSE_*` / `PUBLIC_GA_ID` ใน Environment variables ของ Cloudflare **หลังจาก**:
1. บัญชี AdSense ได้รับอนุมัติแล้ว (ใช้ Publisher ID จริงเท่านั้น — ระบบไม่ยอมรับรูปแบบที่ผิด)
2. มีระบบขอความยินยอมคุกกี้ตาม PDPA (เช่น Google Privacy & messaging ใน AdSense ซึ่งฟรี)
3. ตรวจทานหน้า `/privacy/` ให้ตรงกับบริการที่เปิดใช้จริง

## ทางเลือก: Deploy จาก GitHub Actions แทน

ถ้าต้องการให้ Deploy เกิดขึ้นเฉพาะหลัง CI ผ่านใน GitHub (แทนการให้ Cloudflare Build เอง) ต้องสร้าง Cloudflare API Token
แล้วเพิ่มขั้น `wrangler pages deploy dist` ใน Workflow — วิธีปัจจุบันปลอดภัยเท่ากันโดยไม่ต้องจัดการ Token จึงยังไม่ได้ตั้งค่าไว้
