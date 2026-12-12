import { test, expect } from '@playwright/test';
import { loginAs, USERS } from '../helpers';

// prisma/seed-demo.ts sells one CPU to buyer4 just over 36 months ago, so its warranty has run out.
test('the seeded out-of-warranty unit is refused a swap on the warranty page', async ({ page }) => {
  await loginAs(page, USERS.storekeeper);
  await page.goto('/warranty?q=CPU-R5-5600-SN9001');
  const card = page.getByRole('region', { name: 'Serial CPU-R5-5600-SN9001' });
  await expect(card.getByTestId('serial-status')).toHaveText('ขายแล้ว');
  await expect(card.getByTestId('warranty')).toContainText('หมดประกัน');
  await expect(card).toContainText('กมลชนก บุญมา');
  await expect(card.getByRole('button', { name: 'ยืนยันเปลี่ยนเครื่อง' })).toHaveCount(0);
});
