'use client';
import { useState } from 'react';
import { ScanButton } from './barcode-scanner';
import { useDemo } from './demo-mode';
import { demoSerials } from '@/server/actions/demo-serials';

/** One serial per line — typed, pasted, from a USB barcode scanner (it types + Enter) or the camera scanner. */
export function SerialInput({ id, label, need, value, onChange, receiveSku }: { id: string; label: string; need: number; value: string; onChange: (v: string) => void; receiveSku?: string }) {
  const got = lines(value).length;
  const demo = useDemo() && !!receiveSku, [busy, setBusy] = useState(false);
  const fill = async () => {
    setBusy(true);
    const r = await demoSerials([{ sku: receiveSku!, n: need - got, exclude: lines(value) }]).catch(() => null);
    setBusy(false);
    if (r?.ok) onChange([...lines(value), ...(r.serials[receiveSku!] ?? [])].join('\n'));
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
        aria-label={`เติม Serial ตัวอย่าง ${label}`}>{busy ? 'กำลังสร้าง…' : `เติม Serial ตัวอย่าง (${need - got})`}</button>}
    </div>
  );
}

export const lines = (v: string) => v.split(/[\n,]/).map(x => x.trim()).filter(Boolean);
