"""Read catalog JSON and produce a human-readable column inventory."""
import collections
import json
from pathlib import Path

repo = Path(__file__).resolve().parents[2]
root = repo / 'data/pc-builder-starter'
catalog = {p.parent.name: json.loads(p.read_text(encoding='utf-8'))
           for p in sorted((root / '08_cleaned').glob('*/parts.json'))}
ml = json.loads((root / '10_ml/dataset.json').read_text(encoding='utf-8'))
dictionary = {(r['category'], r['column']): r for r in json.loads((root / '08_cleaned/data_dictionary.json').read_text(encoding='utf-8'))}
labels = {'str': 'string', 'int': 'integer', 'float': 'number', 'bool': 'boolean', 'list': 'array', 'dict': 'object'}
main = {
    'cpu': ['part_id', 'name', 'socket', 'core_count', 'thread_count', 'tdp_w', 'max_memory_gb'],
    'gpu': ['part_id', 'name', 'chipset', 'vram_gb', 'memory_type', 'length_mm', 'total_slot_width', 'tdp_w'],
    'motherboard': ['part_id', 'name', 'socket', 'chipset', 'form_factor', 'ram_type', 'memory_slot_count', 'max_memory_gb', 'm2_slots'],
    'ram': ['part_id', 'name', 'ram_type', 'module_format', 'module_count', 'module_capacity_gb', 'kit_capacity_gb', 'cas_latency', 'source_speed_mhz'],
    'case': ['part_id', 'name', 'supported_motherboard_form_factors', 'max_gpu_length_mm', 'max_cpu_cooler_height_mm', 'max_psu_length_mm'],
    'psu': ['part_id', 'name', 'wattage_w', 'form_factor', 'length_mm', 'efficiency_rating', 'connectors__eps_8_pin', 'connectors__pcie_6_plus_2_pin'],
    'cpu_cooler': ['part_id', 'name', 'cooler_type', 'cpu_sockets', 'height_mm', 'radiator_size_mm'],
}
storage_fields = ['part_id', 'name', 'storage_type', 'capacity_gb', 'form_factor', 'interface', 'interface_family', 'nvme']


def cell(value):
    return str(value).replace('|', '\\|').replace('\n', ' ').replace('\r', '').replace('`', "'")


lines = ['# ชุดข้อมูลและคอลัมน์ปัจจุบัน', '',
         'รายงานนี้อ่านจากไฟล์จริง ไม่แก้ชุดข้อมูล สร้างวันที่ 2026-10-28', '',
         f'cleaned catalog รวม **{sum(len(rows) for rows in catalog.values()):,} รายการ** ใน **{len(catalog)} หมวด**',
         'ตัวคัดกรอง/API รองรับ 9 หมวด รวม 20,939 รายการ; SSHD อีก 22 รายการยังไม่รวมใน API', '',
         'JSON และ CSV ของแต่ละหมวดมีคอลัมน์ตรงกัน คอลัมน์ที่มี __ มาจากโครงสร้างซ้อน เช่น connectors__sata',
         'ผ่าน clean ไม่ได้แปลว่าทุก field มีค่า; จำนวน non-null ด้านล่างนับ []/{} เป็นค่าที่ไม่ใช่ null ด้วย',
         'จำนวน non-null ไม่ใช่จำนวนสเปกที่ผู้ผลิตยืนยัน และคอลัมน์ที่เป็น null ทั้งหมวดยังอยู่ใน schema', '',
         '| หมวด | รายการ | คอลัมน์ | ไฟล์ข้อมูล |', '|---|---:|---:|---|']
for category, rows in catalog.items():
    base = f'../data/pc-builder-starter/08_cleaned/{category}'
    lines.append(f'| {category} | {len(rows):,} | {len(rows[0])} | [JSON]({base}/parts.json) / [CSV]({base}/parts.csv) / [schema]({base}/schema.json) |')
lines += ['', '## คอลัมน์ร่วมทุกหมวด', '',
          ', '.join('`' + f + '`' for f in sorted(set.intersection(*(set(rows[0]) for rows in catalog.values())))), '',
          'ราคา/stock อยู่ใน [feed แยก](../data/pc-builder-starter/05_manual_data/prices_stock.csv) ซึ่งปัจจุบันมีเฉพาะ header',
          'หลักฐานเพิ่มเติมอยู่ใน [compatibility evidence](../data/pc-builder-starter/05_manual_data/compatibility_evidence.json)',
          'ตั้งแต่ v1.6 คอลัมน์ใหม่อยู่ใน cleaned catalog/schema แล้ว หากไม่มีหลักฐานจะเป็น null; compatibility_evidence เป็น [] เมื่อไม่มีหลักฐาน',
          'สร้างรายงานนี้ใหม่ด้วย python scripts/data/describe_dataset.py', '']
for category, rows in catalog.items():
    lines += [f'## {category}: {len(rows):,} รายการ / {len(rows[0])} คอลัมน์', '',
              'ตัวอย่างรายการจริง โดยแสดงเฉพาะคอลัมน์หลัก:', '', '```json',
              json.dumps({f: rows[0][f] for f in main.get(category, storage_fields) if f in rows[0]}, ensure_ascii=False, indent=2), '```', '',
              'คอลัมน์ทั้งหมด:', '', '| คอลัมน์ | ชนิดที่ schema รองรับ | non-null / รายการทั้งหมด | คำอธิบาย |', '|---|---|---:|---|']
    properties = json.loads((root / '08_cleaned' / category / 'schema.json').read_text(encoding='utf-8'))['properties']
    for field in sorted(rows[0]):
        values = [r[field] for r in rows if r[field] is not None]
        types = ', '.join(properties[field]['type'])
        desc = dictionary.get((category, field), {}).get('description', '')
        lines.append(f'| `{field}` | {types} | {len(values):,} / {len(rows):,} | {cell(desc)} |')
    lines.append('')
lines += [f'## ชุดฝึก ML: {len(ml):,} แถว / {len(ml[0])} คอลัมน์', '',
          '[เปิด dataset.json](../data/pc-builder-starter/10_ml/dataset.json)', '',
          'CPU 103 รุ่น + GPU 58 รุ่น หนึ่งรุ่นอาจมีหลายแถวจาก backend/scene/OS/script ต่างกัน',
          'ไม่ได้ใช้สินค้าทั้ง 20,961 รายการเป็นตัวอย่างฝึก โมเดลนี้ทำนาย Blender throughput ไม่ใช่ FPS', '',
          '| กลุ่ม | คอลัมน์ |', '|---|---|',
          '| ตัวระบุ/บริบท (ไม่ใช่ features) | hardware_id, cohort |',
          '| เป้าหมาย/จำนวนผลวัด (ไม่ใช่ features) | target, n_measurements |',
          '| Numeric features 9 ช่อง | cores, threads, base_clock, boost_clock, tdp, vram, bus, release_year, memory_clock |',
          '| Categorical features 8 ช่อง | kind, maker, architecture, memory_type, backend, scene, os, script |', '',
          'target = median samples_per_minute ใน cohort เดียวกัน; นาฬิกา base_clock/boost_clock ใน feature space ใช้ GHz', '',
          'ตัวอย่างแถวจริงครบทุกคอลัมน์:', '', '```json', json.dumps(ml[0], ensure_ascii=False, indent=2), '```', '']
summary = root / '11_relations/summary.json'
if summary.exists():
    lines += ['## ตารางความสัมพันธ์เพิ่มเติม', '', '| ตาราง | แถว | ไฟล์ |', '|---|---:|---|']
    for name, count in json.loads(summary.read_text(encoding='utf-8'))['counts'].items():
        lines.append(f'| {name} | {count:,} | [rows.json](../data/pc-builder-starter/11_relations/{name}/rows.json) / [schema](../data/pc-builder-starter/11_relations/{name}/schema.json) |')
    lines += ['', 'Slot rows จาก catalog ยังไม่รับรอง manufacturer support; physical/electrical lanes ไม่ถูกเดา',
              'CPU support/BIOS และ shared-resource rules ที่ยังไม่มีหลักฐานเป็นตารางว่าง ไม่ใช่การรับรองว่ารองรับทุกคู่', '']
output = repo / 'docs/dataset_columns_TH.md'
output.write_text('\n'.join(lines), encoding='utf-8')
print(json.dumps(dict(output=str(output), categories=len(catalog), cleaned_rows=sum(map(len, catalog.values())),
                      cleaned_column_entries=sum(len(v[0]) for v in catalog.values()), ml_rows=len(ml), ml_columns=len(ml[0]))))
