"""Measured-first Blender scoring with explicit contexts and guarded ML fallback."""
import hashlib
import json
import math


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


class Scorer:
    def __init__(self, root, model_dir=None, extra_benchmarks=None):
        self.root = root
        self.manifest = json.loads((root / '10_ml/join_manifest.json').read_text(encoding='utf-8'))
        self.contexts = {}
        self.extra_benchmarks = extra_benchmarks or []
        for row in self.manifest:
            cohort = row['cohort']; kind, version, backend, scene, os_name, script = cohort.split('|')
            wid = hashlib.sha256(cohort.encode()).hexdigest()[:16]
            self.contexts[wid] = dict(workload_id=wid, cohort=cohort, kind=kind, version=version, backend=backend,
                                      scene=row['scene_label'], os=os_name, unit='samples_per_minute', higher_is_better=True)
        for row in self.extra_benchmarks:
            wid = row['workload_id']; ctx = row['measurement_context']
            if wid in self.contexts:
                if (self.contexts[wid]['kind'], self.contexts[wid]['unit'], self.contexts[wid]['higher_is_better']) != (row['category'], row['unit'], row['higher_is_better']):
                    raise ValueError('Conflicting workload category/unit/direction')
                continue
            self.contexts[wid] = dict(workload_id=wid, cohort=ctx.get('cohort'), kind=row['category'],
                version=ctx.get('version'), backend=ctx.get('backend', 'measured'), scene=ctx.get('scene_label', wid),
                os=ctx.get('os'), unit=row['unit'], higher_is_better=row['higher_is_better'])
        self.metadata = None; self.models = []; self.model_dir = model_dir; self.model = None
        if model_dir:
            self.metadata = json.loads((model_dir / 'metadata.json').read_text(encoding='utf-8'))
            if self.metadata.get('format_version') != 1:
                raise ValueError('Unsupported scorer format')
            for path, expected in [(model_dir / 'catboost.cbm', self.metadata['model_sha256']),
                                   (model_dir / 'catalog_features.json', self.metadata['feature_catalog_sha256']),
                                   (root / '10_ml/dataset.json', self.metadata['dataset_sha256'])]:
                if sha(path) != expected:
                    raise ValueError('Scorer artifact hash mismatch; rebuild scorer')
            for kind, expected in self.metadata['catalog_sha256'].items():
                if sha(root / '08_cleaned' / kind / 'parts.json') != expected:
                    raise ValueError('Scorer catalog is stale; rebuild scorer')
            self.models = json.loads((model_dir / 'catalog_features.json').read_text(encoding='utf-8'))

    def workloads(self):
        return sorted(self.contexts.values(), key=lambda c: tuple(str(c.get(f) or '') for f in ('kind', 'backend', 'scene', 'os', 'workload_id')))

    def context(self, workload_id):
        if workload_id not in self.contexts:
            raise ValueError('Unknown workload_id; use GET /v1/workloads')
        return self.contexts[workload_id]

    def score(self, category, workload_id):
        context = self.context(workload_id)
        if context['kind'] != category:
            raise ValueError('workload_id must match requested category')
        cohort = context['cohort']
        result = {pid: dict(score=row['target_median'], source='measured', hardware_id=row['hardware_id'],
                            unit='samples_per_minute', n_measurements=row['n_measurements'])
                  for row in self.manifest if row['cohort'] == cohort for pid in row['part_ids']}
        for row in self.extra_benchmarks:
            if row['workload_id'] == workload_id:
                for pid in row['part_ids']:
                    result[pid] = dict(score=row['score'], source='measured', hardware_id=row['hardware_id'],
                                      unit=row['unit'], n_measurements=row['n_measurements'], source_url=row['source_url'])
        if not self.metadata or cohort not in self.metadata['contexts']:
            return result
        domain = self.metadata['domains'][category]
        candidates = []
        for model in self.models:
            features = model['features']
            if features['kind'] != category or all(pid in result for pid in model['part_ids']):
                continue
            signature = [str(features[f]) for f in ('maker', 'architecture', 'memory_type')] + [context['backend']]
            if signature not in domain['signatures']:
                continue
            required = ('cores', 'threads') if category == 'cpu' else ('vram', 'bus')
            if any(features.get(f) is None for f in required):
                continue
            if any(features.get(f) is not None and not bounds[0] <= features[f] <= bounds[1] for f, bounds in domain['numeric'].items()):
                continue
            row = dict(features, backend=context['backend'], scene=cohort.split('|')[3], os=context['os'], script=cohort.split('|')[5])
            candidates.append((model, row))
        if candidates:
            import pandas as pd
            from catboost import CatBoostRegressor
            if self.model is None:
                self.model = CatBoostRegressor(); self.model.load_model(str(self.model_dir / 'catboost.cbm'))
            frame = pd.DataFrame([r for _, r in candidates])[self.metadata['features']]
            for f in self.metadata['numeric']:
                frame[f] = frame[f].astype(float)
            for f in self.metadata['categorical']:
                frame[f] = frame[f].fillna('__MISSING__').astype(str)
            predictions = self.model.predict(frame, thread_count=2)
            for (model, _), prediction in zip(candidates, predictions):
                prediction = float(prediction)
                if not math.isfinite(prediction):
                    continue
                score = max(0, math.expm1(min(30, max(-20, prediction))))
                if not math.isfinite(score):
                    continue
                for pid in model['part_ids']:
                    if pid not in result:
                        result[pid] = dict(score=score, source='predicted', hardware_id=model['hardware_id'],
                                           unit='samples_per_minute', model='CatBoost pooled seed42',
                                           limitation='Exploratory estimate; no calibrated uncertainty interval')
        return result
