"""Read-only JSON application boundary shared by CLI and local HTTP adapter."""
import csv
from collections import Counter
from datetime import datetime, timezone
import json

from engine import CATEGORIES, evaluate, recommend, number
from evidence import apply_evidence
from scoring import Scorer
from relation_tables import assemble, apply_support
from active_catalog import load_active


class BuilderService:
    def __init__(self, root, model_dir=None, evidence_path=None, offers_path=None, catalog_policy='active'):
        self.root = root
        self.catalog = [p for c in sorted(CATEGORIES) for p in json.loads((root / '08_cleaned' / c / 'parts.json').read_text(encoding='utf-8'))]
        self.archive_count=len(self.catalog);self.catalog_policy='archive';self.catalog_review=None
        if catalog_policy not in ('active','archive'):
            raise ValueError('Invalid catalog policy')
        if catalog_policy=='active' and (root/'05_manual_data/active_catalog_evidence.json').exists():
            self.catalog,self.catalog_review=load_active(root);self.catalog_policy='manufacturer_reviewed_core_specs'
        evidence_path = evidence_path or root / '05_manual_data/compatibility_evidence.json'
        if evidence_path.exists():
            evidence=json.loads(evidence_path.read_text(encoding='utf-8'))
            if self.catalog_review:
                active_ids={p['part_id'] for p in self.catalog}
                evidence=dict(evidence,entries=[e for e in evidence['entries'] if e['part_id'] in active_ids])
            self.catalog = apply_evidence(self.catalog, evidence)
        self.tables = assemble(root, self.catalog)
        self.catalog = apply_support(self.catalog, self.tables['cpu_motherboard_support'])
        self.index = {p['part_id']: p for p in self.catalog}
        for row in self.tables['motherboard_slots']:
            self.index[row['motherboard_id']].setdefault('slot_layout', []).append(row)
        for row in self.tables['slot_resource_rules']:
            self.index[row['motherboard_id']].setdefault('slot_resource_rules', []).append(row)
        self.scorer = Scorer(root, model_dir, self.tables['benchmark_results'])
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
                    if pid in self.offers and observed == datetime.fromisoformat(self.offers[pid]['observed_at']):
                        previous = self.offers[pid]
                        if any(previous[key] != offer[key] for key in ('price_thb', 'stock_quantity')):
                            raise ValueError('Conflicting offers for the same part_id and observed_at')
                    if pid not in self.offers or observed > datetime.fromisoformat(self.offers[pid]['observed_at']):
                        self.offers[pid] = offer

    def health(self):
        return dict(status='ok', api_version='v1', catalog_count=len(self.catalog),
                    model_enabled=self.scorer.metadata is not None, offers_count=len(self.offers),
                    evidence_fields=sum(len(p.get('compatibility_evidence', [])) for p in self.catalog),
                    catalog_policy=self.catalog_policy,archive_count=self.archive_count,
                    excluded_count=self.archive_count-len(self.catalog),
                    relation_counts={k: len(v) for k, v in self.tables.items()})

    def resolve(self,payload):
        if not isinstance(payload,dict) or set(payload)!={'selected_ids'}:
            raise ValueError('Expected selected_ids only')
        ids=payload['selected_ids']
        if not isinstance(ids,list) or len(ids)>20 or any(not isinstance(pid,str) for pid in ids) or len(ids)!=len(set(ids)):
            raise ValueError('Expected up to 20 distinct part IDs')
        return dict(parts=[dict(part_id=pid,name=self.index[pid]['name'],category=self.index[pid]['category']) for pid in ids if pid in self.index],
                    removed_ids=[pid for pid in ids if pid not in self.index],catalog_policy=self.catalog_policy)

    @staticmethod
    def brand_key(part):
        value = part.get('manufacturer')
        return ' '.join(value.split()).casefold() if isinstance(value, str) and value.strip() else '__unknown__'

    def brands(self, category):
        if not isinstance(category, str) or category not in CATEGORIES:
            raise ValueError('Invalid category')
        groups = {}
        for part in self.catalog:
            if part['category'] == category:
                key = self.brand_key(part)
                group = groups.setdefault(key, Counter())
                group[' '.join(part['manufacturer'].split()) if key != '__unknown__' else 'ไม่ระบุแบรนด์'] += 1
        return dict(category=category, brands=[dict(key=key, name=names.most_common(1)[0][0], count=sum(names.values()))
                    for key, names in sorted(groups.items())])

    def parts(self, category, offset=0, limit=20, q='', brand=None):
        if not isinstance(category, str) or category not in CATEGORIES or type(offset) is not int or offset < 0 or type(limit) is not int or not 1 <= limit <= 100:
            raise ValueError('Invalid category, offset or limit (1..100)')
        if not isinstance(q, str) or len(q) > 200:
            raise ValueError('Search query must be a string up to 200 characters')
        if brand is not None and (not isinstance(brand, str) or len(brand) > 200):
            raise ValueError('Invalid brand')
        rows = [p for p in self.catalog if p['category'] == category and q.casefold() in p['name'].casefold()
                and (brand is None or self.brand_key(p) == brand.casefold())]
        return dict(total=len(rows), offset=offset, parts=[dict(part_id=p['part_id'], name=p['name'], category=category, brand=p.get('manufacturer'),
                                                               offer=self.offers.get(p['part_id'])) for p in rows[offset:offset + limit]])

    def request(self, action, payload):
        if action not in ('evaluate', 'recommend') or not isinstance(payload, dict):
            raise ValueError('Expected JSON object and evaluate/recommend action')
        allowed = {'selected_ids', 'installed_bios', 'budget_thb', 'build_options'}
        if action == 'recommend':
            allowed |= {'category', 'workload_id', 'include_unknown', 'replace_part_id', 'limit', 'offset', 'in_stock_only', 'brand', 'q'}
        if set(payload) - allowed:
            raise ValueError('Unknown request fields; component specs/evidence/scores are server-side only')
        ids = payload.get('selected_ids', [])
        if not isinstance(ids, list) or len(ids) > 20 or any(not isinstance(pid, str) or pid not in self.index for pid in ids):
            raise ValueError('selected_ids must contain up to 20 known part IDs')
        selected = [self.index[pid] for pid in ids]
        bios = payload.get('installed_bios', {})
        if not isinstance(bios, dict) or any(pid not in ids or self.index[pid]['category'] != 'motherboard' or not isinstance(v, str) or not v for pid, v in bios.items()):
            raise ValueError('installed_bios must map selected motherboard IDs to exact BIOS version strings')
        options = payload.get('build_options', {})
        if not isinstance(options, dict) or set(options) - {'case_id', 'radiator_mount_id', 'motherboard_id', 'slot_assignments'}:
            raise ValueError('Invalid build_options')
        for key, category in [('case_id', 'case'), ('motherboard_id', 'motherboard')]:
            if key in options and (not isinstance(options[key], str) or options[key] not in ids or self.index[options[key]]['category'] != category):
                raise ValueError(key + ' must reference selected ' + category)
        if 'radiator_mount_id' in options and ('case_id' not in options or not isinstance(options['radiator_mount_id'], str)):
            raise ValueError('radiator_mount_id requires case_id and string mount ID')
        assignments = options.get('slot_assignments', {})
        if not isinstance(assignments, dict) or ('slot_assignments' in options and 'motherboard_id' not in options) or any(pid not in self.index or self.index[pid]['category'] not in ('gpu', 'ssd', 'hdd') or not isinstance(sid, str) for pid, sid in assignments.items()):
            raise ValueError('slot_assignments requires motherboard_id and component_id -> slot_id strings')
        budget = payload.get('budget_thb')
        if budget is not None and (not number(budget) or budget <= 0):
            raise ValueError('budget_thb must be a positive finite number')
        response = dict(api_version='v1', selection=evaluate(selected, bios, options), budget=self.budget(selected, budget))
        if action == 'evaluate':
            return response
        category = payload.get('category')
        if not isinstance(category, str) or category not in CATEGORIES:
            raise ValueError('Invalid recommendation category')
        brand, query = payload.get('brand'), payload.get('q', '')
        if (brand is not None and (not isinstance(brand, str) or len(brand) > 200)) or not isinstance(query, str) or len(query) > 200:
            raise ValueError('Invalid brand or search query')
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
        higher = self.scorer.context(workload).get('higher_is_better', True) if workload else True
        ranking_scores = {pid: r['score'] if higher else 1 / (1 + r['score']) for pid, r in scores.items()}
        rows = recommend(self.catalog, selected, category, ranking_scores,
                         payload.get('include_unknown', True), replacement, bios, options)
        base = [p for p in selected if p['part_id'] != replacement and (category in ('ram', 'ssd', 'hdd') or p['category'] != category)]
        filtered = []
        for row in rows:
            part = self.index[row['part_id']]
            if (brand is not None and self.brand_key(part) != brand.casefold()) or query.casefold() not in row['name'].casefold():
                continue
            row['brand'] = part.get('manufacturer')
            row['score_detail'] = scores.get(row['part_id'], dict(score=None, source='unscored', reason='No comparable measurement or in-domain prediction'))
            row['performance_score'] = row['score_detail']['score']
            row['offer'] = self.offers.get(row['part_id'])
            row['budget'] = self.budget(base + [self.index[row['part_id']]], budget)
            if budget is not None and row['budget']['status'] == 'over_budget':
                continue
            if payload.get('in_stock_only') and (not row['offer'] or row['offer']['stock_quantity'] <= 0):
                continue
            filtered.append(row)
        response.update(candidate_count=len(filtered), offset=offset, candidates=filtered[offset:offset + limit],
                        ranking_context=self.scorer.context(workload) if workload else None,
                        ranking_basis='Comparable workload score; measured preferred per hardware, guarded ML only for supported Blender contexts' if workload else 'No workload; unscored stable ID order',
                        feasibility='No full-build budget guarantee; all candidates evaluated against current selection only')
        return response

    def budget(self, parts, maximum):
        missing = [p['part_id'] for p in parts if p['part_id'] not in self.offers]
        total = sum(self.offers[p['part_id']]['price_thb'] for p in parts if p['part_id'] in self.offers)
        status = 'not_requested' if maximum is None else 'over_budget' if total > maximum else 'unknown' if missing else 'within_selected_budget'
        return dict(status=status, known_total_thb=total, missing_price_part_ids=sorted(missing), budget_thb=maximum,
                    remaining_from_known_prices_thb=maximum - total if maximum is not None else None,
                    scope='Selected parts only; excludes missing categories and unpriced items')
