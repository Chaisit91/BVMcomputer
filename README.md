# BVMcomputer

หน้าเว็บทดสอบจัดสเปก: [วิธีเปิดและทดสอบ](docs/pc-builder-web_TH.md) — รัน `python scripts/pc_builder/server.py` แล้วเปิด http://127.0.0.1:8765

ชุดใช้งานหลัก: [ปี 2020–2026 จำนวน 2,852 รายการ](data/pc-builder-starter/13_main_2020_2026/README_TH.md) · [ข้อมูลอื่น 18,087 รายการเก็บไว้แยก](data/pc-builder-starter/14_archive_others/README_TH.md)

ความถูกต้องของ compatibility: [ผลเทียบเอกสารผู้ผลิตรายข้อ](docs/testing/compatibility_reference_results.md) · [ชุดอ้างอิงและที่มาของคำตอบ](data/compatibility-reference/cases.json) — ชุดนำร่อง ไม่ใช่ผลรับรองเครื่องทั้งชุด

ตรวจชุดหลักครบ 2,852 รายการ: [ผล HTTP, คู่สินค้า และการเทียบผู้ผลิต พร้อมข้อผิดพลาดที่แก้](docs/testing/main_catalog_audit_TH.md) — แยกความสอดคล้องของโปรแกรมออกจากความแม่นยำกับฮาร์ดแวร์จริง

ตัวคัดอุปกรณ์จัดสเปค: [วิธีใช้และขอบเขต](docs/pc-builder_TH.md) · [เชื่อม Backend เดิม](docs/pc-builder-api_TH.md) · [ตัวอย่าง API จากข้อมูลจริง](docs/pc-builder-integration-demo.json)
## ข้อมูลสำหรับจัดสเปกคอมพิวเตอร์

ข้อมูลตั้งต้นอยู่ที่ [data/pc-builder-starter/README_TH.md](data/pc-builder-starter/README_TH.md) มีสเปกแยกหมวด ไฟล์ JSON/JSONL/CSV และตัวอย่าง Python พร้อมคอมเมนต์ภาษาไทย

โปรดอ่านเงื่อนไขใบอนุญาตข้อมูลก่อนใช้งานเชิงพาณิชย์

ดู [สรุปแหล่งที่มาของ dataset และโมเดลที่ใช้](data/pc-builder-starter/README_TH.md#dataset-มาจากไหน) สำหรับ BuildCores, Blender Open Data, หลักฐานผู้ผลิต และโมเดลทั้ง 8 กลุ่มที่ทดลอง รวมถึง CatBoostRegressor ที่ใช้ในต้นแบบ


## ข้อมูลที่ผ่านการเตรียม

ใช้ [ชุด cleaned](data/pc-builder-starter/08_cleaned/README_TH.md) สำหรับเริ่มพัฒนา ดู [รายงานคุณภาพ](data/pc-builder-starter/09_reports/summary.json) และรัน `python scripts/data/clean_catalog.py` เพื่อสร้างใหม่

## การทดลอง ML

ดู [วิธีทดลองและ test cases](data/pc-builder-starter/10_ml/README_TH.md) และ [ผลเปรียบเทียบโมเดล](data/pc-builder-starter/10_ml/RESULTS.md) สำหรับการประเมินคะแนน Blender และจำนวนโมเดล CPU/GPU
