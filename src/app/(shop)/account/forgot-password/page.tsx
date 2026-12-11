import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getCustomer } from '@/server/customer-session';
import { ForgotForm } from '../password-forms';

export const metadata: Metadata = { title: 'ลืมรหัสผ่าน · COREPICK' };

export default async function CustomerForgotPage() {
  if (await getCustomer()) redirect('/account');
  return <ForgotForm />;
}
