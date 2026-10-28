"""Local JSON adapter for the configurator prototype."""
import argparse
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from engine import CATEGORIES, evaluate, recommend

ROOT = Path(__file__).resolve().parents[2]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--selected', nargs='*', default=[], help='Cleaned catalog part IDs')
    parser.add_argument('--category', choices=sorted(CATEGORIES), help='Category to recommend; omit to evaluate only')
    parser.add_argument('--cohort', help='Exact benchmark cohort from 10_ml/join_manifest.json; no cross-cohort scores')
    parser.add_argument('--strict', action='store_true', help='Hide unknown results')
    parser.add_argument('--limit', type=int, default=10)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    if args.limit < 1:
        parser.error('--limit must be positive')
    catalog = []
    for category in sorted(CATEGORIES):
        path = ROOT / 'data/pc-builder-starter/08_cleaned' / category / 'parts.json'
        catalog.extend(json.loads(path.read_text(encoding='utf-8')))
    index = {p['part_id']: p for p in catalog}
    if any(pid not in index for pid in args.selected):
        parser.error('Unknown selected part_id')
    selected = [index[pid] for pid in args.selected]
    scores = {}
    if args.cohort:
        manifest = json.loads((ROOT / 'data/pc-builder-starter/10_ml/join_manifest.json').read_text(encoding='utf-8'))
        matches = [r for r in manifest if r['cohort'] == args.cohort]
        if not matches or (args.category and any(r['hardware_id'].split(':')[0] != args.category for r in matches)):
            parser.error('Cohort not found or does not match requested category')
        scores = {pid: r['target_median'] for r in matches for pid in r['part_ids']}
    try:
        result = dict(selection=evaluate(selected), ranking_context=args.cohort,
                      ranking_source='measured Blender median' if scores else 'unscored; stable ID order')
        if args.category:
            rows = recommend(catalog, selected, args.category, scores, not args.strict)
            result.update(candidate_count=len(rows), candidates=rows[:args.limit])
    except ValueError as error:
        parser.error(str(error))
    encoded = json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(encoded, encoding='utf-8')
    else:
        print(encoded)


if __name__ == '__main__':
    main()
