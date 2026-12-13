# เชื่อมตัวจัดสเปคกับ Backend เดิม

ส่วนนี้ไม่เปลี่ยนหน้าเว็บ มีตัวรับ JSON ใช้ร่วมกันผ่าน HTTP หรือ subprocess
อ่าน cleaned catalog, หลักฐานผู้ผลิต, benchmark, โมเดล และ feed ราคา/สต็อกจากไฟล์ฝั่ง server
ไม่รับสเปกหรือคะแนนที่ลูกค้ากำหนดเองมาทับข้อมูลหลัก

ค่าเริ่มต้นใช้ [13_main_2020_2026](../data/pc-builder-starter/13_main_2020_2026/README_TH.md) จำนวน 2,852 รายการ ปี 2020–2026 เท่านั้น โดยเก็บ unknown แยกจาก pass/fail และระบุ review_status ข้อมูลอื่น 18,087 รายการเก็บใน `14_archive_others` ไม่รับ ID เหล่านั้นใน API ชุดหลัก

## เปิด HTTP สำหรับลองเชื่อมในเครื่อง

```powershell
.tmp/python/python.exe -B scripts/pc_builder/server.py --port 8765
```

เปิดเฉพาะ `127.0.0.1` เพื่อให้ Backend ในเครื่องเรียกทดสอบ ไม่เปิด service สาธารณะ
ยังไม่มี authentication หรือ production hosting; เมื่อนำไปใช้จริงให้ Backend เดิมเป็นผู้เรียก
และกำหนดสิทธิ์/การจำกัดคำขอตามระบบเดิม ไม่มีการตั้ง CORS ให้เรียกข้าม origin จาก browser โดยตรง

ต้องติดตั้ง `requirements-ml.txt` สำหรับใช้โมเดล; package versions ที่ทดลองอยู่ใน `requirements-ml-lock.txt`
ถ้าต้องการใช้เฉพาะกฎและคะแนนวัดจริง ใช้ `--without-model` ซึ่งไม่ต้องใช้ ML libraries
โมเดลที่ส่งออกอยู่ใน `data/pc-builder-starter/10_ml/scorer/` หากไฟล์หรือ catalog เปลี่ยนจะปฏิเสธโมเดลเก่า
และต้อง export ใหม่ด้วยคำสั่งด้านล่าง

| Method | Path | หน้าที่ |
|---|---|---|
| GET | `/health` | สถานะ จำนวนสินค้าใน 9 หมวดที่รองรับ โมเดล/ราคา/หลักฐานที่โหลด |
| GET | `/v1/categories` | หมวดที่เลือกได้ |
| GET | `/v1/parts?category=cpu&limit=20&offset=0` | รายการ ID/ชื่อสินค้า/offer สำหรับหมวดนั้น |
| GET | `/v1/workloads` | workload ID พร้อม version/backend/scene/OS และหน่วยคะแนน |
| GET | `/v1/catalog-coverage?category=cpu&offset=0&limit=50` | ผลตรวจรายสินค้าด้วยคู่ตัวแทนจริง แบ่งหน้าได้สูงสุด 100 รายการ ไม่ใช่คะแนนความแม่นยำหรือการทดสอบทุกคู่ |
| GET | `/v1/main-audit` | สรุป audit ชุดหลัก แยก HTTP/catalog consistency/เอกสารผู้ผลิต พร้อม stale เมื่อ hash ข้อมูลหรือ engine เปลี่ยน |
| POST | `/v1/resolve` | รับ `selected_ids` คืน `parts` ที่ยังใช้งานได้และ `removed_ids` สำหรับกู้ชุดเดิม |
| POST | `/v1/evaluate` | ตรวจชุดที่เลือก พร้อมกำลังไฟและงบที่ตรวจได้ |
| POST | `/v1/recommend` | คัดตัวเลือกหมวดถัดไป ตรวจทุกชิ้นในชุดและเรียงคะแนน |
| POST | `/v1/check-candidates` | รับ `selected_ids` และ `candidate_ids` (1–300) ตรวจเฉพาะ ID ที่ส่งมา คืนสถานะต่อชิ้น `pass`/`fail`/`unknown`/`unchecked` โดยนับเฉพาะกฎที่ชิ้นนั้นเกี่ยวข้อง และคง `fail` ไว้ ใช้กับหน้าจัดสเปคของร้าน ผู้เรียกต้องเอาชิ้นที่จะถูกแทนออกจาก `selected_ids` เอง |

POST ใช้ `Content-Type: application/json`; body ไม่เกิน 64 KiB
ค่าผิดตอบ HTTP 400, endpoint ไม่พบ 404, body ใหญ่เกิน 413, content type ผิด 415
ผลสำเร็จตอบ JSON UTF-8, HTTP 200; `status=fail` ในผลตรวจเป็นผลธุรกิจ ไม่ใช่ HTTP error

## ตัวอย่างเรียกจาก Node Backend

```javascript
const base = 'http://127.0.0.1:8765';
const get = async (path) => {
  const response = await fetch(base + path);
  if (!response.ok) throw new Error(await response.text());
  return response.json();
};
const { workloads } = await get('/v1/workloads');
// ตัวอย่างนี้ใช้ CPU / Blender classroom; ให้ผู้ใช้เลือกบริบทงานที่ระบบรองรับ
const workload = workloads.find(w =>
  w.kind === 'cpu' && w.scene === 'classroom' && w.os === 'Windows'
);
const response = await fetch(base + '/v1/recommend', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    selected_ids: ['5619fdec-6575-4d2c-887e-70da440a40ac'],
    category: 'cpu',
    workload_id: workload.workload_id,
    include_unknown: true,
    limit: 10,
    offset: 0
  })
});
if (!response.ok) throw new Error(await response.text());
const result = await response.json();
console.log(result.candidates);
```

ส่งชุดที่เลือกทั้งหมดใหม่ทุกครั้งที่เพิ่ม/เอาออก/เปลี่ยนสินค้า ไม่เก็บ session state ใน service นี้
`selected_ids` สูงสุด 20 รายการ ห้าม ID ซ้ำ; RAM หนึ่ง ID คือหนึ่ง kit

| Request field | ใช้กับ | ความหมาย |
|---|---|---|
| `selected_ids` | ทั้งคู่ | array ของ part ID; ค่าเริ่มต้น `[]` |
| `installed_bios` | ทั้งคู่ | `{motherboard_id: "version"}` สำหรับบอร์ดที่เลือกแล้ว; ต้องตรงกับรายการ BIOS ที่ตรวจสอบไว้ ไม่เปรียบเทียบเวอร์ชันเป็นข้อความมาก/น้อย |
| `build_options` | ทั้งคู่ | ตำแหน่ง radiator และ slot assignments พร้อม case_id/motherboard_id ที่เลือก; ดู schema v1.6 ด้านล่าง |
| `budget_thb` | ทั้งคู่ | จำนวนบวก; ไม่ใส่เมื่อไม่ตรวจงบ |
| `category` | recommend | หนึ่งใน 9 หมวด |
| `workload_id` | recommend | จาก `/v1/workloads` และ category ต้องตรงหมวด; ไม่ใส่คือไม่มีคะแนน เรียง ID คงที่ |
| `include_unknown` | recommend | boolean เริ่มต้น true; false แสดงเฉพาะตัวผ่านกฎที่ตรวจได้ |
| `replace_part_id` | recommend | ระบุ ID เดิมในชุดและหมวดเดียวกันเพื่อเปลี่ยน RAM/SSD/HDD หนึ่งรายการ; หมวดชิ้นเดี่ยวเปลี่ยนชิ้นเดิมให้อัตโนมัติ |
| `in_stock_only` | recommend | true ตัดของที่ไม่มีข้อมูล stock หรือ stock เป็นศูนย์ |
| `limit`, `offset` | recommend | จำนวน 1..100 และตำแหน่งเริ่มต้น; `candidate_count` คือจำนวนหลังกรองทั้งหมด |

ส่ง `installed_bios` เฉพาะค่าที่ตรวจเครื่องจริงแล้ว การอ้างเวอร์ชันไม่ได้ทำให้บอร์ดที่ยังไม่มี CPU QVL ผ่าน

## อ่านผลให้ถูกต้อง

- `selection`: ผลของชุดเดิม; `candidates[*]`: ผลของชุดหลังเพิ่ม/แทนที่สินค้านั้น
- `status`: `fail` มีข้อขัดแย้ง, `unknown` ยังต้องยืนยัน, `pass` ผ่านเฉพาะกฎที่ตรวจได้
  หน้าเว็บควรแสดงสถานะพร้อมเหตุผล ไม่ใช้คะแนนสูงแทนสถานะความเข้ากันได้
- `checks`: code, status, part_ids และรายละเอียด; `evidence`: แหล่งข้อมูลของ field เพิ่มเติม
- `power.known_max_load_w` รวมเฉพาะโหลดที่มีหลักฐาน ไม่ใช่โหลดรวมทั้งเครื่องหากยังมี `missing_load_part_ids`
  สมมติฐานคือ default power limits ไม่โอเวอร์คล็อก และต้องนับพัดลม/อุปกรณ์เสริมเอง
- `score_detail.source`: `measured`, `predicted` หรือ `unscored`; ทิศทางคะแนนดู ranking_context.higher_is_better
  measured ใช้ median ของฮาร์ดแวร์รุ่นอ้างอิง ไม่ใช่ผลทดสอบการ์ดแต่งทุกแบรนด์
- การเรียงใช้คะแนนมากไปน้อยร่วมกันใน workload เดียว; เลือก measured ก่อน prediction **สำหรับรุ่นเดียวกัน**
  ไม่ได้วาง measured ทั้งหมดไว้เหนือ predicted ที่คะแนนสูงกว่า
- โมเดลไม่ทำนายหมวดอื่น, context ที่ไม่เคยฝึก, สเปกที่กำกวม, signature/ช่วงตัวเลขนอก training domain
  ชิ้นที่ยังไม่มีคะแนนจะแสดง `null` ท้ายรายการ ไม่แทนด้วยคะแนนเดา
- Blender throughput ไม่ใช่ FPS เกม และยังไม่มี prediction interval ที่ปรับเทียบแล้ว

## ราคาและสต็อก

อ่าน `05_manual_data/prices_stock.csv` เดิมจาก supplier/ระบบร้านของเราเองได้
ต้องมี part_id, price_thb, stock_quantity และ observed_at แบบ ISO 8601 พร้อม timezone
ใช้ข้อมูลล่าสุดต่อ ID ที่อายุไม่เกิน 7 วัน; ข้อมูลเก่าจะไม่นำมาคำนวณ
ตอนนี้ feed ยังว่างจึงไม่มีราคาจริง และไม่สามารถยืนยันงบได้

`budget.known_total_thb` รวมเฉพาะราคาที่มี; `remaining_from_known_prices_thb` ยังไม่หักชิ้นที่ราคาไม่ทราบ
`status=unknown` หมายถึงยังขาดราคา หากยอดที่ทราบเกินงบจะตัด candidate ออกได้
`within_selected_budget` หมายถึงเฉพาะสินค้าที่เลือกไว้ ไม่รับรองว่าจะซื้อหมวดที่เหลือครบภายในงบ
ยังไม่มี full-build budget solver เพราะไม่มี feed ราคาจริง

## ทางเลือก subprocess

ส่ง JSON เดียวผ่าน stdin ของคำสั่งนี้ และอ่าน JSON UTF-8 จาก stdout:

```powershell
'{"selected_ids":[],"category":"cpu","limit":3}' | .tmp/python/python.exe -B scripts/pc_builder/bridge.py recommend
```

exit code 0 คือสำเร็จ, 2 คือข้อมูลคำขอผิด ไม่ใช้ shell interpolation ของค่าลูกค้าในการสร้างคำสั่ง

## สร้างโมเดล/ผลตัวอย่าง/รันเทส

```powershell
.tmp/python/python.exe -B scripts/ml/export_scorer.py
.tmp/python/python.exe -B scripts/pc_builder/integration_demo.py
.tmp/python/python.exe -B -m unittest discover -s tests -v
```

export ใช้ CatBoost pooled ที่เลือกจาก validation seed 42 เดิม ฝึกเฉพาะ train 99 รุ่น
เก็บ test 31 รุ่นไว้ และตรวจว่าบันทึก/โหลดโมเดลให้ผล holdout ตรงกับไฟล์การทดลองเดิม
ไม่ใช่การทดสอบอิสระใหม่หรือข้อพิสูจน์ความแม่นยำใน production

ตัวอย่าง request/response จริง: `docs/pc-builder-integration-demo.json`
ยังขาดหลักฐาน CPU QVL/BIOS และเงื่อนไขติดตั้งอีกหลายรุ่น จึงยังมี unknown จำนวนมาก
ไม่ลด unknown โดยสมมติว่าอุปกรณ์เข้ากันได้

รายละเอียด [คอลัมน์/ตาราง v1.6 และ build_options](../data/pc-builder-starter/11_relations/README_TH.md)
เพิ่ม benchmark ที่วัดจริงสำหรับหมวดอื่นผ่านตารางได้แล้ว; API จะเรียงตาม higher_is_better พร้อมหน่วยจริง
ข้อมูลเริ่มต้นยังมีเฉพาะ Blender CPU/GPU จึงยังไม่มีคะแนนของหมวดอื่นจนกว่าจะเติมผลวัดที่มีแหล่งอ้างอิง
