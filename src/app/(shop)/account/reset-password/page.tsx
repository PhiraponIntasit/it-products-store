import Link from 'next/link';
import type { Metadata } from 'next';
import { findValidCustomerReset } from '@/server/customer-password-reset';
import { ResetForm } from '../password-forms';
import css from '../../storefront.module.css';

export const metadata: Metadata = { title: 'ตั้งรหัสผ่านใหม่ · COREPICK' };

export default async function CustomerResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = String((await searchParams).token ?? '');
  const r = await findValidCustomerReset(token);
  if (!r) return (
    <div className={`card ${css.authCard}`}>
      <h1>ลิงก์ใช้ไม่ได้</h1>
      <p style={{ margin: 0, fontSize: 14 }} role="alert">ลิงก์นี้หมดอายุหรือถูกใช้ไปแล้ว กรุณาขอลิงก์ใหม่</p>
      <Link href="/account/forgot-password" className="btn btn-primary btn-block">ขอลิงก์ใหม่</Link>
    </div>
  );
  return <ResetForm token={token} email={r.customer.email} />;
}
