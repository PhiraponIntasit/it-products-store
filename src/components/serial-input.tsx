'use client';
import { useState } from 'react';
import { ScanButton } from './barcode-scanner';
import { useDemo } from './demo-mode';
import { demoPickSerials, demoSerials } from '@/server/actions/demo-serials';

/** One serial per line — typed, pasted, from a USB barcode scanner (it types + Enter) or the camera scanner. */
/** Demo mode: `receiveSku` fills made-up new serials (receiving); `pickSku` fills serials already on the shelf (packing). */
export function SerialInput({ id, label, need, value, onChange, receiveSku, pickSku }: { id: string; label: string; need: number; value: string; onChange: (v: string) => void; receiveSku?: string; pickSku?: string }) {
  const got = lines(value).length;
  const demo = useDemo() && !!(receiveSku || pickSku), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const fill = async () => {
    setBusy(true); setErr('');
    const have = lines(value);
    const r = receiveSku
      ? await demoSerials([{ sku: receiveSku, n: need - got, exclude: have }]).then(x => (x.ok ? { ok: true as const, serials: x.serials[receiveSku] ?? [] } : x)).catch(() => null)
      : await demoPickSerials(pickSku!, need - got, have).catch(() => null);
    setBusy(false);
    if (r?.ok) onChange([...have, ...r.serials].join('\n'));
    else setErr(r?.error ?? 'เติม Serial ไม่สำเร็จ');
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label} <span className="tnum" style={{ color: got === need ? 'var(--color-accent)' : 'var(--color-neutral-700)' }}>({got}/{need})</span></label>
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        <textarea id={id} className="input tnum" rows={Math.min(6, Math.max(2, need))} value={value} onChange={e => onChange(e.target.value)}
          placeholder="สแกนหรือพิมพ์ Serial ทีละบรรทัด" spellCheck={false} autoCapitalize="characters" style={{ flex: 1, fontSize: 13 }} />
        <ScanButton label={`สแกน Serial ${label}`} onScan={v => onChange([...lines(value), v].join('\n'))} />
      </div>
      {demo && got < need && <button type="button" className="btn btn-ghost" style={{ alignSelf: 'flex-start', fontSize: 13 }} disabled={busy} onClick={fill}
        aria-label={`เติม Serial ตัวอย่าง ${label}`}>{busy ? 'กำลังเติม…' : `เติม Serial ตัวอย่าง (${need - got})`}</button>}
      {demo && err && <p className="err" role="alert" style={{ fontSize: 13 }}>{err}</p>}
    </div>
  );
}

export const lines = (v: string) => v.split(/[\n,]/).map(x => x.trim()).filter(Boolean);
