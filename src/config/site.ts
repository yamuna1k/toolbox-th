/**
 * การตั้งค่าหลักของเว็บไซต์ — แหล่งข้อมูลเดียวที่ทุกหน้าอ้างอิง
 * ค่าที่เปลี่ยนตาม Environment อ่านจาก import.meta.env (ดู .env.example)
 */

const env = import.meta.env;

function clean(value: string | undefined): string {
  return (value ?? '').trim();
}

export const SITE = {
  name: 'ToolBox TH',
  /** คำอธิบายสั้นที่ใช้เป็น Default Meta Description */
  description:
    'รวมเครื่องมือออนไลน์ฟรี ใช้งานง่ายบนมือถือและคอมพิวเตอร์ เช่น รวมและบีบอัด PDF ลดขนาดรูป เครื่องคิดเลข คำนวณ VAT และแปลงหน่วย ประมวลผลบนเครื่องของคุณ ไม่ต้องสมัครสมาชิก',
  tagline: 'เครื่องมือออนไลน์ฟรี ใช้ง่าย ไม่ต้องสมัคร',
  /** <title> ของหน้าแรก (มีชื่อเว็บอยู่แล้ว ระบบจึงไม่เติมซ้ำ) */
  homeTitle: 'ToolBox TH เครื่องมือออนไลน์ฟรี รวม PDF ลดขนาดรูป คำนวณ VAT แปลงหน่วย',
  defaultLocale: 'th' as const,
  ogLocale: 'th_TH',
  /** URL หลัก มาจาก `site` ใน astro.config.mjs */
  url: (clean(env.SITE) || clean(env.PUBLIC_SITE_URL) || 'https://toolbox-th.pages.dev').replace(/\/+$/, ''),
  contactEmail: clean(env.PUBLIC_CONTACT_EMAIL) || null,
  /** ปีที่เริ่มเปิดเว็บไซต์ ใช้ในข้อความลิขสิทธิ์ */
  since: 2026,
} as const;

const ADSENSE_CLIENT_PATTERN = /^ca-pub-\d{16}$/;
const ADSENSE_SLOT_PATTERN = /^\d{6,20}$/;
const GA_ID_PATTERN = /^G-[A-Z0-9]{6,16}$/;

export type AdPosition = 'header' | 'content' | 'footer';

function slot(value: string | undefined): string | null {
  const v = clean(value);
  return ADSENSE_SLOT_PATTERN.test(v) ? v : null;
}

const adClient = clean(env.PUBLIC_ADSENSE_CLIENT);

/**
 * โฆษณาจะเปิดเฉพาะเมื่อ:
 * 1) เป็น Production build และ
 * 2) มี Publisher ID รูปแบบถูกต้อง (ไม่ใส่ค่าปลอม — ถ้าไม่ถูกต้องจะปิดทั้งหมด)
 */
export const ADS = {
  enabled: env.PROD && ADSENSE_CLIENT_PATTERN.test(adClient),
  client: ADSENSE_CLIENT_PATTERN.test(adClient) ? adClient : null,
  slots: {
    header: slot(env.PUBLIC_ADSENSE_SLOT_HEADER),
    content: slot(env.PUBLIC_ADSENSE_SLOT_CONTENT),
    footer: slot(env.PUBLIC_ADSENSE_SLOT_FOOTER),
  } satisfies Record<AdPosition, string | null>,
  /** กรอบตัวอย่างตำแหน่งโฆษณาเฉพาะตอนพัฒนา (ไม่ใช่โฆษณา) */
  showPlaceholders: env.DEV && clean(env.PUBLIC_SHOW_AD_PLACEHOLDERS) === 'true',
} as const;

/**
 * รหัสยืนยันเจ้าของเว็บของ Google Search Console (วิธี "แท็ก HTML")
 * รับได้ทั้งค่า content อย่างเดียว หรือวางทั้งแท็ก <meta ...> มาก็ได้ ระบบดึงเฉพาะรหัสออกมา
 */
export function parseSiteVerification(value: string | undefined): string | null {
  const raw = clean(value);
  const token = raw.match(/content=["']([^"']+)["']/)?.[1] ?? raw;
  return /^[A-Za-z0-9_-]{20,100}$/.test(token) ? token : null;
}

export const SEARCH_CONSOLE = {
  googleVerification: parseSiteVerification(env.PUBLIC_GOOGLE_SITE_VERIFICATION),
} as const;

/** Measurement ID ของ GA4 ที่เจ้าของเว็บให้มา (ไม่ใช่ความลับ — อยู่ในหน้าเว็บอยู่แล้ว) */
export const DEFAULT_GA_ID = 'G-6602TEWY2R';

/**
 * เลือก Measurement ID: PUBLIC_GA_ID ใช้แทนค่าเริ่มต้นได้, "off" = ปิด Analytics
 * รูปแบบไม่ถูกต้อง = ปิด (ไม่เดา ID)
 */
export function resolveGaId(value: string | undefined, fallback = DEFAULT_GA_ID): string | null {
  const v = clean(value);
  if (v.toLowerCase() === 'off') return null;
  const id = v || fallback;
  return GA_ID_PATTERN.test(id) ? id : null;
}

/**
 * Analytics โหลดเฉพาะ Production build และเฉพาะเมื่อเปิดจากโดเมนของ SITE.url
 * (Build ที่ทดสอบในเครื่อง หรือ Preview บนโดเมนอื่น จึงไม่ถูกนับปนกับผู้ใช้จริง)
 */
export const ANALYTICS = {
  gaId: env.PROD ? resolveGaId(env.PUBLIC_GA_ID) : null,
  host: new URL(SITE.url).hostname,
} as const;
