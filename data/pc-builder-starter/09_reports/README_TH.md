# รายงาน cleaning

## นโยบายคัดชุดใช้งาน v1.5
08_cleaned มีเฉพาะรายการที่ไม่ติดธงตามกฎ clean ปัจจุบัน รายงาน issues/review_queue/duplicate_review ยังอ้างอิงข้อมูลก่อนคัดออกเพื่อการ audit
summary.output_rows และ counts นับเฉพาะรายการที่เก็บไว้; removed_records นับรายการที่ตัดจากชุดใช้งาน ไม่ได้ลบต้นฉบับ
input_rows = output_rows + removed_records; excluded_records.json เก็บรหัสสินค้า หมวด ชื่อ ที่มา และเหตุผลที่ตัดออก
ฟิลด์เสริมยังเป็น null ได้ เกณฑ์นี้ไม่ได้บังคับให้ทุกคอลัมน์มีค่า

ดู summary.json เป็นจุดเริ่มต้น แล้วค้น issues.json ด้วย part_id
changes.json เก็บค่าก่อน/หลัง; possible_duplicates.json เป็นกลุ่มรอตรวจ ไม่ได้ลบทิ้ง
ตั้งแต่ v1.5 สินค้าที่ติดธงถูกตัดออกจาก 08_cleaned โดยต้นฉบับยังเก็บไว้

## การตรวจรอบ 2026-10-27 (pipeline 1.2)

- duplicate_review.csv / duplicate_review.json ตรวจครบทุกกลุ่มใน possible_duplicates.json
- different_specs_keep_separate: มีค่าสเปกที่ไม่ว่างขัดกัน อาจเป็นคนละรุ่นย่อยหรือข้อมูลต้นทางผิด ยังไม่ยืนยันว่าไม่ซ้ำ
- equivalent_specs_review_identity: คอลัมน์สเปกเท่ากัน แต่ยังไม่ใช่หลักฐานยืนยันว่าเป็นสินค้าตัวเดียวกัน
- incomplete_specs_review: ต่างกันเฉพาะค่าที่ขาด ต้องตรวจเพิ่ม
- ทุกสถานะใช้ action=keep_all_records ไม่มีการรวมรหัสหรือลบสินค้าอัตโนมัติ
- review_queue.csv เป็นคิวตรวจรายฟิลด์ เปิดกรองใน Excel ได้ เช่น category=case / field=supported_power_supply_form_factors
- การจัดกลุ่มไม่ใช่การแก้สเปก และไม่ลดจำนวน possible_duplicate_groups เพื่อปิดปัญหาโดยไม่มีหลักฐาน
- เพิ่มค่าที่อ้างอิงเอกสาร NZXT H510 Series เฉพาะ MPN มาตรฐานที่ระบุในหน้า official; รุ่นลายพิเศษไม่ถูกเหมารวม
- จำนวนที่ยังต้องตรวจจริงดู records_with_issues และ enrichment.unresolved_field_tasks ใน summary.json

## การแก้ทีละเคส 2026-10-27 (pipeline 1.3)

1. ปีเปิดตัวผิดปกติ: ตรวจทั้งชุด พบ 94 รายการ (ไม่ใช่เฉพาะกลุ่มเดิมที่ติดธง) แก้ปีจากผู้ผลิต 2 รายการ ส่วนที่เหลือเปลี่ยนเป็น null และเก็บค่าเดิมใน issues/changes; การเปลี่ยนเป็น null ยังไม่ใช่การค้นพบปีที่ถูกต้อง
2. Intel i7-7820X: 20117 → 2017 ตาม Launch Date Q2 2017 จาก Intel
3. AMD Threadripper 7970X: 0 → 2023 ตามประกาศวันวางจำหน่ายจาก AMD
4. ชื่อ form factor: XL ATX / Thin Mini-ITX / Mini DTX ใช้รูปแบบเดียวกันทั้ง scalar และรายการ โดยไม่รวมประเภทที่ต่างกัน
5. DeepCool CH510 WH รหัส R-CH510-WHNNE1-G-1: เติมฟิลด์ที่ขาดตามสเปกผู้ผลิตตรงรุ่น เก็บ URL และวันที่ใน verified_corrections.json; ไม่ได้ทดสอบความเข้ากันได้ของชุดประกอบ

คิวที่ยังไม่จบยังอยู่ใน review_queue.csv/json รวมปีที่ไม่ทราบหลัง normalization อย่านับจำนวนค่าที่เปลี่ยนเป็นจำนวนสินค้าที่แก้ครบแล้ว

### รอบต่อเนื่อง: สเปกเคสจากผู้ผลิต
- เพิ่มหลักฐานตรงรุ่นสำหรับ InWin A5, DeepCool MACUBE 310 WH, KOLINK KLM-003, MSI MPG GUNGNIR 211R AIRFLOW PZ, MSI MAG PANO 100R PZ, COUGAR DarkBlader X5 White และ Fractal North Momentum Edition FD-C-NOR1C-05
- น้ำหนักใช้ net weight ไม่ใช้ gross shipping weight; แปลง kg เป็น lb ตาม schema เคส พร้อมสูตรใน note ค่าประมาณของผู้ผลิตยังถือเป็นค่าประมาณ
- แก้ URL ผู้ผลิตของ MAG PANO 100R PZ ที่เดิมชี้ไป MAG PANO M100R PZ ซึ่งเป็นคนละรุ่น
- ไม่เติมประเภท PSU ของ DarkBlader X5 จากการเดารูปทรง เพราะหน้า official ที่ตรวจไม่ได้ระบุประเภทโดยตรง
- หน้า Torrent White ที่ redirect ไปแสดง SKU FD-C-TOR1A-03 ไม่ตรง record FD-C-TOR1A-07 จึงยังไม่ใช้เติมสเปกของ record นั้น
- URL Meshify 2 Lite เดิม redirect ไปหน้ารวมสินค้า จึงยังไม่ใช้เป็นหลักฐานสเปกตรงรุ่น

### รอบขยาย v1.4
- ขยาย GPU memory bus จากแหล่งผู้ผลิต โดยจับคู่ chipset manufacturer + chipset + VRAM + memory type ทั้งสี่ค่า และเพิ่มกฎชื่อที่มีความจุท้ายชื่อแบบเจาะจง ไม่ fuzzy match
- หลักฐานระดับ configuration ไม่ใช่การยืนยัน custom board ทุกฟิลด์ และไม่ใช้เติม connector/clock/ขนาด/กำลังไฟ
- ตรวจจากเอกสารผู้ผลิตแล้วเติมข้อมูล Seagate ST12000DM0007 (HDD 12TB) และ ADATA ASU800SS-2TT-C (SATA SSD 2TB); storage_unknown จึงเหลือศูนย์ โดย part_id และยอดรวมคงเดิม
- พบการเทียบ donor ที่ผิดเพียงลำดับรายการรองรับ เช่น [SFX, SFX-L] กับ [SFX-L, SFX] แก้ให้เทียบเป็นชุดเฉพาะฟิลด์รายการประเภทที่รองรับ ไม่เปลี่ยน multiplicity ของขั้วต่อไฟ
- แก้ false conflict ใน duplicate review เมื่อ object ต่างเพียงลำดับ key หรือค่าตัวเลข 1 กับ 1.0
- คิว cooler ใช้ source field path ให้ตรงกัน จึงรวมปัญหาของฟิลด์เดียวไว้ใน task เดียว ไม่ใช่นับว่าค้นพบค่าที่ขาดแล้ว
- การเติม manufacturer ของ storage ที่เดิมขาด อาจทำให้ค้นพบกลุ่ม manufacturer+MPN ซ้ำเพิ่ม ไม่ได้ลบกลุ่มเพื่อให้ตัวเลขลด
- source_review_log.json ใน 05_manual_data บันทึกเฉพาะแหล่งที่ลองแล้วและเหตุผลที่ยังใช้ไม่ได้ ไม่ได้อ้างว่าตรวจเว็บครบทุกแหล่งหรือว่าคิวที่เหลือตันทั้งหมด
- เติมความสูง RAM Corsair อีก 12 รายการจากตาราง manufacturer dimensions ซึ่งจำแนกด้วย prefix SKU และ DDR generation; ไม่ใช้ค่า CMP แบบถอด top bar กับสินค้า stock
