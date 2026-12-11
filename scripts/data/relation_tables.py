"""Normalized support/slot/benchmark tables with provenance and strict inputs."""
import argparse
import copy
import csv
import hashlib
import json
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))

from catalog_extensions import validate, provenance

STR = {'type': 'string', 'minLength': 1}
NSTR = {'type': ['string', 'null']}
PROVENANCE = dict(source_url=STR, checked_at=STR, note=STR)
SUPPORT = dict(motherboard_id=STR, cpu_id=STR, supported={'type': 'boolean'}, minimum_bios_version=NSTR,
               compatible_bios_versions={'type': 'array', 'items': STR}, **PROVENANCE)
SLOT = dict(motherboard_id=STR, slot_id=STR, slot_index={'type': 'integer', 'minimum': 0},
            kind={'enum': ['M2', 'PCIE', 'SATA']}, slot_name=NSTR,
            physical_lanes={'type': ['integer', 'null'], 'minimum': 1},
            electrical_lanes={'type': ['integer', 'null'], 'minimum': 1},
            pcie_generation=NSTR, key=NSTR, size_expression=NSTR,
            supported_sizes={'type': ['array', 'null'], 'items': STR},
            interfaces={'type': ['array', 'null'], 'items': {'enum': ['PCIE', 'SATA']}},
            source_url=NSTR, checked_at=NSTR, note=STR,
            verification_status={'enum': ['source_catalog', 'manufacturer_verified']})
RESOURCE = dict(motherboard_id=STR, rule_id=STR,
                occupied_slot_ids={'type': 'array', 'items': STR, 'minItems': 1},
                affected_slot_id=STR, effect={'enum': ['disabled', 'lanes_reduced']},
                available_lanes={'type': ['integer', 'null'], 'minimum': 1}, **PROVENANCE)
BENCHMARK = dict(benchmark_id=STR, hardware_id=STR, workload_id=STR, category=STR,
                 score={'type': 'number', 'minimum': 0}, unit=STR, higher_is_better={'type': 'boolean'},
                 measurement_context={'type': 'object'}, n_measurements={'type': 'integer', 'minimum': 1},
                 part_ids={'type': 'array', 'items': STR, 'minItems': 1},
                 source_url=STR, checked_at=STR, note=STR)
SCHEMAS = dict(cpu_motherboard_support=SUPPORT, motherboard_slots=SLOT,
               slot_resource_rules=RESOURCE, benchmark_results=BENCHMARK)


def schema(properties):
    return {'$schema': 'https://json-schema.org/draft/2020-12/schema',
            **dict(type='object', additionalProperties=False, required=list(properties), properties=properties)}


def read(path, default=None):
    return json.loads(path.read_text(encoding='utf-8')) if path.exists() else default


def load_manual(root, index):
    """Tables with no observations are []; never fabricate a support/BIOS row."""
    result = {}
    for name, properties in SCHEMAS.items():
        rows = read(root / '05_manual_data/relations' / (name + '.json'), [])
        if not isinstance(rows, list):raise ValueError(name + ' must be an array')
        keys = set()
        for row in rows:
            validate(row, schema(properties), name); provenance(row)
            if name == 'cpu_motherboard_support':
                if index.get(row['motherboard_id'], {}).get('category') != 'motherboard' or index.get(row['cpu_id'], {}).get('category') != 'cpu':
                    raise ValueError('Support table references wrong or absent part')
                key = (row['motherboard_id'], row['cpu_id'])
                if row['supported'] is False and row['compatible_bios_versions']:
                    raise ValueError('Unsupported CPU cannot have compatible BIOS versions')
            elif name in ('motherboard_slots', 'slot_resource_rules'):
                if index.get(row['motherboard_id'], {}).get('category') != 'motherboard':
                    raise ValueError('Slot table references absent motherboard')
                key = (row['motherboard_id'], row.get('slot_id', row.get('rule_id')))
                if name == 'motherboard_slots' and row['verification_status'] != 'manufacturer_verified':
                    raise ValueError('Manual slot evidence must be manufacturer_verified')
                if name == 'slot_resource_rules' and row['effect'] == 'lanes_reduced' and row['available_lanes'] is None:
                    raise ValueError('Lane reduction needs verified lane count')
                if name == 'slot_resource_rules' and (row['affected_slot_id'] in row['occupied_slot_ids'] or len(set(row['occupied_slot_ids'])) != len(row['occupied_slot_ids'])):
                    raise ValueError('Resource rule cannot reference itself or duplicate occupied slots')
            else:
                if not row['measurement_context'] or row['category'] not in {p['category'] for p in index.values()}:
                    raise ValueError('Benchmark needs category and measurement context')
                if any(index.get(pid, {}).get('category') != row['category'] for pid in row['part_ids']):
                    raise ValueError('Benchmark references wrong or absent part')
                key = (row['hardware_id'], row['workload_id'])
            if key in keys:raise ValueError('Duplicate table key: ' + name)
            keys.add(key)
        result[name] = rows
    return result


def generated_slots(catalog):
    rows = []
    for board in catalog:
        if board['category'] != 'motherboard':continue
        for kind, field in [('M2', 'm2_slots'), ('PCIE', 'pcie_slots')]:
            slot_index = 0
            for group_index, item in enumerate(board.get(field) or []):
                for repeat in range(item.get('quantity', 1)):
                    text = str(item.get('size') or '')
                    interface = str(item.get('interface') or '').upper()
                    rows.append(dict(motherboard_id=board['part_id'], slot_id=f'{kind.lower()}_{slot_index}',
                        slot_index=slot_index, kind=kind, slot_name=None, physical_lanes=None,
                        electrical_lanes=None, pcie_generation=str(item['gen']) if item.get('gen') else None,
                        key=item.get('key'), size_expression=text or None,
                        supported_sizes=re.findall(r'\d{4,5}', text) if text and '-' not in text else None,
                        interfaces=[v for v in ('PCIE', 'SATA') if v in interface] or None,
                        source_url=board.get('manufacturer_url'), checked_at=None,
                        note=f'Catalog {field}[{group_index}], instance {repeat}; slot_id is synthetic. Source lanes not certified as physical/electrical.',
                        verification_status='source_catalog'))
                    slot_index += 1
    return rows


def assemble(root, catalog):
    index = {p['part_id']: p for p in catalog}; manual = load_manual(root, index)
    slots = {(r['motherboard_id'], r['slot_id']): r for r in generated_slots(catalog)}
    for row in manual['motherboard_slots']:slots[row['motherboard_id'], row['slot_id']] = row
    slot_keys = set(slots)
    for rule in manual['slot_resource_rules']:
        if any((rule['motherboard_id'], sid) not in slot_keys for sid in rule['occupied_slot_ids'] + [rule['affected_slot_id']]):
            raise ValueError('Resource rule references unknown slot')
    manifest = read(root / '10_ml/join_manifest.json', [])
    download = read(root / 'manifest.json', {})
    benchmarks = []
    for row in manifest:
        cohort = row['cohort']; kind, version, backend, scene, os_name, script = cohort.split('|')
        pids = [pid for pid in row['part_ids'] if pid in index]
        if not pids:continue
        benchmarks.append(dict(benchmark_id=hashlib.sha256((row['hardware_id'] + '|' + cohort).encode()).hexdigest()[:24],
            hardware_id=row['hardware_id'], workload_id=hashlib.sha256(cohort.encode()).hexdigest()[:16], category=kind,
            score=row['target_median'], unit='samples_per_minute', higher_is_better=True,
            measurement_context=dict(cohort=cohort, version=version, backend=backend, scene=scene,
                                     scene_label=row['scene_label'], os=os_name, script=script),
            n_measurements=row['n_measurements'], part_ids=pids,
            source_url=download.get('blender', {}).get('source', 'https://opendata.blender.org/'),
            checked_at=download.get('download_date_bangkok', '2026-10-23'),
            note='Imported measured median from 10_ml/join_manifest.json; hardware-level score, not per-board-variant measurement.'))
    by_key = {(r['hardware_id'], r['workload_id']): r for r in benchmarks}
    for row in manual['benchmark_results']:
        key = row['hardware_id'], row['workload_id']
        if key in by_key and by_key[key] != row:
            raise ValueError('Manual benchmark conflicts with imported observation')
        by_key[key] = row
    contexts = {}
    benchmark_ids = set()
    part_observations = set()
    for row in by_key.values():
        if row['benchmark_id'] in benchmark_ids:raise ValueError('Duplicate benchmark_id')
        benchmark_ids.add(row['benchmark_id'])
        for pid in row['part_ids']:
            key = pid, row['workload_id']
            if key in part_observations:raise ValueError('Ambiguous benchmark mapping for part/workload')
            part_observations.add(key)
        definition = (row['category'], row['unit'], row['higher_is_better'], row['measurement_context'])
        if row['workload_id'] in contexts and contexts[row['workload_id']] != definition:
            raise ValueError('Workload ID cannot mix context/unit/category/direction')
        contexts[row['workload_id']] = definition
    return dict(cpu_motherboard_support=manual['cpu_motherboard_support'],
                motherboard_slots=sorted(slots.values(), key=lambda r: (r['motherboard_id'], r['slot_id'])),
                slot_resource_rules=manual['slot_resource_rules'], benchmark_results=sorted(by_key.values(), key=lambda r: (r['hardware_id'], r['workload_id'])))


def apply_support(catalog, rows):
    result = copy.deepcopy(catalog); index = {p['part_id']: p for p in result}
    for row in rows:
        board = index[row['motherboard_id']]
        support = dict(supported=row['supported'], compatible_bios_versions=row['compatible_bios_versions'],
                       minimum_bios_version=row['minimum_bios_version'])
        old = board.setdefault('verified_cpu_support', {}).get(row['cpu_id'])
        if old and any(old.get(k) != support[k] for k in ('supported', 'compatible_bios_versions')):
            raise ValueError('Conflicting CPU support evidence')
        board['verified_cpu_support'][row['cpu_id']] = support
    return result


def generate(root):
    catalog = [p for path in sorted((root / '08_cleaned').glob('*/parts.json')) for p in read(path)]
    tables = assemble(root, catalog); out = root / '11_relations'; counts = {}
    for name, rows in tables.items():
        for row in rows:validate(row, schema(SCHEMAS[name]), name)
        directory = out / name; directory.mkdir(parents=True, exist_ok=True)
        (directory / 'rows.json').write_text(json.dumps(rows, ensure_ascii=False, indent=2, allow_nan=False) + '\n', encoding='utf-8')
        (directory / 'schema.json').write_text(json.dumps(schema(SCHEMAS[name]), ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        with (directory / 'rows.csv').open('w', encoding='utf-8-sig', newline='') as stream:
            writer = csv.DictWriter(stream, fieldnames=list(SCHEMAS[name])); writer.writeheader()
            for row in rows:writer.writerow({k: json.dumps(v, ensure_ascii=False) if isinstance(v, (list, dict)) else v for k, v in row.items()})
        counts[name] = len(rows)
    hashes = {str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest() for folder in ('08_cleaned', '05_manual_data/relations')
              for p in sorted((root / folder).rglob('*.json'))}
    manifest = root / '10_ml/join_manifest.json'
    if manifest.exists():hashes['10_ml/join_manifest.json'] = hashlib.sha256(manifest.read_bytes()).hexdigest()
    (out / 'summary.json').write_text(json.dumps(dict(format_version=1, counts=counts, input_sha256=hashes), indent=2) + '\n', encoding='utf-8')
    print(json.dumps(counts)); return tables


if __name__ == '__main__':
    parser = argparse.ArgumentParser(); parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[2] / 'data/pc-builder-starter')
    generate(parser.parse_args().root)
