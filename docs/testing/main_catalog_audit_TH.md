# ผลตรวจชุดหลัก 2,852 รายการ

**เลือกและเรียกประเมินได้ครบ แต่ยังรับรองการประกอบจริงทุกเงื่อนไขไม่ได้** ผลต่อไปนี้แยกความสมบูรณ์ของระบบออกจากความตรงตามเอกสารผู้ผลิต

## ตรวจการใช้งานจริงผ่าน HTTP

- พบ ID ไม่ซ้ำครบ 2,852 รายการ และเรียก /v1/evaluate สำเร็จ 2,852 รายการ; error 0
- การประเมินสินค้าชิ้นเดียวสำเร็จไม่ได้แปลว่าชิ้นนั้นประกอบร่วมกับอุปกรณ์ใดก็ได้
- ตรวจตัวกรองพร้อมการแบ่งหน้า 135 สถานการณ์ โดยเลือก CPU, บอร์ด, เคสทุกตัว, PSU และ GPU จริงเป็นตัวตั้ง
- สินค้าที่มี fail หลุดในรายการแนะนำ: 0; ขาด/เกินจากเฉลยคำนวณตามสเปกที่ครอบคลุม: 0/0

## ตรวจตรรกะกับข้อมูล catalog

ตรวจครบ 931,983 คู่ของประเภทที่ระบุ รวม 2,120,418 เงื่อนไข พบความไม่ตรงกับเฉลยแยกต่างหาก 0 ข้อ และ exception 0

เฉลยคำนวณจากค่า socket, DDR, จำนวนแผง/ความจุ, ขนาด, ขั้วไฟ และพิกัดใน catalog โดยไม่ได้ใช้คำตอบ engine เป็นเฉลย แต่ยังใช้สเปกต้นทางเดียวกัน จึงวัดความสอดคล้องของโปรแกรม ไม่ได้พิสูจน์ว่าสเปกทุกตัวถูกต้อง และไม่ได้ครอบคลุมทุกเงื่อนไขของทุกคู่

ตรวจด้วยสินค้าตัวแทนแล้ว 2,852 รายการมีอย่างน้อยหนึ่งกฎพื้นฐานให้คำตอบได้; 1,063 รายการยังมีบางกฎพื้นฐานตอบไม่ได้ กรณีที่ตอบครบกับตัวแทนก็ยังไม่ใช่การรับรองทั้งเครื่อง

## ตรวจเทียบเอกสารผู้ผลิต

ใช้สินค้าจริง 13 รายการ ครอบคลุม 9 หมวด ตรวจสเปก 41 ฟิลด์ หลังแก้พบไม่ตรง 0 ฟิลด์
- ผล pass/fail รายเงื่อนไข: ก่อนแก้ตรง 24/25 หลังแก้ตรง 25/25 (100% เฉพาะชุดวินิจฉัยนี้)
- หลังแก้: ปล่อยผ่านผิด 0; ปฏิเสธผิด 0; ยังตอบไม่ได้ทั้งที่มีคำตอบอ้างอิง 0
- ทดสอบการตอบ unknown เมื่อยังไม่มีหลักฐานพอ: 4/4 (ไม่รวมใน accuracy pass/fail)

**ห้ามนำ 100% ของชุดเล็กนี้ไปใช้เป็นความแม่นยำของสินค้า 2,852 รายการ** เป็นชุดวินิจฉัยที่เลือกเองระหว่างตรวจ รวมกรณีแก้บั๊ก แหล่งข้อมูลบางส่วนเคยใช้พัฒนาระบบ และยังไม่มีการประกอบจริง/ผู้ตรวจอิสระ ไม่ใช่ random holdout หรือการประมาณความแม่นยำทั้งตลาด

การทดสอบก่อนแก้มี unknown หนึ่งกรณีอ้างชื่อ check ผิด ได้ตรวจทานชื่อเป็น gpu_12v_2x6 ก่อนรันผลสุดท้าย ไม่มีผลต่อการเปรียบเทียบ pass/fail 25 ข้อ ข้อมูลก่อนแก้เก็บไว้ตามที่พบจริง

## ปัญหาที่พบและแก้แล้ว

1. RM650x (2021) CP-9020198-NA มีจำนวนขั้ว PCIe 6+2 เป็น 0 ใน catalog ทำให้ปฏิเสธ RTX 3060 VENTUS 2X 12G ผิด แก้เป็น 4 ตามข้อมูลผู้ผลิตตระกูล CP-9020198 และเก็บแหล่งอ้างอิง/วันที่ตรวจไว้ ไม่แก้ต้นฉบับหรือข้อมูลฝึกโมเดล
2. มี GPU 26 รายการที่ค่าขั้วไฟเป็น 0 ทุกชนิด บางรุ่นอาจใช้ไฟจาก slot จริง แต่ค่า 0 อย่างเดียวไม่ใช่หลักฐานว่าไม่ต้องใช้ไฟเพิ่ม แก้กฎให้ตอบ unknown แทนการรับรองผ่านสายไฟเอง ไม่เดาจำนวนขั้วให้รายการที่ยังไม่ได้ยืนยัน

## สิ่งที่ยังยืนยันไม่ได้

- BIOS/QVL ที่ตรงรุ่นและ BIOS ที่ติดตั้งจริง; จำนวนช่อง/DDR ตรงกันไม่รับรอง boot หรือความเร็ว XMP/EXPO
- โหลดสูงสุด/กระชากทั้งเครื่อง กำลังระบายความร้อน การเดินสายแยก อะแดปเตอร์ และการดัดสาย GPU
- พื้นที่ที่เปลี่ยนเมื่อเพิ่มหม้อน้ำ/พัดลม การใช้ถาดไดรฟ์ร่วมกัน และ lane/slot sharing ตาม CPU/ตำแหน่งติดตั้ง
- NZXT H5 Flow (2022) ใน source มี MPN หลาย variant แม้ชื่อและ MPN CC-H51FW-01 ตรงกับเอกสารที่ใช้ทดสอบ ต้องยืนยัน revision ก่อนประกอบจริง; GPU 365mm เป็นเงื่อนไขไม่มีพัดลม/หม้อน้ำหน้า
- ยังไม่ได้ตรวจสเปกผู้ผลิตครบทั้ง 2,852 รายการ จึงยังระบุเปอร์เซ็นต์ความแม่นยำในการใช้งานจริงของทั้งชุดไม่ได้

## หลักฐานและทำซ้ำ

- [HTTP/คู่สินค้าทั้งหมดที่ตรวจ](main_catalog_audit.json)
- [ผลเทียบผู้ผลิต](main_reference_results.json) · [ก่อนแก้](main_reference_before.json)
- [ข้อเท็จจริงและเฉลยที่ตรึงไว้](../../data/compatibility-reference/main_2020_2026.json)

- [intel](https://www.intel.com/content/www/us/en/products/sku/230498/intel-core-i913900t-processor-36m-cache-up-to-5-30-ghz/specifications.html)
- [amd](https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-7-7800x3d.html)
- [asus](https://www.asus.com/ph/motherboards-components/motherboards/others/b760m-ayw-wifi-d4/techspec/)
- [ddr4](https://www.kingston.com/datasheets/KF432C16BBK2_32.pdf)
- [ddr5](https://www.kingston.com/datasheets/KF552C40BWA-16.pdf)
- [case](https://support.nzxt.com/hc/en-us/articles/37734705208347-H5-2022-Series-Specs)
- [cooler](https://deepcool.com/products/Cooling/cpuaircoolers/AK400-Performance-CPU-Cooler-1851-1700-AM5/2024/15222.shtml)
- [gpu](https://www.msi.com/Graphics-Card/GeForce-RTX-3060-VENTUS-2X-12G/Specification)
- [gpu5090](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/)
- [psu650](https://www.corsair.com/ww/en/p/psu/cp-9020198-kr/rmx-series-rm650x-650-watt-80-plus-gold-fully-modular-atx-psu-kr-cp-9020198-kr)
- [psu550](https://www.corsair.com/ww/en/p/psu/cp-9020197-kr/rmx-series-rm550x-550-watt-80-plus-gold-fully-modular-atx-psu-kr-cp-9020197-kr)
- [psu_guide](https://assets.corsair.com/image/upload/corsairmedia/sys_master/productcontent/WW_RMx_Series_2021_QSG_Web_AD.pdf)
- [ssd](https://www.kingston.com/datasheets/SNV3S_en.pdf)
- [hdd](https://www.seagate.com/www-content/datasheets/pdfs/ironwolf-16tb-DS1904-16-2005GB-en_GB.pdf)

```powershell
.tmp/python/python.exe -B scripts/testing/audit_main_catalog.py
.tmp/python/python.exe -B scripts/testing/evaluate_main_reference.py
.tmp/python/python.exe -B scripts/testing/publish_main_audit.py
```

ผลดิบแนบ hash ของ catalog และ source code วันที่ผลประเมิน: 2026-11-09T07:14:15.625990+00:00
