"""Find and independently validate complete-build witnesses for every product.

Bounded deterministic search: lack of a witness is NOT proof of incompatibility.
No price, stock, performance score or independently chosen pair witnesses.
"""
import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import sys

REPO=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(REPO/'scripts/pc_builder'))
from engine import evaluate
from evaluation_scope import assess_selection, CORE
from service import BuilderService


def find_build(anchor, catalog, seeds=(), max_evaluations=2000):
    by=defaultdict(list)
    for p in catalog:by[p['category']].append(p)
    # Verified fields first; deterministic tie break. No inferred specifications.
    for rows in by.values():rows.sort(key=lambda p:(p.get('review_status')!='manufacturer_fields_reviewed',p['part_id']))
    calls=0; blockers=Counter(); exhausted=False

    def check(parts):
        nonlocal calls,exhausted
        if calls>=max_evaluations:
            exhausted=True
            return None
        calls+=1
        result=evaluate(parts)
        blockers.update(c['code'] for c in result['checks'] if c['status']=='fail')
        return result

    def finish(parts):
        result=assess_selection(parts)
        assert result['assessment']['complete'] and result['status']!='fail'
        assert anchor['part_id'] in {p['part_id'] for p in parts}
        # A complete display path is also necessary; unknown is explicitly kept.
        return dict(status='verified_rules' if result['status']=='pass' else 'needs_confirmation',
                    witness_part_ids=[p['part_id'] for p in parts],
                    pending_checks=[c for c in result['checks'] if c['status']=='unknown'],
                    evaluations=calls,search_exhaustive=False)

    best=None; best_pending=None; feasible_seen=0
    for seed in seeds:
        parts=[p for p in seed if p['category']!=anchor['category']]+[anchor]
        result=check(parts)
        if result and result['status']!='fail' and assess_selection(parts)['assessment']['complete']:
            feasible_seen+=1
            pending=sum(c['status']=='unknown' for c in result['checks'])
            if best_pending is None or pending<best_pending:best,best_pending=parts,pending
            if pending==0:break
        if exhausted:break
    if best is not None:
        return dict(finish(best),feasible_seed_builds_compared=feasible_seen,selection_policy='Fewest unknown checks among tested complete seeds; not a global optimum')

    # HDD can serve as the only storage. Discrete GPU is tried first; iGPU
    # fallback is allowed only when the CPU and board explicitly provide output.
    order=['motherboard','cpu','ram','case','cpu_cooler','psu','ssd','gpu']
    if anchor['category']=='hdd':order.remove('ssd')
    order=[c for c in order if c!=anchor['category']]

    def visit(parts,remaining):
        if exhausted:return None
        if not remaining:return parts
        category=remaining[0]
        if category=='gpu':
            cpu=next((p for p in parts if p['category']=='cpu'),{})
            board=next((p for p in parts if p['category']=='motherboard'),{})
            if cpu.get('has_integrated_graphics') is True and board.get('has_display_output') is True:
                return parts
        for candidate in by[category]:
            next_parts=parts+[candidate]
            result=check(next_parts)
            if result is None:return None
            if result['status']=='fail':continue
            found=visit(next_parts,remaining[1:])
            if found is not None:return found
            if exhausted:return None
        return None

    found=visit([anchor],order)
    if found is not None:return finish(found)
    return dict(status='not_found_within_search',witness_part_ids=[],pending_checks=[],
                evaluations=calls,search_exhaustive=False,budget_exhausted=exhausted,
                encountered_failures=dict(blockers),
                note='Not proof that no build exists: bounded search, one RAM kit, one storage device, no optional adapters or BIOS input.')


def run(max_evaluations=2000):
    service=BuilderService(REPO/'data/pc-builder-starter')
    records=[]; seeds=[]; summary=defaultdict(Counter)
    for i,part in enumerate(service.catalog):
        result=find_build(part,service.catalog,seeds,max_evaluations)
        if result['witness_part_ids']:
            witness=[service.index[pid] for pid in result['witness_part_ids']]
            # Validate the full combination again, rather than trusting pairwise results.
            checked=assess_selection(witness)
            assert checked['assessment']['complete'] and checked['status']!='fail'
            if len(seeds)<40:seeds.append(witness)
        summary[part['category']]['total']+=1
        summary[part['category']][result['status']]+=1
        records.append(dict(part_id=part['part_id'],name=part['name'],category=part['category'],**result))
        if (i+1)%100==0:print(json.dumps(dict(processed=i+1)),flush=True)
    files=[REPO/'scripts/pc_builder/engine.py',REPO/'scripts/pc_builder/evaluation_scope.py',REPO/'scripts/pc_builder/rule_evidence.py',Path(__file__),REPO/'data/pc-builder-starter/13_main_2020_2026/catalog.json']
    report=dict(format_version=2,generated_at=datetime.now(timezone.utc).isoformat(),
                scope='Complete-build witnesses; no price/stock/ML. Unknown evidence stays unknown. Search failure is not incompatibility.',
                search=dict(max_evaluations_per_product=max_evaluations,seed_limit=40,exhaustive=False),
                input_sha256={str(p.relative_to(REPO)):hashlib.sha256(p.read_bytes()).hexdigest() for p in files},
                summary={cat:{key:counts[key] for key in ('total','verified_rules','needs_confirmation','not_found_within_search')} for cat,counts in summary.items()},products=records)
    folder=REPO/'docs/testing'
    (folder/'compatible_product_counts.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(report['summary'],indent=2))
    return report


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--max-evaluations',type=int,default=2000)
    args=parser.parse_args()
    if args.max_evaluations<1:parser.error('max-evaluations must be positive')
    run(args.max_evaluations)
