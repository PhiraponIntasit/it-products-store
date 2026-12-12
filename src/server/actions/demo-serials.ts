'use server';
import { randomInt } from 'node:crypto';
import { db } from '../db';
import { requireAction } from '../auth';
import { config } from '@/lib/domain';

type Want = { sku: string; n: number; exclude?: string[] };

/** Demo only: made-up serials for goods being received, `<SKU>-SN<6 random digits>`, none already in the shop
 *  (any status) nor in `exclude` (what the form already holds). Receiving still checks every serial itself. */
export async function demoSerials(want: Want[]): Promise<{ ok: true; serials: Record<string, string[]> } | { ok: false; error: string }> {
  try { await requireAction('inventory', 'purchase'); } catch (e) { return { ok: false, error: (e as Error).message }; }
  if (!config.showDemo()) return { ok: false, error: 'ใช้ได้เฉพาะโหมดเดโม' };
  if (!Array.isArray(want) || want.length > 100) return { ok: false, error: 'รายการไม่ถูกต้อง' };
  const items = await db.inventoryItem.findMany({ where: { sku: { in: want.map(w => String(w.sku)) }, serialTracked: true }, select: { sku: true } });
  const ok = new Set(items.map(i => i.sku)), out: Record<string, string[]> = {};
  for (const w of want) {
    const n = Math.min(200, Math.max(0, Math.floor(Number(w.n) || 0)));
    if (!ok.has(w.sku) || !n) continue;
    const taken = new Set((w.exclude ?? []).map(s => String(s).trim().toUpperCase()));
    const got: string[] = [];
    for (let round = 0; got.length < n && round < 10; round++) {
      const batch = new Set<string>();
      while (batch.size < (n - got.length) * 2) {
        const s = `${w.sku}-SN${String(randomInt(0, 1_000_000)).padStart(6, '0')}`;
        if (!taken.has(s)) batch.add(s);
      }
      const used = new Set((await db.serialNumber.findMany({ where: { serial: { in: [...batch] } }, select: { serial: true } })).map(x => x.serial));
      for (const s of batch) if (!used.has(s) && got.length < n) { got.push(s); taken.add(s); }
    }
    out[w.sku] = got;
  }
  return { ok: true, serials: out };
}

/** Demo only: serials of `sku` that are on the shelf now (status in_stock), oldest first, for packing an order.
 *  Skips what the form already holds. Shipping still checks every serial itself. */
export async function demoPickSerials(sku: string, n: number, exclude: string[] = []): Promise<{ ok: true; serials: string[] } | { ok: false; error: string }> {
  try { await requireAction('orders'); } catch (e) { return { ok: false, error: (e as Error).message }; }
  if (!config.showDemo()) return { ok: false, error: 'ใช้ได้เฉพาะโหมดเดโม' };
  const take = Math.min(200, Math.max(0, Math.floor(Number(n) || 0)));
  if (!take || typeof sku !== 'string') return { ok: true, serials: [] };
  const skip = (Array.isArray(exclude) ? exclude : []).map(s => String(s).trim().toUpperCase()).slice(0, 200);
  const rows = await db.serialNumber.findMany({
    where: { sku, status: 'in_stock', ...(skip.length ? { serial: { notIn: skip } } : {}) },
    orderBy: [{ createdAt: 'asc' }, { serial: 'asc' }], take, select: { serial: true },
  });
  if (!rows.length) return { ok: false, error: 'ไม่มี Serial ของสินค้านี้เหลือในสต็อก' };
  return { ok: true, serials: rows.map(r => r.serial) };
}
