import 'server-only';
import { db } from './db';
import { sha256 } from './password-reset';

/** A customer's reset link is valid when it exists, is unused and unexpired, and the account is still open.
 *  Server-only: it returns the customer row, so it must never be callable as a server action. */
export async function findValidCustomerReset(token: string) {
  if (!token || token.length > 100) return null;
  const r = await db.customerPasswordReset.findUnique({ where: { id: sha256(token) }, include: { customer: true } });
  return r && !r.usedAt && r.expiresAt > new Date() && r.customer.active ? r : null;
}
