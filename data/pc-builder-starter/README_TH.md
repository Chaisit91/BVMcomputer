# ข้อมูลตั้งต้นสำหรับร้านขายและจัดสเปกคอมพิวเตอร์

อ่าน manifest.json เพื่อดู commit ต้นทางและจำนวนรายการจริง

เว็บ/API ใช้ [ชุดหลักปี 2020–2026](13_main_2020_2026/README_TH.md) จำนวน 2,852 รายการ ส่วน [18,087 รายการอื่นเก็บไว้แยก](14_archive_others/README_TH.md) ไม่เดาปีของรุ่นที่ไม่มีข้อมูล และไม่ลบต้นฉบับ การประเมิน compatibility ยังคงแสดง unknown ในเงื่อนไขที่ข้อมูลไม่พอ

## Dataset มาจากไหน

สรุปจากไฟล์และผลทดลองที่อยู่ในโปรเจกต์ ณ วันที่ 2026-10-29

| แหล่งข้อมูล | ใช้ทำอะไร | หลักฐานในโปรเจกต์ |
|---|---|---|
| [BuildCores Open DB](https://github.com/buildcores/buildcores-open-db) | สเปก CPU, GPU, motherboard, RAM, PSU, cooler, case และ storage ใช้เป็น catalog และ features ของ ML | [manifest.json](manifest.json), `01_raw/buildcores/`, `02_catalog/` |
| [Blender Open Data snapshot](https://opendata.blender.org/snapshots/opendata-latest.zip) | ผล benchmark จริง ใช้คะแนน `samples_per_minute` เป็น target สำหรับทำนายและจัดอันดับงานเรนเดอร์ | [คำอธิบาย benchmark](04_benchmarks/README_TH.md), [รายงานชุดฝึก](10_ml/dataset_report.json) |
| เว็บไซต์ คู่มือ และ datasheet ของผู้ผลิต เช่น Intel, AMD, ASUS, MSI, NZXT, DeepCool, Fractal Design, Seagate, ADATA และ Corsair | ตรวจแก้สเปกและเติมหลักฐานเฉพาะรุ่น เช่น ขนาดอุปกรณ์ กำลังไฟ และข้อจำกัดความเข้ากันได้ | [ข้อมูลแก้ไขพร้อม URL](05_manual_data/verified_corrections.json), [หลักฐาน compatibility](05_manual_data/compatibility_evidence.json), [บันทึกการตรวจแหล่งข้อมูล](05_manual_data/source_review_log.json) |

- BuildCores snapshot ดาวน์โหลดวันที่ **2026-10-23** ที่ commit `3e1f527bef5ee94596a947e70a38bdaa90417592` รวม **26,264 รายการก่อนทำความสะอาด** ตาม manifest ไม่ใช่จำนวนแถวที่ใช้ฝึก ML
- ข้อมูล BuildCores ใช้ **CC BY-NC-SA 4.0** ตาม NOTICE ที่เก็บไว้ ส่วน Blender snapshot ระบุ **CC0** ดูรายละเอียดใน [manifest](manifest.json) และโฟลเดอร์ `licenses/`
- `08_cleaned/` เป็นข้อมูลที่โปรเจกต์ทำความสะอาดจากแหล่งข้างต้น และ `11_relations/` เป็นตารางความสัมพันธ์ที่เตรียมเพิ่ม ไม่ใช่ dataset ภายนอกอีกชุด
- ชุดทดลอง ML จับคู่สเปกกับ Blender **4.5.0 / schema v4** ได้ CPU **103 รุ่น** และ GPU **58 รุ่น** รวม **864 แถว hardware/cohort** ใช้ median จากอย่างน้อย 5 submission IDs ต่อรุ่น/เงื่อนไข
- ราคาไทยและสต็อกยังเป็น feed/แม่แบบว่าง จึงยังไม่มี dataset ราคาจริงสำหรับฝึกโมเดลราคา หรือยืนยันว่าจัดเครื่องครบชุดได้ตามงบ

## โมเดลที่ทดลองและใช้ในต้นแบบ

| โมเดล | หน้าที่ในการทดลอง | สถานะ |
|---|---|---|
| DummyRegressor (mean) | baseline ทำนายค่าเฉลี่ยในสเกล target ที่ใช้ฝึก | ใช้เทียบผลขั้นต่ำ |
| Ridge | regression แบบเชิงเส้นที่มี regularization | ทดลองเปรียบเทียบ |
| KNeighborsRegressor (KNN) | ทำนายจากอุปกรณ์ที่มี features ใกล้เคียง | ทดลองเปรียบเทียบ |
| RandomForestRegressor | ทำนายด้วยกลุ่ม decision trees | ทดลองเปรียบเทียบ |
| CatBoostRegressor | ทำนายคะแนนเรนเดอร์ และนำคะแนนมาเรียงอุปกรณ์ | เลือกเป็น pooled model ในผลทดลอง และส่งออกให้ต้นแบบโหลดแล้ว |
| LGBMRegressor (LightGBM) | ทำนายคะแนนด้วย gradient boosting trees | ทดลองเปรียบเทียบ |
| CatBoostRanker | เรียนรู้ลำดับ throughput ภายใน cohort เดียวกัน | ทดลองเปรียบเทียบ |
| LGBMRanker (LightGBMRanker) | เรียนรู้ลำดับ throughput ภายใน cohort เดียวกัน | ทดลองเปรียบเทียบ |

รวม **8 กลุ่มโมเดลที่ทดลอง** แต่ต้นแบบใช้ **CatBoostRegressor แบบ pooled 1 ตัวสำหรับ CPU/GPU** จาก seed 42 ไม่ได้โหลดทั้ง 8 ตัวมาใช้พร้อมกัน โมเดลที่ส่งออกฝึกเฉพาะ train 99 hardware models โดยมี metadata และ hyperparameters ใน [scorer/metadata.json](10_ml/scorer/metadata.json): `depth=4`, `iterations=300`, `learning_rate=0.05`

ตัวคัดอุปกรณ์ใช้คะแนนวัดจริงก่อนเมื่อมีผลตรงเงื่อนไข และใช้ prediction เฉพาะข้อมูลที่ผ่านเงื่อนไขขอบเขตการฝึก ดู [พฤติกรรมของต้นแบบ](../../docs/pc-builder_TH.md) การตรวจ compatibility ใช้กฎและหลักฐานผู้ผลิต ส่วนการตรวจงบใช้ราคา/สต็อก ไม่ใช่โมเดล ML แยก

ผลทดลองเลือก CatBoost pooled จาก validation ทั้ง 3 split; test log-RMSE เฉลี่ย **0.2646 ± 0.0357** สำหรับ pooled regression การเปรียบเทียบ pooled 1 ตัวกับ specialist CPU/GPU 2 ตัวยังไม่ยืนยันว่า 2 ตัวดีกว่าสำหรับใช้งานจริง โมเดลนี้ประเมินงานเรนเดอร์ Blender และยังไม่ครอบคลุม FPS เกมหรือความชอบผู้ใช้

อ่าน [วิธีทดลอง](10_ml/README_TH.md), [ผลเปรียบเทียบ](10_ml/RESULTS.md) และ [ข้อสรุปพร้อมข้อจำกัด](10_ml/CONCLUSIONS_TH.md) สำหรับรายละเอียด ตัวเลขเฉลี่ยข้างต้นเป็นผลหลาย split ไม่ใช่ผลเฉพาะ artifact seed 42 ที่ส่งออก

## โครงสร้าง
- 01_raw/buildcores/: JSON ต้นฉบับรายสินค้า แยกตามหมวดของต้นทาง
- 02_catalog/: ข้อมูลพร้อมอ่าน แยก cpu, gpu, motherboard, ram, psu, cpu_cooler, case, ssd, hdd และ storage_other หากชนิดไม่ชัดเจน
- 03_schemas/: JSON Schema ต้นทาง ใช้อ่านความหมาย ชนิดข้อมูล และหน่วย
- 04_benchmarks/: สถานะการดาวน์โหลด benchmark และคำอธิบาย
- 05_manual_data/: แม่แบบ CSV ว่างสำหรับ CPU support/BIOS ราคา สต็อก และ benchmark จริง
- 06_docs/: จำนวนสินค้า checksum และรายงานความครบของทุกฟิลด์
- 07_scripts/: ตัวอย่าง Python พร้อมคอมเมนต์ภาษาไทย
- licenses/: README ใบอนุญาต และ NOTICE ต้นฉบับ

## เริ่มใช้
อ่าน 02_catalog/<หมวด>/parts.json ด้วย Python json หรือใช้ CSV กับ pandas/database
opendb_id เป็นรหัสเชื่อมข้อมูล ห้ามใช้ชื่อสินค้าเป็น primary key
SSD/HDD แยกจาก storage_type ที่ระบุชัดเจนเท่านั้น ไม่เดาจากชื่อ
รายงาน field_coverage.csv นับค่าที่ไม่ว่าง ไม่ได้ยืนยันความถูกต้อง; ค่า 0 ยังถูกนับว่ามีค่า
CSV เป็น flattened view; หากต้องการชนิดข้อมูลที่แม่นยำให้ใช้ JSON และ schema

## Compatibility
ตรวจทั้งชิ้นส่วนที่เลือกทั้งหมดและข้อจำกัดระดับทั้งเครื่อง
socket ตรงกันยังไม่ยืนยัน CPU support/BIOS
ตรวจ DDR, ความจุ/จำนวนแถว, ขนาด GPU/ซิงก์, ขั้วต่อ PSU และช่อง SSD
ต้องเพิ่มข้อมูลระยะเมื่อใส่หม้อน้ำ การแชร์เลน/พอร์ต และ revision จากคู่มือ
หากข้อมูลหายหรือค่า 0 ไม่ชัดเจน ให้ผล unknown ไม่ใช่ compatible
ข้อมูลนี้ยังไม่ใช่ระบบ compatibility ที่ผ่านการตรวจครบทุกสินค้า

## Machine learning
catalog เป็น features ไม่ใช่ผลทดสอบหรือ label ประสิทธิภาพ
ต้องเพิ่ม benchmark จริงก่อนฝึก performance prediction
คะแนน Blender ใช้อธิบายงานเรนเดอร์ ไม่ใช่ FPS เกม
แบ่ง train/test ตามรุ่นหรือช่วงเวลาเพื่อลดการรั่วไหลของข้อมูล

## สิทธิ์
ข้อมูล BuildCores ที่ดาวน์โหลดใช้ CC BY-NC-SA 4.0 ตาม NOTICE ต้นทาง
ให้เครดิตและเก็บใบอนุญาต; การใช้เชิงพาณิชย์ที่ต้องอาศัยสิทธิ์นี้ต้องขออนุญาตเป็นลายลักษณ์อักษร
โค้ดตัวอย่างและเอกสารใหม่แยกจากสิทธิ์ของข้อมูลต้นทาง
ไม่มีข้อมูลราคาไทย สต็อก หรือการยืนยันข้อมูลจากผู้ผลิตที่สร้างขึ้นเอง
