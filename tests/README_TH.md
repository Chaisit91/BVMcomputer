# Test cases สำหรับ clean data, ML และระบบจัดสเปค

## รันการตรวจทั้งหมดพร้อมรายงานผล

```powershell
.tmp/python/python.exe -B scripts/testing/run_validation.py
```

รัน unit/regression, เป้าหมายจัดสเปค, HTTP/CLI/stdin, schema/CSV/FK/ข้อมูลจริง/ML
รวมตรวจ syntax และ `clean_catalog --check` ใน temp พร้อมตรวจว่าการรันทดสอบไม่แก้ข้อมูลจริง
ไม่เรียกเครือข่าย ไม่แก้หน้าเว็บ และไม่ฝึกโมเดลใหม่

ผลอยู่ใน [รายงานภาษาไทย](../docs/testing/validation_report_TH.md),
[ผลทุกเคส JSON](../docs/testing/validation_results.json),
[request/expected/actual](../docs/testing/scenario_results.json) และ [JUnit](../docs/testing/junit.xml)
exit code 0 เฉพาะเมื่อผ่านและไม่มี skip; ข้อมูลไม่พอยืนยัน hardware เป็นช่องว่างแยกจากผลโค้ด

- `test_builder_goals.py`: เริ่มจากทุกคู่หมวด 72 คู่, เพิ่มครบ 9 หมวด, เปลี่ยนสินค้า/งบ,
  ตัวแรงที่ใส่ไม่ได้, strict/unknown, ลำดับการเลือก, ขอบเขตขนาด/ไฟ และ M.2 oracle 216 รูปแบบ
- `test_transport_and_feeds.py`: HTTP contract/error/body boundary, price freshness/stock/conflict,
  และเรียก CLI/bridge จริงผ่าน subprocess
- `test_artifact_acceptance.py`: ตรวจ optional fields ทุกแถว, dictionary/coverage,
  relations/CSV/FK/input hashes, สร้าง relations ซ้ำใน temp และแนะนำจากข้อมูลจริงทั้ง 9 หมวด
- `test_prediction_guards.py`: fault injection NaN/Infinity, log transform, domain/missing features,
  และการเลือก measured ก่อน predicted

fixture ที่เป็นตัวเลขราคา/กำลังไฟ/คะแนนเป็นข้อมูลสังเคราะห์ ระบุแยกจาก catalog/โมเดลจริงในรายงาน
เทสผ่านไม่ยืนยัน BIOS/ความร้อน/สายไฟ/การประกอบจริง และยังไม่ทดสอบเว็บที่อยู่นอกส่วนนี้

## Schema และตารางความสัมพันธ์ v1.6

`test_catalog_extensions.py` ตรวจ nullable typed fields, หน่วย RAM, nested evidence,
conditional radiator/GPU/RAM clearance, 12V-2x6, QVL/BIOS, slot double booking/resource sharing,
ตารางว่างที่ยังมี schema และการเรียง benchmark หมวดอื่นที่คะแนนน้อยดีกว่า

```powershell
.tmp/python/python.exe -B -m unittest discover -s tests -p test_catalog_extensions.py -v
```

## ตัวคัดอุปกรณ์และการเชื่อม Backend

- `test_pc_builder.py`: PC01–PC20 ตรวจ socket/BIOS, RAM, case, cooler, PSU/สายไฟ,
  งบกำลังไฟ, M.2 assignment แบบไม่ greedy, storage หลายลูก, เปลี่ยนรายการ, missing/NaN และการเรียงคะแนน
- `test_builder_service.py`: API01–API11 ตรวจคำขอ JSON, HTTP จริง, pagination, ข้อมูลผิด,
  ป้องกันส่งคะแนน/สเปกมาทับ, หลักฐานตรง ID, ราคาเก่า/stock/งบ, โหลดโมเดลและ domain guards
- เทสโมเดลจริงต้องมี CatBoost และ scorer artifact; ถ้ายังไม่ได้ติดตั้งจะ skip เฉพาะกลุ่มนั้น
- `scripts/pc_builder/integration_demo.py` ทดลองข้อมูลจริงครบ 9 หมวดและสร้าง request/response ตัวอย่าง

```powershell
.tmp/python/python.exe -B -m unittest discover -s tests -p 'test_*builder*.py' -v
```

ดู [วิธีเชื่อม API](../docs/pc-builder-api_TH.md) และขอบเขตที่ยังต้องยืนยันก่อนประกอบจริง

## เทสชุดข้อมูลใช้งานจริง

แยกอยู่ใน `test_cleaned_dataset.py` เป็นการอ่านข้อมูลเพื่อตรวจสอบเท่านั้น ไม่แก้ไฟล์ ไม่เรียกเว็บ และไม่รัน pipeline ทับข้อมูล

| เคส | สิ่งที่ตรวจ | เงื่อนไขผ่าน |
|---|---|---|
| TC01 | จำนวนรายการ | จำนวนรายหมวดและยอดรวมตรง summary; เก็บไว้ + ตัดออก = ต้นฉบับ |
| TC02 | รหัสสินค้าและการคัดออก | ไม่มี ID ซ้ำ ไม่มีรายการหาย และรายการเก็บไว้ไม่ปนรายการตัดออก |
| TC03 | สถานะชุดใช้งาน | ทุกแถวเป็น no_issues_detected และไม่มี quality_issue_codes |
| TC04 | เหตุผลที่ตัดออก | ทุกรายการมีเหตุผลตรงกับ issues.json และไม่มี issue ที่ตกหล่นจากรายการตัดออก |
| TC05 | Schema | คอลัมน์และชนิดค่าของทุกแถวตรง schema ของหมวด |
| TC06 | JSON เทียบ CSV | จำนวนแถว ลำดับ และค่าตรงกัน รวม null, ศูนย์, list และ object |
| TC07 | ที่มา | ID ถูกแบบ UUID และย้อนกลับไปยัง source category, commit และรหัสต้นฉบับได้ |
| TC08 | ไฟล์ผลลัพธ์เก่าค้าง | ทุกหมวดมี JSON/CSV/schema ครบชุด และไม่มีไฟล์หมวดว่างค้าง |

เกณฑ์นี้ตรวจตามสัญญาของชุด clean ปัจจุบัน ไม่บังคับให้ฟิลด์เสริมทุกช่องมีค่า และไม่ยืนยันสเปกกับผู้ผลิตหรือทดสอบความเข้ากันได้

## เทส protocol ML แยกต่างหาก

`test_ml_protocol.py` ตรวจ ML01–ML12: การจับคู่ชื่อ, GPU ต่างความจุ, target ที่วัดจริง, multi-GPU, CPU threads/socket, เวอร์ชันทดสอบ, การแบ่งกลุ่มไม่รั่ว, whitelist ฟีเจอร์, เกณฑ์เลือกจำนวนโมเดล, ค่าคะแนนที่ใช้ไม่ได้, ผลครบทุกโมเดล และ prediction ที่มาจาก holdout จริง

เทสเหล่านี้ตรวจความถูกต้องของวิธีทดลอง ไม่ได้แปลว่าโมเดลทำนายแม่น ผลการฝึกจริงและการเปรียบเทียบโมเดลอยู่ใน `data/pc-builder-starter/10_ml/RESULTS.md`

## เทสกฎ clean และกรณีจำลอง

- `test_clean_catalog.py`: ปีเปิดตัว การจัดรูปแบบ การคัดรายการผิดออก การย้ายหมวด และคิวตรวจ cooler
- `test_enrichment.py`: การเติมค่าจากหลักฐาน การกันผิดรุ่น การรักษาค่าขั้วต่อ และตรวจตาราง GPU reference
- `test_duplicate_review.py`: การแยกรุ่นซ้ำ ข้อมูลขาด และการกัน false conflict

เทสกฎใช้โฟลเดอร์ชั่วคราว ส่วนเทสชุดข้อมูลจริงอ่านจาก `data/pc-builder-starter` จึงควรสร้างชุด cleaned ให้เสร็จก่อน

## วิธีรันจาก root โปรเจกต์ใน PowerShell

รันทั้งหมด:

```powershell
.\.tmp\python\python.exe -B -m unittest discover -s tests -v
```

รันเฉพาะเทสชุดข้อมูลจริง 8 เคส:

```powershell
.\.tmp\python\python.exe -B tests/test_cleaned_dataset.py
```

รันเฉพาะ TC06:

```powershell
.\.tmp\python\python.exe -B tests/test_cleaned_dataset.py CleanedDatasetTests.test_tc06_csv_matches_json_without_losing_lists_or_zeroes -v
```

ถ้าติดตั้ง Python 3.10+ ไว้แล้ว ใช้ `python` แทน `.\.tmp\python\python.exe` ได้ ไม่ต้องติดตั้ง library เพิ่ม

การตรวจว่าผล pipeline รันซ้ำได้ตรงกันยังเป็นอีกคำสั่งหนึ่ง:

```powershell
.\.tmp\python\python.exe -B scripts/data/clean_catalog.py --check
```
