import 'server-only';
import { SHOP } from '@/lib/shop';
import { appUrl } from './mail';

// One layout for every email to customers: shop header, title, greeting, facts, items, totals, boxes, a main button
// and the company footer. Built as tables with inline styles, which is what email programs render reliably.
// Each message comes out as HTML and a plain-text copy with the same content.

export type Mail = {
  title: string;
  greeting: string;
  intro?: string[];
  /** Key facts, e.g. ["เลขที่คำสั่งซื้อ", "ORD-…"] */
  facts?: [string, string][];
  items?: { name: string; qty: number; amount: string; note?: string }[];
  /** [label, value, emphasise] */
  totals?: [string, string, boolean?][];
  /** A quoted message (e.g. a staff reply in the chat) */
  quote?: { by: string; text: string };
  boxes?: { title: string; lines: string[] }[];
  /** Path on the shop (made absolute with APP_URL) or a full URL */
  button?: { text: string; href: string };
  outro?: string[];
};

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const abs = (href: string) => (/^https?:\/\//.test(href) ? href : `${appUrl() ?? ''}${href}`);
const FONT = "font-family:'Noto Sans Thai','IBM Plex Sans Thai',Tahoma,Arial,sans-serif";
const MUTED = '#475569', LINE = '#e2e8f0', INK = '#0f172a', BLUE = '#1d4ed8';
const FOOT_NOTE = 'อีเมลนี้ส่งจากระบบอัตโนมัติ กรุณาอย่าตอบกลับ หากมีข้อสงสัย ติดต่อร้านผ่าน "แชทกับเรา" บนเว็บไซต์ หรือโทร';

export function renderMail(m: Mail): { text: string; html: string } {
  // ── plain text ──
  const t: string[] = [m.title.toUpperCase(), '', m.greeting, ''];
  if (m.intro?.length) t.push(...m.intro, '');
  if (m.facts?.length) t.push(...m.facts.map(([k, v]) => `${k}: ${v}`), '');
  if (m.items?.length) t.push('รายการสินค้า', ...m.items.map(i => `- ${i.name} × ${i.qty}  ${i.amount}${i.note ? `\n  ${i.note}` : ''}`), '');
  if (m.totals?.length) t.push(...m.totals.map(([k, v]) => `${k}: ${v}`), '');
  if (m.quote) t.push(`${m.quote.by}:`, m.quote.text, '');
  for (const b of m.boxes ?? []) t.push(b.title, ...b.lines, '');
  if (m.button) t.push(`${m.button.text}: ${abs(m.button.href)}`, '');
  if (m.outro?.length) t.push(...m.outro, '');
  t.push('—', `${SHOP.brand} · ${SHOP.name}`, SHOP.addr, `เลขประจำตัวผู้เสียภาษี ${SHOP.taxId} · โทร ${SHOP.phone}`, '', `${FOOT_NOTE} ${SHOP.phone}`);

  // ── HTML ──
  const p = (s: string) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.65;color:${INK}">${esc(s)}</p>`;
  const facts = m.facts?.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 18px;border:1px solid ${LINE};border-radius:8px;border-collapse:separate">
    ${m.facts.map(([k, v], i) => `<tr><td style="padding:9px 14px;font-size:14px;color:${MUTED};${i ? `border-top:1px solid ${LINE};` : ''}width:42%">${esc(k)}</td><td style="padding:9px 14px;font-size:14px;color:${INK};font-weight:600;${i ? `border-top:1px solid ${LINE};` : ''}">${esc(v)}</td></tr>`).join('')}</table>` : '';
  const items = m.items?.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 4px;border-collapse:collapse">
    <tr><td style="padding:8px 0;font-size:13px;color:${MUTED};border-bottom:2px solid ${INK}">รายการ</td><td align="center" style="padding:8px 0;font-size:13px;color:${MUTED};border-bottom:2px solid ${INK};width:52px">จำนวน</td><td align="right" style="padding:8px 0;font-size:13px;color:${MUTED};border-bottom:2px solid ${INK};width:120px">จำนวนเงิน</td></tr>
    ${m.items.map(i => `<tr><td style="padding:10px 8px 10px 0;font-size:14px;color:${INK};border-bottom:1px solid ${LINE}">${esc(i.name)}${i.note ? `<div style="font-size:12px;color:${MUTED};margin-top:2px">${esc(i.note)}</div>` : ''}</td><td align="center" style="padding:10px 0;font-size:14px;color:${INK};border-bottom:1px solid ${LINE}">${i.qty}</td><td align="right" style="padding:10px 0;font-size:14px;color:${INK};border-bottom:1px solid ${LINE};white-space:nowrap">${esc(i.amount)}</td></tr>`).join('')}</table>` : '';
  const totals = m.totals?.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px;border-collapse:collapse">
    ${m.totals.map(([k, v, strong]) => `<tr><td align="right" style="padding:${strong ? '10px' : '4px'} 12px 4px 0;font-size:${strong ? 16 : 14}px;color:${strong ? INK : MUTED};${strong ? `font-weight:700;border-top:1px solid ${LINE};` : ''}">${esc(k)}</td><td align="right" style="padding:${strong ? '10px' : '4px'} 0 4px;width:120px;white-space:nowrap;font-size:${strong ? 16 : 14}px;color:${INK};${strong ? `font-weight:700;border-top:1px solid ${LINE};` : ''}">${esc(v)}</td></tr>`).join('')}</table>` : '';
  const quote = m.quote ? `<div style="margin:0 0 18px;padding:12px 16px;border-left:4px solid ${BLUE};background:#f1f5f9;border-radius:0 8px 8px 0"><div style="font-size:13px;color:${MUTED};margin-bottom:4px">${esc(m.quote.by)}</div><div style="font-size:15px;line-height:1.65;color:${INK};white-space:pre-line">${esc(m.quote.text)}</div></div>` : '';
  const boxes = (m.boxes ?? []).map(b => `<div style="margin:0 0 14px;padding:12px 16px;background:#f8fafc;border:1px solid ${LINE};border-radius:8px"><div style="font-size:13px;color:${MUTED};margin-bottom:4px">${esc(b.title)}</div>${b.lines.map(l => `<div style="font-size:14px;line-height:1.6;color:${INK}">${esc(l)}</div>`).join('')}</div>`).join('');
  const button = m.button ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td style="background:${BLUE};border-radius:8px"><a href="${esc(abs(m.button.href))}" style="display:inline-block;padding:12px 26px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none">${esc(m.button.text)}</a></td></tr></table>` : '';

  const html = `<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.title)}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;${FONT}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid ${LINE};border-radius:12px;border-collapse:separate;overflow:hidden">
  <tr><td style="padding:18px 28px;border-bottom:3px solid ${BLUE}">
    <span style="font-size:22px;font-weight:800;letter-spacing:.02em;color:${INK}">CORE</span><span style="font-size:22px;font-weight:800;letter-spacing:.02em;color:${BLUE}">PICK</span>
    <span style="font-size:12px;color:${MUTED};padding-left:10px">ร้านอุปกรณ์คอมพิวเตอร์</span>
  </td></tr>
  <tr><td style="padding:26px 28px 8px">
    <h1 style="margin:0 0 18px;font-size:21px;line-height:1.35;color:${INK}">${esc(m.title)}</h1>
    ${p(m.greeting)}${(m.intro ?? []).map(p).join('')}
    ${facts}${items}${totals}${quote}${boxes}${button}${(m.outro ?? []).map(p).join('')}
  </td></tr>
  <tr><td style="padding:18px 28px 22px;background:#f8fafc;border-top:1px solid ${LINE}">
    <div style="font-size:13px;font-weight:600;color:${INK}">${esc(SHOP.name)} (${esc(SHOP.brand)})</div>
    <div style="font-size:12px;line-height:1.6;color:${MUTED}">${esc(SHOP.addr)}<br>เลขประจำตัวผู้เสียภาษี ${esc(SHOP.taxId)} · โทร ${esc(SHOP.phone)}</div>
    <div style="font-size:12px;line-height:1.6;color:${MUTED};margin-top:8px">${esc(FOOT_NOTE)} ${esc(SHOP.phone)}</div>
  </td></tr>
</table></td></tr></table></body></html>`;
  return { text: t.join('\n'), html };
}
