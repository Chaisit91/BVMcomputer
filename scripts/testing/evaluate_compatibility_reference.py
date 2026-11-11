"""Evaluate frozen documentary labels against the unchanged production catalog/engine.

This is a small, non-blind, purposive pilot, not a physical or population benchmark.
Never derives expected labels from engine output or changes catalog evidence.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import sys

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / 'scripts/pc_builder'))
from service import BuilderService
from engine import evaluate

REFERENCE = REPO / 'data/compatibility-reference/cases.json'
OUTPUT = REPO / 'docs/testing/compatibility_reference_results.json'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


# Advisory reminders never decide pass/fail, so they satisfy an abstention label.
ABSTAIN = ('unknown', 'advisory')


def summarize(rows):
    matrix = {truth: {pred: 0 for pred in ('pass', 'fail', 'unknown', 'advisory', 'missing_check', 'error')}
              for truth in ('pass', 'fail', 'unknown')}
    for row in rows:
        matrix[row['expected']][row['observed']] += 1
    labelled = [r for r in rows if r['expected'] != 'unknown']
    decided = [r for r in labelled if r['observed'] in ('pass', 'fail')]
    correct = sum(r['expected'] == r['observed'] for r in labelled)
    false_accept = sum(r['expected'] == 'fail' and r['observed'] == 'pass' for r in labelled)
    false_reject = sum(r['expected'] == 'pass' and r['observed'] == 'fail' for r in labelled)
    unknown = sum(r['observed'] == 'unknown' for r in labelled)
    policy = [r for r in rows if r['expected'] == 'unknown']
    return dict(total=len(rows), labelled_constraints=len(labelled), correct=correct,
                false_accept=false_accept, false_reject=false_reject, unknown_on_labelled=unknown,
                missing_or_error=sum(r['observed'] in ('missing_check', 'error') for r in labelled),
                agreement_on_labelled=correct / len(labelled) if labelled else None,
                decision_coverage=len(decided) / len(labelled) if labelled else None,
                accuracy_on_decided=correct / len(decided) if decided else None,
                abstention_policy_cases=len(policy), abstention_policy_correct=sum(r['observed'] in ABSTAIN for r in policy),
                confusion_matrix=matrix)


def run(reference_path=REFERENCE):
    reference = json.loads(reference_path.read_text(encoding='utf-8'))
    service = BuilderService(REPO / 'data/pc-builder-starter',catalog_policy='archive')
    parts = {}
    for key, identity in reference['parts'].items():
        part = service.index[identity['id']]
        if part['name'] != identity['name']:
            raise ValueError('Reference identity/name mismatch: ' + key)
        if identity.get('mpn') and identity['mpn'] not in [v['value'] for v in part.get('identifiers__identifiers', []) if v['type'] == 'mpn']:
            raise ValueError('Reference MPN mismatch: ' + key)
        parts[key] = part
    rows = []
    for case in reference['cases']:
        if not case['sources'] or any(key not in reference['sources'] for key in case['sources']):
            raise ValueError('Case needs known documentary sources: ' + case['id'])
        picked = [parts[key] for key in case['parts']]
        row = dict(case, part_names=[p['name'] for p in picked], part_ids=[p['part_id'] for p in picked])
        try:
            result = evaluate(picked)
            # Match both code and involved IDs, so an unrelated pass cannot satisfy a case.
            matches = [c for c in result['checks'] if c['code'] == case['check'] and set(c['part_ids']) == set(row['part_ids'])]
            row.update(observed=matches[0]['status'] if len(matches) == 1 else 'missing_check',
                       engine_checks=matches, whole_selection_status=result['status'])
        except Exception as error:
            row.update(observed='error', error=str(error))
        row['agrees'] = row['observed'] == row['expected']
        rows.append(row)
    audits = [dict(a, catalog_value=parts[a['part']].get(a['field']),
                   agrees=parts[a['part']].get(a['field']) == a['reference_value']) for a in reference.get('catalog_audit', [])]
    files = [REPO / 'scripts/pc_builder/engine.py', REPO / 'scripts/pc_builder/service.py',
             REPO / 'scripts/pc_builder/evidence.py', REPO / 'scripts/data/relation_tables.py']
    for folder in ['08_cleaned', '05_manual_data']:
        files += sorted((REPO / 'data/pc-builder-starter' / folder).rglob('*.json'))
    report = dict(generated_at=datetime.now(timezone.utc).isoformat(), reviewed_on=reference['reviewed_on'],catalog_scope='archived cleaned catalog; not accuracy of the smaller active reviewed catalog',
                  protocol=reference['protocol'], reference_sha256=digest(reference_path),
                  input_sha256={str(p.relative_to(REPO)): digest(p) for p in files},
                  summary=summarize(rows), by_check={key: summarize([r for r in rows if r['check'] == key]) for key in sorted({r['check'] for r in rows})},
                  sources=reference['sources'], cases=rows, catalog_audit=audits,
                  limitations=['Check-level labels only; pass does not label the whole build compatible.',
                               'Small purposive set, correlated cases and repeated parts; no population accuracy or confidence interval.',
                               'Some devices/sources already used in development; not a blinded external holdout.',
                               'Unknown-reference cases measure abstention policy, excluded from binary accuracy.',
                               'No physical assembly, thermal, electrical transient, BIOS boot or game/FPS validation.',
                               'No engine/catalog corrections made while evaluating. Source pages may change after review.'])
    return report


def markdown(report):
    s = report['summary']
    lines = ['# ผลประเมิน compatibility เทียบเอกสารผู้ผลิต', '',
             'เป็นการตรวจข้อจำกัดรายข้อในชุดนำร่องที่เลือกเอง ไม่ใช่ความถูกต้องของเครื่องทั้งชุดหรือสินค้าทั้งตลาด', '',
             f"วันที่ทบทวนแหล่งข้อมูล: {report['reviewed_on']}", '',
             f"- ข้อที่มีคำตอบ pass/fail จากเอกสาร: {s['labelled_constraints']}",
             f"- ตรงกับเอกสาร: {s['correct']} ข้อ", f"- บอกผ่านทั้งที่ควรไม่ผ่าน: {s['false_accept']} ข้อ",
             f"- บอกไม่ผ่านทั้งที่ควรผ่าน: {s['false_reject']} ข้อ", f"- ยังยืนยันไม่ได้ในข้อที่มีคำตอบ: {s['unknown_on_labelled']} ข้อ",
             f"- ไม่มีผลตรวจหรือ error: {s['missing_or_error']} ข้อ",
             f"- ความตรงกันบนข้อที่มีคำตอบ: {s['agreement_on_labelled']:.1%}",
             f"- Coverage ที่ระบบตัดสิน pass/fail ได้: {s['decision_coverage']:.1%}",
             f"- ทดสอบการตอบ unknown เมื่อข้อมูลไม่พอ: {s['abstention_policy_correct']}/{s['abstention_policy_cases']} (แยกจาก accuracy)", '',
             '## ผลรายกรณี', '', '| กรณี | ข้อที่ตรวจ | อ้างอิง | ระบบตอบ | ตรงกัน |', '|---|---|---|---|---|']
    for row in report['cases']:
        lines.append(f"| {row['title']} | `{row['check']}` | {row['expected']} | {row['observed']} | {'ใช่' if row['agrees'] else 'ไม่'} |")
    lines += ['', '## ที่มาของ label', '', 'กำหนด expected ใน cases.json จากเอกสารผู้ผลิตก่อนรัน ไม่ได้คัดลอกคำตอบ engine มาเป็นเฉลย ผล pass จำกัดเฉพาะข้อที่ระบุใน reason เช่น socket ตรงกันไม่ยืนยัน BIOS ส่วน unknown เป็นการทดสอบนโยบายเมื่อหลักฐานไม่พอ', '']
    for key, source in report['sources'].items():
        lines += [f"- [{key}]({source['url']}): {source['facts']}"]
        if source.get('review_basis'):
            lines += ['  ' + source['review_basis']]
    lines += ['', '## ข้อมูลสเปกที่ต้องทบทวน', '']
    for audit in report['catalog_audit']:
        lines.append(f"- {audit['part']}.{audit['field']}: catalog={audit['catalog_value']}, reference={audit['reference_value']}. {audit['note']}")
    lines += ['', '## ข้อจำกัดและการทำซ้ำ', '', *['- ' + limitation for limitation in report['limitations']], '',
              'ตัวเลขนี้เป็นผลตรวจเอกสารโดยผู้จัดทำระบบ ยังต้องมีผู้ตรวจอีกคนและชุดประกอบจริงที่ไม่เคยใช้พัฒนาระบบก่อนอ้างความถูกต้องในการใช้งานจริง', '',
              'รันจาก root:', '', '```powershell', '.\\.tmp\\python\\python.exe -B scripts/testing/evaluate_compatibility_reference.py', '```', '',
              'JSON แนบ hash ของ reference, engine และข้อมูลที่ใช้ รวมผลรายข้อและ confusion matrix เพื่อย้อนตรวจ ไม่มีการเขียนทับ catalog หรือปรับกฎให้ตรงเฉลย', '']
    return '\n'.join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--fail-on-disagreement', action='store_true')
    args = parser.parse_args()
    report = run()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    OUTPUT.with_suffix('.md').write_text(markdown(report), encoding='utf-8')
    print(json.dumps(report['summary'], indent=2))
    if args.fail_on_disagreement and any(not r['agrees'] for r in report['cases']):
        sys.exit(1)


if __name__ == '__main__':
    main()
