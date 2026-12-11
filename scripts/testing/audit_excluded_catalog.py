"""Separate blank archive fields from missing manufacturer review; no catalog edits."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import sys

REPO=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(REPO/'scripts/data'))
from active_catalog import REQUIRED

NAMES={'cpu':'CPU','gpu':'GPU','motherboard':'เมนบอร์ด','ram':'RAM','psu':'PSU',
       'case':'เคส','cpu_cooler':'CPU cooler','ssd':'SSD','hdd':'HDD'}
ORDER=['cpu','gpu','motherboard','ram','psu','case','cpu_cooler','ssd','hdd']


def blank(value):
    return value is None or value=='' or value==[]


def main():
    root=REPO/'data/pc-builder-starter'
    exclusions=root/'12_verified/excluded.json'
    all_excluded=json.loads(exclusions.read_text(encoding='utf-8'))
    excluded=[p for p in all_excluded if p['reason']=='essential_specs_not_manufacturer_reviewed']
    if not excluded:
        raise ValueError('Legacy review-only exclusion policy is no longer active. Preserve the historical report; see 12_verified/summary.json for current status.')
    inputs=[exclusions,REPO/'scripts/data/active_catalog.py']
    groups=[]
    for category in ORDER:
        path=root/'08_cleaned'/category/'parts.json';inputs.append(path)
        archive={p['part_id']:p for p in json.loads(path.read_text(encoding='utf-8'))}
        rows=[p for p in excluded if p['category']==category]
        original=[archive[p['part_id']] for p in rows]
        missing=[p for p in original if any(blank(p.get(f)) for f in REQUIRED[category])]
        fields=[]
        for field in REQUIRED[category]:
            fields.append(dict(field=field,original_blank=sum(blank(p.get(field)) for p in original),
                               missing_review=sum(field in p['missing_reviewed_fields'] for p in rows)))
        group=dict(category=category,count=len(rows),original_required_present=len(rows)-len(missing),
                   original_has_blank=len(missing),fields=fields)
        if category=='cpu_cooler':
            group['blank_height_liquid_count']=sum(blank(p.get('height_mm')) and p.get('water_cooled') is True for p in original)
        if category=='motherboard':
            group['empty_m2_list_count']=sum(p.get('m2_slots')==[] for p in original)
        if category in ('ssd','hdd'):
            group['blank_family_but_original_interface_present']=sum(blank(p.get('interface_family')) and not blank(p.get('interface')) for p in original)
        groups.append(group)
    total=len(excluded);present=sum(g['original_required_present'] for g in groups);has_blank=sum(g['original_has_blank'] for g in groups)
    assert present+has_blank==total==sum(g['count'] for g in groups)
    report=dict(scope='Only essential_specs_not_manufacturer_reviewed exclusions; presence is not validity, accuracy, eligibility or full compatibility',
                total=total,original_required_present=present,original_has_blank=has_blank,
                blank_definition='Absent key, null, empty string or empty list; 0 and false are present. Some empty values are legitimate or not applicable.',
                exclusion_reasons=dict(Counter(p['reason'] for p in all_excluded)),categories=groups,
                input_sha256={str(p.relative_to(REPO)).replace('\\','/'):hashlib.sha256(p.read_bytes()).hexdigest() for p in inputs})
    destination=REPO/'docs/testing/excluded_catalog_audit.json'
    destination.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    lines=['# ข้อมูล 20,907 รายการที่ถูกพัก: ขาดค่าหรือยังไม่ได้ตรวจหลักฐาน?', '',
           'ตรวจจากรายการที่มีเหตุผล `essential_specs_not_manufacturer_reviewed` ใน `12_verified/excluded.json` เทียบกับค่าจริงใน `08_cleaned` และเกณฑ์ `REQUIRED` ใน `scripts/data/active_catalog.py`', '',
           f'**{present:,} รายการมีค่าครบทุกฟิลด์ที่เกณฑ์เดิมกำหนด** อีก **{has_blank:,} รายการมีอย่างน้อยหนึ่งฟิลด์ว่าง** ไม่ใช่ว่าทั้ง {total:,} รายการไม่มีสเปก', '',
           'คำว่า “ว่าง” ในรายงานนี้หมายถึงไม่มีคีย์, null, สตริงว่าง หรือ list ว่าง; 0 และ false ไม่นับว่าว่าง การมีค่าครบยังไม่ยืนยันว่าค่าถูกต้อง มาจากหลักฐานผู้ผลิตครบ ประเมินได้ทุกกฎ หรือมีคะแนนประสิทธิภาพ', '',
           '| หมวด | ถูกพัก | ค่าครบตามเกณฑ์เดิม | มีอย่างน้อยหนึ่งฟิลด์ว่าง |',
           '|---|---:|---:|---:|']
    for g in groups:lines.append(f"| {NAMES[g['category']]} | {g['count']:,} | {g['original_required_present']:,} | {g['original_has_blank']:,} |")
    lines += [f'| รวม | {total:,} | {present:,} | {has_blank:,} |', '',
              '## จุดที่เกณฑ์เดิมต้องแก้', '',
              '- ชุดน้ำ 681 รายการมี height_mm ว่าง แต่ไม่ควรใช้ความสูง air cooler เป็นเงื่อนไขบังคับ ควรแยกตรวจหม้อน้ำ พัดลม ตำแหน่งยึด และพื้นที่กับ GPU ตามการติดตั้งจริง',
              '- เมนบอร์ด 724 รายการมี m2_slots เป็น list ว่าง อาจหมายถึงไม่มีช่อง M.2 จริง หรือยังไม่ได้บันทึก จึงต้องตรวจคู่มือก่อนตัดสินว่าเป็นข้อมูลขาด',
              '- SSD 8 รายการและ HDD 4 รายการมี interface ต้นทาง เช่น U.2/PATA แต่ interface_family ว่าง เป็นข้อจำกัดของการจัดหมวด interface/กฎปัจจุบัน ไม่ใช่ไม่มีข้อมูลการเชื่อมต่อ',
              '- ฟิลด์ครบตาม REQUIRED เป็นเพียงเกณฑ์ข้อมูลพื้นฐาน ไม่รวม BIOS/QVL ทุกคู่ โหลดไฟทั้งเครื่อง ความร้อน ความเร็วที่โอเวอร์คล็อก หรือคะแนน Blender ทุกบริบท',
              '- ตัวเลขเดิม 30/30 บอกความพร้อมของกฎพื้นฐานในชุดเล็กที่คัดไว้ ไม่ใช่หลักฐานว่ารายการที่ถูกพักทั้งหมดประเมินไม่ได้', '',
              '## รายฟิลด์', '',
              'คอลัมน์ “ยังไม่มีหลักฐานในทะเบียน” อ่านจาก missing_reviewed_fields ของชุดใช้งานที่คัดไว้ ไม่ได้บอกว่าไม่มีเอกสารนั้นอยู่บนเว็บไซต์ผู้ผลิต และไม่ได้ลบค่าที่อยู่ใน archive', '',
              'จำนวนแต่ละฟิลด์นับซ้ำสินค้ากันได้ จึงห้ามรวมเป็นจำนวนสินค้า', '']
    for g in groups:
        lines += [f"### {NAMES[g['category']]} — {g['count']:,} รายการ", '',
                  '| ฟิลด์ | ค่าว่างในข้อมูลเดิม | ยังไม่มีหลักฐานในทะเบียน |', '|---|---:|---:|']
        for f in g['fields']:lines.append(f"| `{f['field']}` | {f['original_blank']:,} | {f['missing_review']:,} |")
        lines.append('')
    lines += ['## ทำซ้ำ', '', '```powershell', '.tmp/python/python.exe -B scripts/testing/audit_excluded_catalog.py', '```', '',
              'ผลแบบ JSON และ hash ของ input อยู่ใน [excluded_catalog_audit.json](excluded_catalog_audit.json) สคริปต์นี้อ่านข้อมูลและเขียนรายงาน ไม่เปลี่ยนเกณฑ์คัดหรือชุดข้อมูลใช้งาน', '']
    destination.with_suffix('.md').write_text('\n'.join(lines),encoding='utf-8')
    print(json.dumps({k:report[k] for k in ['total','original_required_present','original_has_blank']}))


if __name__=='__main__':main()
