import json, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.utils import get_column_letter
sys.path.insert(0, '.')
from cases import CASES

RES = json.load(open('../results.json'))
RUN_DATE = '11 ธ.ค. 2026'
COMMIT = 'main หลัง PR #96 + เทสต์อีเมล (branch a/mail-layout-tests)'
FONT = 'Arial'

# ── automated results ──
auto = []
def walk(suite, file):
    for sp in suite.get('specs', []):
        for t in sp['tests']:
            r = t['results'][-1] if t['results'] else {}
            st = {'passed': 'ผ่าน', 'failed': 'ไม่ผ่าน', 'timedOut': 'ไม่ผ่าน', 'skipped': 'ข้าม', 'interrupted': 'ไม่ผ่าน'}.get(r.get('status'), 'ไม่ได้รัน')
            auto.append({'file': file, 'title': sp['title'], 'project': t['projectName'], 'status': st, 'dur': round(r.get('duration', 0) / 1000, 1)})
    for s in suite.get('suites', []):
        if s.get('specs') and s['title'] != file:  # describe block: prefix its name
            for sp in s['specs']: sp['title'] = f"{s['title']} › {sp['title']}"
        walk(s, file)
for s in RES['suites']: walk(s, s['file'])

# map automated tests → TC ids
for a in auto: a['tcs'] = []
for c in CASES:
    hits = 0
    if len(c) > 10: continue  # tested by hand / script, not by the Playwright suite
    for f, sub in c[9]:
        for a in auto:
            if f in a['file'] and sub in a['title']:
                if c[0] not in a['tcs']: a['tcs'].append(c[0]); hits += 1
    assert hits, f'{c[0]} maps to no automated test'
unmapped = [a for a in auto if not a['tcs']]
assert not unmapped, [(a['file'], a['title']) for a in unmapped]

# ── styles ──
thin = Side(style='thin', color='BFC5D2')
B = Border(left=thin, right=thin, top=thin, bottom=thin)
HFILL = PatternFill('solid', fgColor='1F3A8A'); HFONT = Font(name=FONT, bold=True, color='FFFFFF', size=10)
F = Font(name=FONT, size=10); FB = Font(name=FONT, size=10, bold=True)
WRAP = Alignment(wrap_text=True, vertical='top'); CENTER = Alignment(horizontal='center', vertical='top', wrap_text=True)
GREEN = PatternFill('solid', fgColor='DCFCE7'); RED = PatternFill('solid', fgColor='FEE2E2'); GREY = PatternFill('solid', fgColor='F1F5F9')
INPUT = PatternFill('solid', fgColor='FFF9DB')

def header(ws, row, cols):
    for i, (name, width) in enumerate(cols, 1):
        c = ws.cell(row=row, column=i, value=name); c.fill = HFILL; c.font = HFONT; c.alignment = CENTER; c.border = B
        ws.column_dimensions[get_column_letter(i)].width = width
    ws.row_dimensions[row].height = 30

wb = Workbook()

# ── Sheet: Test Cases ──
ws = wb.active; ws.title = 'Test Cases'
ws['A1'] = 'COREPICK · Test Case (ระบบจัดการร้านอุปกรณ์ไอที — หน้าร้าน + หลังร้าน)'; ws['A1'].font = Font(name=FONT, size=14, bold=True)
ws['A2'] = (f'ผลจริงและสถานะดึงจากชีต "Automated Tests" (Playwright รันวันที่ {RUN_DATE}, commit {COMMIT}) · '
            'ข้อมูลทดสอบเป็นค่าตัวอย่างสำหรับทดสอบด้วยมือ ค่าที่เทสต์อัตโนมัติใช้จริงดูได้จากไฟล์อ้างอิงในคอลัมน์ L · '
            'ช่องสีเหลือง (ผู้ทดสอบ / หมายเหตุ) กรอกเองได้')
ws['A2'].font = Font(name=FONT, size=9, italic=True, color='475569'); ws['A2'].alignment = WRAP
ws.merge_cells('A2:N2'); ws.row_dimensions[2].height = 30
cols = [('รหัส', 12), ('ระบบ / โมดูล', 18), ('ผู้รับผิดชอบ', 9), ('หัวข้อทดสอบ', 38), ('ประเภท', 11), ('เงื่อนไขก่อนทดสอบ', 24),
        ('ขั้นตอนการทดสอบ', 48), ('ข้อมูลทดสอบ', 30), ('ผลที่คาดหวัง', 44), ('ผลจริง', 22), ('สถานะ', 10),
        ('เทสต์อัตโนมัติที่ตรวจ', 52), ('ผู้ทดสอบ', 12), ('หมายเหตุ', 20)]
HR = 4; header(ws, HR, cols)
first = HR + 1
for i, c in enumerate(CASES):
    r = first + i
    tid, mod, owner, title, typ, pre, steps, data, exp, refs = c[:10]
    mn = c[10] if len(c) > 10 else None
    linked = [a for a in auto if tid in a['tcs']]
    ref = '\n'.join(f"e2e/{a['file']} › {a['title']}" + (f" [{a['project']}]" if a['project'] != 'desktop' else '') for a in linked)
    key = f'"*{tid}*"'
    status = (f"=IF(COUNTIFS('Automated Tests'!$F:$F,{key},'Automated Tests'!$E:$E,\"ไม่ผ่าน\")>0,\"ไม่ผ่าน\","
              f"IF(COUNTIFS('Automated Tests'!$F:$F,{key},'Automated Tests'!$E:$E,\"ผ่าน\")>0,\"ผ่าน\",\"ยังไม่ทดสอบ\"))")
    actual = (f'=IF(K{r}="ผ่าน","เป็นไปตามผลที่คาดหวัง ("&COUNTIFS(\'Automated Tests\'!$F:$F,{key},\'Automated Tests\'!$E:$E,"ผ่าน")&" เทสต์ผ่าน)",'
              f'IF(K{r}="ไม่ผ่าน","ไม่เป็นไปตามที่คาดหวัง — ดูชีต Automated Tests","-"))')
    vals = [tid, mod, owner, title, typ, pre, steps, data, exp, actual, status, ref, 'Playwright (อัตโนมัติ)', '']
    if mn: vals = [tid, mod, owner, title, typ, pre, steps, data, exp, mn['actual'], mn['result'], 'ไม่อยู่ในชุดเทสต์อัตโนมัติ · หลักฐาน: ' + mn['evidence'], mn['by'], '']
    for j, v in enumerate(vals, 1):
        cell = ws.cell(row=r, column=j, value=v); cell.font = F; cell.border = B
        cell.alignment = CENTER if j in (1, 3, 5, 11) else WRAP
    ws.cell(row=r, column=1).font = FB
    ws.cell(row=r, column=12).font = Font(name=FONT, size=8, color='475569')
    for j in (13, 14): ws.cell(row=r, column=j).fill = INPUT
    if mn: ws.cell(row=r, column=13).fill = PatternFill('solid', fgColor='E0E7FF')
last = first + len(CASES) - 1
rng = f'K{first}:K{last}'
ws.conditional_formatting.add(rng, CellIsRule(operator='equal', formula=['"ผ่าน"'], fill=GREEN, font=Font(name=FONT, bold=True, color='166534')))
ws.conditional_formatting.add(rng, CellIsRule(operator='equal', formula=['"ไม่ผ่าน"'], fill=RED, font=Font(name=FONT, bold=True, color='991B1B')))
ws.freeze_panes = ws.cell(row=first, column=5)
ws.auto_filter.ref = f'A{HR}:N{last}'
ws.page_setup.orientation = 'landscape'; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0; ws.sheet_properties.pageSetUpPr.fitToPage = True
ws.print_title_rows = f'{HR}:{HR}'

# ── Sheet: Automated Tests ──
wa = wb.create_sheet('Automated Tests')
wa['A1'] = f'ผลการรันเทสต์อัตโนมัติ (Playwright) · {RUN_DATE} · commit {COMMIT}'; wa['A1'].font = Font(name=FONT, size=12, bold=True)
wa['A2'] = 'ฐานข้อมูล PostgreSQL ใหม่ + seed · ตั้งค่าแบบ CI (.github/workflows/e2e.yml) · desktop = Chrome 1280×720, mobile = Pixel 7 · ค่าในชีตนี้มาจากไฟล์ผลลัพธ์ JSON ของ Playwright'
wa['A2'].font = Font(name=FONT, size=9, italic=True, color='475569')
acols = [('ลำดับ', 7), ('ไฟล์เทสต์', 34), ('ชื่อเทสต์', 80), ('อุปกรณ์', 10), ('ผล', 10), ('Test Case', 22), ('เวลา (วินาที)', 12)]
AH = 4; header(wa, AH, acols)
for i, a in enumerate(sorted(auto, key=lambda a: (a['tcs'][0], a['file'], a['title'])), 1):
    r = AH + i
    for j, v in enumerate([i, 'e2e/' + a['file'], a['title'], a['project'], a['status'], ', '.join(a['tcs']), a['dur']], 1):
        c = wa.cell(row=r, column=j, value=v); c.font = F; c.border = B; c.alignment = CENTER if j in (1, 4, 5, 7) else WRAP
    wa.cell(row=r, column=7).number_format = '0.0'
alast = AH + len(auto)
wa.conditional_formatting.add(f'E{AH+1}:E{alast}', CellIsRule(operator='equal', formula=['"ผ่าน"'], fill=GREEN))
wa.conditional_formatting.add(f'E{AH+1}:E{alast}', CellIsRule(operator='equal', formula=['"ไม่ผ่าน"'], fill=RED))
wa.freeze_panes = f'A{AH+1}'; wa.auto_filter.ref = f'A{AH}:G{alast}'

# ── Sheet: สรุป ──
s = wb.create_sheet('สรุป', 0)
s['A1'] = 'สรุปผลการทดสอบ COREPICK'; s['A1'].font = Font(name=FONT, size=16, bold=True)
info = [('ระบบ', 'COREPICK — IT Products Store Management System (หน้าร้าน + หลังร้าน)'),
        ('วันที่ทดสอบ', RUN_DATE), ('เวอร์ชันโค้ด', COMMIT),
        ('สภาพแวดล้อม', 'Next.js 16 + PostgreSQL 16 (ฐานข้อมูลใหม่ + seed) · Chrome desktop และ Pixel 7 (Playwright)'),
        ('ผู้รับผิดชอบ', 'A = Phirapon Intasit · B = Peeranut Mekchay')]
for i, (k, v) in enumerate(info, 3):
    s.cell(row=i, column=1, value=k).font = FB; s.cell(row=i, column=2, value=v).font = F
s.column_dimensions['A'].width = 30
for col, w in zip('BCDEFG', (14, 12, 12, 14, 14, 14)): s.column_dimensions[col].width = w
s.column_dimensions['B'].width = 14
SR = 10
header(s, SR, [('ระบบ / โมดูล', 30), ('Test Case', 14), ('ผ่าน', 12), ('ไม่ผ่าน', 12), ('ยังไม่ทดสอบ', 14), ('อัตราผ่าน', 14), ('เทสต์อัตโนมัติ', 16)])
mods = list(dict.fromkeys(c[1] for c in CASES))
TC = "'Test Cases'"
for i, m in enumerate(mods, 1):
    r = SR + i
    s.cell(row=r, column=1, value=m)
    s.cell(row=r, column=2, value=f'=COUNTIF({TC}!$B${first}:$B${last},A{r})')
    s.cell(row=r, column=3, value=f'=COUNTIFS({TC}!$B${first}:$B${last},A{r},{TC}!$K${first}:$K${last},"ผ่าน")')
    s.cell(row=r, column=4, value=f'=COUNTIFS({TC}!$B${first}:$B${last},A{r},{TC}!$K${first}:$K${last},"ไม่ผ่าน")')
    s.cell(row=r, column=5, value=f'=B{r}-C{r}-D{r}')
    s.cell(row=r, column=6, value=f'=IF(B{r}=0,0,C{r}/B{r})')
    n = len({a['file'] + a['title'] + a['project'] for a in auto if any(t.startswith('TC-') and next(c for c in CASES if c[0] == t)[1] == m for t in a['tcs'])})
    s.cell(row=r, column=7, value=n)
    for j in range(1, 8):
        c = s.cell(row=r, column=j); c.font = F; c.border = B; c.alignment = Alignment(horizontal='left' if j == 1 else 'center')
    s.cell(row=r, column=6).number_format = '0.0%'
    s.cell(row=r, column=7).font = Font(name=FONT, size=10, color='0000FF')
tr = SR + len(mods) + 1
s.cell(row=tr, column=1, value='รวม')
for j, col in enumerate('BCDE', 2): s.cell(row=tr, column=j, value=f'=SUM({col}{SR+1}:{col}{tr-1})')
s.cell(row=tr, column=6, value=f'=IF(B{tr}=0,0,C{tr}/B{tr})'); s.cell(row=tr, column=6).number_format = '0.0%'
s.cell(row=tr, column=7, value=f"=COUNTA('Automated Tests'!C{AH+1}:C{alast})")
for j in range(1, 8):
    c = s.cell(row=tr, column=j); c.font = FB; c.border = B; c.fill = GREY; c.alignment = Alignment(horizontal='left' if j == 1 else 'center')
s.cell(row=tr + 2, column=1, value='เทสต์อัตโนมัติ: ผ่าน').font = FB
s.cell(row=tr + 2, column=2, value=f"=COUNTIF('Automated Tests'!E{AH+1}:E{alast},\"ผ่าน\")")
s.cell(row=tr + 3, column=1, value='เทสต์อัตโนมัติ: ไม่ผ่าน').font = FB
s.cell(row=tr + 3, column=2, value=f"=COUNTIF('Automated Tests'!E{AH+1}:E{alast},\"ไม่ผ่าน\")")
s.cell(row=tr + 4, column=1, value='ประเภท Positive / Negative / ทั้งสอง').font = FB
s.cell(row=tr + 4, column=2, value=f'=COUNTIF({TC}!$E${first}:$E${last},"Positive")')
s.cell(row=tr + 4, column=3, value=f'=COUNTIF({TC}!$E${first}:$E${last},"Negative")')
s.cell(row=tr + 4, column=4, value=f'=COUNTIF({TC}!$E${first}:$E${last},"Positive/Negative")')
for rr in range(tr + 2, tr + 5):
    for j in range(2, 5): s.cell(row=rr, column=j).font = F; s.cell(row=rr, column=j).alignment = Alignment(horizontal='center')
s.cell(row=tr + 6, column=1, value='หมายเหตุ: คอลัมน์ "เทสต์อัตโนมัติ" นับจากการจับคู่เทสต์กับ Test Case ตอนสร้างไฟล์ (ตัวเลขสีน้ำเงิน) · เทสต์ 1 ตัวอาจตรวจได้มากกว่า 1 Test Case').font = Font(name=FONT, size=9, italic=True, color='475569')

# ── Sheet: ข้อมูลทดสอบ ──
d = wb.create_sheet('ข้อมูลทดสอบ')
d['A1'] = 'ข้อมูลทดสอบจาก seed (prisma/seed.ts, prisma/seed-store.ts) · รหัสผ่านทุกบัญชี 1234'; d['A1'].font = Font(name=FONT, size=12, bold=True)
blocks = [
 ('บัญชีพนักงาน (หลังร้าน /login)', [('ชื่อผู้ใช้', 16), ('ชื่อ', 22), ('บทบาท', 26), ('เมนูที่เข้าได้', 70)], [
   ('admin', 'กรภัทร ศรีวงศ์', 'ผู้ดูแลระบบ (admin)', 'ทุกเมนู'),
   ('manager', 'อรุณี ธนากร', 'ผู้จัดการ (manager)', 'แดชบอร์ด ยอดขาย คำสั่งซื้อ คูปอง ประกัน เคลม แชท ลูกค้า อนุมัติ Audit Log'),
   ('executive', 'ประภาส วงศ์ใหญ่', 'ผู้บริหาร (executive)', 'แดชบอร์ด ยอดขาย อนุมัติ Audit Log'),
   ('wiphada', 'วิภาดา รุ่งเรือง', 'พนักงานคลัง (storekeeper)', 'คลังสินค้า สินค้า คำสั่งซื้อ ประกัน เคลม แชท จัดซื้อ'),
   ('somchai', 'สมชาย สายชล', 'ช่างเทคนิค (itsupport)', 'เคลม ประกัน คลังสินค้า (ดูอย่างเดียว)'),
   ('pakorn', 'ปกรณ์ มีสุข', 'ช่างเทคนิค (itsupport)', 'เคลม ประกัน คลังสินค้า (ดูอย่างเดียว)'),
   ('itmanager', 'ธนภัทร เจริญสุข', 'หัวหน้าช่าง (itmanager)', 'เคลม ประกัน คลังสินค้า'),
   ('surachai, natthida', '-', 'พนักงานทั่วไป (ปิดใช้งานแล้ว)', 'เข้าสู่ระบบไม่ได้')]),
 ('บัญชีลูกค้า (หน้าร้าน /account/login)', [('อีเมล', 26), ('ชื่อ', 22), ('หมายเหตุ', 26), ('', 70)], [
   ('customer@example.com', 'มานี ใจดี', 'ลูกค้าตัวอย่างหลัก (cus-demo)', 'มีที่อยู่เชียงใหม่ · ใช้ใน /demo-shop'),
   ('buyer1@example.com – buyer6@example.com', 'ลูกค้าตัวอย่าง', 'มีประวัติคำสั่งซื้อ', 'ใช้ทดสอบหลายลูกค้า / แย่งสินค้า')]),
 ('คูปอง', [('โค้ด', 16), ('ประเภท', 22), ('เงื่อนไข', 26), ('หมายเหตุ', 70)], [
   ('WELCOME10', 'ลด 10%', 'สูงสุด ฿500 · คนละครั้ง', 'ลูกค้าใหม่'),
   ('SAVE300', 'ลด ฿300', 'ขั้นต่ำ ฿3,000 · จำกัด 100 ครั้ง', ''),
   ('EARLYBIRD', 'ลด 15%', 'สูงสุด ฿1,000 ขั้นต่ำ ฿5,000', 'หมดอายุแล้ว (ใช้ทดสอบกรณีใช้ไม่ได้)'),
   ('DAD5', 'ลด 5%', 'สูงสุด ฿1,000 ขั้นต่ำ ฿2,000', 'ช่วงวันพ่อ'),
   ('1212', 'ลด ฿1,212', 'ขั้นต่ำ ฿12,000 · คนละครั้ง', 'ช่วง 12.12'),
   ('NEWPC', 'ลด ฿500', 'ขั้นต่ำ ฿25,000', 'ช่วงปีใหม่')]),
 ('สินค้าและค่าระบบที่ใช้บ่อย', [('รายการ', 16), ('ค่า', 22), ('ที่มา', 26), ('หมายเหตุ', 70)], [
   ('CPU-R5-7600', 'AMD Ryzen 5 7600 ฿6,990', 'seed', 'ติดตาม Serial: CPU-R5-7600-SN0001…'),
   ('CPU-I5-14400F', 'Intel Core i5-14400F', 'seed', 'ไม่มีกราฟิกในตัว (ใช้ทดสอบจัดสเปค)'),
   ('MB-TUF-B650', 'เมนบอร์ด AM5', 'seed', 'ใช้ทดสอบ Socket ไม่ตรงกับ Intel'),
   ('ค่าส่ง', 'กทม.และปริมณฑล ฟรี · ต่างจังหวัด ฿150', 'src/lib/shipping.ts', 'ครบ ฿2,000 ส่งฟรีทั่วประเทศ'),
   ('เวลาชำระเงิน', '15 นาที', 'PAYMENT_EXPIRE_MINUTES', 'เลยเวลาแล้วคำสั่งซื้อหมดอายุ'),
   ('วงเงินอนุมัติ PR', '฿50,000', 'APPROVAL_LIMIT', 'เกินต้อง Manager + Executive'),
   ('รหัสผ่านพนักงาน', 'อย่างน้อย 8 ตัวอักษร', 'ระบบผู้ใช้', ''),
   ('ลิงก์ลืมรหัสผ่าน', 'ไม่เกิน 3 ครั้ง/บัญชี/ชั่วโมง', 'ระบบลืมรหัสผ่าน', ''),
   ('รูปที่อัปโหลด', 'jpg/png/webp/gif ไม่เกิน 5 MB สูงสุด 6 รูป', 'src/server/uploads.ts', 'ตรวจจากเนื้อไฟล์จริง')]),
]
r = 3
for title, hcols, rows in blocks:
    d.cell(row=r, column=1, value=title).font = Font(name=FONT, size=11, bold=True, color='1F3A8A'); r += 1
    header(d, r, hcols); r += 1
    for row in rows:
        for j, v in enumerate(row, 1):
            c = d.cell(row=r, column=j, value=v); c.font = F; c.border = B; c.alignment = WRAP
        r += 1
    r += 1
d.column_dimensions['A'].width = 34; d.column_dimensions['B'].width = 30; d.column_dimensions['C'].width = 32; d.column_dimensions['D'].width = 60

wb.save('../COREPICK-Test-Cases.xlsx')
print(len(CASES), 'cases', len(auto), 'automated', len(mods), 'modules')

# ── export for the thesis ──
st = {}
for a in auto:
    for t in a['tcs']:
        cur = st.get(t)
        st[t] = 'ไม่ผ่าน' if a['status'] != 'ผ่าน' or cur == 'ไม่ผ่าน' else 'ผ่าน'
json.dump({'run_date': '11 ธันวาคม 2569', 'auto_total': len(auto),
           'cases': [{'id': c[0], 'module': c[1], 'owner': c[2], 'title': c[3], 'type': c[4], 'data': c[7], 'expected': c[8], 'method': 'manual' if len(c) > 10 else 'auto', 'by': c[10]['by'] if len(c) > 10 else 'Playwright', 'status': c[10]['result'] if len(c) > 10 else st.get(c[0], 'ยังไม่ทดสอบ')} for c in CASES]},
          open('../build/tc.json', 'w'), ensure_ascii=False, indent=0)
print('cases', len(CASES), 'auto', len(auto), 'auto-tc pass', sum(1 for v in st.values() if v == 'ผ่าน'))
