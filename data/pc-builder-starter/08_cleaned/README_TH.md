# ชุดสเปกที่ผ่านการเตรียมข้อมูล v1.6

## คอลัมน์และตารางเพิ่มเติม v1.6

- เพิ่ม typed optional fields สำหรับ power profile, RAM MT/s, GPU dimensions,
  radiator/fan/RAM clearance และ PSU +12V/12V-2x6; ข้อมูลไม่มีหลักฐานเป็น null
- เติมค่าจาก `05_manual_data/compatibility_evidence.json` พร้อม provenance ใน compatibility_evidence
- schema ระบุชนิดที่รองรับแม้ทั้งคอลัมน์ยังเป็น null ไม่อนุมาน MT/s จากช่อง speed เดิม
- จำนวน retained/excluded ไม่เปลี่ยนเพียงเพราะเพิ่มคอลัมน์เสริม
- รายชื่อและคอลัมน์จริง: [dataset_columns_TH.md](../../../docs/dataset_columns_TH.md)
- ตาราง CPU support/slots/slot sharing/benchmark: [11_relations](../11_relations/README_TH.md)
- สร้าง catalog ใหม่ด้วย `python scripts/data/clean_catalog.py` แล้วสร้างตารางด้วย `python scripts/data/relation_tables.py`

## ชุดใช้งานตั้งแต่ v1.5
- 08_cleaned เก็บเฉพาะรายการที่ quality_issue_codes ว่าง ตามกฎ clean ปัจจุบัน
- รายการติดธงถูกตัดออกจาก JSON/CSV ทุกหมวด; schema และ coverage คำนวณจากรายการที่เหลือ
- รายชื่อที่ตัดออกพร้อมเหตุผลอยู่ใน ../09_reports/excluded_records.json; ข้อมูลต้นฉบับ 01_raw และ 02_catalog ยังเก็บไว้
- รันซ้ำจะกรองเหมือนเดิม ถ้าแก้ข้อมูลจนผ่านกฎ รายการจะกลับเข้าชุดใช้งานได้
- ฟิลด์เสริมที่ต้นทางไม่ระบุยังเป็น null ได้ เกณฑ์นี้ไม่ได้บังคับให้ทุกคอลัมน์มีค่า และยังไม่ได้ยืนยันตัวตนของรายการอาจซ้ำ
- issues/review_queue/duplicate_review เป็น audit ของข้อมูลทั้งหมดก่อนคัดออก

## ใช้ชุดไหน
แอปควรอ่าน 08_cleaned/<category>/parts.json แทน 02_catalog
CSV มีคอลัมน์ตรงกับ JSON; ค่า list/object ใน CSV เป็น JSON text, ช่องว่างเป็น null
ทุก record ในหมวดเดียวกันมีคอลัมน์ชุดเดียวกัน; schema.json กำหนด contract ของ record
ไม่สร้างคอลัมน์ราคา/FPS/BIOS ปลอม ข้อมูลเหล่านี้ต้องใช้ตารางแยกและแหล่งจริง

## หมวด
cpu, gpu, motherboard, ram, psu, cpu_cooler, case, ssd, hdd, sshd
Storage แยกจาก storage_type ที่ระบุเท่านั้น ไม่เดาจากชื่อ
CPU อื่นนอก AM4/AM5/LGA1700 ที่ผ่านกฎ clean ยังเก็บไว้ โดย demo_scope=other_or_unknown
RAM แยก module_format เป็น DIMM/SO_DIMM เฉพาะเมื่อ form_factor ระบุ
Cooler แยก cooler_type=air/liquid/unknown จาก water_cooled ที่เป็น boolean จริง

## คอลัมน์
- part_id: opendb_id เดิม ไม่ใช้ชื่อ/part number เป็น primary key
- name, manufacturer, manufacturer_url: คอลัมน์อ่านง่าย พร้อมคง metadata แยกไว้
- source_record, source_commit, source_category, pipeline_version: provenance
- nested fields ใช้ __ เช่น metadata__part_numbers; ต้นทางทุกฟิลด์มี mapping ใน data_dictionary.json
- ทุก leaf field ตาม schema ต้นทางมีคอลัมน์ แม้ทั้งหมวดไม่มีค่า
- list เช่น cpu_sockets และขั้วต่อยังเป็น list ไม่แตกเป็นจำนวนคอลัมน์ไม่แน่นอน
- ไม่มีการรวม/ลบ duplicate records อัตโนมัติ

## ความหมายของคุณภาพข้อมูล
quality_status=no_issues_detected หมายถึงไม่พบปัญหาจากกฎ cleaning ชุดนี้เท่านั้น
needs_review หมายถึงมี quality_issue_codes ให้ตรวจใน 09_reports/issues.json
ข้อมูลที่ไม่มีเป็น null; [] ที่ต้นทางส่งมาไม่ยืนยันว่าไม่รองรับ ให้กฎ compatibility ถือว่ายังไม่ทราบหากต้องใช้รายการนี้
ศูนย์ของความยาว/ความจุ/กำลัง PSU/จำนวนช่อง RAM ที่ต้องเป็นบวก เปลี่ยนเป็น null พร้อม log
ศูนย์ของ connector, cache และจำนวน E-core คงไว้ ไม่ถือว่าผิดโดยอัตโนมัติ
ตัวเลข clock บางช่องยังเป็นศูนย์จากต้นทาง ห้ามใช้เป็นค่าประสิทธิภาพจริงโดยไม่ตรวจเพิ่ม
คำว่า None ในฟิลด์ข้อความคงไว้ เพราะอาจแปลว่าไม่มีฟีเจอร์ ไม่ใช่ข้อมูลหาย
ชื่อ/ข้อความที่ต้นทางเสียหายไม่ซ่อมด้วยการเดา
ตรวจชนิดข้อมูลระดับ leaf ตาม upstream schema; ไม่ใช่การยืนยันความถูกต้องของค่ากับผู้ผลิต

## หน่วยและข้อจำกัด
ชื่อคอลัมน์หลักระบุหน่วยที่ยืนยันได้จาก schema; ดู source_path/description เพิ่มใน dictionary
source_speed_mhz เก็บค่าต้นทาง RAM ตาม schema ที่เขียน MHz; ยังไม่เปลี่ยนหรือรับรองเป็น MT/s
source_effective_memory_clock_mhz ของ GPU อาจใช้ความหมาย clock ต่างกันในต้นทาง จึงไม่ใช้จัดอันดับโดยตรง
source_weight_lb ของเคส กับ source_weight_g หมวดอื่น เก็บตามหน่วย schema แต่ยังไม่แปลง
น้ำหนักทุกค่าที่มีถูก flag ให้ตรวจ เพราะบางรายการดูผิดหน่วย ต้องอ้างผู้ผลิตก่อนใช้งาน
tdp_w ไม่ใช่กำลังไฟสูงสุดทั้งเครื่อง; power_limit_source_w เก็บค่าช่อง ppt ต้นทาง ไม่รับรองว่าเป็น PPT ของทุกค่าย
socket ตรงกันไม่พอยืนยัน CPU support/BIOS; ยังไม่มี BIOS/CPU support ที่ตรวจจากผู้ผลิต
ยังไม่รับรองระยะหม้อน้ำ/สาย GPU, การแชร์เลน และคุณภาพ PSU
Blender benchmark ยังไม่ได้ clean/join; ไม่ใช้เป็นคะแนนเกม

## รายงาน
../09_reports/summary.json: จำนวนเข้าออก ปัญหา และ hash inputs
../09_reports/issues.json: ปัญหารายสินค้า/ฟิลด์พร้อมค่าต้นทาง
../09_reports/changes.json: ค่าก่อน/หลังและเหตุผลการแปลง
../09_reports/possible_duplicates.json: manufacturer + part number ซ้ำ ต้อง review ไม่ใช่ยืนยันว่าซ้ำ
../09_reports/column_coverage.csv: จำนวนค่าที่ไม่ว่างต่อคอลัมน์ ไม่ใช่คะแนนความถูกต้อง

## ทำซ้ำจาก root โปรเจกต์
python scripts/data/clean_catalog.py
python scripts/data/clean_catalog.py --check
python -m unittest discover -s tests -p "test_clean_catalog.py"
ใช้ Python 3.10+ standard library ไม่มี dependency เพิ่ม
--check สร้างผลใหม่ใน temp และเทียบ hash ทุก output เพื่อยืนยัน reproducibility
schema.json เป็น output contract ที่สร้างจาก source schema + ชนิดที่พบ ไม่ใช่หลักฐานว่า upstream ถูกต้องทุกค่า
ต้นฉบับ 01_raw และ 02_catalog ไม่ถูกแก้ไข; ไม่มีการ stage/commit
สิทธิ์ข้อมูล BuildCores ยังคง CC BY-NC-SA 4.0 ดู ../licenses/

## การเติมข้อมูล v1.1
- verified_corrections.json ใน 05_manual_data เก็บการแก้ค่าจากหน้า official ตรง part ID และ MPN พร้อม URL/วันที่/เงื่อนไข
- gpu_reference_rules.json เติมได้เฉพาะ memory_bus โดยต้องตรง chipset_manufacturer, chipset, VRAM และ memory_type ทุกค่า ไม่ใช้กับขนาดการ์ดหรือขั้วต่อไฟ
- ค่าจาก official_reference_configuration คือสเปก configuration อ้างอิง ไม่ใช่การตรวจการ์ด custom แต่ละใบ; อย่านับเป็นการยืนยันสินค้าทุกฟิลด์
- exact_manufacturer_mpn_consensus เติมจาก record อื่นเมื่อผู้ผลิต/MPN ตรง และสเปกแยกรุ่นไม่ขัดกัน พร้อมเก็บ donor IDs; manufacturer_verified=false
- หาก donors ให้ค่าขัดกัน หรือค่าที่มีขัดกับ reference ให้คงข้อมูล/unknown และติด conflicting_enrichment_evidence ไม่เลือกทับอัตโนมัติ
- enrichment_evidence, manufacturer_verified_fields, inherited_fields อธิบายที่มาของค่าที่เติม; อ่าน method ประกอบเสมอ
- ยังมี needs_review และรายการอาจซ้ำ; ห้ามถือว่าการลดจำนวน issue คือการยืนยัน compatibility ทั้งชุด
- รายการ unresolved ทุกฟิลด์อยู่ใน 09_reports/review_queue.json แยก priority compatibility/supplemental พร้อมชื่อรุ่น/MPN/ลิงก์ผู้ผลิตถ้ามี
- น้ำหนัก/memory bus/CPU PPT บางรายการเป็นข้อมูลเสริม ไม่ควรปิดการแสดงสินค้าทั้งตัวเพียงเพราะฟิลด์นี้ขาด แต่กฎใดที่ต้องใช้ค่าที่ขาดต้องให้ unknown
- ทดสอบทั้งหมดด้วย python -m unittest discover -s tests

## การตรวจเพิ่มเติม v1.2
- เพิ่มฟิลด์เติมจาก exact-MPN โดยฟิลด์ใหม่ต้องมีสเปกแยกรุ่นครบและตรงกันทุกค่า; เก็บหลักฐาน donor เช่นเดิม
- เพิ่ม manufacturer corrections จากเอกสาร NZXT H510 Series พร้อม URL/วันที่และหน่วย
- ดูผลแยกกลุ่มที่อาจซ้ำใน ../09_reports/duplicate_review.csv และคิวแก้สเปกใน ../09_reports/review_queue.csv
- ยังไม่มีการลบหรือรวมสินค้า; รายการสเปกตรงกันยังต้องยืนยันตัวตน ส่วนสเปกขัดกันต้องตรวจว่าคนละรุ่นหรือข้อมูลผิด

## การตรวจเพิ่มเติม v1.3
- ปีเปิดตัวต้องเป็นจำนวนเต็มในช่วง 1900 ถึงปีเก็บข้อมูลใน manifest + 1 (รองรับสินค้าประกาศล่วงหน้า)
- ค่าปีผิดปกติเปลี่ยนเป็น null พร้อม invalid_release_year และค่าเดิมใน issues.json; ไม่เดาปีจากตัวเลขที่พิมพ์ผิด
- ขอบเขตปีอิงวันที่เก็บชุดข้อมูล ไม่อิงนาฬิกาเครื่อง เพื่อให้รันซ้ำได้ผลเดิม
- แก้ปี i7-7820X และ Threadripper 7970X ด้วยหลักฐานผู้ผลิตใน verified_corrections.json
- จัดรูปแบบชื่อฟอร์มแฟกเตอร์ XL ATX / Thin Mini-ITX / Mini DTX ให้สม่ำเสมอ โดยไม่เปลี่ยนความหมาย
- จำนวน needs_review อาจเพิ่มเพราะตรวจพบปัญหาที่กฎรุ่นก่อนยังไม่ครอบคลุม ไม่ได้แปลว่าข้อมูลเสียเพิ่ม

## การตรวจเพิ่มเติม v1.4
- ขยาย memory_bus configuration จากตารางผู้ผลิตสำหรับ GPU รุ่นเก่าและรุ่นที่มีความจุ VRAM ต่อท้ายชื่อ; ทุกกฎระบุ manufacturer/chipset/VRAM/type ตรงทุกค่า ไม่จับชื่อบางส่วน
- official_reference_configuration ยังเป็นหลักฐานระดับ configuration ไม่ใช่การตรวจการ์ดแต่ละใบ; ไม่ใช้เติมขนาดการ์ด ขั้วต่อไฟ กำลังไฟ หรือ clock
- storage_unknown สองรายการยืนยันจาก datasheet ตรง MPN แล้ว: Seagate ST12000DM0007 เป็น HDD 12 TB และ ADATA ASU800SS-2TT-C เป็น SATA SSD 2 TB (แปลง TB เป็น GB ฐานสิบ)
- หมวด storage_unknown ไม่มี record เหลือ จึงไม่มี parts.json/csv/schema.json ของหมวดนั้น ผลลัพธ์เก่าที่ pipeline สร้างจะถูกล้างเมื่อหมวดว่าง โดยไม่แตะข้อมูลต้นฉบับ
- คิว cooler ใช้ source path height/radiator_size สม่ำเสมอ แทนการใช้ชื่อคอลัมน์ output ปนกัน; issue ของฟิลด์เดียวจึงอยู่ task เดียว
- ตรวจกลุ่มซ้ำด้วยค่าเชิงโครงสร้าง ไม่ใช้ repr ซึ่งอาจต่างเพียงลำดับ key ใน object หรือ 1 กับ 1.0
- การเทียบ donor ของรายการประเภทที่รองรับไม่สนลำดับ/ค่าซ้ำ เช่น SFX กับ SFX-L แต่ยังคงจำนวนรายการขั้วต่อไฟ
- ความสูง RAM Corsair ที่เติมอ้างอิงตารางมิติทางการตาม prefix SKU และ DDR generation; DOMINATOR TITANIUM ใช้ความสูงเมื่อใส่ stock top bar พร้อมระบุเงื่อนไขในหลักฐาน
- บันทึกแหล่งที่ตรวจแล้วแต่ยังใช้แก้ไม่ได้ใน ../05_manual_data/source_review_log.json; ไม่ได้หมายความว่าตรวจแหล่งทั้งหมดในฐานแล้ว
