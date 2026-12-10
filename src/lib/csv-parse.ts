/** Minimal RFC 4180 CSV reader: quoted fields may hold commas, quotes ("") and line breaks. A UTF-8 BOM (Excel's
 *  "CSV UTF-8") is dropped and blank lines are skipped. Writing CSV lives in ./csv.ts. */
export function parseCsv(text: string): string[][] {
  const s = text.replace(/^﻿/, '');
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  const endRow = () => { row.push(cell); cell = ''; if (row.some(x => x.trim() !== '')) rows.push(row); row = []; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; endRow(); }
    else cell += c;
  }
  endRow();
  return rows;
}

/** Header row + data rows → one object per row, keyed by the trimmed, lower-cased header. */
export function csvRecords(text: string): { headers: string[]; records: Record<string, string>[] } {
  const [head = [], ...body] = parseCsv(text);
  const headers = head.map(h => h.trim().toLowerCase());
  return { headers, records: body.map(r => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()]))) };
}
