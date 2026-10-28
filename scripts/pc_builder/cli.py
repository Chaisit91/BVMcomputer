"""Local JSON adapter for the configurator prototype."""
import argparse
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from engine import CATEGORIES
from service import BuilderService

ROOT = Path(__file__).resolve().parents[2]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--selected', nargs='*', default=[], help='Cleaned catalog part IDs')
    parser.add_argument('--category', choices=sorted(CATEGORIES), help='Category to recommend; omit to evaluate only')
    parser.add_argument('--cohort', help='Exact benchmark cohort from 10_ml/join_manifest.json; no cross-cohort scores')
    parser.add_argument('--strict', action='store_true', help='Hide unknown results')
    parser.add_argument('--without-model', action='store_true')
    parser.add_argument('--budget-thb', type=float)
    parser.add_argument('--in-stock-only', action='store_true')
    parser.add_argument('--replace-part-id')
    parser.add_argument('--limit', type=int, default=10)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    try:
        root = ROOT / 'data/pc-builder-starter'
        model = root / '10_ml/scorer'
        service = BuilderService(root, None if args.without_model or not model.exists() else model)
        payload = dict(selected_ids=args.selected)
        if args.budget_thb is not None:
            payload['budget_thb'] = args.budget_thb
        if args.category:
            payload.update(category=args.category, limit=args.limit, include_unknown=not args.strict,
                           in_stock_only=args.in_stock_only)
            if args.replace_part_id:
                payload['replace_part_id'] = args.replace_part_id
            if args.cohort:
                context = next((c for c in service.scorer.workloads() if c['cohort'] == args.cohort), None)
                if context is None:
                    raise ValueError('Cohort not found')
                payload['workload_id'] = context['workload_id']
        elif args.cohort or args.replace_part_id or args.in_stock_only:
            raise ValueError('Recommendation options require --category')
        result = service.request('recommend' if args.category else 'evaluate', payload)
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
