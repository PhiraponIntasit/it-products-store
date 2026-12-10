'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { DemoSerial } from '@/server/warranty-demo';
import { Dialog } from '@/components/dialog';
import { PrinterIcon } from '@/components/icons';
import css from './demo.module.css';

const STATE: Record<DemoSerial['state'], string> = { in: 'ในประกัน', out: 'หมดประกัน', claim: 'มีเคลมเปิดอยู่' };

/** Demo only: sold serials to try, and a sheet of QR labels to print (or show on a screen) and scan with a phone. */
export function DemoSerials({ units }: { units: DemoSerial[] }) {
  const [open, setOpen] = useState(false), [i, setI] = useState(0);
  const step = (d: number) => setI(x => (x + d + units.length) % units.length);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  const u = units[i] ?? units[0];
  const print = () => {
    const el = document.documentElement, t = el.getAttribute('data-theme');
    el.setAttribute('data-theme', 'light'); window.print(); el.setAttribute('data-theme', t ?? 'light');
  };
  return (
    <section className="card stack-4" aria-label="Serial ตัวอย่างสำหรับเดโม" style={{ maxWidth: 900 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <div>
          <div className="card-title" style={{ fontSize: 15 }}>Serial ตัวอย่างสำหรับเดโม</div>
          <div className="muted" style={{ fontSize: 13 }}>เครื่องที่ขายให้ลูกค้าตัวอย่างแล้ว กดเพื่อตรวจ หรือพิมพ์ป้าย QR แล้วกด &quot;สแกน&quot; ด้วยมือถือ (แสดงเฉพาะโหมดเดโม)</div>
        </div>
        <button type="button" className="btn btn-secondary ml-auto" onClick={() => setOpen(true)}><PrinterIcon /> ป้าย QR สำหรับสแกน</button>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {units.map(u => (
          <Link key={u.serial} href={`/warranty?q=${encodeURIComponent(u.serial)}`} className="chip sm tnum" style={{ textDecoration: 'none' }}
            title={`${u.name} · ${u.customer} · ${STATE[u.state]}${u.untilText ? ` (ถึง ${u.untilText})` : ''}`}>
            {u.serial} <span className="muted">· {STATE[u.state]}</span>
          </Link>
        ))}
      </div>
      {open && (
        <Dialog bare onClose={() => setOpen(false)}>
          <div className="po-wrap">
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setOpen(false)}>ปิด</button>
              <button className="btn btn-primary" onClick={print}><PrinterIcon /> พิมพ์ป้ายทั้งหมด / PDF</button>
            </div>
            {/* QR made on the server from our own serial text */}
            <figure className={css.viewer} aria-label={`ป้าย QR ${u.serial}`} style={{ margin: '12px 0 0' }}>
              <div className={css.qr} dangerouslySetInnerHTML={{ __html: u.qr }} />
              <figcaption>
                <div className={`${css.serial} tnum`}>{u.serial}</div>
                <div className={css.meta}>{u.name}</div>
                <div className={css.meta}>{u.customer} · {STATE[u.state]}</div>
              </figcaption>
              <div className={css.nav}>
                <button type="button" className={css.navBtn} onClick={() => step(-1)} aria-label="ป้ายก่อนหน้า">‹</button>
                <span className={`${css.count} tnum`} aria-live="polite">{i + 1} / {units.length}</span>
                <button type="button" className={css.navBtn} onClick={() => step(1)} aria-label="ป้ายถัดไป">›</button>
              </div>
            </figure>
            <div className={`print-sheet ${css.printOnly}`} aria-label="ป้าย Serial">
              <div style={{ fontWeight: 700, fontSize: 18 }}>ป้าย Serial ตัวอย่าง · COREPICK</div>
              <div style={{ fontSize: 12, color: '#334155', marginBottom: 12 }}>ตัดติดที่กล่อง แล้วกด &quot;สแกน&quot; ในหน้าตรวจประกันบนมือถือ</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 12 }}>
                {units.map(l => (
                  <figure key={l.serial} style={{ margin: 0, padding: 12, border: '1px dashed #94a3b8', borderRadius: 8, textAlign: 'center', breakInside: 'avoid', background: '#fff', color: '#0f172a' }}>
                    <div style={{ width: 120, height: 120, margin: '0 auto' }} dangerouslySetInnerHTML={{ __html: l.qr }} />
                    <figcaption style={{ marginTop: 8 }}>
                      <div className="tnum" style={{ fontWeight: 700, fontSize: 12, wordBreak: 'break-all' }}>{l.serial}</div>
                      <div style={{ fontSize: 11, color: '#334155' }}>{l.name}</div>
                      <div style={{ fontSize: 11, color: '#334155' }}>{l.customer} · {STATE[l.state]}</div>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </div>
        </Dialog>
      )}
    </section>
  );
}
