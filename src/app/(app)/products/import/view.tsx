'use client';
import { useState } from 'react';
import Link from 'next/link';
import { csvRecords } from '@/lib/csv-parse';
import { toCsv } from '@/lib/csv';
import { BASE_COLUMNS, IMPORT_MAX_ROWS, SPEC_COLUMNS, TEMPLATE_EXAMPLE, type ImportRow } from '@/lib/product-import';
import { importProducts } from '@/server/actions/product-import';
import { Err } from '@/components/dialog';

const REQUIRED = ['sku', 'name', 'price', 'cost'];
const ALL = [...BASE_COLUMNS, ...SPEC_COLUMNS].map(([c]) => c);

function downloadTemplate() {
  const csv = toCsv([ALL, ALL.map(c => TEMPLATE_EXAMPLE[c] ?? '')]);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'corepick-products-template.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

export function ImportView({ categories, brands }: { categories: [string, string][]; brands: [string, string][] }) {
  const [file, setFile] = useState(''), [rows, setRows] = useState<Record<string, string>[]>([]);
  const [error, setError] = useState(''), [pending, setPending] = useState(false), [result, setResult] = useState<ImportRow[] | null>(null);

  const read = async (f: File | undefined) => {
    setError(''); setResult(null); setRows([]); setFile(f?.name ?? '');
    if (!f) return;
    const { headers, records } = csvRecords(await f.text());
    const missing = REQUIRED.filter(c => !headers.includes(c));
    if (missing.length) return setError(`ไฟล์ไม่มีคอลัมน์ ${missing.join(', ')} — ใช้ไฟล์ตัวอย่างเป็นแม่แบบ`);
    if (!records.length) return setError('ไฟล์ไม่มีแถวข้อมูล');
    if (records.length > IMPORT_MAX_ROWS) return setError(`นำเข้าได้ครั้งละไม่เกิน ${IMPORT_MAX_ROWS} แถว (ไฟล์นี้มี ${records.length})`);
    setRows(records);
  };
  const run = async () => {
    setPending(true); setError('');
    const r = await importProducts(rows).catch(() => ({ ok: false as const, error: 'เกิดข้อผิดพลาด กรุณาลองใหม่' }));
    setPending(false);
    if (!r.ok) return setError(r.error);
    setResult(r.rows);
  };
  const okN = result?.filter(r => r.ok).length ?? 0;

  return (
    <div className="anim-page stack-4" style={{ maxWidth: 1000 }}>
      <p className="lead" style={{ maxWidth: '80ch' }}>เพิ่มสินค้าหลายรายการจากไฟล์ CSV ทีเดียว ทุกแถวตรวจแบบเดียวกับฟอร์ม &quot;สินค้าใหม่&quot; และบันทึก Audit Log · SKU ที่มีอยู่แล้วจะถูกข้าม (ไม่เขียนทับ) จึงแก้แถวที่ผิดแล้วอัปโหลดไฟล์เดิมซ้ำได้ · รูปสินค้าใส่ทีหลังที่หน้าสินค้า</p>

      <section className="card stack-4" aria-label="ขั้นที่ 1 ไฟล์ตัวอย่าง">
        <div className="card-title" style={{ fontSize: 15 }}>1. ดาวน์โหลดไฟล์ตัวอย่าง</div>
        <div className="muted" style={{ fontSize: 13 }}>เปิดใน Excel / Google Sheets กรอกหนึ่งแถวต่อหนึ่งสินค้า แล้วบันทึกเป็น <strong>CSV UTF-8</strong> · ช่องสเปคกรอกเฉพาะของหมวดนั้น ที่เหลือเว้นว่าง</div>
        <div><button type="button" className="btn btn-secondary" onClick={downloadTemplate}>ดาวน์โหลดไฟล์ตัวอย่าง (.csv)</button></div>
        <details>
          <summary style={{ cursor: 'pointer', fontSize: 14 }}>คอลัมน์ หมวด และยี่ห้อที่ใช้ได้</summary>
          <div className="scroll-x" style={{ marginTop: 10 }}>
            <table className="table">
              <thead><tr><th>คอลัมน์</th><th>ความหมาย</th></tr></thead>
              <tbody>{[...BASE_COLUMNS, ...SPEC_COLUMNS].map(([c, h]) => <tr key={c}><td className="tnum nw">{c}</td><td style={{ fontSize: 13 }}>{h}</td></tr>)}</tbody>
            </table>
          </div>
          <p style={{ fontSize: 13 }}><strong>หมวด (category):</strong> {categories.map(([s, n]) => `${s} (${n})`).join(' · ')}</p>
          <p style={{ fontSize: 13 }}><strong>ยี่ห้อ (brand):</strong> {brands.map(([s, n]) => `${s} (${n})`).join(' · ')}</p>
        </details>
      </section>

      <section className="card stack-4" aria-label="ขั้นที่ 2 อัปโหลด">
        <div className="card-title" style={{ fontSize: 15 }}>2. เลือกไฟล์แล้วตรวจรายการ</div>
        <input type="file" accept=".csv,text/csv" aria-label="ไฟล์ CSV" onChange={e => read(e.target.files?.[0])} />
        <Err msg={error} />
        {rows.length > 0 && !result && (
          <>
            <div style={{ fontSize: 14 }}>{file}: <strong className="tnum">{rows.length}</strong> รายการ</div>
            <div className="scroll-x" style={{ maxHeight: 360 }}>
              <table className="table">
                <thead><tr><th className="r">แถว</th><th>SKU</th><th>ชื่อ</th><th>หมวด</th><th>ยี่ห้อ</th><th className="r">ราคาขาย</th><th>Serial</th><th>เปิดขาย</th></tr></thead>
                <tbody>{rows.map((r, i) => (
                  <tr key={i}><td className="r tnum">{i + 2}</td><td className="tnum">{r.sku}</td><td>{r.name}</td><td>{r.category}</td><td>{r.brand}</td>
                    <td className="r tnum">{r.price}</td><td>{r.serial_tracked}</td><td>{r.list_now}</td></tr>
                ))}</tbody>
              </table>
            </div>
            <div><button className="btn btn-primary" disabled={pending} onClick={run}>{pending ? 'กำลังนำเข้า…' : `นำเข้า ${rows.length} รายการ`}</button></div>
          </>
        )}
      </section>

      {result && (
        <section className="card stack-4" aria-label="ผลการนำเข้า">
          <div className="card-title" style={{ fontSize: 15 }} role="status">ผลการนำเข้า: สำเร็จ {okN} · ไม่สำเร็จ {result.length - okN}</div>
          <div className="scroll-x">
            <table className="table">
              <thead><tr><th className="r">แถว</th><th>SKU</th><th>ชื่อ</th><th>ผล</th></tr></thead>
              <tbody>{result.map(r => (
                <tr key={r.line}><td className="r tnum">{r.line}</td>
                  <td className="tnum">{r.ok ? <Link href={`/products/${encodeURIComponent(r.sku)}`}>{r.sku}</Link> : r.sku}</td>
                  <td>{r.name}</td><td className={r.ok ? undefined : 'err'}>{r.ok ? '✓ ' : '✗ '}{r.msg}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Link href="/products" className="btn btn-primary" style={{ textDecoration: 'none' }}>ไปที่รายการสินค้า</Link>
            <button className="btn btn-secondary" onClick={() => { setResult(null); setRows([]); setFile(''); }}>นำเข้าไฟล์อื่น</button>
          </div>
        </section>
      )}
    </div>
  );
}
