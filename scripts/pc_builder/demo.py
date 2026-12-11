"""Reproducible examples using real retained parts and one measured GPU cohort."""
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from engine import CATEGORIES, recommend

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'data/pc-builder-starter'


def main():
    catalog = [p for c in sorted(CATEGORIES) for p in json.loads((DATA / '08_cleaned' / c / 'parts.json').read_text(encoding='utf-8'))]
    cpu = next(p for p in catalog if p['category'] == 'cpu')
    case = next(p for p in catalog if p['part_id'] == '0000caee-142c-48f6-99be-9c6f4dd18845')
    psu = next(p for p in catalog if p['category'] == 'psu' and p.get('wattage_w', 0) >= 750)
    manifest = json.loads((DATA / '10_ml/join_manifest.json').read_text(encoding='utf-8'))
    cohort = next(r['cohort'] for r in manifest if r['hardware_id'].startswith('gpu:') and '|OPTIX|' in r['cohort'])
    scores = {pid: r['target_median'] for r in manifest if r['cohort'] == cohort for pid in r['part_ids']}
    examples = []
    for name, selected, category, score_map in [('cpu_case_to_board', [cpu, case], 'motherboard', {}),
                                               ('case_psu_to_gpu', [case, psu], 'gpu', scores)]:
        rows = recommend(catalog, selected, category, score_map)
        examples.append(dict(name=name, selected=[dict(part_id=p['part_id'], name=p['name']) for p in selected],
                             category=category, ranking_context=cohort if score_map else None,
                             candidate_count=len(rows), unknown_count=sum(r['status'] == 'unknown' for r in rows),
                             scored_count=sum(r['performance_score'] is not None for r in rows), candidates=rows[:5]))
    output = ROOT / 'docs/pc-builder-demo.json'
    output.write_text(json.dumps(examples, ensure_ascii=False, indent=2, allow_nan=False) + '\n', encoding='utf-8')
    print(json.dumps([{k: v for k, v in e.items() if k not in ('candidates', 'ranking_context')} for e in examples], indent=2))


if __name__ == '__main__':
    main()
