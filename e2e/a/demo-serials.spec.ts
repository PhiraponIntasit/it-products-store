import { test, expect } from '@playwright/test';
import { db, loginAs, USERS } from '../helpers';
import { cleanupShop, paidOrder, product, stamp } from '../b/shop';

// Demo mode (SHOW_DEMO_ACCOUNTS=true, as in CI): receiving a serial-tracked product can fill made-up serials
// (<SKU>-SN + 6 random digits) that no unit in the shop already has. Receiving still checks them itself.
const SKU = 'CPU-R5-7600', NOTE = `E2E demo serials ${Date.now()}`;
let got: string[] = [];

test.afterAll(async () => {
  await cleanupShop();
  if (!got.length) return;
  await db.serialNumber.deleteMany({ where: { serial: { in: got } } });
  await db.stockMove.deleteMany({ where: { sku: SKU, ref: NOTE } });
  await db.inventoryItem.update({ where: { sku: SKU }, data: { qty: { decrement: got.length } } });
});

test('receiving a serial-tracked product: one click fills unique sample serials, and they go into stock', async ({ page }) => {
  const before = await db.inventoryItem.findUniqueOrThrow({ where: { sku: SKU } });
  await loginAs(page, USERS.storekeeper);
  await page.goto('/inventory');
  await page.locator('tr', { hasText: 'AMD Ryzen 5 7600' }).getByRole('button', { name: '+ เพิ่ม' }).click();
  const dlg = page.getByRole('dialog');
  await dlg.locator('#r-qty').fill('3');
  await dlg.locator('#r-note').fill(NOTE);
  await dlg.locator('#r-serials').fill(`${SKU}-SN0001`); // typed by hand first: the fill keeps it and adds the rest
  await dlg.getByRole('button', { name: /เติม Serial ตัวอย่าง/ }).click();
  await expect(dlg.getByText('(3/3)')).toBeVisible();
  const lines = (await dlg.locator('#r-serials').inputValue()).split('\n');
  expect(lines[0]).toBe(`${SKU}-SN0001`);
  for (const s of lines.slice(1)) expect(s).toMatch(new RegExp(`^${SKU}-SN\\d{6}$`));
  expect(new Set(lines).size).toBe(3);
  expect(await db.serialNumber.count({ where: { serial: { in: lines.slice(1) } } })).toBe(0);
  await expect(dlg.getByRole('button', { name: /เติม Serial ตัวอย่าง/ })).toHaveCount(0); // all filled

  // SN0001 is already on the shelf (seed), so receiving refuses it; swap it for another sample and save
  await dlg.getByRole('button', { name: 'บันทึกรับเข้า' }).click();
  await expect(dlg.locator('.err')).toContainText('SN0001');
  await dlg.locator('#r-serials').fill(lines.slice(1).join('\n'));
  const fill = dlg.getByRole('button', { name: /เติม Serial ตัวอย่าง/ });
  await expect(fill).toHaveText('เติม Serial ตัวอย่าง (1)');
  await fill.click();
  await expect(dlg.getByText('(3/3)')).toBeVisible();
  got = (await dlg.locator('#r-serials').inputValue()).split('\n');
  await dlg.getByRole('button', { name: 'บันทึกรับเข้า' }).click();
  await expect(dlg).toBeHidden();
  expect(await db.serialNumber.count({ where: { serial: { in: got }, sku: SKU, status: 'in_stock' } })).toBe(3);
  expect((await db.inventoryItem.findUniqueOrThrow({ where: { sku: SKU } })).qty).toBe(before.qty + 3);
});

test('packing an order: one click fills serials that are on the shelf, and shipping accepts them', async ({ browser, page }) => {
  const s = stamp().toUpperCase(), serials = [`E2E-${s}-1`, `E2E-${s}-2`, `E2E-${s}-3`];
  const sku = await product(3000, 3, serials);
  const { id } = await paidOrder(page, { [sku]: 2 });
  const sk = await (await browser.newContext()).newPage();
  await loginAs(sk, USERS.storekeeper);
  await sk.goto(`/orders/${id}`);
  await sk.getByRole('button', { name: 'เริ่มแพ็ก' }).click();
  const ship = sk.getByRole('region', { name: 'จัดส่ง' });
  await ship.locator(`#sn-${sku}`).fill(serials[2]); // one scanned by hand: the fill keeps it and adds one more
  await ship.getByRole('button', { name: /เติม Serial ตัวอย่าง/ }).click();
  await expect(ship.getByText('(2/2)')).toBeVisible();
  const picked = (await ship.locator(`#sn-${sku}`).inputValue()).split('\n');
  expect(picked).toEqual([serials[2], serials[0]]); // oldest on the shelf first, never the one already typed
  await ship.locator('#sh-carrier').selectOption('Kerry Express');
  await ship.locator('#sh-track').fill('KEX000111');
  await ship.getByRole('button', { name: 'ยืนยันจัดส่ง' }).click();
  await expect(sk.getByTestId('order-status')).toHaveText('จัดส่งแล้ว');
  expect(await db.serialNumber.count({ where: { serial: { in: picked }, status: 'sold' } })).toBe(2);
});
