import { SPEC_FIELDS } from './specs';

// CSV product import (back office → สินค้า → นำเข้า CSV): the columns, and the template users download.
export const IMPORT_MAX_ROWS = 300;
export type ImportRow = { line: number; sku: string; name: string; ok: boolean; msg: string };

export const yes = (v: string | undefined) => /^(y|yes|true|1|ใช่|เปิด)$/i.test((v ?? '').trim());

export const BASE_COLUMNS: [string, string][] = [
  ['sku', 'จำเป็น · A–Z 0–9 . _ - ไม่เกิน 32 ตัว ห้ามซ้ำ'],
  ['name', 'จำเป็น · ชื่อสินค้า'],
  ['category', 'slug หรือชื่อหมวด (ต้องมีก่อนเปิดขาย)'],
  ['brand', 'slug หรือชื่อยี่ห้อ (ต้องมีก่อนเปิดขาย)'],
  ['price', 'จำเป็น · ราคาขาย (รวม VAT)'],
  ['cost', 'จำเป็น · ราคาทุน'],
  ['compare_at', 'ราคาก่อนลด (ต้องสูงกว่าราคาขาย) เว้นว่างได้'],
  ['warranty_months', 'ประกัน 0–120 เดือน (ว่าง = 12)'],
  ['serial_tracked', 'yes/no · เก็บ Serial (CPU เมนบอร์ด การ์ดจอ)'],
  ['stock', 'สต็อกตั้งต้น (เฉพาะสินค้าที่ไม่เก็บ Serial)'],
  ['min', 'จุดสั่งซื้อ (ว่าง = 0)'],
  ['unit', 'หน่วย (ว่าง = ชิ้น)'],
  ['location', 'ที่เก็บในคลัง'],
  ['slug', 'ลิงก์หน้าสินค้า a–z 0–9 - (ว่าง = สร้างจากชื่อ)'],
  ['description', 'รายละเอียด'],
  ['list_now', 'yes/no · เปิดขายบนหน้าร้านทันที'],
];

/** Spec columns: spec_<key>, one per key used by any category (same key = same meaning across categories). */
export const SPEC_COLUMNS: [string, string][] = (() => {
  const seen = new Map<string, string>();
  for (const [cat, fields] of Object.entries(SPEC_FIELDS)) for (const f of fields) {
    const col = `spec_${f.key.toLowerCase()}`;
    const hint = f.type === 'select' || f.type === 'multi'
      ? `${f.label} · ${f.type === 'multi' ? 'หลายค่าคั่นด้วย |' : 'เลือก'}: ${f.options.join(' / ')}`
      : `${f.label}${f.unit ? ` (${f.unit})` : ''}${f.type === 'number' ? ' · ตัวเลข' : ''}`;
    seen.set(col, seen.has(col) ? `${seen.get(col)} | ${cat}` : `${cat}: ${hint}`);
  }
  return [...seen.entries()];
})();

export const TEMPLATE_EXAMPLE: Record<string, string> = {
  sku: 'CPU-R5-9600X', name: 'AMD Ryzen 5 9600X', category: 'cpu', brand: 'amd', price: '8990', cost: '7900', compare_at: '',
  warranty_months: '36', serial_tracked: 'yes', stock: '0', min: '2', unit: 'ชิ้น', location: 'A-01', slug: 'amd-ryzen-5-9600x',
  description: 'ซีพียู 6 คอร์ 12 เธรด สถาปัตยกรรม Zen 5 สำหรับ Socket AM5', list_now: 'yes',
  spec_socket: 'AM5', spec_cores: '6', spec_threads: '12', spec_tdpw: '65', spec_igpu: 'มี',
};
