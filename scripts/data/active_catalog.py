"""Build the default, manufacturer-reviewed catalog; archive is never deleted.

Only facts explicitly present in the reviewed registry reach the active engine.
No fuzzy matches, name-derived specs, inheritance of unreviewed connector counts,
or fabricated power limits. Missing field evidence stays missing.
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
 'motherboard':['socket','ram_type','memory_slot_count','max_memory_gb','form_factor'],
 'ram':['ram_type','module_format','module_count','kit_capacity_gb'],
 'case':['supported_motherboard_form_factors','supported_power_supply_form_factors','max_gpu_length_mm','max_cpu_cooler_height_mm','max_psu_length_mm'],
 'cpu_cooler':['cpu_sockets','cooler_type','height_mm'],
 'psu':['form_factor','length_mm','wattage_w','connectors__atx_24_pin','connectors__eps_8_pin'],
 'gpu':['length_mm','total_slot_width','interface'],
 'ssd':['capacity_gb','form_factor','interface_family'],
 'hdd':['capacity_gb','form_factor','interface_family'],
}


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
                        source_url=rule['source_url'],checked_at=document['checked_at'],note=rule['note']))
            missing=[f for f in REQUIRED[category] if f not in fields or fields[f] is None or fields[f]==[]]
            if conflict or missing or identity_conflict:
                excluded.append(dict(part_id=part['part_id'],name=part['name'],category=category,
                    reason='identity_conflicts_with_manufacturer_model' if identity_conflict else 'conflicting_reviewed_evidence' if conflict else 'essential_specs_not_manufacturer_reviewed',
                    missing_reviewed_fields=missing,review_attempt=blocked.get(part['part_id'])))
                continue
            # Identity is kept; all functional specs are rebuilt from reviewed facts.
            result={key:copy.deepcopy(part[key]) for key in ('part_id','name','category','manufacturer','identifiers__identifiers','source_record','source_commit') if key in part}
            result.update(fields);result['compatibility_evidence']=evidence
            if category=='cpu_cooler' and any(r['key']=='noctua-d15-black' for r in observations):
                result['archive_name']=result['name'];result['name']='Noctua NH-D15 chromax.black'
            if category=='psu':
                result['archive_name']=result['name'];result['name']=f"Corsair RM{fields['wattage_w']}x (2021)"
            result['review_scope']='manufacturer_reviewed_core_specs_only'
            result['review_notes']=[r['note'] for r in observations]
            result['quality_status']='reviewed_core_specs'
            for field,value in fields.items():
                if part.get(field)!=value:changes.append(dict(part_id=part['part_id'],field=field,before=part.get(field),after=value))
            active.append(result)
            for rule in observations:matched_rules[rule['key']]+=1
    active.sort(key=lambda p:(p['category'],p['part_id']));excluded.sort(key=lambda p:(p['category'],p['part_id']))
    summary=dict(format_version=1,checked_at=document['checked_at'],scope=document['scope'],source_input_sha256=inputs,
        archive_count=len(active)+len(excluded),active_count=len(active),excluded_count=len(excluded),
        active_by_category=dict(sorted(Counter(p['category'] for p in active).items())),
        excluded_by_category=dict(sorted(Counter(p['category'] for p in excluded).items())),
        reviewed_changes=changes,matched_rules=dict(matched_rules),
        unmatched_rules=[r['key'] for r in rules if r['key'] not in matched_rules],
        policy='Default active dataset. Excluded means not verified to this policy, not physically incompatible or permanently unverifiable.')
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
