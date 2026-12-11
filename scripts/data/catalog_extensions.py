"""Optional typed fields and exact-ID evidence shared by cleaner/runtime.

Missing facts stay null; never infer MT/s, peak power or BIOS from a name/TDP.
"""
import copy
from datetime import date
import math
from urllib.parse import urlparse


def field(kind, description, **extra):
    return dict(type=[kind, 'null'], description=description, **extra)


POWER = {
    'max_power_w': field('number', 'Verified power envelope in W under power_profile/power_basis, not TDP or unrestricted electrical peak.', minimum=0),
    'power_profile': field('string', 'Operating profile for max_power_w.', enum=['manufacturer_defaults', 'configured_limit', 'measured_peak', None]),
    'power_basis': field('string', 'Definition/test conditions of the power envelope; preserve manufacturer terminology.', minLength=1),
}
EXTRA = {
    'cpu': dict(POWER, has_integrated_graphics=field('boolean', 'Verified presence of integrated graphics.')),
    'motherboard': dict(POWER,
        supported_module_formats=field('array', 'Verified module formats. SO_DIMM is canonical.', items={'enum': ['DIMM', 'SO_DIMM']}, minItems=1),
        required_cpu_power_connectors=field('integer', 'Verified minimum native 8-pin EPS count, not physical socket count.', minimum=1),
        has_display_output=field('boolean', 'Verified motherboard display output; requires suitable CPU.')),
    'gpu': dict(POWER, height_mm=field('number', 'Card height perpendicular to the PCIe edge, in mm.', exclusiveMinimum=0),
        thickness_mm=field('number', 'Physical thickness across expansion slots, in mm.', exclusiveMinimum=0),
        power_connector_location=field('string', 'Power connector position.', enum=['top_edge', 'end_edge', 'none', 'other', None])),
    'case': dict(POWER,
        radiator_mounts=field('array', 'Verified radiator positions, nominal sizes and maximum fan+radiator stack.', items={'type': 'object', 'additionalProperties': False,
            'required': ['mount_id', 'position', 'supported_sizes_mm', 'max_stack_thickness_mm'],
            'properties': {'mount_id': {'type': 'string', 'minLength': 1}, 'position': {'type': 'string', 'minLength': 1},
                'supported_sizes_mm': {'type': 'array', 'items': {'type': 'number', 'exclusiveMinimum': 0}, 'minItems': 1},
                'max_stack_thickness_mm': {'type': ['number', 'null'], 'exclusiveMinimum': 0}}}),
        clearance_rules=field('array', 'Conditional upper limits activated by selected radiator_mount_id; does not certify cable clearance.', items={'type': 'object', 'additionalProperties': False,
            'required': ['radiator_mount_id'], 'properties': {'radiator_mount_id': {'type': 'string', 'minLength': 1},
                'max_gpu_length_mm': {'type': ['number', 'null'], 'exclusiveMinimum': 0},
                'max_gpu_height_mm': {'type': ['number', 'null'], 'exclusiveMinimum': 0},
                'max_gpu_thickness_mm': {'type': ['number', 'null'], 'exclusiveMinimum': 0}}})),
    'cpu_cooler': dict(POWER, radiator_thickness_mm=field('number', 'Radiator thickness excluding fans, in mm.', exclusiveMinimum=0),
        fan_thickness_mm=field('number', 'Installed fan stack thickness along radiator axis; include push/pull layers, in mm.', exclusiveMinimum=0),
        ram_clearance_mm=field('number', 'Verified RAM clearance for the unmodified cooler/fan arrangement, in mm.', exclusiveMinimum=0)),
    'psu': dict(atx_version=field('string', 'Manufacturer ATX power specification version; not transient test certification.'),
        rated_12v_power_w=field('number', 'Combined rated +12V output in W.', exclusiveMinimum=0),
        connectors__pcie_12v_2x6=field('integer', 'Native verified 12V-2x6 output/cable count; do not assume adapters.', minimum=0)),
    'ram': dict(POWER, speed_mts=field('number', 'Verified data rate in MT/s; never inferred from source_speed_mhz.', exclusiveMinimum=0)),
}
for category in ('ssd', 'hdd', 'sshd', 'storage_unknown'):
    EXTRA[category] = copy.deepcopy(POWER)
for fields in EXTRA.values():
    fields['compatibility_evidence'] = dict(type=['array'], description='Exact-ID field evidence with source URL/date and conditions.', items={'type': 'object'})


def validate(value, schema, label='value'):
    """Validate the schema subset emitted here, including nested arrays."""
    types = {type(None): 'null', bool: 'boolean', int: 'integer', float: 'number', str: 'string', list: 'array', dict: 'object'}
    actual = types.get(type(value)); allowed = schema.get('type', [])
    allowed = [allowed] if isinstance(allowed, str) else allowed
    if allowed and actual not in allowed and not (actual == 'integer' and 'number' in allowed):
        raise ValueError(label + ': invalid type')
    if 'enum' in schema and value not in schema['enum']:
        raise ValueError(label + ': invalid enum')
    if value is None:
        return
    if actual in ('integer', 'number'):
        try:
            finite = math.isfinite(value)
        except OverflowError:
            finite = False
        if not finite or ('minimum' in schema and value < schema['minimum']) or ('exclusiveMinimum' in schema and value <= schema['exclusiveMinimum']):
            raise ValueError(label + ': invalid number')
    if actual == 'string' and len(value) < schema.get('minLength', 0):
        raise ValueError(label + ': empty string')
    if actual == 'array':
        if len(value) < schema.get('minItems', 0):
            raise ValueError(label + ': empty list')
        for item in value:
            validate(item, schema.get('items', {}), label)
    if actual == 'object':
        properties = schema.get('properties', {})
        if set(schema.get('required', [])) - set(value) or (schema.get('additionalProperties') is False and set(value) - set(properties)):
            raise ValueError(label + ': missing or unknown keys')
        for key, item in value.items():
            if key in properties:
                validate(item, properties[key], label + '.' + key)


def provenance(entry):
    url = urlparse(entry.get('source_url', ''))
    if url.scheme != 'https' or not url.hostname or not isinstance(entry.get('note'), str) or not entry['note'].strip():
        raise ValueError('Evidence requires HTTPS source and note')
    date.fromisoformat(entry.get('checked_at', ''))


def apply_evidence(catalog, document):
    if not isinstance(document, dict) or document.get('format_version') != 1 or not isinstance(document.get('entries'), list):
        raise ValueError('Invalid evidence format')
    result = copy.deepcopy(catalog)
    index = {p['part_id']: p for p in result}; seen = set()
    for entry in document['entries']:
        pid = entry.get('part_id'); name = entry.get('field'); value = entry.get('value')
        if pid not in index or (pid, name) in seen:
            raise ValueError('Unknown or duplicate evidence field')
        category = index[pid]['category']; schema = EXTRA.get(category, {}).get(name)
        legacy_support = name == 'verified_cpu_support' and category == 'motherboard'
        if (schema is None and not legacy_support) or name == 'compatibility_evidence':
            raise ValueError('Disallowed evidence field')
        if entry.get('expected_name') != index[pid].get('name'):
            raise ValueError('Evidence identity does not match cleaned catalog')
        provenance(entry)
        if legacy_support:
            if not isinstance(value, dict):
                raise ValueError('Invalid CPU support evidence')
            for cpu_id, support in value.items():
                if cpu_id not in index or index[cpu_id]['category'] != 'cpu' or not isinstance(support, dict):
                    raise ValueError('CPU support must reference known CPU')
                if set(support) - {'supported', 'compatible_bios_versions'} or type(support.get('supported')) is not bool:
                    raise ValueError('Static evidence cannot certify installed BIOS')
                versions = support.get('compatible_bios_versions', [])
                if not isinstance(versions, list) or any(not isinstance(v, str) or not v for v in versions):
                    raise ValueError('BIOS versions must be explicit strings')
        else:
            if name == 'supported_module_formats' and isinstance(value, list):
                value = ['SO_DIMM' if v == 'SODIMM' else v for v in value]
            validate(value, schema, name)
        seen.add((pid, name)); existing = index[pid].get(name)
        if existing is not None and existing != value:
            raise ValueError('Conflicting evidence with catalog: ' + name)
        index[pid][name] = copy.deepcopy(value)
        entries = index[pid].setdefault('compatibility_evidence', [])
        if entry not in entries:entries.append(copy.deepcopy(entry))
    for row in result:
        if row['category'] == 'case':
            mounts = row.get('radiator_mounts')
            if mounts is not None:
                ids = [m['mount_id'] for m in mounts]
                if len(ids) != len(set(ids)) or any(r['radiator_mount_id'] not in ids for r in row.get('clearance_rules') or []):
                    raise ValueError('Duplicate radiator mounts or rule references unknown mount')
        if row['category'] == 'psu' and row.get('rated_12v_power_w') is not None and row.get('wattage_w') is not None and row['rated_12v_power_w'] > row['wattage_w']:
            raise ValueError('+12V rating cannot exceed total PSU rating')
    return result
