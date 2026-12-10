'use server';
import { db } from '../db';
import { requireAction } from '../auth';
import { specFieldsFor } from '@/lib/specs';
import { IMPORT_MAX_ROWS, yes, type ImportRow } from '@/lib/product-import';
import { saveProduct, setProductActive } from './products';

/** Create products from CSV rows (parsed in the browser). Each row goes through the same checks and Audit Log
 *  entry as the "สินค้าใหม่" form; a bad row is reported and skipped, the others still go in. Existing SKUs are
 *  never overwritten, so the same file can be uploaded again after fixing the rows that failed. */
export async function importProducts(rows: Record<string, string>[]): Promise<{ ok: false; error: string } | { ok: true; rows: ImportRow[] }> {
  try { await requireAction('products'); } catch (e) { return { ok: false, error: (e as Error).message }; }
  if (!Array.isArray(rows) || !rows.length) return { ok: false, error: 'ไม่มีแถวข้อมูลในไฟล์' };
  if (rows.length > IMPORT_MAX_ROWS) return { ok: false, error: `นำเข้าได้ครั้งละไม่เกิน ${IMPORT_MAX_ROWS} แถว` };
  const [categories, brands] = await Promise.all([db.category.findMany(), db.brand.findMany()]);
  const find = <T extends { slug: string; name: string }>(list: T[], v: string) => {
    const k = v.trim().toLowerCase();
    return k ? list.find(x => x.slug.toLowerCase() === k || x.name.toLowerCase() === k) : undefined;
  };
  const out: ImportRow[] = [];
  for (const [i, r] of rows.entries()) {
    const line = i + 2, sku = (r.sku ?? '').trim().toUpperCase();
    const fail = (msg: string) => out.push({ line, sku, name: r.name ?? '', ok: false, msg });
    const category = find(categories, r.category ?? ''), brand = find(brands, r.brand ?? '');
    if (r.category && !category) { fail(`ไม่พบหมวด "${r.category}"`); continue; }
    if (r.brand && !brand) { fail(`ไม่พบยี่ห้อ "${r.brand}"`); continue; }
    const serial = yes(r.serial_tracked);
    const stock = (r.stock ?? '').trim();
    if (serial && stock && stock !== '0') { fail('สินค้าที่เก็บ Serial ใส่สต็อกตั้งต้นไม่ได้ — นำเข้าด้วยสต็อก 0 แล้วรับเข้าพร้อม Serial ที่หน้าคลังสินค้า'); continue; }
    const specs: Record<string, string | string[]> = {};
    for (const f of specFieldsFor(category?.slug)) {
      const v = (r[`spec_${f.key.toLowerCase()}`] ?? '').trim();
      if (v) specs[f.key] = f.type === 'multi' ? v.split('|').map(x => x.trim()).filter(Boolean) : v;
    }
    const saved = await saveProduct(null, {
      sku, name: r.name ?? '', categoryId: category?.id ?? '', brandId: brand?.id ?? '',
      price: r.price ?? '', cost: r.cost ?? '', compareAt: r.compare_at ?? '',
      warrantyMonths: r.warranty_months || '12', min: r.min || '0', qty: serial ? '0' : stock || '0',
      unit: r.unit ?? '', loc: r.location ?? '', slug: r.slug ?? '', description: r.description ?? '',
      serialTracked: serial ? 'true' : 'false',
    }, specs);
    if (!saved.ok) { fail(saved.error ?? 'บันทึกไม่ได้'); continue; }
    let msg = 'เพิ่มแล้ว';
    if (yes(r.list_now)) {
      const listed = await setProductActive(sku, true);
      msg = listed.ok ? 'เพิ่มและเปิดขายแล้ว' : `เพิ่มแล้ว แต่ยังเปิดขายไม่ได้: ${listed.error}`;
    }
    if (serial) msg += ' · รับเข้าพร้อม Serial ที่หน้าคลังสินค้า';
    out.push({ line, sku, name: r.name ?? '', ok: true, msg });
  }
  return { ok: true, rows: out };
}
