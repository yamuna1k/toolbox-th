/**
 * ข้อความ UI ที่ใช้ร่วมกันทั้งเว็บไซต์
 * ภาษาไทยเป็นภาษาหลัก — เตรียมโครงสร้างให้เพิ่มภาษาอังกฤษได้โดยเติม key ใน `en`
 * (เมื่อเปิดภาษาอังกฤษจริง ให้เปิด i18n routing ใน astro.config.mjs และสร้างหน้า /en/)
 */

export const LOCALES = ['th', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'th';

const th = {
  'nav.home': 'หน้าแรก',
  'nav.tools': 'เครื่องมือทั้งหมด',
  'nav.categories': 'หมวดหมู่',
  'nav.about': 'เกี่ยวกับเรา',
  'nav.contact': 'ติดต่อ',
  'nav.privacy': 'นโยบายความเป็นส่วนตัว',
  'nav.terms': 'ข้อกำหนดการใช้งาน',
  'nav.menu': 'เมนู',
  'nav.main': 'เมนูหลัก',
  'nav.skip': 'ข้ามไปยังเนื้อหาหลัก',
  'theme.toggle': 'สลับโหมดสว่าง/มืด',
  'theme.light': 'โหมดสว่าง',
  'theme.dark': 'โหมดมืด',
  'breadcrumb.label': 'เส้นทางนำทาง',
  'footer.tagline': 'เครื่องมือออนไลน์ฟรีสำหรับทุกคน ประมวลผลบนเบราว์เซอร์ของคุณ',
  'footer.tools': 'เครื่องมือ',
  'footer.site': 'เว็บไซต์',
  'footer.disclaimer':
    'ผลลัพธ์จากเครื่องมือใช้เพื่อการประมาณการและอ้างอิงเบื้องต้น โปรดตรวจสอบอีกครั้งก่อนนำไปใช้ในเรื่องสำคัญ',
  'ad.label': 'โฆษณา',
  'ad.placeholder': 'ตำแหน่งโฆษณา (แสดงเฉพาะตอนพัฒนา)',
  'tool.open': 'เปิดเครื่องมือ',
  'tool.reset': 'ล้างค่า',
  'tool.calculate': 'คำนวณ',
  'tool.copy': 'คัดลอก',
  'tool.copied': 'คัดลอกแล้ว',
  'tool.result': 'ผลลัพธ์',
  'tool.howTo': 'วิธีใช้งาน',
  'tool.examples': 'ตัวอย่างการใช้งาน',
  'tool.faq': 'คำถามที่พบบ่อย',
  'tool.related': 'เครื่องมือที่เกี่ยวข้อง',
  'tool.privacyNote': 'ข้อมูลที่กรอกประมวลผลบนเครื่องของคุณเท่านั้น ไม่ถูกส่งไปยังเซิร์ฟเวอร์',
  'empty.tools': 'ยังไม่มีเครื่องมือในส่วนนี้',
  'empty.search': 'ไม่พบเครื่องมือที่ตรงกับคำค้นหา',
  'empty.searchHint': 'ลองใช้คำที่สั้นลง หรือเลือกหมวดหมู่อื่น',
  'search.label': 'ค้นหาเครื่องมือ',
  'search.placeholder': 'ค้นหา เช่น ส่วนลด, VAT, แปลงหน่วย',
  'search.submit': 'ค้นหา',
  'search.clear': 'ล้างการค้นหา',
  'search.shortcut': 'กด / เพื่อค้นหา',
  'filter.label': 'กรองตามหมวดหมู่',
  'filter.all': 'ทั้งหมด',
  'filter.favorites': 'รายการโปรด',
  'fav.add': 'บันทึกเป็นรายการโปรด',
  'user.favorites': 'รายการโปรดของคุณ',
  'user.recent': 'เปิดใช้ล่าสุด',
} as const;

export type UiKey = keyof typeof th;

const en: Partial<Record<UiKey, string>> = {
  'nav.home': 'Home',
  'nav.tools': 'All tools',
};

const dictionaries: Record<Locale, Partial<Record<UiKey, string>>> = { th, en };

/** คืนข้อความตาม key — ถ้าภาษาที่ขอยังไม่มีคำแปล จะใช้ภาษาไทยแทน */
export function t(key: UiKey, locale: Locale = DEFAULT_LOCALE): string {
  return dictionaries[locale][key] ?? th[key];
}
