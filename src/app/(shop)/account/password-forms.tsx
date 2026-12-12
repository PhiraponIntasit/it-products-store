'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { requestCustomerReset, resetCustomerPassword } from '@/server/actions/customer-password-reset';
import { MIN_PASSWORD } from '@/lib/password';
import css from '../storefront.module.css';

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestCustomerReset, { msg: '', error: '' });
  return (
    <form action={action} className={`card ${css.authCard}`} noValidate>
      <h1>ลืมรหัสผ่าน</h1>
      {state.msg ? <div role="status" style={{ fontSize: 14 }}>{state.msg}</div> : (<>
        <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-2)' }}>กรอกอีเมลที่ใช้สมัครสมาชิก เราจะส่งลิงก์ตั้งรหัสผ่านใหม่ไปให้</p>
        <div className="field"><label htmlFor="cf-email">อีเมล</label>
          <input id="cf-email" name="email" type="email" className="input" autoComplete="email" inputMode="email" required autoFocus /></div>
        {state.error && <div className="err" role="alert">{state.error}</div>}
        <button className="btn btn-primary btn-block" disabled={pending}>{pending ? 'กำลังส่ง…' : 'ส่งลิงก์ตั้งรหัสผ่านใหม่'}</button>
      </>)}
      <p className={css.authAlt}><Link href="/account/login">← กลับไปหน้าเข้าสู่ระบบ</Link></p>
    </form>
  );
}

export function ResetForm({ token, email }: { token: string; email: string }) {
  const [state, action, pending] = useActionState(resetCustomerPassword, { done: false, error: '' });
  return (
    <form action={action} className={`card ${css.authCard}`} noValidate>
      <h1>ตั้งรหัสผ่านใหม่</h1>
      {state.done ? (<>
        <div role="status" style={{ fontSize: 14 }}>ตั้งรหัสผ่านใหม่แล้ว และออกจากระบบในทุกอุปกรณ์ให้แล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่</div>
        <Link href="/account/login" className="btn btn-primary btn-block">ไปหน้าเข้าสู่ระบบ</Link>
      </>) : (<>
        <input type="hidden" name="token" value={token} />
        {/* lets password managers attach the new password to the right account */}
        <input type="email" name="email" value={email} autoComplete="username" readOnly hidden />
        <div style={{ fontSize: 14 }}>บัญชี: <strong style={{ fontWeight: 500 }}>{email}</strong></div>
        <div className="field"><label htmlFor="cr-new">รหัสผ่านใหม่ (อย่างน้อย {MIN_PASSWORD} ตัว)</label>
          <input id="cr-new" name="next" type="password" className="input" autoComplete="new-password" required autoFocus /></div>
        <div className="field"><label htmlFor="cr-cf">ยืนยันรหัสผ่านใหม่</label>
          <input id="cr-cf" name="confirm" type="password" className="input" autoComplete="new-password" required /></div>
        {state.error && <div className="err" role="alert">{state.error}</div>}
        <button className="btn btn-primary btn-block" disabled={pending}>{pending ? 'กำลังบันทึก…' : 'บันทึกรหัสผ่านใหม่'}</button>
      </>)}
    </form>
  );
}
