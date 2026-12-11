"""Join real Blender measurements to retained catalog models conservatively."""
import argparse
import collections
import hashlib
import json
import math
import re
import statistics
import zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
ROOT = REPO / 'data/pc-builder-starter'
OUTPUT = ROOT / '10_ml'
NUMERIC = ['cores', 'threads', 'base_clock', 'boost_clock', 'tdp',
           'vram', 'bus', 'release_year', 'memory_clock']
CATEGORICAL = ['kind', 'maker', 'architecture', 'memory_type', 'backend', 'scene', 'os', 'script']


def normalize_name(name, kind):
    value = str(name).casefold()
    value = re.sub(r'\((?:r|tm)\)|[®™]', '', value)
    value = re.sub(r'\b\d+(?:st|nd|rd|th)\s+gen\b', '', value)
    value = re.sub(r'@.*$', '', value)
    value = re.sub(r'\b\d+[- ]core\b', '', value)
    value = re.sub(r'\b\d+(?:\.\d+)?\s*ghz\b', '', value)
    value = re.sub(r'\b(cpu|processor|processors|oem|tray|boxed)\b', '', value)
    value = re.sub(r'\bwith radeon.*$', '', value)
    if kind == 'gpu':
        value = re.sub(r'\b(nvidia|amd|intel)\b', '', value)
        value = re.sub(r'\b\d+\s*gb\b|\bgddr\d+x?\b|\blhr\b', '', value)
        value = re.sub(r'\bgraphics\b', '', value)
    return re.sub(r'[^a-z0-9]+', '', value)


def positive_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) and value > 0


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + '\n', encoding='utf-8')


def catalog_index(root):
    """Use all source configs to detect ambiguous GPU capacity/type variants."""
    all_gpu = json.loads((root / '02_catalog/gpu/parts.json').read_text(encoding='utf-8'))
    variants = collections.defaultdict(set)
    for row in all_gpu:
        name = normalize_name(row.get('chipset', ''), 'gpu')
        if name:
            variants[name].add((row.get('memory'), row.get('memory_type')))
    buckets = collections.defaultdict(list)
    for kind in ('cpu', 'gpu'):
        for row in json.loads((root / '08_cleaned' / kind / 'parts.json').read_text(encoding='utf-8')):
            name = normalize_name(row['name'] if kind == 'cpu' else row.get('chipset', ''), kind)
            if name:
                buckets[kind, name].append(row)
    index = {}; rejected = {}
    for (kind, key), rows in sorted(buckets.items()):
        if kind == 'gpu' and len(variants[key]) != 1:
            rejected[kind + ':' + key] = 'ambiguous_gpu_capacity_or_memory_type'
            continue
        core_fields = ('core_count', 'thread_count', 'socket') if kind == 'cpu' else ('vram_gb', 'memory_type', 'memory_bus_bits')
        if any(len({json.dumps(r.get(field), sort_keys=True) for r in rows if r.get(field) is not None}) > 1 for field in core_fields):
            rejected[kind + ':' + key] = 'conflicting_catalog_model_specs'
            continue
        mapping = {'cores': 'core_count', 'threads': 'thread_count',
                   'base_clock': 'performance_base_clock_ghz' if kind == 'cpu' else 'base_clock_mhz',
                   'boost_clock': 'performance_boost_clock_ghz' if kind == 'cpu' else 'boost_clock_mhz',
                   'tdp': 'tdp_w', 'vram': 'vram_gb', 'bus': 'memory_bus_bits',
                   'release_year': 'metadata__release_year', 'memory_clock': 'source_effective_memory_clock_mhz'}
        features = {}
        for feature, field in mapping.items():
            values = [r.get(field) for r in rows if positive_number(r.get(field))]
            features[feature] = statistics.median(values) if values else None
        # Both kinds use GHz in the common feature space.
        if kind == 'gpu':
            for feature in ('base_clock', 'boost_clock'):
                if features[feature] is not None: features[feature] /= 1000
        def category(field):
            values = {str(r[field]) for r in rows if r.get(field)}
            return next(iter(values)) if len(values) == 1 else 'unknown'
        features.update(kind=kind, maker=category('manufacturer' if kind == 'cpu' else 'chipset_manufacturer'),
                        architecture=category('microarchitecture') if kind == 'cpu' else 'unknown',
                        memory_type=category('memory_type') if kind == 'gpu' else 'not_applicable')
        index[kind, key] = dict(hardware_id=kind + ':' + key, features=features,
                               part_ids=sorted(r['part_id'] for r in rows),
                               display_name=rows[0]['name'] if kind == 'cpu' else rows[0]['chipset'])
    return index, rejected


def extract_entry(entry, index, version):
    if entry.get('blender_version', {}).get('version') != version: return None, 'different_blender_version'
    info = entry.get('device_info', {}); backend = info.get('device_type')
    if backend not in ('CPU', 'CUDA', 'OPTIX', 'HIP'): return None, 'unsupported_backend'
    kind = 'cpu' if backend == 'CPU' else 'gpu'
    devices = info.get('compute_devices') or []
    if not devices: return None, 'missing_compute_device'
    if kind == 'gpu' and len(devices) != 1: return None, 'multi_gpu'
    if any(d.get('type') != backend for d in devices): return None, 'mixed_compute_devices'
    names = {normalize_name(d.get('name', ''), kind) for d in devices}
    if len(names) != 1: return None, 'multiple_device_models'
    model = index.get((kind, next(iter(names))))
    if model is None: return None, 'unmatched_or_ambiguous_catalog_model'
    system = entry.get('system_info', {})
    if kind == 'cpu':
        if system.get('num_cpu_sockets') != 1: return None, 'unknown_or_multiple_cpu_sockets'
        threads = model['features']['threads']
        if threads is None or info.get('num_cpu_threads') != threads: return None, 'cpu_thread_count_mismatch'
    score = entry.get('stats', {}).get('samples_per_minute')
    if not positive_number(score): return None, 'invalid_samples_per_minute'
    scene = entry.get('scene', {}); script = entry.get('benchmark_script', {})
    if not scene.get('checksum') or not script.get('checksum') or not system.get('system'):
        return None, 'incomplete_measurement_context'
    context = dict(backend=backend, scene=str(scene['checksum']), os=str(system['system']), script=str(script['checksum']))
    return dict(**model, context=context, score=float(score), scene_label=scene.get('label', '')), None


def prepare(root=ROOT, output=OUTPUT, version='4.5.0', minimum=5):
    index, rejected = catalog_index(root)
    archive = next((root / '04_benchmarks').glob('*.zip'))
    counts = collections.Counter(); measurements = collections.defaultdict(dict); names = collections.Counter()
    # Dict keyed by submission ID prevents repeat submissions in the dump from
    # being counted twice; multiple GPUs and duplicate scene entries are rejected.
    with zipfile.ZipFile(archive) as source:
        member = next(name for name in source.namelist() if name.endswith('.jsonl'))
        with source.open(member) as stream:
            for line in stream:
                record = json.loads(line); counts['submissions_scanned'] += 1
                if record.get('schema_version') != 'v4': counts['non_v4_submission'] += 1; continue
                submission = record.get('id')
                if not submission: counts['missing_submission_id'] += 1; continue
                entries = record.get('data', [])
                if not isinstance(entries, list): counts['invalid_data_shape'] += 1; continue
                accepted = collections.defaultdict(list)
                for entry in entries:
                    result, reason = extract_entry(entry, index, version)
                    if reason:
                        counts[reason] += 1
                        if reason == 'unmatched_or_ambiguous_catalog_model':
                            names[str(entry.get('device_info', {}).get('compute_devices', []))[:200]] += 1
                        continue
                    key = (result['hardware_id'], *[result['context'][f] for f in ('backend', 'scene', 'os', 'script')])
                    accepted[key].append(result)
                for key, values in accepted.items():
                    if len(values) != 1: counts['duplicate_scene_in_submission'] += 1; continue
                    value = values[0]
                    if submission in measurements[key]: counts['duplicate_submission_scene'] += 1; continue
                    measurements[key][submission] = value
                    counts['accepted_measurements'] += 1
    rows = []; manifest_rows = []
    for key, values in sorted(measurements.items()):
        if len(values) < minimum: counts['sparse_hardware_cohorts'] += 1; continue
        values = list(values.values()); first = values[0]; scores = [v['score'] for v in values]
        score = statistics.median(scores)
        # Target is measured throughput, never a formula derived from specs.
        cohort = '|'.join([first['features']['kind'], version, *key[1:]])
        rows.append(dict(hardware_id=key[0], cohort=cohort, target=score, n_measurements=len(values),
                         **first['features'], **first['context']))
        manifest_rows.append(dict(hardware_id=key[0], display_name=first['display_name'],
                                  part_ids=first['part_ids'], cohort=cohort, scene_label=first['scene_label'],
                                  n_measurements=len(values), target_median=score,
                                  target_q1=statistics.quantiles(scores, n=4)[0],
                                  target_q3=statistics.quantiles(scores, n=4)[2],
                                  submission_ids=sorted(measurements[key])))
    output.mkdir(parents=True, exist_ok=True)
    write_json(output / 'dataset.json', rows)
    write_json(output / 'join_manifest.json', manifest_rows)
    report = dict(blender_version=version, target='median Blender samples_per_minute per hardware/cohort',
                  minimum_distinct_submissions=minimum, counts=dict(counts), rows=len(rows),
                  hardware_by_kind={kind: len({r['hardware_id'] for r in rows if r['kind'] == kind}) for kind in ('cpu', 'gpu')},
                  source_archive=archive.name, source_sha256=hashlib.file_digest(archive.open('rb'), 'sha256').hexdigest(),
                  catalog_sha256={kind: hashlib.sha256((root / '08_cleaned' / kind / 'parts.json').read_bytes()).hexdigest() for kind in ('cpu', 'gpu')},
                  rejected_catalog_models=rejected, unmatched_devices=names.most_common(30),
                  limitations=['Rendering workload only; not gaming FPS or user preference.',
                               'Crowdsourced measurements may contain overclocks, power limits and unverifiable submissions.',
                               'GPU board variants use median catalog specs; ambiguous memory variants are excluded.',
                               'Strict filtering of the catalog limits CPU model coverage.'])
    write_json(output / 'dataset_report.json', report)
    print(json.dumps({k: report[k] for k in ('rows', 'hardware_by_kind', 'counts')}, indent=2), flush=True)
    return rows


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--version', default='4.5.0')
    parser.add_argument('--minimum-submissions', type=int, default=5)
    args = parser.parse_args()
    prepare(version=args.version, minimum=args.minimum_submissions)
