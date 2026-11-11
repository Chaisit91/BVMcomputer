"""Performance tiers (green/yellow/red) from Blender render scores.

Tiers rank a part against the whole catalog inside ONE comparable group, so the
colour does not change with filters:
  - CPU: one CPU Blender workload.
  - GPU: NVIDIA cards via OPTIX, AMD cards via HIP. The backends are different
    renderers, so NVIDIA and AMD are never ranked against each other.
Parts without a measured or in-domain predicted score get no tier (no guess).
Scores measure rendering throughput, not gaming FPS.
"""
from bisect import bisect_left, bisect_right

LOW_CUT, HIGH_CUT = 1 / 3, 2 / 3
# CPU and GPU percentiles this far apart mark the weaker side as a bottleneck.
BOTTLENECK_GAP = 0.5
MIN_GROUP = 3
BASIS = 'Blender render score ranked within a comparable group; not gaming FPS'


def gpu_backend(part):
    text = ' '.join(str(part.get(k) or '') for k in ('manufacturer', 'name')).upper()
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


class Tiers:
    def __init__(self, scorer, catalog):
        self.scorer, self.catalog, self._groups = scorer, catalog, None

    def groups(self):
        """Built lazily once: scoring every candidate workload runs the model."""
        if self._groups is not None:
            return self._groups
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
                _, workload, scores = best
                values = sorted(r['score'] for r in scores.values())
                groups[key] = dict(workload=workload, scores=scores, values=values)
        self._groups = groups
        return groups

    def tier(self, part):
        key = group_key(part)
        group = self.groups().get(key) if key else None
        entry = group['scores'].get(part['part_id']) if group else None
        if entry is None:
            return None
        values, score = group['values'], entry['score']
        # Mid-rank percentile so equal scores (board-partner variants) share a tier.
        below, upto = bisect_left(values, score), bisect_right(values, score)
        percentile = ((below + upto - 1) / 2) / (len(values) - 1)
        level = 'high' if percentile >= HIGH_CUT else 'mid' if percentile >= LOW_CUT else 'low'
        w = group['workload']
        return dict(level=level, percentile=round(percentile, 3), group=key, group_size=len(values),
                    source=entry['source'], workload=dict(workload_id=w['workload_id'], backend=w['backend'],
                                                          scene=w['scene'], os=w['os']), basis=BASIS)

    def build(self, parts):
        """Tiers of the selected CPU/GPU and a bottleneck flag when they are far apart."""
        cpu = next((p for p in parts if p['category'] == 'cpu'), None)
        gpu = next((p for p in parts if p['category'] == 'gpu'), None)
        tiers = {c: self.tier(p) for c, p in (('cpu', cpu), ('gpu', gpu)) if p}
        bottleneck = None
        if tiers.get('cpu') and tiers.get('gpu'):
            gap = tiers['cpu']['percentile'] - tiers['gpu']['percentile']
            if abs(gap) >= BOTTLENECK_GAP:
                weak = 'cpu' if gap < 0 else 'gpu'
                bottleneck = dict(category=weak, part_id=(cpu if weak == 'cpu' else gpu)['part_id'],
                                  gap=round(abs(gap), 3), threshold=BOTTLENECK_GAP)
        return dict(tiers=tiers, bottleneck=bottleneck, basis=BASIS)
