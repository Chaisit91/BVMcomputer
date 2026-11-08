# ตัวคัดอุปกรณ์และเรียงตัวเลือก รุ่นทดลอง

มี Python/JSON และ local HTTP API สำหรับลองเชื่อม Backend เดิม โดยไม่แก้หน้าเว็บ
ดู [วิธีเชื่อมและ request/response](pc-builder-api_TH.md) และ [ผลจากข้อมูลจริง](pc-builder-integration-demo.json)
CLI และ HTTP ใช้ service ตัวเดียวกัน จึงโหลดหลักฐานผู้ผลิต/โมเดล/ราคาแบบเดียวกัน
รับ `part_id` จาก [ชุดหลักปี 2020–2026](../data/pc-builder-starter/13_main_2020_2026/README_TH.md) โดยไม่แก้ข้อมูลต้นฉบับ `08_cleaned` ส่วนปีอื่น/ไม่ทราบปีเก็บใน `14_archive_others`

```powershell
.tmp/python/python.exe -B scripts/pc_builder/demo.py
.tmp/python/python.exe -B scripts/pc_builder/cli.py --selected 4dcfffec-423b-4052-8aca-db6c0f84bb43 5619fdec-6575-4d2c-887e-70da440a40ac --category motherboard --limit 5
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
| CPU/board | socket; รองรับ CPU QVL พร้อม BIOS เวอร์ชันที่ยืนยันแล้วเมื่อมีหลักฐาน | ยังไม่มี CPU QVL สำหรับทุกบอร์ด; ต้องระบุ BIOS ที่ติดตั้งจริง |
| RAM | DDR ของ CPU/board, รวมจำนวนแผงและความจุทุก kit | module format หากไม่มีรายการรองรับ, ECC/registered, ผสม kit |
| GPU/board | PCIe lane ตามข้อมูลที่มี | ขนาด slot จริง, lane sharing และข้อจำกัดจากคู่มือ |
| case | board/PSU form factor, GPU ยาว/จำนวนช่อง, PSU ยาว, air cooler สูง | GPU สูง/สายไฟ, เงื่อนไข radiator, clearance กับ RAM |
| cooler | socket และความสูงแบบ air | ความสามารถระบายความร้อนจริง, liquid layout |
| PSU | จำนวนสาย CPU/GPU/SATA/24-pin และประมาณโหลดเมื่อมีข้อมูลครบ; extra EPS ที่อาจเป็น optional ยังไม่ตัดสิน fail โดยไม่มี minimum ที่ยืนยัน | peak/transient, อุปกรณ์เพิ่มเติม, adapter และ cable compatibility |
| storage | จำนวน SATA/M.2, จับคู่ interface/length ของ M.2 แต่ละลูกต่อช่อง, ช่องใส่ 2.5/3.5 รวมทุกลูก | M.2 key, เงื่อนไขตาม CPU และพอร์ตที่ถูก disable |

PSU ไม่ใช้ TDP แทนไฟสูงสุด: เมื่อข้อมูลไม่ครบให้ `unknown` แม้ wattage สูง
หาก TDP CPU/GPU รวมเกิน wattage จะตัดออกเบื้องต้น เมื่อมี `max_power_w` ที่ตรวจสอบแล้ว
ของทุกชิ้นและหมวดหลักครบ จะตรวจ `ceil(sum(max_power_w) * 1.25)` เป็นนโยบายสำรอง 25%
ต้องรวมพัดลม/อุปกรณ์เสริมในโหลดที่ให้มาเอง; ไม่ใช่มาตรฐานรับประกันหรือผลทดสอบ transient
ไม่กำหนด max_power_w จากการเดาหรือ ML มีหลักฐานเพิ่มเติมแบบ exact ID ที่
`05_manual_data/compatibility_evidence.json` ปัจจุบัน 6 fields จาก Intel/ASUS สำหรับสินค้า 2 รายการ
CPU ตัวอย่างใช้ Maximum Turbo Power ภายใต้ default power limits ไม่ใช่ขีดจำกัดเมื่อปลดล็อก power/โอเวอร์คล็อก
ตั้งแต่ cleaner v1.6 ค่าเหล่านี้อยู่ใน cleaned catalog พร้อม typed optional fields อื่นและ provenance
runtime ตรวจหลักฐานซ้ำแบบ idempotent และส่งแหล่งข้อมูลกลับพร้อมผลตรวจ

## การจัดอันดับและขอบเขต ML

`recommend(..., scores={part_id: score})` รับคะแนนที่มากหมายถึงดีกว่าสำหรับงานที่ระบุ
เรียงคะแนนจากมากไปน้อย หลังตัดข้อขัดแย้ง; ตัวไม่มีคะแนนเป็น `null` อยู่ท้ายรายการ
หากไม่มีคะแนนทั้งหมวด เรียง ID ให้ผลคงที่ ไม่อ้างว่าเป็นการเรียงประสิทธิภาพ
สถานะ unknown ยังคงแสดงชัดทุกตัวเลือก ไม่ถูกยกระดับเพราะคะแนนสูง

CLI รับ `--cohort` เป็นค่าตรงจาก `10_ml/join_manifest.json` และนำ median Blender ของ cohort
เดียวกันมาเรียง CPU หรือ GPU เท่านั้น ไม่ผสม scene/backend/OS/version/script ต่างกัน
เป็นค่าที่วัดได้จากรุ่นอ้างอิง ไม่ใช่คะแนน FPS หรือผลทดสอบการ์ดแต่งทุกแบรนด์
ดู `ranking_context` ใน demo สำหรับตัวอย่างค่า cohort; คัดลอกค่านั้นเข้า CLI ได้

รุ่นนี้โหลด CatBoost pooled ที่ส่งออกจากผลทดลอง seed 42 ได้แล้ว ใช้เฉพาะ train 99 รุ่น
และตรวจบันทึก/โหลดว่าคะแนน test 31 รุ่นตรงกับผลเดิม ไม่ใช่การประเมินอิสระใหม่
เลือกคะแนนวัดจริงก่อนสำหรับรุ่นเดียวกัน จากนั้นทำนายเฉพาะ context/signature/ช่วงตัวเลขใน training domain
แสดง source measured/predicted/unscored ชัดเจน ไม่ทำนาย configuration ที่กำกวมหรืออ้างว่าเป็นคะแนน FPS
หมวด board/case/PSU ไม่ควรใช้ wattage/ราคาแทนประสิทธิภาพ:
ต้องกำหนดเกณฑ์ความเหมาะสม เช่น พอร์ต, เสียง, ความร้อน, พื้นที่และงบก่อน
มีตัวอ่าน feed ราคา/stock และตรวจยอดที่ทราบในงบแล้ว แต่ feed ปัจจุบันยังว่าง
จึงยังทำ full-build budget feasibility ไม่ได้ และยังไม่มีคะแนนความเหมาะสมครบทุกหมวด

## หลักฐานเพิ่มเติมที่ engine รองรับ

- board.`verified_cpu_support[cpu_part_id]`: `{supported: true, compatible_bios_versions: ["2001", "3001"]}`
  ต้องมาจาก CPU QVL และส่ง installed_bios จริงในคำขอ; `supported: false` เป็นข้อขัดแย้งเฉพาะรุ่น
  ไม่ตีความรายการที่ขาดว่าไม่รองรับ
- board.`supported_module_formats`: เช่น `["DIMM"]` จากผู้ผลิต
- part.`max_power_w`: โหลดสูงสุดที่ตรวจสอบแล้ว ห้ามแทนด้วย TDP

ข้อมูลเสริมอยู่ฝั่ง server ผ่าน evidence file ที่ตรวจ identity และ source ไม่รับ override จากคำขอลูกค้า
cleaner v1.6 ใส่คอลัมน์และค่าที่มีหลักฐานใน cleaned catalog แล้ว พร้อมตาราง `11_relations`
ดู [schema v1.6 และตัวอย่างการเติม](../data/pc-builder-starter/11_relations/README_TH.md)
