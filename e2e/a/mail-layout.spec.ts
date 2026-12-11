import { expect, test } from '@playwright/test';
import { db } from '../helpers';
import { checkout, cleanupShop, customer, event, mails, order, product, webhook } from '../b/shop';
import { SHOP } from '../../src/lib/shop';

// Customer emails share one formal layout (src/server/mail-layout.ts): shop header, facts, items, totals,
// a button with an absolute link, and the company footer. The receipt reads as an abbreviated tax invoice.

test.afterAll(cleanupShop);

const byOrder = (to: string, subject: string) => mails().filter(m => m.to === to && m.subject.includes(subject)) as unknown as { text: string; html: string }[];

test('order confirmation and receipt: formal layout, receipt number, VAT split, company footer, absolute links', async ({ page }) => {
  const sku = await product(1605, 5);
  const c = await customer(page, { [sku]: 2 });           // ฿3,210 → free shipping, VAT 210 / net 3,000
  const id = await checkout(page, 'เชียงใหม่');

  await expect.poll(() => byOrder(c.email, `ยืนยันคำสั่งซื้อ ${id}`).length).toBe(1);
  const conf = byOrder(c.email, `ยืนยันคำสั่งซื้อ ${id}`)[0];
  for (const s of ['ยืนยันคำสั่งซื้อ', `เลขที่คำสั่งซื้อ: ${id}`, 'ยอดที่ต้องชำระ: ฿3,210.00', 'ค่าจัดส่ง: ฟรี', 'ที่อยู่จัดส่ง', SHOP.name, `เลขประจำตัวผู้เสียภาษี ${SHOP.taxId}`])
    expect(conf.text + conf.html).toContain(s);
  expect(conf.text).toMatch(new RegExp(`https?://\\S+/pay/${id}`));
  expect(conf.html).toMatch(new RegExp(`href="https?://[^"]+/pay/${id}"`));

  const o = await order(id);
  expect(await (await webhook(page, event(o.payments[0].providerRef!, '3210.00'))).json()).toMatchObject({ result: 'paid' });
  await expect.poll(() => byOrder(c.email, `ใบเสร็จคำสั่งซื้อ ${id}`).length).toBe(1);
  const rc = byOrder(c.email, `ใบเสร็จคำสั่งซื้อ ${id}`)[0];
  for (const s of ['ใบเสร็จรับเงิน / ใบกำกับภาษีอย่างย่อ', `เลขที่ใบเสร็จ: RC${id.slice(3)}`, `เลขที่คำสั่งซื้อ: ${id}`,
    'มูลค่าสินค้าก่อนภาษี: ฿3,000.00', 'ภาษีมูลค่าเพิ่ม 7%: ฿210.00', 'รวมชำระทั้งสิ้น: ฿3,210.00', `เลขประจำตัวผู้เสียภาษี ${SHOP.taxId}`, SHOP.addr])
    expect(rc.text).toContain(s);
  expect(rc.text).toMatch(/https?:\/\/\S+\/account\/orders/);
  // HTML version: the same content in the table layout
  expect(rc.html).toContain('<table');
  expect(rc.html).toContain('ภาษีมูลค่าเพิ่ม 7%');
  expect(rc.html).toContain('฿210.00');
  expect(rc.html).toContain(SHOP.name);
});

test('what a customer types (name, address) is escaped in the HTML email', async ({ page }) => {
  const sku = await product(500, 5);
  const c = await customer(page, { [sku]: 1 });
  await db.customer.update({ where: { id: c.id }, data: { name: 'ทดสอบ <img src=x onerror=alert(1)>' } });
  const id = await checkout(page, 'กรุงเทพมหานคร');
  await expect.poll(() => byOrder(c.email, `ยืนยันคำสั่งซื้อ ${id}`).length).toBe(1);
  const m = byOrder(c.email, `ยืนยันคำสั่งซื้อ ${id}`)[0];
  expect(m.html).not.toContain('<img src=x');
  expect(m.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  expect(m.text).toContain('เรียน คุณทดสอบ <img src=x onerror=alert(1)>'); // plain text stays as typed
});
