'use server';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { after } from 'next/server';
import { db } from '../db';
import { appUrl, sendMail } from '../mail';
import { sha256 } from '../password-reset';
import { findValidCustomerReset } from '../customer-password-reset';
import { passwordProblem } from '@/lib/password';
import { SHOP } from '@/lib/shop';

// Storefront "ลืมรหัสผ่าน": a one-time link by email, like the staff one (actions/password-reset.ts) but on the
// customer tables, so a customer link can never set a staff password.
const TTL_MIN = 30;           // link lifetime
const MAX_PER_HOUR = 3;       // emails per account per hour (stops inbox flooding)
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Same reply whether or not the account exists, so the form can't be used to find out who shops here. */
const SENT = 'ถ้าอีเมลนี้มีบัญชีกับเรา เราได้ส่งลิงก์ตั้งรหัสผ่านใหม่ไปแล้ว ลิงก์ใช้ได้ภายใน 30 นาที (ถ้าไม่เห็นในกล่องจดหมาย ลองดูในจดหมายขยะ)';
const GONE = 'ลิงก์นี้หมดอายุหรือถูกใช้ไปแล้ว กรุณาขอลิงก์ใหม่';

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export async function requestCustomerReset(_prev: { msg: string; error: string }, fd: FormData) {
  const email = String(fd.get('email') ?? '').trim().toLowerCase().slice(0, 200);
  if (!EMAIL.test(email)) return { msg: '', error: 'กรุณากรอกอีเมลให้ถูกต้อง' };
  const base = appUrl();
  if (!base) { console.error('APP_URL is not configured — cannot build password reset links'); return { msg: '', error: 'ขออภัย ระบบส่งอีเมลยังไม่พร้อม กรุณาติดต่อร้าน' }; }

  const c = await db.customer.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
  if (!c || !c.active) return { msg: SENT, error: '' };
  const recent = await db.customerPasswordReset.count({ where: { customerId: c.id, createdAt: { gt: new Date(Date.now() - 36e5) } } });
  if (recent >= MAX_PER_HOUR) return { msg: SENT, error: '' };

  const token = randomBytes(32).toString('base64url');
  await db.$transaction([
    // only the newest link is valid
    db.customerPasswordReset.updateMany({ where: { customerId: c.id, usedAt: null }, data: { usedAt: new Date() } }),
    db.customerPasswordReset.create({ data: { id: sha256(token), customerId: c.id, expiresAt: new Date(Date.now() + TTL_MIN * 6e4) } }),
  ]);
  const link = `${base}/account/reset-password?token=${token}`, to = c.email, name = c.name;
  // Sent after the response, so a real account takes as long to answer as an unknown one.
  after(async () => {
    try {
      await sendMail(to, `ตั้งรหัสผ่านใหม่ · ${SHOP.brand}`,
        `สวัสดีคุณ ${name}\n\nมีคำขอตั้งรหัสผ่านใหม่สำหรับบัญชี ${to} ที่ ${SHOP.brand}\nเปิดลิงก์นี้ภายใน ${TTL_MIN} นาทีเพื่อตั้งรหัสผ่านใหม่ (ใช้ได้ครั้งเดียว):\n\n${link}\n\nถ้าคุณไม่ได้ขอ ไม่ต้องทำอะไร รหัสผ่านเดิมยังใช้ได้ตามปกติ`,
        `<p>สวัสดีคุณ ${esc(name)}</p><p>มีคำขอตั้งรหัสผ่านใหม่สำหรับบัญชี <b>${esc(to)}</b> ที่ ${esc(SHOP.brand)}</p>
         <p><a href="${link}">ตั้งรหัสผ่านใหม่</a> — ลิงก์ใช้ได้ภายใน ${TTL_MIN} นาที และใช้ได้ครั้งเดียว</p>
         <p style="color:#666">ถ้าคุณไม่ได้ขอ ไม่ต้องทำอะไร รหัสผ่านเดิมยังใช้ได้ตามปกติ</p>`);
    } catch (e) {
      console.error('customer password reset email failed', e);
    }
  });
  return { msg: SENT, error: '' };
}

export async function resetCustomerPassword(_prev: { done: boolean; error: string }, fd: FormData) {
  const token = String(fd.get('token') ?? ''), next = String(fd.get('next') ?? ''), confirm = String(fd.get('confirm') ?? '');
  const r = await findValidCustomerReset(token);
  if (!r) return { done: false, error: GONE };
  if (next !== confirm) return { done: false, error: 'รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน' };
  const weak = passwordProblem(next);
  if (weak) return { done: false, error: weak };
  const passwordHash = await bcrypt.hash(next, 10);
  const ok = await db.$transaction(async tx => {
    // conditional claim: a link can't be used twice even with concurrent submits
    const c = await tx.customerPasswordReset.updateMany({ where: { id: r.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (c.count !== 1) return false;
    await tx.customer.update({ where: { id: r.customerId }, data: { passwordHash } });
    await tx.customerSession.deleteMany({ where: { customerId: r.customerId } }); // sign out everywhere
    return true;
  });
  return ok ? { done: true, error: '' } : { done: false, error: GONE };
}
