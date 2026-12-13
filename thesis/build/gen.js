// Builds the updated thesis (.docx) from body.txt + tail.txt + front matter below.
// Usage: node gen.js [pages.json]   (pages.json = page numbers for the lists, from the previous render)
const fs = require('fs'), path = require('path');
const d = require('docx');
const { Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, AlignmentType,
  BorderStyle, ShadingType, VerticalMergeType, VerticalAlign, Header, PageNumber, NumberFormat, TabStopType,
  LevelFormat, PageBreak, HeightRule, LineRuleType, TableLayoutType } = d;
const LS = (sz) => ({ line: Math.round((sz||32)/32*426), lineRule: LineRuleType.AT_LEAST });

const DIR = __dirname, MEDIA = path.join(DIR, 'media');
const PAGES = process.argv[2] && fs.existsSync(process.argv[2]) ? JSON.parse(fs.readFileSync(process.argv[2])) : {};
const FONT = 'TH Sarabun New', SZ = 32, TSZ = 28;
const TEXTW = 11906 - 2160 - 1440; // A4 width − left 1.5" − right 1"
const sizeOf = f => { const b = fs.readFileSync(f); if (b[0] === 0x89) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  let i = 2; while (i < b.length) { const m = b[i + 1], len = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + len; } };

// Only TH Sarabun New in the book: symbols the font lacks are written with ones it has
const glyphs = t => String(t).replace(/→/g, '›').replace(/●/g, '√').replace(/○/g, '(√)').replace(/ ?☰/g, '');
const run = (t, o = {}) => new TextRun({ text: glyphs(t), font: FONT, size: o.size || SZ, bold: o.bold, italics: o.italics, color: o.color });
const para = (children, o = {}) => new Paragraph({ children: Array.isArray(children) ? children : [children], ...o });
const P = (t, o = {}) => para(run(t, o), { alignment: o.align, indent: o.indent, spacing: { after: 0, ...(o.spacing||{}), ...LS(o.size) }, keepNext: o.keepNext, pageBreakBefore: o.pageBreakBefore, tabStops: o.tabStops });

// ---------- parse body ----------
const TC = JSON.parse(fs.readFileSync(path.join(DIR, 'tc.json'), 'utf8'));
const V = { TC_TOTAL: TC.cases.length, TC_POS: TC.cases.filter(c => c.type === 'Positive').length, TC_NEG: TC.cases.filter(c => c.type === 'Negative').length, TC_BOTH: TC.cases.filter(c => c.type === 'Positive/Negative').length,
  TC_PASS: TC.cases.filter(c => c.status === 'ผ่าน').length, AUTO_TOTAL: TC.auto_total, RUN_DATE: TC.run_date,
  TC_AUTO: TC.cases.filter(c => c.method === 'auto').length, TC_MANUAL: TC.cases.filter(c => c.method === 'manual').length, TC_MODS: new Set(TC.cases.map(c => c.module)).size };
const fill = t => t.replace(/\{(TC_TOTAL|TC_POS|TC_NEG|TC_PASS|AUTO_TOTAL|RUN_DATE|TC_AUTO|TC_MANUAL|TC_MODS|TC_BOTH)\}/g, (_, k) => V[k]);
const src = fill(fs.readFileSync(path.join(DIR, 'body.txt'), 'utf8') + '\n' + fs.readFileSync(path.join(DIR, 'tail.txt'), 'utf8'));
const lines = src.split('\n');
const dict = JSON.parse(fs.readFileSync(path.join(DIR, '..', 'tables2.json'), 'utf8')).dict;
dict.CustomerPasswordReset = [
  ['id', 'TEXT', 'PK', '', 'ค่า SHA-256 ของโทเคนในลิงก์'],
  ['customerId', 'TEXT', '', 'Customer', 'ลูกค้าที่ขอตั้งรหัสผ่านใหม่'],
  ['createdAt', 'TIMESTAMP', '', '', 'วันเวลาที่ขอ'],
  ['expiresAt', 'TIMESTAMP', '', '', 'วันเวลาหมดอายุ (30 นาที)'],
  ['usedAt', 'TIMESTAMP', '', '', 'วันเวลาที่ใช้ลิงก์ (ใช้ได้ครั้งเดียว)'],
];

// numbering pre-pass
const figNo = {}, tblNo = {}; let nf = 0, nt = 0;
for (const l of lines) {
  if (l.startsWith('!fig ')) figNo[l.slice(5).split('|')[0]] = ++nf;
  else if (l.startsWith('!table ')) tblNo[l.slice(7).split('|')[0]] = ++nt;
  else if (l.startsWith('!dict ')) tblNo[l.slice(6).split('|')[0]] = ++nt;
  else if (l.startsWith('!tcsummary ')) tblNo[l.slice(11).split('|')[0]] = ++nt;
  else if (l.startsWith('!tclist ')) tblNo[l.slice(8).split('|')[0]] = ++nt;
  else if (l.startsWith('!tccover ')) tblNo[l.slice(9).split('|')[0]] = ++nt;
}
const refs = t => t.replace(/\{fig:(\w+)\}/g, (_, k) => { if (!figNo[k]) throw Error('fig ' + k); return `รูปที่ ${figNo[k]}`; })
  .replace(/\{tbl:(\w+)\}/g, (_, k) => { if (!tblNo[k]) throw Error('tbl ' + k); return `ตารางที่ ${tblNo[k]}`; });

const toc = [], figs = [], tbls = []; // for the lists
// Test-case categories (section 4.3): every module belongs to exactly one
const TC_CATS = [
  ['หมวดที่ 1 การเข้าสู่ระบบและสิทธิ์การใช้งาน', ['เข้าสู่ระบบพนักงาน', 'จัดการผู้ใช้', 'สิทธิ์ตามบทบาท', 'เมนูและการแสดงผลหลังร้าน']],
  ['หมวดที่ 2 หน้าร้านและบัญชีลูกค้า', ['หน้าร้าน', 'บัญชีลูกค้า', 'ตะกร้าสินค้า', 'จัดสเปคคอม']],
  ['หมวดที่ 3 การขาย การชำระเงิน และการจัดส่ง', ['สั่งซื้อและชำระเงิน', 'คูปองและโปรโมชั่น', 'คำสั่งซื้อ (หลังร้าน)']],
  ['หมวดที่ 4 สินค้า คลังสินค้า และการจัดซื้อ', ['จัดการสินค้า', 'คลังสินค้า', 'จัดซื้อ']],
  ['หมวดที่ 5 บริการหลังการขาย', ['เคลมสินค้า', 'ประกันสินค้า']],
  ['หมวดที่ 6 การสื่อสารกับลูกค้า', ['แชทลูกค้า', 'อีเมลแจ้งเตือน', 'ผู้ช่วย AI (Claude)']],
  ['หมวดที่ 7 รายงานและการจัดการลูกค้า', ['รายงานและแดชบอร์ด', 'จัดการลูกค้า (หลังร้าน)']],
  ['หมวดที่ 8 การทำงานบนระบบจริง', ['ระบบจริง (Production)']],
];
{ const used = TC_CATS.flatMap(c => c[1]); const miss = [...new Set(TC.cases.map(c => c.module))].filter(m => !used.includes(m));
  if (miss.length || used.length !== new Set(used).size) throw Error('TC_CATS mismatch: ' + miss); }
const tcOfCat = cat => TC.cases.filter(c => cat[1].includes(c.module)).sort((a, b) => cat[1].indexOf(a.module) - cat[1].indexOf(b.module));
const border = { style: BorderStyle.SINGLE, size: 4, color: '8C8C8C' };
const borders = { top: border, bottom: border, left: border, right: border };

function table(widthsPt, rows, opts = {}) {
  const tot = widthsPt.reduce((a, b) => a + b, 0);
  const w = widthsPt.map(x => Math.round(x / tot * TEXTW)); w[w.length - 1] += TEXTW - w.reduce((a, b) => a + b, 0);
  const center = opts.center || [];
  // vertical merges: '^' continues the cell above
  const merge = rows.map(r => r.group ? [] : r.map(() => null));
  rows.forEach((r, i) => !r.group && r.forEach((c, j) => { if (c === '^') { merge[i][j] = 'c'; let k = i - 1; while (merge[k][j] === 'c') k--; merge[k][j] = 'r'; } }));
  return new Table({
    width: { size: TEXTW, type: WidthType.DXA }, columnWidths: w, layout: TableLayoutType.FIXED,
    rows: rows.map((r, i) => r.group ? new TableRow({ cantSplit: true, children: [new TableCell({
        columnSpan: w.length, width: { size: TEXTW, type: WidthType.DXA }, borders, shading: { type: ShadingType.CLEAR, fill: 'F2F2F2', color: 'auto' },
        margins: { top: 30, bottom: 30, left: 90, right: 90 }, children: [P(r.group, { size: TSZ, bold: true, keepNext: true })] })] }) : new TableRow({
      tableHeader: i === 0, cantSplit: true,
      children: r.map((c, j) => new TableCell({
        width: { size: w[j], type: WidthType.DXA }, borders,
        shading: i === 0 ? { type: ShadingType.CLEAR, fill: 'D9E2F3', color: 'auto' } : undefined,
        verticalMerge: merge[i][j] === 'r' ? VerticalMergeType.RESTART : merge[i][j] === 'c' ? VerticalMergeType.CONTINUE : undefined,
        verticalAlign: i === 0 ? VerticalAlign.CENTER : VerticalAlign.TOP,
        margins: { top: 30, bottom: 30, left: 90, right: 90 },
        children: (c === '^' ? [''] : String(c).split('~')).map(t => P(t, { size: TSZ, bold: i === 0,
          align: i === 0 || center.includes(j) ? AlignmentType.CENTER : AlignmentType.LEFT })),
      })),
    })),
  });
}
const tcap = (key, cap) => { tbls.push({ n: tblNo[key], cap }); return para([run(`ตารางที่ ${tblNo[key]} `, { bold: true }), run(cap)], { keepNext: true, spacing: { before: 120, after: 60, ...LS() }, indent: { left: 0 } }); };

function image(file, maxH) {
  const f = path.join(MEDIA, file.replace(/^shots\//, '').replace(/\.png$/, '')) ;
  const real = ['.png', '.jpg'].map(e => f + e).find(fs.existsSync);
  if (!real) throw Error('no media ' + file);
  const [pw, ph] = sizeOf(real);
  const maxW = TEXTW / 1440 * 96; maxH = maxH || 8.0 * 96;
  let w = maxW, h = w * ph / pw; if (h > maxH) { h = maxH; w = h * pw / ph; }
  return new ImageRun({ type: real.endsWith('.png') ? 'png' : 'jpg', data: fs.readFileSync(real), transformation: { width: Math.round(w), height: Math.round(h) } });
}

const body = []; let chap = 0, i = 0;
while (i < lines.length) {
  const l = lines[i];
  if (!l.trim()) { i++; continue; }
  if (l.startsWith('# ') || l.startsWith('#! ')) {
    const numbered = l.startsWith('# ');
    const [a, b] = l.replace(/^#!? /, '').split('|');
    if (numbered) chap++;
    toc.push({ lvl: 0, text: numbered ? `${a} ${b}` : (b ? a + ' ' + b : a), key: numbered ? a : a });
    body.push(P(a, { bold: true, size: 40, align: AlignmentType.CENTER, pageBreakBefore: body.length > 0, keepNext: true, spacing: { after: b ? 0 : 240 } }));
    if (b) body.push(P(b, { bold: true, size: 40, align: AlignmentType.CENTER, keepNext: true, spacing: { after: 240 } }));
    i++; continue;
  }
  if (l.startsWith('## ')) { const t = l.slice(3); toc.push({ lvl: 1, text: t }); body.push(P(t, { bold: true, size: 36, keepNext: true, spacing: { before: 200, after: 60 } })); i++; continue; }
  if (l.startsWith('### ')) { body.push(P(l.slice(4), { bold: true, keepNext: true, spacing: { before: 120, after: 0 } })); i++; continue; }
  if (l.startsWith('!h4 ')) { body.push(P(l.slice(4), { bold: true, keepNext: true, spacing: { before: 120, after: 0 } })); i++; continue; }
  if (l.startsWith('- ')) { body.push(new Paragraph({ numbering: { reference: 'bul', level: 0 }, children: [run(refs(l.slice(2)))], spacing: { after: 0, ...LS() } })); i++; continue; }
  if (/^\d+\. /.test(l)) { const m = l.match(/^(\d+)\. (.*)$/); body.push(para([run(m[1] + '.\t' + refs(m[2]))], { indent: { left: 1080, hanging: 360 }, tabStops: [{ type: TabStopType.LEFT, position: 1080 }], spacing: { after: 0, ...LS() } })); i++; continue; }
  if (l.startsWith('    ')) { body.push(P(l.trim(), { indent: { left: 1080 } })); i++; continue; }
  if (l.startsWith('!ref ')) { body.push(P(l.slice(5), { indent: { left: 720, hanging: 720 }, spacing: { after: 60 } })); i++; continue; }
  if (l.startsWith('!fig ')) {
    const [key, file, cap] = l.slice(5).split('|');
    const tall = /i-00[3-6]|i-008|i-002/.test(file) ? 8.2 * 96 : file.includes('receipt') ? 7.6 * 96 : 7.8 * 96;
    body.push(para([image(file, tall)], { alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 } }));
    body.push(para([run(`รูปที่ ${figNo[key]} `, { bold: true }), run('แสดง' + (/^[A-Za-z]/.test(cap) ? ' ' : '') + cap)], { alignment: AlignmentType.CENTER, spacing: { after: 160, ...LS() } }));
    figs.push({ n: figNo[key], cap: 'แสดง' + (/^[A-Za-z]/.test(cap) ? ' ' : '') + cap });
    i++; continue;
  }
  if (l.startsWith('!table ')) {
    const [key, ws, cap] = l.slice(7).split('|'); const widths = ws.split(',').map(Number);
    const rows = []; i++;
    while (i < lines.length && lines[i].startsWith('|')) { rows.push(lines[i].slice(1).split('|').map(s => s.trim())); i++; }
    body.push(tcap(key, cap));
    body.push(table(widths, rows, { center: key === 'roles' ? [1, 2, 3, 4, 5, 6] : key === 'flow' ? [0] : [] }));
    body.push(P('', { spacing: { after: 120 } }));
    continue;
  }
  if (l.startsWith('!dict ')) {
    const [key, cap] = l.slice(6).split('|');
    if (!dict[key]) throw Error('dict ' + key);
    body.push(tcap(key, cap));
    body.push(table([85, 97, 28, 92, 112], [['Field Name', 'Data Type', 'PK', 'FK (Table)', 'Description'], ...dict[key]], { center: [2] }));
    body.push(P('', { spacing: { after: 120 } }));
    i++; continue;
  }
  if (l.startsWith('!tcsummary ')) {
    const [key, cap] = l.slice(11).split('|');
    const cnt = cs => [cs.length, cs.filter(c => c.type === 'Positive').length, cs.filter(c => c.type === 'Negative').length, cs.filter(c => c.type === 'Positive/Negative').length,
      cs.filter(c => c.method === 'auto').length, cs.filter(c => c.method !== 'auto').length, cs.filter(c => c.status === 'ผ่าน').length, cs.filter(c => c.status !== 'ผ่าน').length].map(String);
    const rows = [['ที่', 'โมดูล', 'จำนวน~กรณี', 'P', 'N', 'P/N', 'อัตโนมัติ', 'มือ /~สคริปต์', 'ผ่าน', 'ไม่~ผ่าน']]; let k = 0;
    for (const cat of TC_CATS) {
      rows.push({ group: cat[0] });
      for (const m of cat[1]) rows.push([String(++k), m, ...cnt(TC.cases.filter(c => c.module === m))]);
      rows.push(['', 'รวมหมวด', ...cnt(tcOfCat(cat))]);
    }
    rows.push(['', 'รวมทั้งหมด', ...cnt(TC.cases)]);
    body.push(tcap(key, cap)); body.push(table([26, 150, 42, 24, 24, 30, 50, 46, 32, 34], rows, { center: [0, 2, 3, 4, 5, 6, 7, 8, 9], small: true })); body.push(P('', { spacing: { after: 120 } }));
    i++; continue;
  }
  if (l.startsWith('!tccover ')) {
    const [key, cap] = l.slice(9).split('|');
    const SCOPE = [
      ['หน้าร้าน', ['หน้าร้าน', 'บัญชีลูกค้า', 'ตะกร้าสินค้า', 'จัดสเปคคอม']],
      ['การขายและการชำระเงิน', ['สั่งซื้อและชำระเงิน']],
      ['การจัดส่ง', ['คำสั่งซื้อ (หลังร้าน)']],
      ['สินค้าและคลัง', ['จัดการสินค้า', 'คลังสินค้า']],
      ['จัดซื้อ', ['จัดซื้อ']],
      ['ส่งเสริมการขาย', ['คูปองและโปรโมชั่น']],
      ['บริการหลังการขาย', ['เคลมสินค้า', 'ประกันสินค้า']],
      ['การสื่อสารกับลูกค้า', ['แชทลูกค้า', 'ผู้ช่วย AI (Claude)', 'อีเมลแจ้งเตือน']],
      ['การควบคุม', ['เข้าสู่ระบบพนักงาน', 'จัดการผู้ใช้', 'สิทธิ์ตามบทบาท', 'จัดการลูกค้า (หลังร้าน)', 'รายงานและแดชบอร์ด', 'เมนูและการแสดงผลหลังร้าน']],
      ['การติดตั้งและดูแลระบบจริง', ['ระบบจริง (Production)']],
    ];
    const used = new Set(SCOPE.flatMap(x => x[1])); const missing = [...new Set(TC.cases.map(c => c.module))].filter(m => !used.has(m));
    if (missing.length) throw Error('modules not in scope map: ' + missing);
    const rows = [['ขอบเขต (หัวข้อ 1.5)', 'โมดูลของกรณีทดสอบ', 'P', 'N', 'P/N', 'อัตโนมัติ / มือ', 'รวม']];
    for (const [sc, ms] of SCOPE) {
      const cs = TC.cases.filter(c => ms.includes(c.module));
      rows.push([sc, ms.join(' · '), String(cs.filter(c => c.type === 'Positive').length), String(cs.filter(c => c.type === 'Negative').length), String(cs.filter(c => c.type === 'Positive/Negative').length),
        `${cs.filter(c => c.method === 'auto').length} / ${cs.filter(c => c.method === 'manual').length}`, String(cs.length)]);
    }
    rows.push(['รวม', '', String(V.TC_POS), String(V.TC_NEG), String(V.TC_BOTH), `${V.TC_AUTO} / ${V.TC_MANUAL}`, String(V.TC_TOTAL)]);
    body.push(tcap(key, cap)); body.push(table([92, 150, 28, 28, 30, 55, 32], rows, { center: [2, 3, 4, 5, 6] })); body.push(P('', { spacing: { after: 120 } }));
    i++; continue;
  }
  if (l.startsWith('!tclist ')) {
    const [key, cap] = l.slice(8).split('|');
    const row = c => [c.id + '~(' + (c.type === 'Positive' ? 'P' : c.type === 'Negative' ? 'N' : 'P/N') + ')', c.title.replace(/\n/g, '~'), c.data.replace(/\n/g, '~'), c.expected.replace(/ · |\n/g, '~'), c.status + '~(' + (c.method === 'auto' ? 'อัตโนมัติ' : c.module.startsWith('ผู้ช่วย AI') ? 'สคริปต์' : 'ระบบจริง') + ')'];
    const rows = [['รหัส', 'หัวข้อทดสอบ', 'ข้อมูลทดสอบ', 'ผลที่คาดหวัง', 'ผล']];
    for (const cat of TC_CATS) { const cs = tcOfCat(cat); rows.push({ group: `${cat[0]} (${cs.length} กรณี)` }); rows.push(...cs.map(row)); }
    body.push(tcap(key, cap)); body.push(table([60, 112, 82, 118, 43], rows, { center: [4], small: true })); body.push(P('', { spacing: { after: 120 } }));
    i++; continue;
  }
  // paragraph
  body.push(P(refs(l), { indent: { firstLine: 720 }, spacing: { after: 0 } }));
  i++;
}

// ---------- front matter ----------
const C = AlignmentType.CENTER, R = AlignmentType.RIGHT;
const blank = (n = 1) => Array.from({ length: n }, () => P(''));
const cover = [
  para([new ImageRun({ type: 'png', data: fs.readFileSync(path.join(MEDIA, 'logo.png')), transformation: { width: 92, height: 112 } })], { alignment: C }),
  ...blank(1),
  P('ระบบบริหารจัดการคลังสินค้าไอที', { bold: true, size: 36, align: C }),
  P('IT Products Store Management System', { bold: true, size: 36, align: C }),
  ...blank(4), P('โดย', { bold: true, size: 36, align: C }), ...blank(2),
  P('นาย พีรพล อินทะสิทธิ์ รหัสนักศึกษา 6602930', { bold: true, size: 36, align: C }),
  P('นาย พีรณัฐ เมฆฉาย รหัสนักศึกษา 6605766', { bold: true, size: 36, align: C }),
  ...blank(5),
  P('ปริญญานิพนธ์นี้เป็นส่วนหนึ่งของการศึกษาตามหลักสูตรวิทยาศาสตรบัณฑิต', { bold: true, size: 36, align: C }),
  P('สาขาวิชาวิทยาการคอมพิวเตอร์ วิทยาลัยนวัตกรรมดิจิทัลเทคโนโลยี', { bold: true, size: 36, align: C }),
  P('มหาวิทยาลัยรังสิต', { bold: true, size: 36, align: C }),
  P('ปีการศึกษา 2569', { bold: true, size: 36, align: C }),
];
const approval = [
  P('ใบรับรองปริญญานิพนธ์', { bold: true, size: 36, align: C, pageBreakBefore: true }),
  P('สาขาวิชาวิทยาการคอมพิวเตอร์ วิทยาลัยนวัตกรรมดิจิทัลเทคโนโลยี', { bold: true, align: C }),
  P('มหาวิทยาลัยรังสิต', { bold: true, align: C }), ...blank(1),
  P('ระบบบริหารจัดการคลังสินค้าไอที (IT Products Store Management System)', { bold: true, align: C }), ...blank(1),
  P('โดย', { bold: true, align: C }),
  P('นาย พีรพล อินทะสิทธิ์ และ นาย พีรณัฐ เมฆฉาย', { align: C }),
  P('ได้รับอนุญาตให้นับเป็นส่วนหนึ่งของการศึกษาตามหลักสูตร', { align: C }),
  P('ปริญญาวิทยาศาสตรบัณฑิต สาขาวิชาวิทยาการคอมพิวเตอร์', { align: C }), ...blank(2),
  P('....................................................', { align: R }),
  P('(อาจารย์ สุพานิช อังศิริกุล)', { align: R }),
  P('หัวหน้าสาขาวิชาวิทยาการคอมพิวเตอร์', { align: R }),
  P('วันที่..........เดือน...................พ.ศ.........', { align: R }), ...blank(1),
  P('คณะกรรมการสอบปริญญานิพนธ์', { bold: true }), ...blank(1),
  P('....................................... อาจารย์ที่ปรึกษาและกรรมการ'), P('(                                                  )'), ...blank(1),
  P('....................................... กรรมการ'), P('(                                                  )'), ...blank(1),
  P('....................................... กรรมการ'), P('(                                                  )'),
];
const kv = (k, v) => para([run(k + '\t:\t' + v)], { tabStops: [{ type: TabStopType.LEFT, position: 2300 }, { type: TabStopType.LEFT, position: 2550 }], spacing: { after: 0, ...LS() } });
const ind = t => P(t, { indent: { firstLine: 720 } });
const absTh = [
  kv('หัวข้อปริญญานิพนธ์', 'ระบบบริหารจัดการคลังสินค้าไอที'), kv('ผู้จัดทำ', 'นาย พีรพล อินทะสิทธิ์ และ นาย พีรณัฐ เมฆฉาย'),
  kv('อาจารย์ที่ปรึกษา', '..........................................'), kv('หลักสูตรการศึกษา', 'วิทยาศาสตรบัณฑิต (วท.บ.)'),
  kv('สาขาวิชา', 'วิทยาการคอมพิวเตอร์'), kv('คณะ', 'วิทยาลัยนวัตกรรมดิจิทัลเทคโนโลยี'), kv('ปีการศึกษา', '2569'), ...blank(1),
  P('บทคัดย่อ', { bold: true, size: 40, align: C, spacing: { after: 120 } }),
  ind('ปริญญานิพนธ์ฉบับนี้มีวัตถุประสงค์เพื่อพัฒนาระบบบริหารจัดการคลังสินค้าไอที (IT Products Store Management System) สำหรับร้านขายอุปกรณ์คอมพิวเตอร์และสินค้าไอที ระบบประกอบด้วย 2 ส่วนที่ใช้ฐานข้อมูลเดียวกัน ได้แก่ หน้าร้านออนไลน์ COREPICK ที่ลูกค้าค้นหาสินค้า จัดสเปคคอมพิวเตอร์โดยระบบตรวจความเข้ากันได้ให้ สั่งซื้อ ชำระเงินด้วย PromptPay QR ติดตามคำสั่งซื้อ แจ้งเคลมสินค้า และแชทสอบถามร้านโดยมีผู้ช่วย AI ตอบก่อน และระบบหลังร้านสำหรับพนักงาน ครอบคลุมสินค้าและราคา คำสั่งซื้อและการจัดส่งด้วย Serial Number คลังสินค้า การจัดซื้อและอนุมัติ คูปองและโปรโมชั่น การรับประกันและเคลมสินค้า รายงานยอดขาย บัญชีผู้ใช้และสิทธิ์ และ Audit Log โดยแบ่งพนักงานเป็น 6 บทบาท และแต่ละบทบาทเห็นเฉพาะเมนูที่มีสิทธิ์'),
  ind(`ระบบพัฒนาเป็นเว็บแอปพลิเคชันด้วย Next.js 16, React 19 และภาษา TypeScript จัดเก็บข้อมูลด้วยระบบจัดการฐานข้อมูล PostgreSQL ผ่าน Prisma ORM ส่งอีเมลแจ้งเตือนลูกค้าผ่าน SMTP และใช้ Claude API เป็นผู้ช่วยตอบแชท ใช้งานได้ทั้งบนคอมพิวเตอร์และโทรศัพท์มือถือ การพัฒนาใช้วงจรการพัฒนาระบบ (SDLC) 5 ขั้นตอน ทำงานร่วมกัน 2 คนผ่าน Git และ GitHub และทดสอบระบบด้วยกรณีทดสอบ ${V.TC_TOTAL} กรณี ซึ่งตรวจด้วยเทสต์อัตโนมัติแบบ End-to-End ของ Playwright จำนวน ${V.AUTO_TOTAL} เทสต์ที่รันทุกครั้งที่มีการแก้ไขโค้ด และผ่านทุกกรณี`),
  ind('ผลการพัฒนาพบว่า ลูกค้าเห็นราคาและจำนวนสินค้าคงเหลือที่ถูกต้องตลอดเวลา เมื่อสั่งซื้อ ระบบจองสต็อกไว้ 15 นาทีและสร้าง QR ตามยอดเงินจริง เมื่อได้รับการยืนยันการชำระเงินที่มีลายเซ็นถูกต้อง สถานะคำสั่งซื้อจะเปลี่ยนเองโดยไม่ต้องตรวจสลิป และลูกค้าได้รับใบเสร็จรับเงิน / ใบกำกับภาษีอย่างย่อทางอีเมล สินค้าที่ส่งออกทุกชิ้นถูกผูกกับ Serial Number ทำให้ตรวจประกันและเคลมได้จากเครื่องที่ขายจริง ราคา Flash Sale แสดงตรงกันทุกหน้า ใบขอซื้ออนุมัติ 1–2 ขั้นตามวงเงินโดยมีการแบ่งแยกหน้าที่ ทุกการกระทำถูกบันทึกใน Audit Log ที่แก้ไขหรือลบไม่ได้ และผู้บริหารติดตามยอดขาย กำไร และสถานะร้านได้จากแดชบอร์ด'),
  ...blank(1),
  para([run('คำสำคัญ: ', { bold: true }), run('ระบบร้านค้าออนไลน์, ระบบบริหารคลังสินค้า, PromptPay QR, การรับประกันสินค้าด้วย Serial Number, การควบคุมสิทธิ์ตามบทบาท, ผู้ช่วยแชท AI')]),
];
const absEn = [
  kv('Senior Project', 'IT Products Store Management System'), kv('By', 'Mr. Phiraphon Intasit and Mr. Peeranut Mekchay'),
  kv('Advisor', '..........................................'), kv('Curriculum', 'Bachelor of Science (B.Sc.)'),
  kv('Major', 'Computer Science'), kv('Faculty', 'College of Digital Innovation Technology'), kv('Academic Year', '2026'), ...blank(1),
  P('ABSTRACT', { bold: true, size: 40, align: C, spacing: { after: 120 } }),
  ind('This senior project develops the IT Products Store Management System for a shop selling computer parts and IT products. It has two parts that share one database: COREPICK, an online storefront where customers browse products, build a PC with compatibility checks, pay by PromptPay QR, track orders, file warranty claims and chat with the shop through an AI assistant that answers first; and a back office covering products, order fulfilment with serial numbers, inventory, purchasing, promotions, warranty claims, sales reports, user permissions and an audit log. Staff have six roles, and each role sees only the menus it is permitted to use.'),
  ind(`The system is built with Next.js 16, React 19 and TypeScript, stores data in a PostgreSQL database through the Prisma ORM, sends customer emails over SMTP, uses the Claude API for the chat assistant, and works on both desktop computers and mobile phones. Development followed the five phases of the System Development Life Cycle (SDLC), with a two-person team collaborating through Git and GitHub. The system is verified by ${V.TC_TOTAL} test cases, checked by ${V.AUTO_TOTAL} end-to-end tests written with Playwright that run automatically on every code change; all of them pass.`),
  ind('The results show that customers always see correct prices and available stock. An order reserves stock for 15 minutes and shows a QR code for the exact amount, and a signed payment confirmation updates it automatically without checking transfer slips, after which the customer receives a receipt and abbreviated tax invoice by email. Every unit shipped is linked to its serial number for warranty claims, flash-sale prices are consistent on every page, purchase requests follow amount-based approval with segregation of duties, and every action is recorded in an audit log that cannot be edited or deleted.'),
  ...blank(1),
  para([run('Keywords: ', { bold: true }), run('E-commerce, Inventory Management, PromptPay QR, Warranty Management, Role-Based Access Control, AI Chat Assistant')]),
];
const ack = [
  P('กิตติกรรมประกาศ', { bold: true, size: 40, align: C, spacing: { after: 120 } }),
  ind('ปริญญานิพนธ์ฉบับนี้สำเร็จลุล่วงได้ด้วยความกรุณาจากอาจารย์ที่ปรึกษา ซึ่งได้ให้คำแนะนำ ข้อคิดเห็น และตรวจทานแก้ไขข้อบกพร่องต่าง ๆ ตลอดระยะเวลาการทำโครงงาน คณะผู้จัดทำขอขอบพระคุณเป็นอย่างสูงไว้ ณ โอกาสนี้'),
  ind('ขอขอบพระคุณคณาจารย์สาขาวิชาวิทยาการคอมพิวเตอร์ วิทยาลัยนวัตกรรมดิจิทัลเทคโนโลยี มหาวิทยาลัยรังสิต ที่ได้ประสิทธิ์ประสาทความรู้ด้านการวิเคราะห์และออกแบบระบบ ฐานข้อมูล และการพัฒนาซอฟต์แวร์ ซึ่งเป็นพื้นฐานสำคัญในการพัฒนาระบบนี้ และขอขอบพระคุณคณะกรรมการสอบปริญญานิพนธ์ที่ให้ข้อเสนอแนะอันเป็นประโยชน์'),
  ind('สุดท้ายนี้ ขอขอบพระคุณครอบครัวและเพื่อน ๆ ที่ให้กำลังใจและให้การสนับสนุนมาโดยตลอด หากปริญญานิพนธ์ฉบับนี้มีข้อบกพร่องประการใด คณะผู้จัดทำขอน้อมรับไว้เพื่อปรับปรุงต่อไป'),
  ...blank(3), P('คณะผู้จัดทำ', { align: R }),
];
// lists with dot leaders
const lead = [{ type: TabStopType.RIGHT, position: TEXTW, leader: 'dot' }];
const entry = (t, pg, indent = 0, hang = 0) => para([run(t + '\t' + (pg ?? '0'))], { tabStops: lead, indent: { left: indent + hang, hanging: hang }, spacing: { after: 0, ...LS() } });
const pg = k => PAGES[k];
const tocParas = [
  P('สารบัญ', { bold: true, size: 40, align: C, pageBreakBefore: true, spacing: { after: 60 } }), P('หน้า', { bold: true, align: R }),
  entry('บทคัดย่อ', pg('fm:บทคัดย่อ')), entry('ABSTRACT', pg('fm:ABSTRACT')), entry('กิตติกรรมประกาศ', pg('fm:กิตติกรรมประกาศ')),
  ...toc.map((t, k) => entry(t.text, pg('toc:' + k), t.lvl ? 500 : 0)),
];
const figParas = [P('สารบัญรูปภาพ', { bold: true, size: 40, align: C, pageBreakBefore: true, spacing: { after: 60 } }), P('หน้า', { bold: true, align: R }),
  ...figs.map(f => entry(`รูปที่ ${f.n} ${f.cap}`, pg('fig:' + f.n), 0, 0))];
const tblParas = [P('สารบัญตาราง', { bold: true, size: 40, align: C, pageBreakBefore: true, spacing: { after: 60 } }), P('หน้า', { bold: true, align: R }),
  ...tbls.map(t => entry(`ตารางที่ ${t.n} ${t.cap}`, pg('tbl:' + t.n), 0, 0))];

const header = new Header({ children: [para([new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: SZ })], { alignment: R })] });
const page = { size: { width: 11906, height: 16838 }, margin: { top: 2160, left: 2160, bottom: 1440, right: 1440, header: 720 } };
const doc = new Document({
  creator: 'Phirapon Intasit, Peeranut Mekchay', title: 'ระบบบริหารจัดการคลังสินค้าไอที (IT Products Store Management System)',
  styles: { default: { document: { run: { font: FONT, size: SZ } } } },
  numbering: { config: [{ reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1080, hanging: 360 } } } }] }] },
  sections: [
    { properties: { page }, children: [...cover, ...approval] },
    { properties: { page: { ...page, pageNumbers: { start: 1, formatType: NumberFormat.THAI_LETTERS } } }, headers: { default: header },
      children: [...absTh, P('', { pageBreakBefore: true }), ...absEn.slice(0), P('', { pageBreakBefore: true }), ...ack, ...tocParas, ...figParas, ...tblParas] },
    { properties: { page: { ...page, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } } }, headers: { default: header }, children: body },
  ],
});
fs.writeFileSync(path.join(DIR, 'meta.json'), JSON.stringify({ toc, figs, tbls }, null, 0));
Packer.toBuffer(doc).then(b => { fs.writeFileSync(path.join(DIR, 'thesis.docx'), b); require('child_process').execFileSync('python3', [path.join(DIR, 'embed_fonts.py'), path.join(DIR, 'thesis.docx')], { stdio: 'inherit' }); console.log('ok', figs.length, 'figs', tbls.length, 'tables', toc.length, 'toc'); });
