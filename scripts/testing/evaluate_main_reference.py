"""Frozen documentary diagnostic labels for products in the current main view."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

REPO=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(REPO/'scripts/pc_builder'))
from service import BuilderService
from engine import evaluate


def run(output):
    path=REPO/'data/compatibility-reference/main_2020_2026.json';reference=json.loads(path.read_text(encoding='utf-8'))
    service=BuilderService(REPO/'data/pc-builder-starter');parts={key:service.index[value['id']] for key,value in reference['parts'].items()}
    field_rows=[];rows=[]
    for key,identity in reference['parts'].items():
        if identity.get('mpn') and identity['mpn'] not in [i['value'] for i in parts[key].get('identifiers__identifiers',[]) if i['type']=='mpn']:raise ValueError('Identity mismatch: '+key)
        for field,expected in identity['facts'].items():
            actual=parts[key].get(field);field_rows.append(dict(part_id=identity['id'],part=parts[key]['name'],field=field,expected=expected,observed=actual,agrees=actual==expected,source=identity['source']))
    for case in reference['cases']:
        picked=[parts[key] for key in case['parts']];ids={p['part_id'] for p in picked}
        checks=evaluate(picked)['checks'];matches=[c for c in checks if c['code']==case['check'] and set(c['part_ids'])==ids]
        observed=matches[0]['status'] if len(matches)==1 else 'missing_check'
        # Advisory reminders never decide pass/fail, so they satisfy an abstention label.
        agrees=observed==case['expected'] or (case['expected']=='unknown' and observed=='advisory')
        rows.append(dict(case,part_ids=sorted(ids),observed=observed,agrees=agrees))
    binary=[r for r in rows if r['expected']!='unknown'];unknown=[r for r in rows if r['expected']=='unknown']
    summary=dict(part_count=len(parts),field_checks=len(field_rows),field_disagreements=sum(not r['agrees'] for r in field_rows),
                 labelled_constraints=len(binary),correct=sum(r['agrees'] for r in binary),
                 false_reject=sum(r['expected']=='pass' and r['observed']=='fail' for r in binary),
                 false_accept=sum(r['expected']=='fail' and r['observed']=='pass' for r in binary),
                 unknown_on_labelled=sum(r['observed']=='unknown' for r in binary),
                 missing_checks=sum(r['observed']=='missing_check' for r in rows),
                 abstention_policy_cases=len(unknown),abstention_policy_correct=sum(r['agrees'] for r in unknown))
    summary['diagnostic_agreement']=summary['correct']/len(binary)
    report=dict(protocol=reference['protocol'],reviewed_on=reference['reviewed_on'],summary=summary,fields=field_rows,cases=rows,sources=reference['sources'],
                reference_sha256=hashlib.sha256(path.read_bytes()).hexdigest(),catalog_sha256=hashlib.sha256((REPO/'data/pc-builder-starter/13_main_2020_2026/catalog.json').read_bytes()).hexdigest())
    output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(json.dumps(summary,indent=2));return report


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,default=REPO/'docs/testing/main_reference_results.json');args=parser.parse_args();run(args.output)
