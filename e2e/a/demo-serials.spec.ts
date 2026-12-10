import { test, expect } from '@playwright/test';
import { db, loginAs, USERS } from '../helpers';

// Demo mode (SHOW_DEMO_ACCOUNTS=true, as in CI): receiving a serial-tracked product can fill made-up serials
// (<SKU>-SN + 6 random digits) that no unit in the shop already has. Receiving still checks them itself.
const SKU = 'CPU-R5-7600', NOTE = `E2E demo serials ${Date.now()}`;
let got: string[] = [];

test.afterAll(async () => {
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
