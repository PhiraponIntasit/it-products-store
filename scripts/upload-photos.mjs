// Sends photos saved on this machine (UPLOAD_DIR, default ./storage/uploads) to the Vercel Blob store under the same names,
// so rows that already point at them (a seed or uploads run without Blob set) show on the live site. Files already in the store are skipped.
//   Put the store's token in .env.blob.local (one line: BLOB_READ_WRITE_TOKEN="…", ignored by git), then: npm run upload:photos
//   Another folder: npm run upload:photos -- D:\photos
import { list, put } from '@vercel/blob';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

try { process.loadEnvFile('.env.blob.local'); } catch { /* or set the variable yourself */ }
const dir = path.resolve(process.argv[2] || process.env.UPLOAD_DIR || './storage/uploads');
if (!process.env.BLOB_READ_WRITE_TOKEN && !(process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN)) {
  console.error('Put BLOB_READ_WRITE_TOKEN in .env.blob.local (Vercel → Storage → the Blob store → .env.local tab)'); process.exit(1);
}
const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };

const have = new Set();
let cursor;
do {
  const page = await list({ prefix: 'tickets/', cursor, limit: 1000 });
  for (const b of page.blobs) have.add(path.basename(b.pathname));
  cursor = page.hasMore ? page.cursor : undefined;
} while (cursor);

let total = 0, sent = 0;
for (const f of await readdir(dir)) {
  const ext = f.split('.').pop();
  if (!/^[a-f0-9]{32}\.(jpg|png|webp|gif)$/.test(f)) continue; // the names the app gives uploads (src/server/uploads.ts)
  total++;
  if (have.has(f)) continue;
  await put(`tickets/${f}`, await readFile(path.join(dir, f)), { access: 'private', contentType: TYPES[ext], addRandomSuffix: false });
  sent++;
  if (sent % 20 === 0) console.log(`${sent} sent…`);
}
console.log(`${total} photos in ${dir}: ${sent} sent, ${total - sent} already in the store`);
