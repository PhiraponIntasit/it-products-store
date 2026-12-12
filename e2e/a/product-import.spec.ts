import { test, expect } from '@playwright/test';
import { db, loginAs, USERS } from '../helpers';

// Back office → สินค้า → นำเข้า CSV: good rows go in (same checks as the new-product form), bad rows are reported and skipped.
const id = Date.now().toString(36).toUpperCase();
const CPU = `E2E-IMP-CPU-${id}`, MOUSE = `E2E-IMP-MOU-${id}`;
const header = 'sku,name,category,brand,price,cost,warranty_months,serial_tracked,stock,list_now,slug,description,spec_socket,spec_cores,spec_threads,spec_tdpw,spec_igpu,spec_connection';
const csv = [
  header,
  `${CPU},ซีพียูทดสอบนำเข้า ${id},cpu,amd,8990,7900,36,yes,0,yes,e2e-imp-cpu-${id.toLowerCase()},,AM5,6,12,65,มี,`,
  `${MOUSE},เมาส์ทดสอบนำเข้า ${id},peripheral,Logitech,"1,290",900,24,no,5,yes,e2e-imp-mou-${id.toLowerCase()},"เมาส์ไร้สาย, เงียบ\nแบต 70 วัน",,,,,,Wireless`,
  `E2E-IMP-BAD-${id},ยี่ห้อไม่มีจริง,cpu,nosuchbrand,1000,800,12,no,0,no,,,,,,,,`,
  `CPU-R5-7600,SKU ซ้ำ,cpu,amd,1000,800,12,no,0,no,,,,,,,,`,
  `E2E-IMP-SER-${id},Serial ใส่สต็อก,vga,msi,1000,800,12,yes,3,no,,,,,,,,`,
].join('\r\n');

test.afterAll(async () => {
  const skus = [CPU, MOUSE];
  await db.stockMove.deleteMany({ where: { sku: { in: skus } } });
  await db.inventoryItem.deleteMany({ where: { sku: { in: skus } } });
});

test('import products from CSV: good rows go in and list on the shop, bad rows say why', async ({ page }) => {
  await loginAs(page, USERS.storekeeper);
  await page.goto('/products');
  await page.getByRole('link', { name: 'นำเข้า CSV' }).click();
  await expect(page).toHaveURL(/\/products\/import$/);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /ดาวน์โหลดไฟล์ตัวอย่าง/ }).click();
  expect((await download).suggestedFilename()).toBe('corepick-products-template.csv');

  await page.getByLabel('ไฟล์ CSV').setInputFiles({ name: 'products.csv', mimeType: 'text/csv', buffer: Buffer.from('﻿' + csv, 'utf8') });
  await expect(page.getByText('products.csv:')).toContainText('5 รายการ');
  await page.getByRole('button', { name: 'นำเข้า 5 รายการ' }).click();

  const result = page.getByRole('region', { name: 'ผลการนำเข้า' });
  await expect(result.getByRole('status')).toHaveText('ผลการนำเข้า: สำเร็จ 2 · ไม่สำเร็จ 3');
  await expect(result.getByRole('row', { name: new RegExp(CPU) })).toContainText('เพิ่มและเปิดขายแล้ว');
  await expect(result.getByRole('row', { name: new RegExp(MOUSE) })).toContainText('เพิ่มและเปิดขายแล้ว');
  await expect(result.getByRole('row', { name: /nosuchbrand|ยี่ห้อไม่มีจริง/ })).toContainText('ไม่พบยี่ห้อ "nosuchbrand"');
  await expect(result.getByRole('row', { name: /SKU ซ้ำ/ })).toContainText('SKU นี้มีอยู่แล้ว');
  await expect(result.getByRole('row', { name: /Serial ใส่สต็อก/ })).toContainText('ใส่สต็อกตั้งต้นไม่ได้');

  const mouse = await db.inventoryItem.findUniqueOrThrow({ where: { sku: MOUSE } });
  expect(Number(mouse.price)).toBe(1290);
  expect(mouse.qty).toBe(5);
  expect(mouse.description).toBe('เมาส์ไร้สาย, เงียบ\nแบต 70 วัน');
  expect(mouse.specs).toEqual({ connection: 'Wireless' });
  const cpu = await db.inventoryItem.findUniqueOrThrow({ where: { sku: CPU } });
  expect(cpu).toMatchObject({ active: true, serialTracked: true, qty: 0, warrantyMonths: 36 });
  expect(cpu.specs).toEqual({ socket: 'AM5', cores: 6, threads: 12, tdpW: 65, igpu: 'มี' });
  expect(await db.inventoryItem.count({ where: { sku: `E2E-IMP-BAD-${id}` } })).toBe(0);
  expect(await db.auditLog.count({ where: { target: MOUSE, action: 'เพิ่มสินค้าใหม่' } })).toBe(1);

  await page.goto(`/p/e2e-imp-mou-${id.toLowerCase()}`);
  await expect(page.getByRole('heading', { name: `เมาส์ทดสอบนำเข้า ${id}` })).toBeVisible();

  // uploading the same file again changes nothing: every SKU now exists
  await page.goto('/products/import');
  await page.getByLabel('ไฟล์ CSV').setInputFiles({ name: 'products.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
  await page.getByRole('button', { name: 'นำเข้า 5 รายการ' }).click();
  await expect(page.getByRole('region', { name: 'ผลการนำเข้า' }).getByRole('status')).toHaveText('ผลการนำเข้า: สำเร็จ 0 · ไม่สำเร็จ 5');
});

test('a file without the required columns is refused before anything is sent; only product managers can import', async ({ page }) => {
  await loginAs(page, USERS.storekeeper);
  await page.goto('/products/import');
  await page.getByLabel('ไฟล์ CSV').setInputFiles({ name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('name,price\nA,1', 'utf8') });
  await expect(page.getByText('ไฟล์ไม่มีคอลัมน์ sku, cost')).toBeVisible();
  await expect(page.getByRole('button', { name: /^นำเข้า/ })).toHaveCount(0);

  await loginAs(page, USERS.itsupport);
  await page.goto('/products/import');
  await expect(page).not.toHaveURL(/\/products\/import/);
});
