/**
 * เครื่องมือยอดนิยม — ต้องมาจากข้อมูลการใช้งานจริงเท่านั้น
 *
 * วิธีอัปเดต: เปิด Google Analytics 4 > Reports > Pages and screens
 * กรองหน้า /tools/ แล้วเรียงตาม Views ใส่ slug ตามลำดับ และระบุแหล่งข้อมูลใน `source`
 *
 * ถ้า `slugs` ว่าง หน้าแรกจะไม่แสดงส่วน "เครื่องมือยอดนิยม" (ไม่สร้างข้อมูลปลอม)
 */
export const popular: { slugs: readonly string[]; source: string | null } = {
  slugs: [],
  // ตัวอย่าง: 'จำนวนการเข้าชมจาก Google Analytics เดือนมกราคม 2027'
  source: null,
};
