# ตัวคัดอุปกรณ์และเรียงตัวเลือก รุ่นทดลอง

ใช้งานจริงแบบ Python/JSON ผ่าน `scripts/pc_builder/cli.py` ยังไม่เชื่อมหน้าเว็บหรือ Backend API
รับ `part_id` จาก `08_cleaned` โดยไม่แก้ข้อมูลต้นฉบับ

```powershell
.tmp/python/python.exe -B scripts/pc_builder/demo.py
.tmp/python/python.exe -B scripts/pc_builder/cli.py --selected 01c38047-7ff9-4c99-9e81-402b8aa3bb58 0000caee-142c-48f6-99be-9c6f4dd18845 --category motherboard --limit 5
.tmp/python/python.exe -B -m unittest discover -s tests -p test_pc_builder.py -v
```

ผลตัวอย่างจากข้อมูลจริงอยู่ใน `docs/pc-builder-demo.json` สร้างใหม่ได้ด้วยคำสั่งแรก

## พฤติกรรม

- เลือกหมวดใดก่อนก็ได้: CPU, GPU, motherboard, RAM, case, PSU, cooler, SSD, HDD
- ตรวจตัวเลือกกับทุกชิ้นในชุดปัจจุบัน พร้อมเหตุผลและ ID ของชิ้นที่เกี่ยวข้อง
- เปลี่ยนหมวดชิ้นเดี่ยวจะนำชิ้นเดิมออกก่อนตรวจ; RAM/SSD/HDD เป็นการเพิ่มรายการ
  หนึ่งรายการ RAM คือหนึ่งชุด kit ไม่ใช่หนึ่งแผง; ยังไม่รองรับ GPU หลายตัวหรือจำนวนสินค้าซ้ำ ID
- `fail`: พบข้อขัดแย้ง ตัดออกจากรายการแนะนำ
- `unknown`: ยังยืนยันไม่ได้ แสดงพร้อมข้อที่ต้องตรวจ; `--strict` ซ่อนกลุ่มนี้
- `pass`: ผ่านกฎที่ตรวจได้เท่านั้น ไม่ใช่ใบรับรองว่าเครื่องทั้งชุดพร้อมใช้งาน
- รายการ `missing_categories` บอกหมวดหลักที่ยังขาด; GPU แยกเป็นตัวเลือกเพราะอาจใช้ iGPU

## กฎที่ทำแล้ว

| ส่วน | ตรวจอัตโนมัติ | ยังต้องใช้หลักฐานเพิ่ม |
|---|---|---|
| CPU/board | socket | CPU support list และ BIOS ที่ติดตั้งจริง |
| RAM | DDR ของ CPU/board, รวมจำนวนแผงและความจุทุก kit | module format หากไม่มีรายการรองรับ, ECC/registered, ผสม kit |
| GPU/board | PCIe lane ตามข้อมูลที่มี | ขนาด slot จริง, lane sharing และข้อจำกัดจากคู่มือ |
| case | board/PSU form factor, GPU ยาว/จำนวนช่อง, PSU ยาว, air cooler สูง | GPU สูง/สายไฟ, เงื่อนไข radiator, clearance กับ RAM |
| cooler | socket และความสูงแบบ air | ความสามารถระบายความร้อนจริง, liquid layout |
| PSU | จำนวนสาย CPU/GPU/SATA/24-pin และประมาณโหลดเมื่อมีข้อมูลครบ | peak/transient, อุปกรณ์เพิ่มเติม, adapter และ cable compatibility |
| storage | จำนวน SATA/M.2, ช่องใส่ 2.5/3.5 รวมทุกลูก | M.2 key/interface/length ต่อ slot, พอร์ตที่ถูก disable |

PSU ไม่ใช้ TDP แทนไฟสูงสุด: เมื่อข้อมูลไม่ครบให้ `unknown` แม้ wattage สูง
หาก TDP CPU/GPU รวมเกิน wattage จะตัดออกเบื้องต้น เมื่อมี `max_power_w` ที่ตรวจสอบแล้ว
ของทุกชิ้นและหมวดหลักครบ จะตรวจ `ceil(sum(max_power_w) * 1.25)` เป็นนโยบายสำรอง 25%
ต้องรวมพัดลม/อุปกรณ์เสริมในโหลดที่ให้มาเอง; ไม่ใช่มาตรฐานรับประกันหรือผลทดสอบ transient
ยังไม่กำหนด max_power_w จากการเดาหรือ ML ให้แค็ตตาล็อก

## การจัดอันดับและขอบเขต ML

`recommend(..., scores={part_id: score})` รับคะแนนที่มากหมายถึงดีกว่าสำหรับงานที่ระบุ
เรียงคะแนนจากมากไปน้อย หลังตัดข้อขัดแย้ง; ตัวไม่มีคะแนนเป็น `null` อยู่ท้ายรายการ
หากไม่มีคะแนนทั้งหมวด เรียง ID ให้ผลคงที่ ไม่อ้างว่าเป็นการเรียงประสิทธิภาพ
สถานะ unknown ยังคงแสดงชัดทุกตัวเลือก ไม่ถูกยกระดับเพราะคะแนนสูง

CLI รับ `--cohort` เป็นค่าตรงจาก `10_ml/join_manifest.json` และนำ median Blender ของ cohort
เดียวกันมาเรียง CPU หรือ GPU เท่านั้น ไม่ผสม scene/backend/OS/version/script ต่างกัน
เป็นค่าที่วัดได้จากรุ่นอ้างอิง ไม่ใช่คะแนน FPS หรือผลทดสอบการ์ดแต่งทุกแบรนด์
ดู `ranking_context` ใน demo สำหรับตัวอย่างค่า cohort; คัดลอกค่านั้นเข้า CLI ได้

รุ่นนี้ยังไม่โหลด/เสิร์ฟ CatBoost ที่เคยทดลองและไม่คาดเดาคะแนนรุ่นที่ไม่มี benchmark
ขั้นต่อไปต้องสร้าง scorer สำหรับ workload ที่ลูกค้าเลือก ตรวจ holdout และบันทึกโมเดลพร้อม feature/context
ก่อนต่อเข้าจุดรับ scores นี้ หมวด board/case/PSU ไม่ควรใช้ wattage/ราคาแทนประสิทธิภาพ:
ต้องกำหนดเกณฑ์ความเหมาะสม เช่น พอร์ต, เสียง, ความร้อน, พื้นที่และงบก่อน
ยังไม่ทำ budget feasibility/ราคาปัจจุบัน/stock หรือ UI จัดสเปค

## หลักฐานเพิ่มเติมที่ engine รองรับ

- board.`verified_cpu_support[cpu_part_id]`: `{supported: true, bios_verified: true}`
  ต้องมาจาก CPU QVL และตรวจ BIOS จริง; `supported: false` เป็นข้อขัดแย้งเฉพาะรุ่น
  ไม่ตีความรายการที่ขาดว่าไม่รองรับ
- board.`supported_module_formats`: เช่น `["DIMM"]` จากผู้ผลิต
- part.`max_power_w`: โหลดสูงสุดที่ตรวจสอบแล้ว ห้ามแทนด้วย TDP

ค่านี้เป็นข้อมูลเสริมสำหรับผู้เรียก API ไม่ได้เติมลง clean catalog โดยอัตโนมัติ
