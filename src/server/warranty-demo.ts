import 'server-only';
import QRCode from 'qrcode';
import { db } from './db';
import { config, fmtDT } from '@/lib/domain';

export type DemoSerial = { serial: string; name: string; customer: string; state: 'in' | 'out' | 'claim'; untilText: string; qr: string };

/** Sold units to try on the warranty page in a demo (SHOW_DEMO_ACCOUNTS=true), with a QR label for each so the
 *  phone scanner can be shown on a printed sheet. Nothing is returned on a live shop. */
export async function demoSerials(): Promise<DemoSerial[]> {
  if (!config.showDemo()) return [];
  const units = await db.serialNumber.findMany({
    where: { status: 'sold', orderLineId: { not: null } }, orderBy: { serial: 'asc' }, take: 12,
    include: { item: { select: { name: true, warrantyMonths: true } }, orderLine: { include: { order: { select: { shippedAt: true, paidAt: true, customer: { select: { name: true } } } } } } },
  });
  const open = new Set((await db.claim.findMany({ where: { serial: { in: units.map(u => u.serial) }, status: { in: ['submitted', 'received'] } }, select: { serial: true } })).map(c => c.serial));
  return Promise.all(units.map(async u => {
    const o = u.orderLine!.order, start = o.shippedAt ?? o.paidAt;
    const until = start ? new Date(start) : null;
    until?.setMonth(until.getMonth() + u.item.warrantyMonths);
    const state = open.has(u.serial) ? 'claim' : until && until > new Date() ? 'in' : 'out';
    return {
      serial: u.serial, name: u.item.name, customer: o.customer.name, state, untilText: until ? fmtDT(until) : '',
      qr: await QRCode.toString(u.serial, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }),
    } satisfies DemoSerial;
  }));
}
