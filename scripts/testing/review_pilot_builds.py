"""Document-based pilot review, explicitly not a physical assembly test."""
import json
import sys
from pathlib import Path
from datetime import datetime,timezone
REPO=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(REPO/'scripts/pc_builder'))
from service import BuilderService
from evaluation_scope import assess_selection


def run():
    s=BuilderService(REPO/'data/pc-builder-starter')
    ref=json.loads((REPO/'data/compatibility-reference/main_2020_2026.json').read_text(encoding='utf-8'))
    facts=ref['parts']
    shared=[facts[k]['id'] for k in ('gpu','case','cooler','psu650','ssd')]
    definitions=[('Intel DDR4',[facts[k]['id'] for k in ('intel','board','ddr4')]+shared),
                 ('AMD AM5 DDR5',[facts['amd']['id'],'011e1664-de3e-4923-9e24-1ba2dbb138e6',facts['ddr5']['id']]+shared)]
    rows=[]
    for name,ids in definitions:
        parts=[s.index[i] for i in ids]
        result=assess_selection(parts)
        assert result['assessment']['complete']
        documentation=[]
        for p in parts:
            entry=next((e for e in facts.values() if e['id']==p['part_id']),None)
            sources=sorted({e['source_url'] for e in p.get('compatibility_evidence',[]) if e.get('source_url')})
            if entry:sources.append(ref['sources'][entry['source']])
            if p['part_id']=='011e1664-de3e-4923-9e24-1ba2dbb138e6':sources.append('https://www.msi.com/Motherboard/PRO-B650M-P/Specification')
            documented=entry.get('facts',{}) if entry else {}
            if p['part_id']=='011e1664-de3e-4923-9e24-1ba2dbb138e6':
                documented=dict(socket='AM5',ram_type='DDR5',memory_slot_count=4,max_memory_gb=256,storage_devices__sata_6_gb_s=4,form_factor='MICRO_ATX')
            comparisons=[dict(field=key,documented=value,catalog=p.get(key),matches=p.get(key)==value) for key,value in documented.items()]
            documentation.append(dict(part_id=p['part_id'],name=p['name'],sources=sorted(set(sources)),
                documented_fields=documented,field_comparisons=comparisons,conditions=entry.get('conditions') if entry else None))
        rows.append(dict(name=name,selected_ids=ids,documentation=documentation,
            evaluation=result,physical_test_status='not_performed',release_status='needs_review',
            documentary_mismatches=[dict(part_id=p['part_id'],**c) for p in documentation for c in p['field_comparisons'] if not c['matches']],
            required_signoff=['Verify exact SKU/revision and installed BIOS against CPU support list',
                'Verify RAM kit QVL, buffering and chosen stock/overclock settings',
                'Inspect cooler mounting hardware, RAM clearance and thermal load limits',
                'Confirm case layout, drive bays and GPU cable bend clearance',
                'Confirm supplied PSU cables, power requirements and actual slot assignments',
                'Technician records POST, memory test, CPU/GPU load temperatures, stability and power conditions']))
    report=dict(generated_at=datetime.now(timezone.utc).isoformat(),selection_basis='Representative Intel DDR4 and AMD AM5 DDR5 builds using existing documented IDs; no sales/popularity dataset.',builds=rows)
    folder=REPO/'docs/testing'
    (folder/'pilot_build_review.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    lines=['# ชุดนำร่องตรวจเอกสาร Intel / AMD','','เลือกจากรุ่นที่มีในระบบและมีแหล่งอ้างอิง ไม่ใช่อันดับยอดนิยม ไม่มีการประกอบจริงหรือให้ช่างเซ็นรับรองในครั้งนี้ สถานะก่อนใช้งานจริง: ต้องตรวจเพิ่ม','']
    for row in rows:
        result=row['evaluation']
        lines += ['## '+row['name'],'','| อุปกรณ์ | แหล่งข้อมูล |','|---|---|']
        lines += [f"| {p['name']} | "+' / '.join(f'[เอกสาร {i+1}]({url})' for i,url in enumerate(p['sources']))+' |' for p in row['documentation']]
        lines += ['','| กฎที่ตรวจ | ผล |','|---|---|']
        lines += [f"| {c['code']} | {c['status']} |" for c in result['checks']]
        lines += ['','ข้อที่เป็น pass ผ่านเฉพาะค่าที่ตรวจในกฎนั้น ไม่ใช่การรับรองทั้งเครื่อง ทุก unknown ต้องยืนยันก่อนรับรองชุด','']
    lines += ['## แบบบันทึกให้ช่างทดสอบต่อ','','- รุ่น/รหัสสินค้า/Revision จริง: ยังไม่บันทึก','- BIOS ที่ติดตั้งและ CPU support list: ยังไม่ยืนยัน','- สล็อต RAM/M.2/PCIe และตำแหน่งพัดลม/หม้อน้ำ: ยังไม่บันทึก','- สาย PSU ที่ใช้และพิกัด: ยังไม่ยืนยัน','- POST และทดสอบหน่วยความจำ: ยังไม่ทดสอบ','- โหลด CPU/GPU อุณหภูมิ เสถียรภาพ และค่า power limits: ยังไม่ทดสอบ','- ผู้ตรวจ วันที่ เครื่องมือ/เวอร์ชัน ระยะเวลาทดสอบ และภาพหลักฐาน: ยังไม่บันทึก','','[ข้อมูลชุดและผลตรวจครบทุกกฎ](pilot_build_review.json) มี selected_ids สำหรับเรียก /v1/evaluate ซ้ำได้']
    (folder/'pilot_build_review_TH.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
    print(json.dumps([dict(name=r['name'],status=r['evaluation']['status'],checks=len(r['evaluation']['checks']),unknown=sum(c['status']=='unknown' for c in r['evaluation']['checks'])) for r in rows]))
    return report


if __name__=='__main__':run()
