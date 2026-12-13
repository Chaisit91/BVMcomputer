"""Read-only JSON application boundary shared by CLI and local HTTP adapter."""
import csv
from collections import Counter
from datetime import datetime, timezone
import json

from engine import CATEGORIES, evaluate, recommend, number, overall_status
from evidence import apply_evidence
from scoring import Scorer
from relation_tables import assemble, apply_support
from catalog_years import load_main
from assessment import assess
from evaluation_scope import assess_selection
from tiers import Tiers, PURPOSES
from presentation import FIELDS, specs, validate as validate_presentation, matches as matches_spec, ordered


class BuilderService:
    def __init__(self, root, model_dir=None, evidence_path=None, offers_path=None, catalog_policy='active'):
        self.root = root
        self.catalog = [p for c in sorted(CATEGORIES) for p in json.loads((root / '08_cleaned' / c / 'parts.json').read_text(encoding='utf-8'))]
        self.archive_count=len(self.catalog);self.catalog_policy='archive';self.catalog_review=None
        source_catalog=self.catalog
        if catalog_policy not in ('active','archive'):
            raise ValueError('Invalid catalog policy')
        if catalog_policy=='active':
            self.catalog,self.catalog_review=load_main(root);self.catalog_policy='release_year_2020_2026'
        evidence_path = evidence_path or root / '05_manual_data/compatibility_evidence.json'
        if evidence_path.exists():
            evidence=json.loads(evidence_path.read_text(encoding='utf-8'))
            if self.catalog_review:
                active_ids={p['part_id'] for p in self.catalog}
                evidence=dict(evidence,entries=[e for e in evidence['entries'] if e['part_id'] in active_ids])
            self.catalog = apply_evidence(self.catalog, evidence)
        # Validate manual references against the preserved source catalog first;
        # a valid relation can refer to a part intentionally outside the main years.
        self.tables = assemble(root, source_catalog if self.catalog_review else self.catalog)
        if self.catalog_review:
            active_ids={p['part_id'] for p in self.catalog}
            self.tables['cpu_motherboard_support']=[r for r in self.tables['cpu_motherboard_support'] if {r['cpu_id'],r['motherboard_id']}<=active_ids]
            for name in ('motherboard_slots','slot_resource_rules'):
                self.tables[name]=[r for r in self.tables[name] if r['motherboard_id'] in active_ids]
            self.tables['benchmark_results']=[dict(r,part_ids=[pid for pid in r['part_ids'] if pid in active_ids]) for r in self.tables['benchmark_results'] if any(pid in active_ids for pid in r['part_ids'])]
        self.catalog = apply_support(self.catalog, self.tables['cpu_motherboard_support'])
        self.index = {p['part_id']: p for p in self.catalog}
        for row in self.tables['motherboard_slots']:
            self.index[row['motherboard_id']].setdefault('slot_layout', []).append(row)
        for row in self.tables['slot_resource_rules']:
            self.index[row['motherboard_id']].setdefault('slot_resource_rules', []).append(row)
        self.catalog_assessment = assess(self.catalog) if self.catalog_review else None
        self.assessment_index={p['part_id']:p for p in self.catalog_assessment['parts']} if self.catalog_assessment else {}
        if self.catalog_assessment and self.catalog_assessment['evaluable_count'] != len(self.catalog):
            raise ValueError('Active catalog contains products with no useful core evaluation')
        self.scorer = Scorer(root, model_dir, self.tables['benchmark_results'])
        # Performance specs are dropped from the runtime catalog; read them from the cleaned source.
        gaming_path = root / '10_ml/gaming_scores.json'
        self.gaming_scores = json.loads(gaming_path.read_text(encoding='utf-8')) if gaming_path.exists() else None
        self.tiers = Tiers(self.scorer, self.catalog, {p['part_id']: p for p in source_catalog},
                           (self.gaming_scores or {}).get('scores'))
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
                    evaluable_count=self.catalog_assessment['evaluable_count'] if self.catalog_assessment else None,
                    core_checks_tested=self.catalog_assessment['checks_tested'] if self.catalog_assessment else None,
                    partial_count=self.catalog_assessment['partial_count'] if self.catalog_assessment else None,
                    review_status_counts=self.catalog_review.get('review_status_counts') if self.catalog_review else None,
                    year_range=[self.catalog_review['year_min'],self.catalog_review['year_max']] if self.catalog_review else None,
                    archived_by_reason=self.catalog_review.get('archived_by_reason') if self.catalog_review else None,
                    relation_counts={k: len(v) for k, v in self.tables.items()})

    def coverage(self,category=None,offset=0,limit=50):
        if category is not None and (not isinstance(category,str) or category not in CATEGORIES):raise ValueError('Invalid category')
        if type(offset) is not int or offset<0 or type(limit) is not int or not 1<=limit<=100:raise ValueError('Invalid coverage page')
        if self.catalog_assessment is None:return dict(error='archive_not_reviewed')
        rows=[p for p in self.catalog_assessment['parts'] if category is None or p['category']==category]
        return dict({k:v for k,v in self.catalog_assessment.items() if k!='parts'},
                    parts=rows[offset:offset+limit],offset=offset,limit=limit,total_parts=len(rows),category=category)

    def resolve(self,payload):
        if not isinstance(payload,dict) or set(payload)!={'selected_ids'}:
            raise ValueError('Expected selected_ids only')
        ids=payload['selected_ids']
        if not isinstance(ids,list) or len(ids)>20 or any(not isinstance(pid,str) for pid in ids) or len(ids)!=len(set(ids)):
            raise ValueError('Expected up to 20 distinct part IDs')
        return dict(parts=[dict(part_id=pid,name=self.index[pid]['name'],category=self.index[pid]['category']) for pid in ids if pid in self.index],
                    removed_ids=[pid for pid in ids if pid not in self.index],catalog_policy=self.catalog_policy)

    def check_candidates(self, payload):
        """Verdict for each candidate part added to selected_ids, one call for a whole shop category.

        Unlike recommend, which walks the whole catalog category, this checks only the given IDs
        (the parts a shop actually sells) and keeps failures, so a storefront can mark them.
        The caller removes the part being replaced from selected_ids itself.
        """
        if not isinstance(payload, dict) or set(payload) - {'selected_ids', 'candidate_ids'}:
            raise ValueError('Expected selected_ids and candidate_ids only')
        ids = payload.get('selected_ids', [])
        candidates = payload.get('candidate_ids')
        if not isinstance(ids, list) or len(ids) > 20 or len(ids) != len(set(ids)) or any(not isinstance(pid, str) or pid not in self.index for pid in ids):
            raise ValueError('selected_ids must contain up to 20 distinct known part IDs')
        if not isinstance(candidates, list) or not 1 <= len(candidates) <= 300 or len(candidates) != len(set(candidates)) or any(not isinstance(pid, str) or pid not in self.index for pid in candidates):
            raise ValueError('candidate_ids must contain 1..300 distinct known part IDs')
        selected = [self.index[pid] for pid in ids]
        results = []
        for pid in candidates:
            assessment = assess_selection([p for p in selected if p['part_id'] != pid] + [self.index[pid]])['assessment']
            # Judge the candidate by the checks it takes part in: a conflict already inside the
            # selection (say CPU vs board) must not mark every case or PSU as failing.
            own = [c for c in assessment['applicable_checks'] if pid in c['part_ids']]
            # unchecked = nothing in the selection to check it against yet (e.g. the first part).
            status=overall_status(own) if any(c['status'] != 'advisory' for c in own) else 'unchecked'
            results.append(dict(part_id=pid, status=status,
                                checks=[c for c in own if c['status'] in ('fail', 'unknown')]))
        return dict(api_version='v1', results=results)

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

    def filters(self, category):
        if not isinstance(category,str) or category not in CATEGORIES:raise ValueError('Invalid category')
        rows=[p for p in self.catalog if p['category']==category]
        filters=[]
        for key,label in FIELDS[category]:
            values={str(v) for p in rows for v in (p.get(key) if isinstance(p.get(key),list) else [p.get(key)]) if v is not None}
            if len(values)>1:filters.append(dict(key=key,label=label,values=sorted(values)))
        return dict(filters=filters)

    def parts(self, category, offset=0, limit=20, q='', brand=None, filter_key=None, filter_value=None, sort='default', purpose='gaming'):
        if purpose not in PURPOSES:
            raise ValueError('purpose must be one of ' + ', '.join(PURPOSES))
        if not isinstance(category, str) or category not in CATEGORIES or type(offset) is not int or offset < 0 or type(limit) is not int or not 1 <= limit <= 100:
            raise ValueError('Invalid category, offset or limit (1..100)')
        if not isinstance(q, str) or len(q) > 200:
            raise ValueError('Search query must be a string up to 200 characters')
        if brand is not None and (not isinstance(brand, str) or len(brand) > 200):
            raise ValueError('Invalid brand')
        validate_presentation(category,filter_key,filter_value,sort)
        rows = [p for p in self.catalog if p['category'] == category and q.casefold() in p['name'].casefold()
                and (brand is None or self.brand_key(p) == brand.casefold()) and matches_spec(p,filter_key,filter_value)]
        rows=ordered(rows,sort,self.offers)
        assessments=self.assessment_index
        return dict(total=len(rows), offset=offset, parts=[dict(part_id=p['part_id'], name=p['name'], category=category, brand=p.get('manufacturer'),
                                                               evaluable_rules=assessments.get(p['part_id'],{}).get('evaluated_rules',[]),
                                                               specs=specs(p),
                                                               performance_tier=self.tiers.tier(p, purpose),
                                                               review_status=p.get('review_status','source_catalog'),
                                                               release_year=p.get('metadata__release_year'),
                                                               pending_rules=sorted({r['code'] for r in assessments.get(p['part_id'],{}).get('issues',[])}),
                                                               offer=self.offers.get(p['part_id'])) for p in rows[offset:offset + limit]])

    def request(self, action, payload):
        if action not in ('evaluate', 'recommend') or not isinstance(payload, dict):
            raise ValueError('Expected JSON object and evaluate/recommend action')
        allowed = {'selected_ids', 'installed_bios', 'budget_thb', 'build_options', 'purpose'}
        if action == 'recommend':
            allowed |= {'category', 'workload_id', 'include_unknown', 'replace_part_id', 'limit', 'offset', 'in_stock_only', 'brand', 'q','filter_key','filter_value','sort'}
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
        purpose = payload.get('purpose', 'gaming')
        if purpose not in PURPOSES:
            raise ValueError('purpose must be one of ' + ', '.join(PURPOSES))
        response = dict(api_version='v1', selection=assess_selection(selected, bios, options), budget=self.budget(selected, budget),
                        performance=dict(self.tiers.build(selected, purpose),
                                         attribution=(self.gaming_scores or {}).get('attribution') if purpose == 'gaming' else None))
        if action == 'evaluate':
            return response
        category = payload.get('category')
        if not isinstance(category, str) or category not in CATEGORIES:
            raise ValueError('Invalid recommendation category')
        filter_key,filter_value,sort=payload.get('filter_key'),payload.get('filter_value'),payload.get('sort','default')
        validate_presentation(category,filter_key,filter_value,sort)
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
            if not matches_spec(part,filter_key,filter_value):continue
            if (brand is not None and self.brand_key(part) != brand.casefold()) or query.casefold() not in row['name'].casefold():
                continue
            row['brand'] = part.get('manufacturer')
            row['specs'] = specs(part)
            row['review_status']=part.get('review_status','source_catalog')
            row['release_year']=part.get('metadata__release_year')
            row['score_detail'] = scores.get(row['part_id'], dict(score=None, source='unscored', reason='No comparable measurement or in-domain prediction'))
            row['performance_score'] = row['score_detail']['score']
            row['performance_tier'] = self.tiers.tier(part, purpose)
            if category in ('cpu', 'gpu'):
                # Mismatch either way is "not recommended": a weak candidate is the
                # bottleneck, a much stronger one would be held back by the selection.
                row['bottleneck'] = self.tiers.build(base + [part], purpose)['bottleneck']
            row['offer'] = self.offers.get(row['part_id'])
            row['budget'] = self.budget(base + [self.index[row['part_id']]], budget)
            if budget is not None and row['budget']['status'] == 'over_budget':
                continue
            if payload.get('in_stock_only') and (not row['offer'] or row['offer']['stock_quantity'] <= 0):
                continue
            filtered.append(row)
        filtered=ordered(filtered,sort,self.offers)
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
