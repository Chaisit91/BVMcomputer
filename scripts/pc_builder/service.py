"""Read-only JSON application boundary shared by CLI and local HTTP adapter."""
import csv
from datetime import datetime, timezone
import json

from engine import CATEGORIES, evaluate, recommend, number
from evidence import apply_evidence
from scoring import Scorer


class BuilderService:
    def __init__(self, root, model_dir=None, evidence_path=None, offers_path=None):
        self.root = root
        self.catalog = [p for c in sorted(CATEGORIES) for p in json.loads((root / '08_cleaned' / c / 'parts.json').read_text(encoding='utf-8'))]
        evidence_path = evidence_path or root / '05_manual_data/compatibility_evidence.json'
        if evidence_path.exists():
            self.catalog = apply_evidence(self.catalog, json.loads(evidence_path.read_text(encoding='utf-8')))
        self.index = {p['part_id']: p for p in self.catalog}
        self.scorer = Scorer(root, model_dir)
        self.score_cache = {}
        self.offers = {}
        offers_path = offers_path or root / '05_manual_data/prices_stock.csv'
        if offers_path.exists():
            with offers_path.open(encoding='utf-8-sig', newline='') as stream:
                for row in csv.DictReader(stream):
                    pid = row['part_id']
                    if pid not in self.index:
                        raise ValueError('Offer references unknown part_id')
                    price = float(row['price_thb']); stock = int(row['stock_quantity'])
                    observed = datetime.fromisoformat(row['observed_at'].replace('Z', '+00:00'))
                    now = datetime.now(timezone.utc)
                    if not number(price) or price <= 0 or stock < 0 or observed.tzinfo is None or observed > now:
                        raise ValueError('Invalid offer values, timestamp or timezone')
                    # No silent use of stale prices; refresh the operator feed instead.
                    if (now - observed).total_seconds() > 7 * 86400:
                        continue
                    offer = dict(price_thb=price, stock_quantity=stock, observed_at=observed.isoformat(), source_url=row['source_url'])
                    if pid not in self.offers or observed > datetime.fromisoformat(self.offers[pid]['observed_at']):
                        self.offers[pid] = offer

    def health(self):
        return dict(status='ok', api_version='v1', catalog_count=len(self.catalog),
                    model_enabled=self.scorer.metadata is not None, offers_count=len(self.offers),
                    evidence_fields=sum(len(p.get('compatibility_evidence', [])) for p in self.catalog))

    def parts(self, category, offset=0, limit=20):
        if not isinstance(category, str) or category not in CATEGORIES or type(offset) is not int or offset < 0 or type(limit) is not int or not 1 <= limit <= 100:
            raise ValueError('Invalid category, offset or limit (1..100)')
        rows = [p for p in self.catalog if p['category'] == category]
        return dict(total=len(rows), offset=offset, parts=[dict(part_id=p['part_id'], name=p['name'], category=category,
                                                               offer=self.offers.get(p['part_id'])) for p in rows[offset:offset + limit]])

    def request(self, action, payload):
        if action not in ('evaluate', 'recommend') or not isinstance(payload, dict):
            raise ValueError('Expected JSON object and evaluate/recommend action')
        allowed = {'selected_ids', 'installed_bios', 'budget_thb'}
        if action == 'recommend':
            allowed |= {'category', 'workload_id', 'include_unknown', 'replace_part_id', 'limit', 'offset', 'in_stock_only'}
        if set(payload) - allowed:
            raise ValueError('Unknown request fields; component specs/evidence/scores are server-side only')
        ids = payload.get('selected_ids', [])
        if not isinstance(ids, list) or len(ids) > 20 or any(not isinstance(pid, str) or pid not in self.index for pid in ids):
            raise ValueError('selected_ids must contain up to 20 known part IDs')
        selected = [self.index[pid] for pid in ids]
        bios = payload.get('installed_bios', {})
        if not isinstance(bios, dict) or any(pid not in ids or self.index[pid]['category'] != 'motherboard' or not isinstance(v, str) or not v for pid, v in bios.items()):
            raise ValueError('installed_bios must map selected motherboard IDs to exact BIOS version strings')
        budget = payload.get('budget_thb')
        if budget is not None and (not number(budget) or budget <= 0):
            raise ValueError('budget_thb must be a positive finite number')
        response = dict(api_version='v1', selection=evaluate(selected, bios), budget=self.budget(selected, budget))
        if action == 'evaluate':
            return response
        category = payload.get('category')
        if not isinstance(category, str) or category not in CATEGORIES:
            raise ValueError('Invalid recommendation category')
        limit, offset = payload.get('limit', 10), payload.get('offset', 0)
        if type(limit) is not int or not 1 <= limit <= 100 or type(offset) is not int or offset < 0:
            raise ValueError('limit must be 1..100 and offset nonnegative integer')
        for key in ('include_unknown', 'in_stock_only'):
            if key in payload and type(payload[key]) is not bool:
                raise ValueError(key + ' must be boolean')
        replacement = payload.get('replace_part_id')
        if replacement is not None and not isinstance(replacement, str):
            raise ValueError('replace_part_id must be a string')
        workload = payload.get('workload_id')
        if workload is not None and not isinstance(workload, str):
            raise ValueError('workload_id must be a string')
        scores = {}
        if workload is not None:
            context = self.scorer.context(workload)
            if context['kind'] != category:
                raise ValueError('workload_id must match requested category')
            if workload not in self.score_cache:
                self.score_cache[workload] = self.scorer.score(category, workload)
            scores = self.score_cache[workload]
        rows = recommend(self.catalog, selected, category, {pid: r['score'] for pid, r in scores.items()},
                         payload.get('include_unknown', True), replacement, bios)
        base = [p for p in selected if p['part_id'] != replacement and (category in ('ram', 'ssd', 'hdd') or p['category'] != category)]
        filtered = []
        for row in rows:
            row['score_detail'] = scores.get(row['part_id'], dict(score=None, source='unscored', reason='No comparable measurement or in-domain prediction'))
            row['offer'] = self.offers.get(row['part_id'])
            row['budget'] = self.budget(base + [self.index[row['part_id']]], budget)
            if budget is not None and row['budget']['status'] == 'over_budget':
                continue
            if payload.get('in_stock_only') and (not row['offer'] or row['offer']['stock_quantity'] <= 0):
                continue
            filtered.append(row)
        response.update(candidate_count=len(filtered), offset=offset, candidates=filtered[offset:offset + limit],
                        ranking_context=self.scorer.context(workload) if workload else None,
                        ranking_basis='Blender throughput, measured first per model then guarded predictions' if workload else 'No workload; unscored stable ID order',
                        feasibility='No full-build budget guarantee; all candidates evaluated against current selection only')
        return response

    def budget(self, parts, maximum):
        missing = [p['part_id'] for p in parts if p['part_id'] not in self.offers]
        total = sum(self.offers[p['part_id']]['price_thb'] for p in parts if p['part_id'] in self.offers)
        status = 'not_requested' if maximum is None else 'over_budget' if total > maximum else 'unknown' if missing else 'within_selected_budget'
        return dict(status=status, known_total_thb=total, missing_price_part_ids=sorted(missing), budget_thb=maximum,
                    remaining_from_known_prices_thb=maximum - total if maximum is not None else None,
                    scope='Selected parts only; excludes missing categories and unpriced items')
