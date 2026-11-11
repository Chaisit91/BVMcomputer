"""Performance tiers (green/yellow/red) per intended use.

Each part is ranked against the whole catalog inside ONE comparable group, so
the colour does not change with filters. Purposes:
  render  - Blender render score (measured first, guarded ML prediction).
  editing - CPU: Blender CPU score (multi-thread), else threads x boost clock;
            GPU: shader count x boost clock; VRAM < 8 GB drops one level.
  gaming  - 0-100 gaming score (scripts/ml/gaming_scores.py): BottleneckPC
            (CC BY 4.0) where the model matches, CatBoost prediction from specs
            otherwise; >= 80 high, >= 60 mid, else low, same scale for CPU and
            GPU and across NVIDIA/AMD/Intel. Without a score it falls back to the
            spec proxy: CPU boost x min(L3, 96)^0.2 x min(cores, 8)^0.25 as a
            share of the best (>= 75% high, >= 50% mid); GPU shader x clock.
  general - CPU: >= 8 threads high, >= 4 mid; GPU not coloured (iGPU is enough).
GPUs are ranked within their vendor (NVIDIA / AMD): shader counts and render
backends are not comparable across architectures. Intel Arc is not coloured.
Spec formulas are proxies, not measured gaming FPS or editing benchmarks.
Parts without the needed inputs get no tier (no guess).
"""
from bisect import bisect_left, bisect_right
import math

LOW_CUT, HIGH_CUT = 1 / 3, 2 / 3
# CPU gaming: spread between CPUs is small, so colour by share of the best CPU
# instead of catalog rank (rank made a decent i5-14400F red).
RELATIVE_HIGH, RELATIVE_MID = 0.75, 0.50
GAMING_HIGH, GAMING_MID = 80, 60
L3_CAP_MB = 96
MIN_GROUP = 3
MIN_VRAM_GB = 8
PURPOSES = ('gaming', 'editing', 'render', 'general')
LEVELS = ('low', 'mid', 'high')
BASIS = dict(
    render='Blender render score ranked within a comparable group',
    editing='CPU multi-thread (Blender CPU score, else threads x boost clock) and GPU shader x clock within vendor; spec proxy, not an editing benchmark',
    gaming='0-100 gaming score: BottleneckPC (CC BY 4.0, aggregated review data) or CatBoost prediction from specs; not measured FPS',
    general='CPU thread count threshold; GPU not required for general use',
)


def gpu_backend(part):
    text = ' '.join(str(part.get(k) or '') for k in ('chipset_manufacturer', 'manufacturer', 'name', 'chipset')).upper()
    if any(k in text for k in ('GEFORCE', 'RTX', 'GTX', 'QUADRO', 'NVIDIA')):
        return 'OPTIX'
    if any(k in text for k in ('RADEON', ' RX ')):
        return 'HIP'
    return None


def group_key(part):
    if part['category'] == 'cpu':
        return 'cpu'
    if part['category'] == 'gpu':
        backend = gpu_backend(part)
        return 'gpu:' + backend if backend else None
    return None


def positive(*values):
    return all(isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) and v > 0 for v in values)


def cpu_gaming_raw(spec):
    boost, l3, cores = spec.get('performance_boost_clock_ghz'), spec.get('cache__l3'), spec.get('core_count')
    # Games mostly run on one CCD; multi-CCD totals (9950X3D, Threadripper) overstate
    # usable cache. 96 MB is the largest single-CCD L3 (32 MB + 64 MB V-Cache).
    return boost * min(l3, L3_CAP_MB) ** 0.2 * min(cores, 8) ** 0.25 if positive(boost, l3, cores) else None


def cpu_threads_raw(spec):
    threads, boost = spec.get('thread_count'), spec.get('performance_boost_clock_ghz')
    return threads * boost if positive(threads, boost) else None


def gpu_compute_raw(spec):
    cores, clock = spec.get('core_count'), spec.get('boost_clock_mhz')
    return cores * clock if positive(cores, clock) else None


class Ranking:
    """Mid-rank percentile over one group, so equal values share a tier.

    identity groups board-partner variants (GPU chipset): each chip counts once
    with its median value, so chips with many SKUs do not skew the tiers.
    """
    def __init__(self, values, source, extra=None, identity=None):
        if identity:
            members = {}
            for pid, v in values.items():
                members.setdefault(identity.get(pid, pid), []).append(v)
            median = {k: sorted(v)[len(v) // 2] if len(v) % 2 else sum(sorted(v)[len(v) // 2 - 1:len(v) // 2 + 1]) / 2
                      for k, v in members.items()}
            values = {pid: median[identity.get(pid, pid)] for pid in values}
            self.sorted = sorted(median.values())
        else:
            self.sorted = sorted(values.values())
        self.values, self.source, self.extra = values, source, extra or {}

    def relative(self, pid):
        """Value as a share of the best value in the group."""
        return self.values[pid] / self.sorted[-1] if pid in self.values and self.sorted and self.sorted[-1] > 0 else None

    def percentile(self, pid):
        if pid not in self.values or len(self.sorted) < MIN_GROUP:
            return None
        v = self.values[pid]
        below, upto = bisect_left(self.sorted, v), bisect_right(self.sorted, v)
        return ((below + upto - 1) / 2) / (len(self.sorted) - 1)


def level_of(percentile):
    return 'high' if percentile >= HIGH_CUT else 'mid' if percentile >= LOW_CUT else 'low'


class Tiers:
    def __init__(self, scorer, catalog, specs=None, gaming=None):
        """specs: part_id -> full cleaned record (runtime catalog drops performance specs).
        gaming: part_id -> {score, source, ...} from 10_ml/gaming_scores.json."""
        self.scorer, self.catalog, self.specs, self.gaming = scorer, catalog, specs or {}, gaming or {}
        self._render, self._spec = None, None

    def spec(self, part):
        return self.specs.get(part['part_id'], part)

    def identity(self):
        """GPU part_id -> chipset, so each chip is ranked once."""
        return {p['part_id']: str(self.spec(p).get('chipset') or p['part_id']).strip().upper()
                for p in self.catalog if p['category'] == 'gpu'}

    def render_groups(self):
        """Built lazily once: scoring every candidate workload runs the model."""
        if self._render is not None:
            return self._render
        members = {}
        for p in self.catalog:
            key = group_key(p)
            if key:
                members.setdefault(key, set()).add(p['part_id'])
        groups = {}
        for key, ids in members.items():
            kind, _, backend = key.partition(':')
            best = None
            for w in self.scorer.workloads():
                if w['kind'] != kind or (backend and w['backend'] != backend) or not w.get('higher_is_better', True):
                    continue
                scores = {pid: r for pid, r in self.scorer.score(kind, w['workload_id']).items() if pid in ids}
                # Prefer the workload with the most real measurements, then coverage.
                rank = (sum(r['source'] == 'measured' for r in scores.values()), len(scores), w['workload_id'])
                if best is None or rank > best[0]:
                    best = (rank, w, scores)
            if best and len(best[2]) >= MIN_GROUP:
                _, w, scores = best
                groups[key] = Ranking({pid: r['score'] for pid, r in scores.items()}, 'blender',
                                      dict(workload=w, sources={pid: r['source'] for pid, r in scores.items()}),
                                      self.identity() if kind == 'gpu' else None)
        self._render = groups
        return groups

    def spec_groups(self):
        if self._spec is not None:
            return self._spec
        raw = {}
        for p in self.catalog:
            key, spec = group_key(p), self.spec(p)
            if key == 'cpu':
                for name, fn in (('cpu_gaming', cpu_gaming_raw), ('cpu_threads', cpu_threads_raw)):
                    if fn(spec) is not None:
                        raw.setdefault(name, {})[p['part_id']] = fn(spec)
            elif key and gpu_compute_raw(spec) is not None:
                raw.setdefault('gpu_compute:' + key, {})[p['part_id']] = gpu_compute_raw(spec)
        identity = self.identity()
        self._spec = {name: Ranking(values, 'spec', identity=identity if name.startswith('gpu') else None)
                      for name, values in raw.items()}
        return self._spec

    def _ranked(self, part, purpose):
        """(percentile, source, workload, group_size) for the purpose, or None."""
        key, pid = group_key(part), part['part_id']
        if key is None:
            return None
        render = self.render_groups().get(key)
        spec = self.spec_groups()
        if purpose == 'render' or (purpose == 'editing' and key == 'cpu'):
            if render and render.percentile(pid) is not None:
                return render.percentile(pid), render.extra['sources'][pid], render.extra['workload'], len(render.sorted)
            if purpose == 'render':
                return None
        name = ('cpu_gaming' if purpose == 'gaming' else 'cpu_threads') if key == 'cpu' else 'gpu_compute:' + key
        ranking = spec.get(name)
        pct = ranking.percentile(pid) if ranking else None
        return (pct, 'spec', None, len(ranking.sorted)) if pct is not None else None

    def tier(self, part, purpose='render'):
        if purpose not in PURPOSES:
            raise ValueError('purpose must be one of ' + ', '.join(PURPOSES))
        spec = self.spec(part)
        if purpose == 'general':
            threads = spec.get('thread_count')
            if part['category'] != 'cpu' or not positive(threads):
                return None
            level = 'high' if threads >= 8 else 'mid' if threads >= 4 else 'low'
            return dict(level=level, percentile=None, purpose=purpose, group='cpu', source='spec', basis=BASIS[purpose])
        entry = self.gaming.get(part['part_id']) if purpose == 'gaming' else None
        if entry and part['category'] in ('cpu', 'gpu'):
            score = entry['score']
            level = 'high' if score >= GAMING_HIGH else 'mid' if score >= GAMING_MID else 'low'
            result = dict(level=level, score=score, percentile=round(score / 100, 3), purpose=purpose,
                          group='gaming', source=entry['source'], basis=BASIS[purpose])
            if entry.get('reference'):
                result['reference'] = entry['reference']
            if entry.get('cv_mae') is not None:
                result['typical_error'] = entry['cv_mae']
            return result
        ranked = self._ranked(part, purpose)
        if ranked is None:
            return None
        percentile, source, workload, size = ranked
        level, note, relative = level_of(percentile), None, None
        if purpose == 'gaming' and part['category'] == 'cpu':
            relative = self.spec_groups()['cpu_gaming'].relative(part['part_id'])
            level = 'high' if relative >= RELATIVE_HIGH else 'mid' if relative >= RELATIVE_MID else 'low'
        vram = spec.get('vram_gb')
        if part['category'] == 'gpu' and purpose in ('gaming', 'editing') and positive(vram) and vram < MIN_VRAM_GB and level != 'low':
            level, note = LEVELS[LEVELS.index(level) - 1], f'VRAM {vram} GB < {MIN_VRAM_GB} GB'
        result = dict(level=level, percentile=round(percentile, 3), purpose=purpose, group=group_key(part), group_size=size,
                      source=source, basis=BASIS[purpose])
        if relative is not None:
            result['relative_to_best'] = round(relative, 3)
        if workload:
            result['workload'] = dict(workload_id=workload['workload_id'], backend=workload['backend'],
                                      scene=workload['scene'], os=workload['os'])
        if note:
            result['adjustment'] = note
        return result

    def build(self, parts, purpose='render'):
        """Tiers of the selected CPU/GPU; bottleneck when one is high and the other low."""
        cpu = next((p for p in parts if p['category'] == 'cpu'), None)
        gpu = next((p for p in parts if p['category'] == 'gpu'), None)
        tiers = {c: self.tier(p, purpose) for c, p in (('cpu', cpu), ('gpu', gpu)) if p}
        bottleneck = None
        if purpose != 'general' and tiers.get('cpu') and tiers.get('gpu'):
            # Compare the colours the customer sees: high vs low is a mismatch.
            levels = {c: LEVELS.index(tiers[c]['level']) for c in ('cpu', 'gpu')}
            if abs(levels['cpu'] - levels['gpu']) == 2:
                weak = 'cpu' if levels['cpu'] < levels['gpu'] else 'gpu'
                bottleneck = dict(category=weak, part_id=(cpu if weak == 'cpu' else gpu)['part_id'],
                                  levels={c: tiers[c]['level'] for c in ('cpu', 'gpu')})
        return dict(purpose=purpose, tiers=tiers, bottleneck=bottleneck, basis=BASIS[purpose])
