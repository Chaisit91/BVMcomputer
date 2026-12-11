"""Trace raw -> cleaned -> reviewed values; flag anomalies without guessing repairs."""
import json
import hashlib
from collections import Counter
from datetime import datetime,timezone
from pathlib import Path
import sys
REPO=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(REPO/'scripts/pc_builder'))
from storage import non_storage_slot


def read(path):return json.loads(path.read_text(encoding='utf-8'))


def run():
    root=REPO/'data/pc-builder-starter'
    raw_files=sorted((root/'02_catalog').glob('*/parts.json'))
    hashes={str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in raw_files}
    active={p['part_id']:p for p in read(root/'12_verified/catalog.json')}
    main={p['part_id'] for p in read(root/'13_main_2020_2026/catalog.json')}
    cleaned={p['part_id']:p for file in (root/'08_cleaned').glob('*/parts.json') for p in read(file)}
    corrections={(r['part_id'],r['field']):r for r in read(root/'05_manual_data/verified_corrections.json')}
    memory=[]; wireless=[]; power=[]; corrected=[]; totals=Counter()
    for file in raw_files:
        category=file.parent.name
        for row in read(file):
            totals[category]+=1
            pid=row['opendb_id'];c=cleaned.get(pid,{});a=active.get(pid,{})
            identity=dict(part_id=pid,name=row.get('metadata',{}).get('name'),category=category,in_main=pid in main)
            if category in ('cpu','motherboard'):
                value=row.get('specifications',{}).get('memory',{}).get('maxSupport') if category=='cpu' else row.get('memory',{}).get('max')
                if type(value) in (int,float) and 0<value<=4:
                    raw_field='specifications.memory.maxSupport' if category=='cpu' else 'memory.max'
                    correction=corrections.get((pid,raw_field))
                    types=row.get('specifications',{}).get('memory',{}).get('types',[]) if category=='cpu' else [row.get('memory',{}).get('ram_type')]
                    memory.append(dict(identity,raw_value=value,enrichment_correction=correction,cleaned_value=c.get('max_memory_gb'),reviewed_value=a.get('max_memory_gb'),
                        disposition='reviewed_correction' if a and a.get('max_memory_gb')!=value else 'corrected_before_cleaning_but_excluded' if correction else 'needs_review' if set(types)&{'DDR4','DDR5'} else 'low_capacity_not_proven_wrong',
                        evidence=[e for e in a.get('compatibility_evidence',[]) if e['field']=='max_memory_gb']))
            if category=='motherboard':
                for i,slot in enumerate(row.get('m2_slots') or []):
                    if non_storage_slot(slot):wireless.append(dict(identity,slot_index=i,raw_slot=slot,action='Excluded from modeled SSD matching and SSD slot count; retained in raw catalog',suspicious_size=any(s in str(slot.get('size')) for s in ('2280','22110'))))
            if category=='gpu':
                connectors=row.get('power_connectors')
                if isinstance(connectors,dict) and connectors and all(type(v) in (int,float) and v==0 for v in connectors.values()):
                    power.append(dict(identity,raw_connectors=connectors,raw_tdp=row.get('tdp'),action='Unknown connector absence, not proof of bus-powered operation'))
            for e in a.get('compatibility_evidence',[]):
                field=e.get('field')
                if field in c and c[field]!=a.get(field):
                    corrected.append(dict(identity,field=field,cleaned_before=c[field],reviewed_after=a.get(field),source_url=e.get('source_url'),checked_at=e.get('checked_at'),note=e.get('note')))
    assert all(hashlib.sha256((root/name).read_bytes()).hexdigest()==value for name,value in hashes.items())
    summary=dict(raw_rows=sum(totals.values()),raw_by_category=dict(totals),low_memory_rows=len(memory),memory_dispositions=dict(Counter(p['disposition'] for p in memory)),
                 wireless_m2_slots=len(wireless),main_wireless_m2_slots=sum(p['in_main'] for p in wireless),all_zero_gpu_connector_rows=len(power),main_all_zero_gpu_connector_rows=sum(p['in_main'] for p in power))
    report=dict(generated_at=datetime.now(timezone.utc).isoformat(),scope='Structural/semantic risk audit across all raw rows, not manufacturer validation of every field. Original bytes preserved; reviewed view contains evidence-backed corrections.',summary=summary,
                raw_sha256=hashes,memory_capacity_trace=memory,wireless_m2_slots=wireless,all_zero_gpu_connectors=power,reviewed_field_changes=corrected)
    out=REPO/'docs/testing'
    (out/'raw_catalog_audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    lines=['# ตรวจข้อมูลดิบและเส้นทางการแก้ไข','',f"อ่านข้อมูลดิบครบ {summary['raw_rows']:,} แถว ครอบคลุมทุกหมวดใน 02_catalog การตรวจนี้หาความเสี่ยงเชิงโครงสร้าง/ความหมาย ไม่ได้ยืนยันทุกสเปกกับผู้ผลิต",'',
        '## พบสาเหตุจริง','',
        '- ค่า RAM 1 GB ของ H570-PLUS, 7970X และ TRX50-SAGE เป็นเลข 1 ในข้อมูลดิบอยู่แล้ว ไม่ใช่ตัวแปลงอ่านข้อความ 1 TB ผิด จึงห้ามใช้สูตรคูณ 1024 เหมารวม: H570 ต้องเป็น 128 GB แต่ Threadripper/TRX50 เป็น 1024 GB',
        '- เก็บไฟล์ต้นทางเดิมพร้อม hash เพื่ออ้างอิง แล้วใช้ค่าที่ตรวจผู้ผลิตแล้วใน 12_verified และ 13_main_2020_2026 ไม่ย้อนแก้ต้นฉบับให้หลักฐานความผิดหายไป',
        '- เพิ่มการแก้ที่ขั้น raw enrichment ใน verified_corrections.json แล้ว จึงแก้ก่อนสร้าง 08_cleaned/CSV/รายงานด้วย ไม่ใช่แก้เฉพาะหน้าเว็บ: 3 รุ่นเดิม และ PRO 7985WX/9965WX ที่ค่าดิบ 2 ต้องเป็นเพดาน 2048 GB บน WRX90 ตาม AMD; สองรุ่นหลังยังถูกคัดออกด้วยข้อผิดพลาดอื่น ไม่คืนเข้าใช้งานโดยอัตโนมัติ',
        f"- พบค่า RAM ต่ำ 1–4 GB จำนวน {len(memory)} แถว: {dict(Counter(p['disposition'] for p in memory))} รุ่นเก่าที่รองรับ 4 GB ไม่ถือว่าผิดโดยอัตโนมัติ",
        f"- พบช่อง M.2 Key A/E {len(wireless)} ช่องในข้อมูลดิบ โดย {summary['main_wireless_m2_slots']} ช่องอยู่ในสินค้าชุดหลัก แก้ engine ให้ไม่นับเป็นช่อง SSD และห้ามการระบุสล็อตข้ามข้อจำกัด key",
        '- ไม่เปลี่ยน key ที่น่าสงสัยเป็น M ด้วยการเดา รายการ Key E ที่ระบุขนาดแบบ SSD ต้องตรวจคู่มือรุ่นนั้นเพิ่มเติม',
        f"- GPU ที่หัวไฟเป็นศูนย์ทุกช่อง: {len(power)} แถวในข้อมูลดิบ ({summary['main_all_zero_gpu_connector_rows']} แถวในชุดหลัก) ยังคง unknown ไม่เติมจำนวนหัวจาก TDP หรือชื่อรุ่น",'',
        '## หลักฐานสล็อต M.2','',
        '[คู่มือ ASUS PRIME H570-PLUS](https://dlcdnets.asus.com/pub/ASUS/mb/LGA1200/PRIME_H570-PLUS/E17770_PRIME_H570-PLUS_UM_web.pdf) หน้า vii–viii แยก M.2 Key M สำหรับ storage 2 ช่อง กับ Key E อีก 1 ช่อง และระบุว่า M.2_1 ต้องใช้ CPU รุ่นที่รองรับ ข้อจำกัด CPU/การแชร์ SATA ยังต้องตรวจแยก ไม่ถือว่าแยก Key E แล้วรับรองได้ทั้งระบบ','',
        '## ตรวจย้อนกลับ','',
        '[raw_catalog_audit.json](raw_catalog_audit.json) มีค่าดิบ ค่า cleaned ค่า reviewed แหล่งอ้างอิง และ hash รวมทั้งรายการที่ยังต้องทบทวน ไม่มีการแก้ข้อมูลจากชื่อรุ่นเพียงอย่างเดียว']
    (out/'raw_catalog_audit_TH.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
    print(json.dumps(summary,indent=2))


if __name__=='__main__':run()
