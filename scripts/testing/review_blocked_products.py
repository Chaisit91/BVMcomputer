"""Explain original blocked products and prioritize real pending evidence."""
import json
from collections import Counter,defaultdict
from pathlib import Path
import sys
REPO=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(REPO/'scripts/pc_builder'))
from service import BuilderService
from engine import evaluate


def run():
    folder=REPO/'docs/testing'
    before=json.loads((folder/'blocked_products_review_before.json').read_text(encoding='utf-8'))
    after=json.loads((folder/'compatible_product_counts.json').read_text(encoding='utf-8'))
    results={p['part_id']:p for p in after['products']}
    service=BuilderService(REPO/'data/pc-builder-starter')
    peers={'cpu':['motherboard','ram','cpu_cooler'],'motherboard':['cpu','ram','case'],'psu':['case'],'cpu_cooler':['cpu','motherboard']}
    rows=[]
    for previous in before['products']:
        p=service.index[previous['part_id']];current=results[p['part_id']]
        paired=[]
        for category in peers[p['category']]:
            counts=Counter();failures=Counter()
            for other in service.catalog:
                if other['category']!=category:continue
                result=evaluate([p,other]);counts[result['status']]+=1
                failures.update(c['code'] for c in result['checks'] if c['status']=='fail')
            paired.append(dict(category=category,counts=dict(counts),failure_rule_counts=dict(failures),all_candidates_rejected=counts['fail']==sum(counts.values())))
        suspicious=p.get('max_memory_gb')==1
        rows.append(dict(part_id=p['part_id'],name=p['name'],category=p['category'],
            outcome='corrected_and_witness_found' if current['witness_part_ids'] else 'suspect_memory_capacity_needs_review' if suspicious else 'no_counterpart_under_current_catalog_rules' if any(v['all_candidates_rejected'] for v in paired) else 'bounded_search_unresolved',
            memory_capacity_gb=p.get('max_memory_gb'),pair_review=paired,
            witness_part_ids=current['witness_part_ids'],
            reviewed_corrections=[e for e in p.get('compatibility_evidence',[]) if e.get('checked_at') in ('2026-11-09','2026-11-10')],
            limitation='Pair counts are catalog/engine evidence, not physical incompatibility. No adapter, extra product or socket alias is assumed.'))
    occurrences=Counter();involved=defaultdict(set)
    for p in after['products']:
        occurrences.update({c['code'] for c in p['pending_checks']})
        for c in p['pending_checks']:involved[c['code']].update(c['part_ids'])
    priorities=[dict(rule=code,witness_count=count,unique_involved_parts=len(involved[code]),part_ids=sorted(involved[code])) for code,count in occurrences.most_common()]
    report=dict(generated_at=after['generated_at'],products=rows,priorities=priorities,
                counting_note='witness_count counts selected example builds, which reuse components. It is not the number of distinct deficient products; unique_involved_parts includes every part named by each check, not only the owner of a missing field.')
    (folder/'blocked_products_review.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    text=['# ผลตรวจ 15 รายการที่เดิมยังหาชุดไม่พบ','','ตรวจคู่ที่เกี่ยวข้องครบทุกตัวในแคตตาล็อกปัจจุบัน และดูผลค้นหาชุดใหม่ ไม่ตีความว่าไม่มีชุดตัวอย่างแล้วสินค้าจะใช้ไม่ได้จริง','', '| สินค้า | ผลตรวจ |','|---|---|']
    labels={'corrected_and_witness_found':'แก้ข้อมูลแล้ว หาชุดตัวอย่างได้','suspect_memory_capacity_needs_review':'ค่า RAM สูงสุด 1 GB น่าสงสัย ยังไม่ใช้การเดาแก้ค่า','no_counterpart_under_current_catalog_rules':'ไม่มีคู่บางหมวดตามข้อมูลและกฎปัจจุบัน','bounded_search_unresolved':'ยังหาไม่พบภายในขอบเขตการค้นหา'}
    text += [f"| {p['name']} | {labels[p['outcome']]} |" for p in rows]
    text += ['', '## ข้อมูลที่แก้พร้อมหลักฐาน', '',
             '- PRIME H570-PLUS: RAM สูงสุด 1 → 128 GB ตาม [Kingston รุ่นตรง](https://www.kingston.com/en/memory/search/model/102513/asus-prime-h570-plus) ไม่รับรอง BIOS หรือความเร็ว XMP',
             '- G12 GM-650: รูปแบบติดตั้ง ATX/EPS → ATX ตาม [Seasonic](https://seasonic.com/g12-gm/) เฉพาะ ID นี้ ชื่อ MPN FOCUS ที่ปะปนยังต้องตรวจตัวตนก่อนใช้ข้อมูลสายไฟร่วมกัน',
             '- Threadripper 7970X และ TRX50-SAGE แก้ RAM สูงสุดเป็น 1024 GB (1 TB) พร้อมกฎบังคับ Registered/RDIMM จาก AMD และ ASUS แล้ว ไม่ถือว่า DDR5 ทั่วไปใช้ได้ รุ่นบอร์ดยังต้องตรวจ SSI-CEB กับเคสด้วย',
             '- Cooler ที่ไม่มีคู่ socket, บอร์ด LGA1151 และ PSU SFX ยังเก็บไว้ ไม่เดาว่า socket ใกล้เคียงหรือเคส ATX จะรองรับโดยไม่มีชุดยึดที่ยืนยัน',
             '', '## ลำดับข้อค้างในชุดตัวอย่าง', '', '| กฎ | จำนวนชุดตัวอย่างที่ติด | จำนวนชิ้นส่วนไม่ซ้ำที่ถูกอ้างในข้อค้าง |','|---|---:|---:|']
    text += [f"| {p['rule']} | {p['witness_count']} | {p['unique_involved_parts']} |" for p in priorities]
    text += ['', 'จำนวนชุดตัวอย่างมีการใช้ชิ้นส่วนซ้ำ จึงไม่ใช่จำนวนสินค้าที่ข้อมูลขาดจริง จำนวนชิ้นส่วนที่ถูกอ้างรวมคู่ที่เกี่ยวข้องด้วย ไม่ได้หมายความว่าทุกชิ้นในคู่นั้นขาดข้อมูล', '',
             'ต้องเติม CPU support/BIOS ที่ติดตั้งจริง, ระยะ cooler–RAM, ความร้อนตาม CPU/power limits, โหลดไฟสูงสุด, และตำแหน่งสล็อต/หม้อน้ำจากคู่มือเฉพาะรุ่น การตรวจครั้งนี้ไม่สร้างหลักฐานแทนข้อมูลที่ขาด', '',
             'รายละเอียดรายคู่และ ID ที่ควรตรวจต่อ: [blocked_products_review.json](blocked_products_review.json)']
    (folder/'blocked_products_review_TH.md').write_text('\n'.join(text)+'\n',encoding='utf-8')
    print(json.dumps(dict(outcomes=dict(Counter(p['outcome'] for p in rows)),priorities=[{k:v for k,v in p.items() if k!='part_ids'} for p in priorities[:6]]),indent=2))


if __name__=='__main__':run()
