"""Build a usable source catalog with exact manufacturer-reviewed overrides.

Missing optional facts stay unknown. Lack of manual review or benchmark scores
alone must not hide usable hardware. Archive files remain unchanged.
"""
import argparse
from collections import Counter
import copy
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[2] / 'data/pc-builder-starter'
CATEGORIES = {'cpu','gpu','motherboard','ram','case','psu','cpu_cooler','ssd','hdd'}
REQUIRED = {
 'cpu':['socket','specifications__memory__types','max_memory_gb'],
 'motherboard':['socket','ram_type','memory_slot_count','max_memory_gb','form_factor','supported_module_formats','m2_slots','storage_devices__sata_3_gb_s','storage_devices__sata_6_gb_s','power_connectors__main_power','power_connectors__cpu_power'],
 'ram':['ram_type','module_format','module_count','kit_capacity_gb'],
 'case':['supported_motherboard_form_factors','supported_power_supply_form_factors','max_gpu_length_mm','max_cpu_cooler_height_mm','max_psu_length_mm','expansion_slots','internal_3_5_bays'],
 'cpu_cooler':['cpu_sockets','cooler_type','height_mm','water_cooled'],
 'psu':['form_factor','length_mm','wattage_w','connectors__atx_24_pin','connectors__eps_8_pin','connectors__sata'],
 'gpu':['length_mm','total_slot_width','interface'],
 'ssd':['capacity_gb','form_factor','interface_family'],
 'hdd':['capacity_gb','form_factor','interface_family'],
}
# Admission needs useful category facts, not a verdict for every possible pair.
MINIMUM = {
 'cpu':['socket','specifications__memory__types'],
 'motherboard':['socket','ram_type','memory_slot_count','form_factor'],
 'ram':['ram_type','module_format','module_count','kit_capacity_gb'],
 'case':['supported_motherboard_form_factors','supported_power_supply_form_factors','max_gpu_length_mm','max_cpu_cooler_height_mm'],
 'cpu_cooler':['cpu_sockets','water_cooled'],
 'psu':['form_factor','length_mm','wattage_w'],
 'gpu':['length_mm','total_slot_width'],
 'ssd':['capacity_gb','form_factor','interface_family'],
 'hdd':['capacity_gb','form_factor','interface_family'],
}
# Only runtime specs and provenance are copied; the full archive remains in 08_cleaned.
RUNTIME_FIELDS=set('''part_id name category manufacturer identifiers__identifiers source_record source_commit manufacturer_url metadata__release_year
compatibility_evidence socket specifications__memory__types max_memory_gb ram_type memory_slot_count form_factor
supported_module_formats supported_registration_types power_connectors__main_power power_connectors__cpu_power required_cpu_power_connectors
cpu_power_8pin_sufficient pcie_slots m2_slots storage_devices__sata_3_gb_s storage_devices__sata_6_gb_s
back_connect_connectors has_display_output module_format module_count kit_capacity_gb ecc registered height_mm
supported_motherboard_form_factors supported_power_supply_form_factors max_gpu_length_mm max_cpu_cooler_height_mm
max_psu_length_mm expansion_slots internal_2_5_bays internal_3_5_bays supports_rear_connecting_motherboard
clearance_rules radiator_mounts cpu_sockets cooler_type water_cooled ram_clearance_unlimited ram_clearance_mm
radiator_size_mm radiator_thickness_mm fan_thickness_mm length_mm thickness_mm total_slot_width interface
interface_family capacity_gb power_connectors__pcie_6_pin power_connectors__pcie_8_pin power_connectors__pcie_12_vhpwr
power_connectors__pcie_12_v_2x6 connectors__atx_24_pin connectors__eps_8_pin connectors__sata
connectors__pcie_6_plus_2_pin connectors__pcie_12vhpwr connectors__pcie_12v_2x6 wattage_w rated_12v_power_w
tdp_w max_power_w power_profile has_integrated_graphics'''.split())


def missing_minimum(part):
    return [f for f in MINIMUM[part['category']] if part.get(f) is None or part.get(f)=='' or part.get(f)==[]]


def supported_storage(part):
    form=str(part.get('form_factor',''))
    if form.startswith('M.2'):return part.get('interface_family') in ('SATA','PCIE')
    return part.get('interface_family')=='SATA' and form in ('2.5"','3.5"')


def read(path): return json.loads(path.read_text(encoding='utf-8'))
def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def mpns(part): return {x['value'].strip().casefold() for x in part.get('identifiers__identifiers') or [] if x.get('type')=='mpn' and isinstance(x.get('value'),str)}


def family_rules(document):
    rules=[]
    family=document['families']['corsair_rmx_2021']
    for model in family['models']:
        rules.append(dict(key='rmx-'+model['mpn'],category='psu',manufacturer='Corsair',mpn_prefix=model['mpn'],
            source_url=family['source_url'],note=family['note'],specs=dict(form_factor='ATX',length_mm=160,
            wattage_w=model['watts'],rated_12v_power_w=model['rail12'],connectors__atx_24_pin=1,
            connectors__eps_8_pin=model['eps'],connectors__sata=model['sata'])))
    family=document['families']['seagate_barracuda_pro']
    for model,capacity in family['models'].items():
        rules.append(dict(key='seagate-'+model,category='hdd',manufacturer='Seagate',mpns=[model],
            identity_family=['barracuda','pro'],
            source_url=family['source_url'],note=family['note'],specs=dict(form_factor='3.5"',capacity_gb=capacity,
            interface_family='SATA',interface='SATA 6 Gb/s')))
    return rules


def matches(rule,part):
    if part['category']!=rule['category']: return False
    if rule.get('ids') and part['part_id'] not in rule['ids']: return False
    if rule.get('manufacturer') and str(part.get('manufacturer','')).casefold()!=rule['manufacturer'].casefold(): return False
    values=mpns(part)
    if rule.get('mpns') and not values.intersection(v.casefold() for v in rule['mpns']): return False
    if rule.get('mpn_prefix') and not any(re.fullmatch(re.escape(rule['mpn_prefix'].casefold())+r'(?:-[a-z]{2})?',v) for v in values):return False
    return True


def build(root):
    registry=root/'05_manual_data/active_catalog_evidence.json'; document=read(registry)
    rules=document['rules']+family_rules(document)
    if len({r['key'] for r in rules})!=len(rules): raise ValueError('Duplicate evidence rule key')
    for rule in rules:
        if urlparse(rule['source_url']).scheme!='https' or not rule.get('note'):raise ValueError('Review needs source and conditions')
    active=[];excluded=[];changes=[];inputs={str(registry.relative_to(root)):digest(registry)};matched_rules=Counter()
    blocked={r['part_id']:r for r in document.get('blocked_attempts',[])}
    for category in sorted(CATEGORIES):
        path=root/'08_cleaned'/category/'parts.json';inputs[str(path.relative_to(root))]=digest(path)
        for part in read(path):
            observations=[r for r in rules if matches(r,part)]
            fields={};evidence=[];conflict=False
            identity_conflict=any(any(token not in part['name'].casefold() for token in r.get('identity_family',[])) for r in observations)
            for rule in observations:
                for field,value in rule['specs'].items():
                    if field in fields and fields[field]!=value:conflict=True
                    fields[field]=copy.deepcopy(value)
                    evidence.append(dict(part_id=part['part_id'],expected_name=part['name'],field=field,value=value,
                        source_url=rule['source_url'],checked_at=rule.get('checked_at',document['checked_at']),note=rule['note']))
            result={key:copy.deepcopy(value) for key,value in part.items() if key in RUNTIME_FIELDS and value is not None}
            result.update(fields)
            # Active-view-only reviewed requirement; the archived cleaned schema
            # and source records remain unchanged.
            if 'supported_registration_types' in result:
                types=result['supported_registration_types']
                if category not in ('cpu','motherboard') or not isinstance(types,list) or not types or any(t not in ('Registered','Unbuffered') for t in types):
                    raise ValueError('Invalid reviewed supported_registration_types')
            missing=missing_minimum(result)
            unsupported=category in ('ssd','hdd') and not supported_storage(result)
            if conflict or missing or identity_conflict or unsupported:
                excluded.append(dict(part_id=part['part_id'],name=part['name'],category=category,
                    reason='identity_conflicts_with_manufacturer_model' if identity_conflict else 'conflicting_reviewed_evidence' if conflict else 'storage_connection_not_supported_by_engine' if unsupported else 'insufficient_category_specs',
                    missing_fields=missing,review_attempt=blocked.get(part['part_id'])))
                continue
            by_field={e['field']:e for e in part.get('compatibility_evidence',[])}
            by_field.update({e['field']:e for e in evidence})
            result['compatibility_evidence']=list(by_field.values())
            if category=='cpu_cooler' and any(r['key']=='noctua-d15-black' for r in observations):
                result['archive_name']=result['name'];result['name']='Noctua NH-D15 chromax.black'
            if category=='psu' and any(r['key'].startswith('rmx-') for r in observations):
                result['archive_name']=result['name'];result['name']=f"Corsair RM{fields['wattage_w']}x (2021)"
            result['review_status']='manufacturer_fields_reviewed' if by_field else 'source_catalog'
            result['review_scope']='Only fields listed in compatibility_evidence have additional manufacturer review; other values are from the cleaned source catalog'
            result['review_notes']=[r['note'] for r in observations]
            for field,value in fields.items():
                if part.get(field)!=value:changes.append(dict(part_id=part['part_id'],field=field,before=part.get(field),after=value))
            active.append(result)
            for rule in observations:matched_rules[rule['key']]+=1
    active.sort(key=lambda p:(p['category'],p['part_id']));excluded.sort(key=lambda p:(p['category'],p['part_id']))
    summary=dict(format_version=2,checked_at=document['checked_at'],scope='Source catalog with exact reviewed field overrides. Partial checks and unknowns are allowed. No full-build certification.',source_input_sha256=inputs,
        archive_count=len(active)+len(excluded),active_count=len(active),excluded_count=len(excluded),
        active_by_category=dict(sorted(Counter(p['category'] for p in active).items())),
        excluded_by_category=dict(sorted(Counter(p['category'] for p in excluded).items())),
        reviewed_changes=changes,matched_rules=dict(matched_rules),
        unmatched_rules=[r['key'] for r in rules if r['key'] not in matched_rules],
        review_status_counts=dict(Counter(p['review_status'] for p in active)),
        excluded_reasons=dict(Counter(p['reason'] for p in excluded)),
        policy='Restore usable source records; keep unknown constraints visible. Missing manual review or Blender scores alone never excludes a product.')
    import sys
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'pc_builder'))
    from assessment import assess
    if {p['category'] for p in active}!=CATEGORIES:
        raise ValueError('Active catalog must have evaluable products in every supported category')
    coverage=assess(active)
    if coverage['evaluable_count']!=len(active):
        bad=[p for p in coverage['parts'] if not p['evaluable']]
        raise ValueError('Active catalog has no useful checks for products: '+json.dumps(bad))
    summary['assessment']={k:v for k,v in coverage.items() if k!='parts'}
    return active,excluded,summary


def generate(root=ROOT,check=False):
    active,excluded,summary=build(root);output=root/'12_verified';output.mkdir(exist_ok=True)
    serialized={name:json.dumps(value,ensure_ascii=False,indent=2,allow_nan=False)+'\n' for name,value in
                [('catalog.json',active),('excluded.json',excluded)]}
    summary['catalog_sha256']=hashlib.sha256(serialized['catalog.json'].encode()).hexdigest()
    serialized['summary.json']=json.dumps(summary,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
    for name,value in serialized.items():
        path=output/name
        if check:
            if not path.exists() or path.read_text(encoding='utf-8')!=value:raise ValueError('Active dataset stale: '+name)
        else:path.write_bytes(value.encode('utf-8'))
    print(json.dumps({k:summary[k] for k in ('active_count','excluded_count','active_by_category')},indent=2))
    return active


def load_active(root):
    folder=root/'12_verified';summary=read(folder/'summary.json')
    for name,expected in summary['source_input_sha256'].items():
        if digest(root/name)!=expected:raise ValueError('Reviewed catalog stale; regenerate 12_verified')
    if digest(folder/'catalog.json')!=summary['catalog_sha256']:raise ValueError('Reviewed catalog artifact mismatch')
    return read(folder/'catalog.json'),summary


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--check',action='store_true');parser.add_argument('--root',type=Path,default=ROOT)
    args=parser.parse_args();generate(args.root,args.check)
