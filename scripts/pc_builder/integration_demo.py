"""Generate real JSON API examples and scoring coverage; no web UI required."""
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from service import BuilderService


def main():
    repo = Path(__file__).resolve().parents[2]
    root = repo / 'data/pc-builder-starter'
    service = BuilderService(root, root / '10_ml/scorer')
    case_id = next(p['part_id'] for p in service.catalog if p['category']=='case')
    psu = next(p for p in service.catalog if p['category'] == 'psu' and p.get('wattage_w', 0) >= 750)
    examples = []
    coverage = []
    for category in ('cpu', 'gpu'):
        workload = next(w for w in service.scorer.workloads() if w['kind'] == category)
        request = dict(selected_ids=[case_id, psu['part_id']], category=category,
                       workload_id=workload['workload_id'], limit=3)
        response = service.request('recommend', request)
        scores = {pid:row for pid,row in service.scorer.score(category, workload['workload_id']).items() if pid in service.index}
        coverage.append(dict(workload=workload, scored_parts=len(scores),
                             measured_parts=sum(r['source'] == 'measured' for r in scores.values()),
                             predicted_parts=sum(r['source'] == 'predicted' for r in scores.values())))
        examples.append(dict(method='POST', path='/v1/recommend', request=request, response=response))
    for category in sorted({p['category'] for p in service.catalog}):
        # Smoke all nine entry points and evaluate real candidates against a case.
        response = service.request('recommend', dict(category=category, selected_ids=[case_id], limit=1))
        if any(row['status'] == 'fail' for row in response['candidates']):
            raise ValueError('Incompatible candidate escaped filter')
    output = repo / 'docs/pc-builder-integration-demo.json'
    output.write_text(json.dumps(dict(health=service.health(), coverage=coverage, examples=examples), ensure_ascii=False, indent=2, allow_nan=False) + '\n', encoding='utf-8')
    print(json.dumps(dict(output=str(output), health=service.health(), coverage=coverage), ensure_ascii=False))


if __name__ == '__main__':
    main()
