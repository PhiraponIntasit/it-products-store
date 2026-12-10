import { test, expect, type Page } from '@playwright/test';
import { loginAs, USERS } from '../helpers';

// The storefront and the back office each keep their own light/dark choice (shop_theme / erp_theme cookies).
const theme = (page: Page) => page.locator('html').getAttribute('data-theme');
const cookie = async (page: Page, name: string) => (await page.context().cookies()).find(c => c.name === name)?.value;

test('the shop has its own light/dark switch that stays after a reload and leaves the back office alone', async ({ page }) => {
  await page.context().clearCookies();
  await page.goto('/');
  expect(await theme(page)).toBe('light');
  await page.getByRole('banner').getByRole('button', { name: 'เปลี่ยนเป็นโหมดมืด' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await cookie(page, 'shop_theme')).toBe('dark');
  expect(await cookie(page, 'erp_theme')).toBeUndefined();

  await page.goto('/shop?cat=cpu');
  expect(await theme(page)).toBe('dark');
  await expect(page.getByRole('button', { name: 'เปลี่ยนเป็นโหมดสว่าง' })).toBeVisible();

  await page.goto('/login'); // staff sign-in follows the back office's choice, still the default
  expect(await theme(page)).toBe('light');

  await page.goto('/');
  await page.getByRole('button', { name: 'เปลี่ยนเป็นโหมดสว่าง' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await cookie(page, 'shop_theme')).toBe('light');
});

test('staff in dark back office see the shop in its own theme, and each side switches back on client navigation', async ({ page, baseURL }) => {
  await loginAs(page, USERS.admin);
  await page.context().addCookies([{ name: 'erp_theme', value: 'dark', url: baseURL! }, { name: 'shop_theme', value: 'light', url: baseURL! }]);
  await page.goto('/dashboard');
  expect(await theme(page)).toBe('dark');

  await page.goto('/');
  expect(await theme(page)).toBe('light');

  // the staff bar link is a client-side navigation into the back office
  await page.getByRole('region', { name: 'แถบพนักงาน' }).getByRole('link', { name: /กลับไปหลังร้าน/ }).click();
  await page.waitForURL(u => u.pathname !== '/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  // switching the back office to light does not touch the shop's choice
  await page.getByRole('button', { name: 'เปลี่ยนเป็นโหมดสว่าง' }).click();
  expect(await cookie(page, 'erp_theme')).toBe('light');
  expect(await cookie(page, 'shop_theme')).toBe('light');
});
