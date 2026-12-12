import { test, expect } from '@playwright/test';
import { loginAs, USERS } from '../helpers';

// Demo mode (SHOW_DEMO_ACCOUNTS=true, as in CI): the warranty page lists sold sample serials and prints QR labels for the phone scanner.
test('demo serials: chips open the lookup, and the label sheet has one QR per serial', async ({ page }) => {
  await loginAs(page, USERS.storekeeper);
  await page.goto('/warranty');
  const demo = page.getByRole('region', { name: 'Serial ตัวอย่างสำหรับเดโม' });
  const chips = demo.getByRole('link');
  await expect(chips.first()).toBeVisible();
  const n = await chips.count();
  expect(n).toBeGreaterThanOrEqual(5);

  await demo.getByRole('link', { name: /CPU-R5-7600-SN9001/ }).click();
  await expect(page).toHaveURL(/q=CPU-R5-7600-SN9001/);
  await expect(page.getByRole('region', { name: 'Serial CPU-R5-7600-SN9001' })).toContainText('มานี ใจดี');

  await page.getByRole('button', { name: 'ป้าย QR สำหรับสแกน' }).click();
  // on screen: one big QR at a time, so a phone camera reads only that one
  const viewer = page.getByRole('figure', { name: /^ป้าย QR / });
  await expect(viewer).toHaveCount(1);
  await expect(viewer.locator('svg')).toHaveCount(1);
  await expect(viewer).toContainText(`1 / ${n}`);
  const first = await viewer.getAttribute('aria-label');
  await page.getByRole('button', { name: 'ป้ายถัดไป' }).click();
  await expect(viewer).toContainText(`2 / ${n}`);
  expect(await viewer.getAttribute('aria-label')).not.toBe(first);
  await page.keyboard.press('ArrowLeft');
  await expect(viewer).toHaveAttribute('aria-label', first!);
  await page.getByRole('button', { name: 'ป้ายก่อนหน้า' }).click(); // wraps round to the last label
  await expect(viewer).toContainText(`${n} / ${n}`);
  // printing gives the whole sheet, which stays hidden on screen
  const sheet = page.locator('.print-sheet[aria-label="ป้าย Serial"]');
  await expect(sheet).toBeHidden();
  await expect(sheet.locator('figure')).toHaveCount(n);
  await expect(sheet.locator('figure svg')).toHaveCount(n);
  await expect(sheet).toContainText('CPU-R5-7600-SN9001');
  await page.getByRole('button', { name: 'ปิด' }).click();
  await expect(sheet).toHaveCount(0);
});
