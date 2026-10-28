"""Apply exact-ID, sourced operator evidence without mutating cleaned records."""
import copy
from datetime import date
from urllib.parse import urlparse

from engine import number

ALLOWED = {'cpu': {'max_power_w', 'has_integrated_graphics'},
           'motherboard': {'supported_module_formats', 'has_display_output', 'verified_cpu_support', 'required_cpu_power_connectors'},
           'gpu': {'max_power_w'}, 'ram': {'max_power_w'}, 'case': {'max_power_w'},
           'psu': set(), 'cpu_cooler': {'max_power_w'}, 'ssd': {'max_power_w'}, 'hdd': {'max_power_w'}}


def apply_evidence(catalog, document):
    if not isinstance(document, dict) or document.get('format_version') != 1 or not isinstance(document.get('entries'), list):
        raise ValueError('Invalid evidence format')
    result = copy.deepcopy(catalog)
    index = {p['part_id']: p for p in result}
    seen = set()
    for entry in document['entries']:
        pid = entry.get('part_id'); field = entry.get('field'); value = entry.get('value')
        if pid not in index or field not in ALLOWED[index[pid]['category']] or (pid, field) in seen:
            raise ValueError('Unknown, duplicate or disallowed evidence field')
        if entry.get('expected_name') != index[pid].get('name'):
            raise ValueError('Evidence identity does not match cleaned catalog')
        url = urlparse(entry.get('source_url', ''))
        if url.scheme != 'https' or not url.hostname or not entry.get('note'):
            raise ValueError('Evidence requires HTTPS source and note')
        date.fromisoformat(entry.get('checked_at', ''))
        if field == 'max_power_w' and not number(value):
            raise ValueError('Invalid power evidence')
        if field == 'required_cpu_power_connectors' and (type(value) is not int or value < 1):
            raise ValueError('Required EPS count must be a positive integer')
        if field in ('has_integrated_graphics', 'has_display_output') and type(value) is not bool:
            raise ValueError('Invalid display evidence')
        if field == 'supported_module_formats' and (not isinstance(value, list) or not value or any(v not in ('DIMM', 'SODIMM') for v in value)):
            raise ValueError('Invalid memory module evidence')
        if field == 'verified_cpu_support':
            if not isinstance(value, dict):
                raise ValueError('Invalid CPU support evidence')
            for cpu_id, support in value.items():
                if cpu_id not in index or index[cpu_id]['category'] != 'cpu' or not isinstance(support, dict):
                    raise ValueError('CPU support must reference a known CPU')
                if set(support) - {'supported', 'compatible_bios_versions'} or type(support.get('supported')) is not bool:
                    raise ValueError('CPU support requires supported boolean; installed BIOS cannot be certified in static evidence')
                versions = support.get('compatible_bios_versions', [])
                if not isinstance(versions, list) or any(not isinstance(v, str) or not v for v in versions):
                    raise ValueError('BIOS versions must be explicit strings; no lexicographic version assumptions')
        seen.add((pid, field))
        index[pid][field] = copy.deepcopy(value)
        index[pid].setdefault('compatibility_evidence', []).append(copy.deepcopy(entry))
    return result
