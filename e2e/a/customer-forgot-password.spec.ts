import { test, expect, type Browser } from '@playwright/test';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';
import path from 'node:path';
import { db } from '../helpers';
import { mails } from '../b/shop';

// Storefront "ลืมรหัสผ่าน": the same reply for any email, a one-time link by email (CI writes mail to the outbox),
// a new password that signs the customer out everywhere, and links that can't be reused or borrowed from staff.
const P = 'e2e-cfp', OLD = 'oldpass123', NEW = 'newpass456';
let email = '', customerId = '';
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => {
  email = `${P}${Date.now()}@e2e.example`;
  customerId = (await db.customer.create({ data: { email, name: 'ทดสอบ ลืมรหัส', passwordHash: await bcrypt.hash(OLD, 4) } })).id;
});
test.afterAll(async () => {
  await db.customer.deleteMany({ where: { email: { startsWith: P } } }); // reset rows cascade
  for (const m of mails().filter(x => x.to.startsWith(P))) rmSync(path.resolve(process.env.MAIL_OUTBOX_DIR || './storage/outbox', m.file), { force: true });
});

async function request(browser: Browser, address: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/account/login');
  await page.getByRole('link', { name: 'ลืมรหัสผ่าน?' }).click();
  await expect(page).toHaveURL(/\/account\/forgot-password$/);
  await page.fill('#cf-email', address);
  await page.getByRole('button', { name: 'ส่งลิงก์ตั้งรหัสผ่านใหม่' }).click();
  await expect(page.locator('form [role=status]')).toContainText('ถ้าอีเมลนี้มีบัญชีกับเรา');
  await page.context().close();
}
const linksTo = (to: string) => mails().filter(m => m.to === to && /ตั้งรหัสผ่านใหม่/.test(m.subject));

async function signIn(browser: Browser, password: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/account/login');
  await page.fill('#cl-email', email);
  await page.fill('#cl-password', password);
  await page.press('#cl-password', 'Enter');
  return page;
}

test('same reply for any email; a real account gets one link by email; reset signs out everywhere and the link works once', async ({ browser }) => {
  const nobody = `${P}-nobody-${Date.now()}@e2e.example`;
  await request(browser, nobody);
  const away = await signIn(browser, OLD); // signed in on another device
  await expect(away).toHaveURL(/\/$/);

  await request(browser, email.toUpperCase()); // any letter case
  await expect.poll(() => linksTo(email).length).toBe(1);
  expect(linksTo(nobody)).toHaveLength(0);
  const mail = linksTo(email)[0];
  expect(mail.subject).toBe('ตั้งรหัสผ่านใหม่ · COREPICK');
  const link = mail.text.match(/https?:\/\/\S+\/account\/reset-password\?token=[\w-]+/)?.[0];
  expect(link).toBeTruthy();

  const page = await (await browser.newContext()).newPage();
  await page.goto(new URL(link!).pathname + new URL(link!).search);
  await expect(page.getByText(`บัญชี: ${email}`)).toBeVisible();
  await page.fill('#cr-new', NEW); await page.fill('#cr-cf', 'different1');
  await page.getByRole('button', { name: 'บันทึกรหัสผ่านใหม่' }).click();
  await expect(page.locator('.err')).toHaveText('รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน');
  await page.fill('#cr-new', 'short'); await page.fill('#cr-cf', 'short');
  await page.getByRole('button', { name: 'บันทึกรหัสผ่านใหม่' }).click();
  await expect(page.locator('.err')).toContainText('อย่างน้อย 8');
  await page.fill('#cr-new', NEW); await page.fill('#cr-cf', NEW);
  await page.getByRole('button', { name: 'บันทึกรหัสผ่านใหม่' }).click();
  await expect(page.locator('form [role=status]')).toContainText('ตั้งรหัสผ่านใหม่แล้ว');

  expect(await db.customerSession.count({ where: { customerId } })).toBe(0); // the other device is signed out
  await away.goto('/account');
  await expect(away).toHaveURL(/\/account\/login/);

  await page.goto(new URL(link!).pathname + new URL(link!).search); // used once
  await expect(page.getByRole('heading', { name: 'ลิงก์ใช้ไม่ได้' })).toBeVisible();

  const old = await signIn(browser, OLD);
  await expect(old.locator('.err')).toBeVisible();
  const fresh = await signIn(browser, NEW);
  await expect(fresh).toHaveURL(/\/$/);
  for (const p of [away, page, old, fresh]) await p.context().close();
});

test('at most 3 links per hour; bogus, expired and staff links are refused', async ({ browser, page }) => {
  await db.customerPasswordReset.deleteMany({ where: { customerId } });
  const before = linksTo(email).length;
  for (let i = 0; i < 4; i++) await request(browser, email);
  await expect.poll(() => linksTo(email).length - before).toBe(3);
  await page.waitForTimeout(500);
  expect(linksTo(email).length - before).toBe(3);

  await page.goto('/account/reset-password?token=nope');
  await expect(page.getByRole('heading', { name: 'ลิงก์ใช้ไม่ได้' })).toBeVisible();
  const expired = randomBytes(32).toString('base64url');
  await db.customerPasswordReset.create({ data: { id: sha(expired), customerId, expiresAt: new Date(Date.now() - 1000) } });
  await page.goto(`/account/reset-password?token=${expired}`);
  await expect(page.getByRole('heading', { name: 'ลิงก์ใช้ไม่ได้' })).toBeVisible();

  const staff = await db.user.findUniqueOrThrow({ where: { username: 'wiphada' } });
  const staffToken = randomBytes(32).toString('base64url');
  await db.passwordReset.create({ data: { id: sha(staffToken), userId: staff.id, expiresAt: new Date(Date.now() + 6e5) } });
  try {
    await page.goto(`/account/reset-password?token=${staffToken}`);
    await expect(page.getByRole('heading', { name: 'ลิงก์ใช้ไม่ได้' })).toBeVisible();
  } finally {
    await db.passwordReset.deleteMany({ where: { id: sha(staffToken) } });
  }
});
