"""Publish the audit summary without merging software checks into accuracy."""
import json
from pathlib import Path

REPO=Path(__file__).resolve().parents[2]
OUT=REPO/'docs/testing'


def main():
    audit=json.loads((OUT/'main_catalog_audit.json').read_text(encoding='utf-8'))
    reference=json.loads((OUT/'main_reference_results.json').read_text(encoding='utf-8'))
    before=json.loads((OUT/'main_reference_before.json').read_text(encoding='utf-8'))
    h=audit['http'];r=audit['catalog_rule_consistency'];p=audit['partial_probe_summary'];d=reference['summary']
    catalog_key=next(k for k in audit['input_sha256'] if k.replace('\\','/').endswith('13_main_2020_2026/catalog.json'))
    assert audit['input_sha256'][catalog_key]==reference['catalog_sha256'],'Audit and documentary results use different catalogs'
    summary=dict(generated_at=audit['generated_at'],catalog_sha256=reference['catalog_sha256'],
                 engine_sha256=next(v for k,v in audit['input_sha256'].items() if k.replace('\\','/').endswith('pc_builder/engine.py')),
                 catalogue_count=audit['catalog_count'],http_evaluated=h['evaluated'],http_errors=len(h['errors']),
                 useful_core_probes=p['evaluable_count'],partial_core_probes=p['partial_count'],
                 pair_count=r['pairs_tested'],catalog_constraint_count=r['constraints_tested'],catalog_disagreements=r['disagreements'],
                 filter_scenarios=h['scenarios_tested'],filter_fail_leaks=h['failed_candidate_leaks'],filter_missing=h['unexpected_missing'],filter_extra=h['unexpected_extra'],
                 manufacturer_diagnostic=d,
                 limitation='Technical/catalog consistency is not external hardware accuracy. Documentary diagnostic sample is small, purposive, includes regression cases, and is not physical assembly.')
    (OUT/'main_audit_summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    lines=['# ผลตรวจชุดหลัก 2,852 รายการ', '',
           '**เลือกและเรียกประเมินได้ครบ แต่ยังรับรองการประกอบจริงทุกเงื่อนไขไม่ได้** ผลต่อไปนี้แยกความสมบูรณ์ของระบบออกจากความตรงตามเอกสารผู้ผลิต', '',
           '## ตรวจการใช้งานจริงผ่าน HTTP', '',
           f"- พบ ID ไม่ซ้ำครบ {h['listed_unique']:,} รายการ และเรียก /v1/evaluate สำเร็จ {h['evaluated']:,} รายการ; error {len(h['errors'])}",
           '- การประเมินสินค้าชิ้นเดียวสำเร็จไม่ได้แปลว่าชิ้นนั้นประกอบร่วมกับอุปกรณ์ใดก็ได้',
           f"- ตรวจตัวกรองพร้อมการแบ่งหน้า {h['scenarios_tested']} สถานการณ์ โดยเลือก CPU, บอร์ด, เคสทุกตัว, PSU และ GPU จริงเป็นตัวตั้ง",
           f"- สินค้าที่มี fail หลุดในรายการแนะนำ: {h['failed_candidate_leaks']}; ขาด/เกินจากเฉลยคำนวณตามสเปกที่ครอบคลุม: {h['unexpected_missing']}/{h['unexpected_extra']}", '',
           '## ตรวจตรรกะกับข้อมูล catalog', '',
           f"ตรวจครบ {r['pairs_tested']:,} คู่ของประเภทที่ระบุ รวม {r['constraints_tested']:,} เงื่อนไข พบความไม่ตรงกับเฉลยแยกต่างหาก {r['disagreements']} ข้อ และ exception {r['exceptions']}", '',
           'เฉลยคำนวณจากค่า socket, DDR, จำนวนแผง/ความจุ, ขนาด, ขั้วไฟ และพิกัดใน catalog โดยไม่ได้ใช้คำตอบ engine เป็นเฉลย แต่ยังใช้สเปกต้นทางเดียวกัน จึงวัดความสอดคล้องของโปรแกรม ไม่ได้พิสูจน์ว่าสเปกทุกตัวถูกต้อง และไม่ได้ครอบคลุมทุกเงื่อนไขของทุกคู่', '',
           f"ตรวจด้วยสินค้าตัวแทนแล้ว {p['evaluable_count']:,} รายการมีอย่างน้อยหนึ่งกฎพื้นฐานให้คำตอบได้; {p['partial_count']:,} รายการยังมีบางกฎพื้นฐานตอบไม่ได้ กรณีที่ตอบครบกับตัวแทนก็ยังไม่ใช่การรับรองทั้งเครื่อง", '',
           '## ตรวจเทียบเอกสารผู้ผลิต', '',
           f"ใช้สินค้าจริง {d['part_count']} รายการ ครอบคลุม 9 หมวด ตรวจสเปก {d['field_checks']} ฟิลด์ หลังแก้พบไม่ตรง {d['field_disagreements']} ฟิลด์",
           f"- ผล pass/fail รายเงื่อนไข: ก่อนแก้ตรง {before['summary']['correct']}/{before['summary']['labelled_constraints']} หลังแก้ตรง {d['correct']}/{d['labelled_constraints']} ({d['diagnostic_agreement']:.0%} เฉพาะชุดวินิจฉัยนี้)",
           f"- หลังแก้: ปล่อยผ่านผิด {d['false_accept']}; ปฏิเสธผิด {d['false_reject']}; ยังตอบไม่ได้ทั้งที่มีคำตอบอ้างอิง {d['unknown_on_labelled']}",
           f"- ทดสอบการตอบ unknown เมื่อยังไม่มีหลักฐานพอ: {d['abstention_policy_correct']}/{d['abstention_policy_cases']} (ไม่รวมใน accuracy pass/fail)", '',
           '**ห้ามนำ 100% ของชุดเล็กนี้ไปใช้เป็นความแม่นยำของสินค้า 2,852 รายการ** เป็นชุดวินิจฉัยที่เลือกเองระหว่างตรวจ รวมกรณีแก้บั๊ก แหล่งข้อมูลบางส่วนเคยใช้พัฒนาระบบ และยังไม่มีการประกอบจริง/ผู้ตรวจอิสระ ไม่ใช่ random holdout หรือการประมาณความแม่นยำทั้งตลาด', '',
           'การทดสอบก่อนแก้มี unknown หนึ่งกรณีอ้างชื่อ check ผิด ได้ตรวจทานชื่อเป็น gpu_12v_2x6 ก่อนรันผลสุดท้าย ไม่มีผลต่อการเปรียบเทียบ pass/fail 25 ข้อ ข้อมูลก่อนแก้เก็บไว้ตามที่พบจริง', '',
           '## ปัญหาที่พบและแก้แล้ว', '',
           '1. RM650x (2021) CP-9020198-NA มีจำนวนขั้ว PCIe 6+2 เป็น 0 ใน catalog ทำให้ปฏิเสธ RTX 3060 VENTUS 2X 12G ผิด แก้เป็น 4 ตามข้อมูลผู้ผลิตตระกูล CP-9020198 และเก็บแหล่งอ้างอิง/วันที่ตรวจไว้ ไม่แก้ต้นฉบับหรือข้อมูลฝึกโมเดล',
           f"2. มี GPU {len(audit['data_warnings']['all_zero_gpu_connectors'])} รายการที่ค่าขั้วไฟเป็น 0 ทุกชนิด บางรุ่นอาจใช้ไฟจาก slot จริง แต่ค่า 0 อย่างเดียวไม่ใช่หลักฐานว่าไม่ต้องใช้ไฟเพิ่ม แก้กฎให้ตอบ unknown แทนการรับรองผ่านสายไฟเอง ไม่เดาจำนวนขั้วให้รายการที่ยังไม่ได้ยืนยัน", '',
           '## สิ่งที่ยังยืนยันไม่ได้', '',
           '- BIOS/QVL ที่ตรงรุ่นและ BIOS ที่ติดตั้งจริง; จำนวนช่อง/DDR ตรงกันไม่รับรอง boot หรือความเร็ว XMP/EXPO',
           '- โหลดสูงสุด/กระชากทั้งเครื่อง กำลังระบายความร้อน การเดินสายแยก อะแดปเตอร์ และการดัดสาย GPU',
           '- พื้นที่ที่เปลี่ยนเมื่อเพิ่มหม้อน้ำ/พัดลม การใช้ถาดไดรฟ์ร่วมกัน และ lane/slot sharing ตาม CPU/ตำแหน่งติดตั้ง',
           '- NZXT H5 Flow (2022) ใน source มี MPN หลาย variant แม้ชื่อและ MPN CC-H51FW-01 ตรงกับเอกสารที่ใช้ทดสอบ ต้องยืนยัน revision ก่อนประกอบจริง; GPU 365mm เป็นเงื่อนไขไม่มีพัดลม/หม้อน้ำหน้า',
           '- ยังไม่ได้ตรวจสเปกผู้ผลิตครบทั้ง 2,852 รายการ จึงยังระบุเปอร์เซ็นต์ความแม่นยำในการใช้งานจริงของทั้งชุดไม่ได้', '',
           '## หลักฐานและทำซ้ำ', '',
           '- [HTTP/คู่สินค้าทั้งหมดที่ตรวจ](main_catalog_audit.json)',
           '- [ผลเทียบผู้ผลิต](main_reference_results.json) · [ก่อนแก้](main_reference_before.json)',
           '- [ข้อเท็จจริงและเฉลยที่ตรึงไว้](../../data/compatibility-reference/main_2020_2026.json)', '']
    for name,url in reference['sources'].items():lines.append(f'- [{name}]({url})')
    lines+=['','```powershell','.tmp/python/python.exe -B scripts/testing/audit_main_catalog.py',
            '.tmp/python/python.exe -B scripts/testing/evaluate_main_reference.py',
            '.tmp/python/python.exe -B scripts/testing/publish_main_audit.py','```','',
            'ผลดิบแนบ hash ของ catalog และ source code วันที่ผลประเมิน: '+audit['generated_at'],'']
    (OUT/'main_catalog_audit_TH.md').write_text('\n'.join(lines),encoding='utf-8')
    print(json.dumps(summary,indent=2))


if __name__=='__main__':main()
