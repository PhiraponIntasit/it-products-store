# ต้นฉบับเล่มปริญญานิพนธ์ (branch นี้ไม่ merge เข้า main)

ผลลัพธ์ล่าสุดอยู่ใน `output/`: `IT-Products-Store-Thesis_4.pdf` (119 หน้า; `_3` 118 หน้าอยู่ในประวัติ git), `.docx` และ `COREPICK-Test-Cases.xlsx` (135 กรณี)

## โครงสร้าง
| ไฟล์ | หน้าที่ |
|---|---|
| `build/body.txt` | เนื้อหาบทที่ 1–5 (markup ด้านล่าง) |
| `build/tail.txt` | บรรณานุกรม และภาคผนวก ก–ค |
| `build/gen.js` | สร้าง `build/thesis.docx` (docx-js) · หน้าต้นเล่มอยู่ในไฟล์นี้ (ปก ใบรับรอง บทคัดย่อ กิตติกรรมประกาศ) |
| `build/pages.py` | อ่าน `thesis.pdf` แล้วเขียน `pages.json` = เลขหน้าของสารบัญ / สารบัญรูป / สารบัญตาราง |
| `build/media/` | รูปทั้งหมด (`i-0NN` = รูปจากเล่มเดิม, `f*`/`n_*` = ภาพหน้าจอใหม่, `fig9_new`/`fig11_new` = ER และสถาปัตยกรรมที่แก้แล้ว) |
| `tables2.json` | Data Dictionary ที่ดึงจากเล่มเดิม (ตาราง CustomerPasswordReset อยู่ใน gen.js) |
| `build/tc.json` | Test Case + ผล สำหรับหัวข้อ 4.3 และภาคผนวก ค (สร้างโดย `tc/build.py`) |
| `tc/cases.py` | Test Case ทั้งหมด · กรณีที่มีองค์ประกอบที่ 11 (dict) คือทดสอบด้วยมือ/สคริปต์ |
| `tc/build.py` | อ่าน `results.json` (Playwright reporter=json) → `COREPICK-Test-Cases.xlsx` และ `build/tc.json` · ทุกเทสต์อัตโนมัติต้องจับคู่กับ Test Case (assert) |
| `aitest/` | Claude API จำลอง (`mock.mjs`, พอร์ต 4010) + สคริปต์ `run.js` ของ TC-AI-01…06 |
| `shots-scripts/` | สคริปต์ Playwright ที่ใช้ถ่ายภาพหน้าจอ (viewport 1280×800, DPR 1.25 → 1600×1000) |

## Markup ใน body.txt / tail.txt
- `# บทที่ N|ชื่อบท` บทใหม่ · `#! ชื่อ` บทไม่มีเลข (บรรณานุกรม ภาคผนวก)
- `## หัวข้อ` (เข้าสารบัญ) · `### หัวข้อย่อย` · `!h4 ข้อความหนา`
- `- ` bullet · `1. ` ข้อมีเลข · ขึ้นต้น 4 ช่องว่าง = บรรทัดคำสั่ง · `!ref ` รายการบรรณานุกรม
- `!fig key|ไฟล์|คำบรรยาย` · `!table key|ความกว้าง(pt),...|คำบรรยาย` ตามด้วยแถว `| a | b` (`~` = ขึ้นบรรทัดในช่อง, `^` = รวมกับช่องบน)
- `!dict ตาราง|คำบรรยาย` · `!tcsummary` / `!tccover` / `!tclist` สร้างจาก tc.json
- อ้างอิงในข้อความ: `{fig:key}` → "รูปที่ N", `{tbl:key}` → "ตารางที่ N" · ตัวเลขทดสอบ `{TC_TOTAL}` `{AUTO_TOTAL}` ฯลฯ มาจาก tc.json

## สร้างเล่ม
```bash
# ฟอนต์สำหรับ render PDF: TH Sarabun New จาก npm (ISC) แต่ตัวอักษรใหญ่กว่าฟอนต์จริง ~1.53 เท่า ต้องปรับ unitsPerEm
npm pack font-th-sarabun-new && tar xzf font-th-sarabun-new-1.0.0.tgz && mkdir -p ~/.fonts && cp package/fonts/*.ttf ~/.fonts/
pip install fonttools && python3 -c "
from fontTools.ttLib import TTFont; import glob,os
for f in glob.glob(os.path.expanduser('~/.fonts/THSarabunNew*-webfont.ttf')):
    t=TTFont(f); t['head'].unitsPerEm=3125; t.save(f)" && fc-cache -f

cd thesis/build
node gen.js                       # รอบแรก เลขหน้าในสารบัญเป็น 0
soffice --headless --convert-to pdf thesis.docx && python3 pages.py
node gen.js pages.json && soffice --headless --convert-to pdf thesis.docx && python3 pages.py   # ทำซ้ำจน pages.json ไม่เปลี่ยน
```
(ไฟล์ .docx ระบุแค่ชื่อฟอนต์ เครื่องที่ติดตั้ง TH Sarabun New จริงจะแสดงตามเล่มเดิม)

## อัปเดตผลทดสอบ
รันชุดเทสต์บนฐานข้อมูลใหม่ (`prisma migrate deploy` + `db seed`, ตั้ง env แบบ `.github/workflows/e2e.yml`):
`E2E_BASE_URL=http://localhost:3000 npx playwright test --trace off --reporter=json > thesis/results.json`
แล้ว `cd thesis/tc && python3 build.py` (แก้ RUN_DATE / COMMIT และวันที่ใน export ท้ายไฟล์ก่อน) แล้วสร้างเล่มใหม่

## ข้อมูลที่ยังควรตรวจ
- ตารางที่ 10 (หัวข้อ 2.5): คอลัมน์ JIB ตรวจจากหน้าเว็บไซต์ร้านโดยตรงแล้ว (11 ธ.ค. 2569) · Advice, iHAVECPU, BaNANA ตอบ HTTP 403 (Cloudflare "Sorry, you have been blocked") ทั้งจากเบราว์เซอร์ใน session และจากเครื่องมือ fetch จึงยังไม่ได้ยืนยัน ควรเปิดจากเครื่องของคณะผู้จัดทำแล้วแก้ช่อง "ไม่พบ" และหมายเหตุ ¹
- เครื่องมือจัดสเปคของ JIB ต้องใช้ jQuery จาก cdnjs (proxy ของ session บล็อก) จึงตรวจผ่าน endpoint `pcsetspec/load_product/mainboard` ก่อน/หลัง `pcsetspec/set_product` (เลือก Ryzen 5 9600X → เหลือเมนบอร์ด AM5 64/64 รายการ)
- TC-PROD-01 ตรวจซ้ำด้วย Playwright แบบอ่านอย่างเดียว (11 ธ.ค. 2569) · TC-PROD-02…04: ผลยืนยันโดยคณะผู้จัดทำบนระบบจริง (10–11 ธ.ค. 2569)
