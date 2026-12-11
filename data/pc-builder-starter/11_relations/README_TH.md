# คอลัมน์เสริมและตารางความสัมพันธ์ v1.6

`08_cleaned` มี typed optional columns ใหม่แล้ว ข้อมูลไม่มีหลักฐานเป็น null ไม่ใช่ 0/false
`compatibility_evidence` เป็น [] เมื่อไม่มีหลักฐาน ทุก field เพิ่มเติมใช้ validation ร่วมกันระหว่าง cleaner และ runtime
ดูคอลัมน์จริงครบทุกหมวดใน [dataset_columns_TH.md](../../../docs/dataset_columns_TH.md)

| หมวด | คอลัมน์ใหม่ |
|---|---|
| CPU/GPU/board/RAM/case/cooler/storage | max_power_w, power_profile, power_basis |
| CPU | has_integrated_graphics |
| Motherboard | supported_module_formats, required_cpu_power_connectors, has_display_output |
| GPU | height_mm, thickness_mm, power_connector_location |
| Case | radiator_mounts, clearance_rules |
| Cooler | radiator_thickness_mm, fan_thickness_mm, ram_clearance_mm |
| PSU | atx_version, rated_12v_power_w, connectors__pcie_12v_2x6 |
| RAM | speed_mts |
| ทุกหมวด | compatibility_evidence |

ห้ามแปลง source_speed_mhz เป็น speed_mts หรือ TDP เป็น max_power_w โดยไม่มีหลักฐาน
PSU rated_12v_power_w/atx_version เก็บเพื่อใช้ตรวจต่อ ไม่ได้ใช้เหมารวมว่าโหลดทุกชิ้นมาจาก +12V
power_profile คือ manufacturer_defaults/configured_limit/measured_peak พร้อม power_basis อธิบายเงื่อนไข
runtime ปัจจุบันใช้ manufacturer_defaults; ค่าที่มี profile configured_limit/measured_peak ยังไม่นับเป็นโหลดที่ยืนยัน
เพราะมีข้อมูลบอกค่าจำกัด/ผลวัดไม่ได้แปลว่าเครื่องลูกค้าตั้งค่าจำกัดนั้นแล้ว

## ตาราง

แต่ละโฟลเดอร์มี rows.json, rows.csv และ schema.json (header/schema ยังอยู่เมื่อไม่มีแถว)

| ตาราง | หน้าที่และสถานะเริ่มต้น |
|---|---|
| cpu_motherboard_support | CPU QVL และ BIOS; ปัจจุบันว่างเพราะยังไม่มีหลักฐานเฉพาะคู่ |
| motherboard_slots | แยก M.2/PCIe จาก catalog พร้อม synthetic slot_id; physical/electrical lanes ที่ไม่ชัดเป็น null |
| slot_resource_rules | เงื่อนไข slot/port ถูก disable หรือลด lane; ปัจจุบันว่าง |
| benchmark_results | นำเข้า median Blender 864 hardware/cohort observations ที่มีอยู่ ไม่ใช่ผลวัดใหม่ |

ชื่อ slot_id เช่น m2_0 เป็นตำแหน่งในข้อมูล ไม่ใช่ชื่อพิมพ์บนบอร์ด; อย่าแทนชื่อ M2_1/M2_2 ของผู้ผลิตโดยไม่ตรวจคู่มือ
verification_status=source_catalog ยังไม่ใช่ manufacturer_verified และ size_expression ที่เป็นช่วงยังไม่ถูกเดาให้ครบทุกขนาด
slot table รองรับชนิด SATA สำหรับพอร์ตที่เพิ่มจากคู่มือและใช้ใน resource rules ได้ด้วย

## เพิ่มหลักฐาน

- Field รายชิ้น: แก้ `05_manual_data/compatibility_evidence.json` ระบุ part_id, expected_name, field, value, source_url, checked_at, note
- ตาราง: แก้ array ใน `05_manual_data/relations/<table>.json` ให้ตรง schema ของตารางนั้น
  ข้อมูลไม่ตรง ID/ชนิด/หน่วย/context หรือขัดกันจะถูกปฏิเสธ ไม่เลือกค่าทับเงียบ ๆ
- CPU support ต้องระบุ motherboard_id, cpu_id, supported, minimum_bios_version, compatible_bios_versions และ provenance
  installed_bios อยู่ในคำขอ ไม่อยู่ใน static catalog; minimum ไม่ถูกนำไปเปรียบเทียบเวอร์ชันด้วยข้อความมาก/น้อย
  ยืนยันผ่านเมื่อเวอร์ชันตรง minimum ที่รับรองหรืออยู่ในรายการ compatible ที่มีหลักฐานเท่านั้น
- Slot override ใช้ motherboard_id + slot_id เป็นคีย์ และ verification_status=manufacturer_verified พร้อม source/date
- Benchmark เพิ่มได้ทุกหมวด ต้องมี hardware_id, workload_id, category, score, unit, higher_is_better,
  measurement_context, n_measurements, part_ids และ provenance; workload เดียวกันต้องมีเงื่อนไข/หน่วย/ทิศทางเหมือนกัน
  API จัดอันดับตาม higher_is_better โดยยังคืน score ในหน่วยจริง ไม่สร้างคะแนนเมื่อไม่มีผลวัด

## Build options ที่ API รับเพิ่ม

ใส่ในคำขอ evaluate/recommend เช่นตัวอย่างโครงสร้างนี้ (เปลี่ยน placeholder เป็น ID จริงก่อนใช้):

```json
{
  "build_options": {
    "case_id": "selected-case-part-id",
    "radiator_mount_id": "front",
    "motherboard_id": "selected-motherboard-part-id",
    "slot_assignments": {"selected-ssd-part-id": "m2_0"}
  }
}
```

case_id/motherboard_id ต้องอยู่ในชุดที่เลือกไว้ ตัวเลือกตำแหน่งไม่ทำให้เกิดหลักฐานรองรับขึ้นเอง
engine ตรวจ nominal radiator size, fan+radiator thickness และ conditional GPU limits ตามตำแหน่งที่เลือก
ตรวจ RAM height กับ cooler RAM clearance ที่ยืนยันแล้ว และตรวจ slot ซ้ำ/slot ที่ถูก disable เมื่อมี assignment
การตรวจขนาดเหล่านี้ยังไม่รับรองเรื่อง key/สายไฟ/CPU lane routing/ความร้อนทั้งระบบ
หากไม่ระบุ assignment/ตำแหน่งหรือไม่มีหลักฐาน จะยังมี unknown อยู่

## สร้างข้อมูลใหม่

รันจาก repository root ตามลำดับ:

```powershell
.tmp/python/python.exe -B scripts/data/clean_catalog.py
.tmp/python/python.exe -B scripts/data/relation_tables.py
.tmp/python/python.exe -B scripts/ml/export_scorer.py
.tmp/python/python.exe -B scripts/data/describe_dataset.py
.tmp/python/python.exe -B scripts/pc_builder/integration_demo.py
.tmp/python/python.exe -B -m unittest discover -s tests -v
.tmp/python/python.exe -B scripts/data/clean_catalog.py --check
```

export_scorer ตรวจว่าค่า features ของฮาร์ดแวร์ในชุดฝึกเดิมไม่เปลี่ยนก่อน export ใหม่
หากเปลี่ยนจริงต้องเตรียม/ประเมิน ML dataset ใหม่ ไม่อนุญาตให้เอา target เดิมมารับรองสเปกที่เปลี่ยน
API สร้าง relations จาก catalog และ manual inputs ตอนเริ่มทำงาน; ไฟล์ใน 11_relations เป็น output สำหรับตรวจ/ใช้งานภายนอก
เปลี่ยนข้อมูลแล้วให้ restart service; cache คะแนนไม่ถูกรีโหลดขณะทำงาน
