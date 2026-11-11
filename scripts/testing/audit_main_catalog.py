"""Audit every main product, all simple-rule pairs, and actual HTTP filtering.

Catalog comparisons are independent arithmetic/membership oracles, NOT external
hardware truth. Documentary reference facts are reported separately.
"""
import argparse
from collections import Counter,defaultdict
from datetime import datetime,timezone
import hashlib
from http.server import ThreadingHTTPServer
import itertools
import json
import math
from pathlib import Path
import sys
import threading
import urllib.request

REPO=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(REPO/'scripts/pc_builder'))
from engine import evaluate
from service import BuilderService
from server import handler_for

ROOT=REPO/'data/pc-builder-starter'


def valid(value):
    return type(value) in (int,float) and math.isfinite(value) and value>=0


def bound(a,b):
    if not valid(a) or not valid(b):return 'unknown'
    return 'fail' if a>b else 'pass'


def equality(a,b):
    if a is None or b is None or a=='' or b=='':return 'unknown'
    return 'pass' if a==b else 'fail'


def member(item,values):
    if item is None or not values:return 'unknown'
    return 'pass' if item in values else 'fail'


def expected_pair(a,b):
    """Independent elementary constraints from the catalog, never engine output."""
    pair=(a['category'],b['category'])
    if pair==('cpu','motherboard'):return {'cpu_socket':equality(a.get('socket'),b.get('socket'))}
    if pair==('motherboard','ram'):
        return {'ram_generation':equality(a.get('ram_type'),b.get('ram_type')),
                'ram_slot_count':bound(b.get('module_count'),a.get('memory_slot_count')),
                'board_memory_capacity':bound(b.get('kit_capacity_gb'),a.get('max_memory_gb')),
                'ram_module_format':member(b.get('module_format'),a.get('supported_module_formats'))}
    if pair==('cpu','ram'):return {'cpu_ram_generation':member(b.get('ram_type'),a.get('specifications__memory__types')),'cpu_memory_capacity':bound(b.get('kit_capacity_gb'),a.get('max_memory_gb'))}
    if pair==('cpu_cooler','cpu'):return {'cooler_socket':member(b.get('socket'),a.get('cpu_sockets'))}
    if pair==('cpu_cooler','motherboard'):return {'cooler_board_socket':member(b.get('socket'),a.get('cpu_sockets'))}
    if pair==('motherboard','case'):
        result={'board_case_form':member(a.get('form_factor'),b.get('supported_motherboard_form_factors'))}
        if a.get('back_connect_connectors') is True:result['rear_connectors']=equality(b.get('supports_rear_connecting_motherboard'),True)
        return result
    if pair==('gpu','case'):return {'gpu_length':bound(a.get('length_mm'),b.get('max_gpu_length_mm')),'gpu_slots':bound(a.get('total_slot_width'),b.get('expansion_slots'))}
    if pair==('psu','case'):return {'psu_length':bound(a.get('length_mm'),b.get('max_psu_length_mm')),'psu_case_form':member(a.get('form_factor'),b.get('supported_power_supply_form_factors'))}
    if pair==('cpu_cooler','case'):return {'radiator_fit':'advisory'} if a.get('water_cooled') is True else {'cooler_height':bound(a.get('height_mm'),b.get('max_cpu_cooler_height_mm'))}
    if pair==('gpu','psu'):
        counts=[a.get('power_connectors__pcie_'+f) for f in ('6_pin','8_pin','12_vhpwr','12_v_2x6')]
        result={'psu_power_budget':'unknown'}
        if all(valid(v) for v in counts) and sum(counts)>0:
            result['gpu_6_8_pin']=bound(counts[0]+counts[1],b.get('connectors__pcie_6_plus_2_pin'))
            for needed,code,primary,secondary in (
                (counts[2],'gpu_12vhpwr','connectors__pcie_12vhpwr','connectors__pcie_12v_2x6'),
                (counts[3],'gpu_12v_2x6','connectors__pcie_12v_2x6','connectors__pcie_12vhpwr')):
                if needed:
                    verdict=bound(needed,b.get(primary))
                    alternate_absent=valid(b.get(secondary)) and b[secondary]==0
                    result[code]='unknown' if verdict=='fail' and not alternate_absent else verdict
        else:result['gpu_power_connectors']='unknown'
        if valid(a.get('tdp_w')) and valid(b.get('wattage_w')) and a['tdp_w']>b['wattage_w']:result['psu_power_lower_bound']='fail'
        return result
    return {}


PAIRS=[('cpu','motherboard'),('motherboard','ram'),('cpu','ram'),('cpu_cooler','cpu'),
       ('cpu_cooler','motherboard'),('motherboard','case'),('gpu','case'),('psu','case'),('cpu_cooler','case'),('gpu','psu')]


def run(output):
    service=BuilderService(ROOT)
    initial_memory=hashlib.sha256(json.dumps(service.catalog,sort_keys=True).encode()).hexdigest()
    by={c:[p for p in service.catalog if p['category']==c] for c in sorted({p['category'] for p in service.catalog})}
    report=dict(generated_at=datetime.now(timezone.utc).isoformat(),catalog_count=len(service.catalog),
                methodology='All active IDs via real loopback HTTP; all listed elementary pair constraints via independent catalog arithmetic/membership. No random or external population-accuracy inference.',
                input_sha256={str(p.relative_to(REPO)):hashlib.sha256(p.read_bytes()).hexdigest() for p in [ROOT/'13_main_2020_2026/catalog.json',REPO/'scripts/pc_builder/engine.py',REPO/'scripts/pc_builder/service.py',Path(__file__)]},
                partial_probe_summary={k:v for k,v in service.catalog_assessment.items() if k!='parts'},
                categories={c:len(rows) for c,rows in by.items()})
    matrix=defaultdict(Counter);mismatches=[];pair_count=0;exception_count=0
    for left,right in PAIRS:
        count=0
        for a,b in itertools.product(by[left],by[right]):
            pair_count+=1;count+=1
            truth=expected_pair(a,b)
            try:observed={c['code']:c['status'] for c in evaluate([a,b])['checks']}
            except Exception as error:
                exception_count+=1;observed={};
                if len(mismatches)<30:mismatches.append(dict(part_ids=[a['part_id'],b['part_id']],error=str(error)))
            for code,expected in truth.items():
                actual=observed.get(code,'missing');matrix[code][expected+'->'+actual]+=1
                if expected!=actual and len(mismatches)<30:mismatches.append(dict(code=code,part_ids=[a['part_id'],b['part_id']],expected=expected,observed=actual))
        print(json.dumps(dict(stage='pairs',categories=[left,right],pairs=count)),flush=True)
    total=sum(sum(values.values()) for values in matrix.values())
    disagreements=sum(n for values in matrix.values() for key,n in values.items() if key.split('->')[0]!=key.split('->')[1])
    report['catalog_rule_consistency']=dict(pairs_tested=pair_count,constraints_tested=total,disagreements=disagreements,exceptions=exception_count,
        agreement=1-disagreements/total if total else None,by_rule={k:dict(v) for k,v in matrix.items()},examples=mismatches,
        limitation='Agreement with catalog data only; incorrect source specs can still produce incorrect real-world filtering.')
    server=ThreadingHTTPServer(('127.0.0.1',0),handler_for(service));thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    base='http://127.0.0.1:'+str(server.server_address[1])
    def request(path,body=None):
        req=urllib.request.Request(base+path,data=json.dumps(body).encode() if body is not None else None,headers={'Content-Type':'application/json'})
        with urllib.request.urlopen(req,timeout=30) as response:return json.load(response)
    errors=[];statuses=Counter();listed=set();single_ok=0
    try:
        for category in by:
            for offset in range(0,len(by[category]),100):
                for part in request('/v1/parts?category='+category+'&limit=100&offset='+str(offset))['parts']:
                    if part['part_id'] in listed:raise ValueError('Duplicate public ID')
                    listed.add(part['part_id'])
            for p in by[category]:
                try:
                    result=request('/v1/evaluate',dict(selected_ids=[p['part_id']]))
                    statuses[result['selection']['status']]+=1
                    json.dumps(result,allow_nan=False);single_ok+=1
                except Exception as error:errors.append(dict(part_id=p['part_id'],error=str(error)))
            print(json.dumps(dict(stage='HTTP products',category=category,checked=len(by[category]))),flush=True)
        scenarios=[]
        anchors=[by['cpu'][0],next(p for p in by['cpu'] if p.get('socket')=='AM5'),next(p for p in by['motherboard'] if p.get('ram_type')=='DDR4'),next(p for p in by['motherboard'] if p.get('ram_type')=='DDR5'),*by['case'],service.index['099aa583-5c2c-4d87-a163-b257d9b7d8cf'],service.index['e92b889c-6c80-41a8-9006-bdc6dce764b3']]
        for anchor in anchors:
            for category in by:
                got=[];response=None
                for offset in range(0,len(by[category])+100,100):
                    response=request('/v1/recommend',dict(selected_ids=[anchor['part_id']],category=category,include_unknown=True,offset=offset,limit=100))
                    got.extend(response['candidates'])
                    if len(got)>=response['candidate_count']:break
                bad=[p['part_id'] for p in got if p['status']=='fail' or any(c['status']=='fail' for c in p['checks'])]
                missing=[];extra=[]
                # Whole pair eligibility is independently known for these pair types.
                canonical=(anchor['category'],category)
                reverse=(category,anchor['category'])
                if canonical in PAIRS or reverse in PAIRS:
                    expected=set()
                    for candidate in by[category]:
                        a,b=(anchor,candidate) if canonical in PAIRS else (candidate,anchor)
                        truth=expected_pair(a,b)
                        if 'fail' not in truth.values():expected.add(candidate['part_id'])
                    actual={p['part_id'] for p in got}
                    missing=sorted(expected-actual);extra=sorted(actual-expected)
                scenarios.append(dict(anchor_id=anchor['part_id'],category=category,total_returned=len(got),failed_leaks=len(bad),unexpected_missing=len(missing),unexpected_extra=len(extra),missing_examples=missing[:5],extra_examples=extra[:5]))
        report['http']=dict(listed_unique=len(listed),evaluated=single_ok,errors=errors,single_selection_status_counts=dict(statuses),
                            scenarios_tested=len(scenarios),failed_candidate_leaks=sum(s['failed_leaks'] for s in scenarios),
                            unexpected_missing=sum(s['unexpected_missing'] for s in scenarios),unexpected_extra=sum(s['unexpected_extra'] for s in scenarios),scenarios=scenarios)
    finally:server.shutdown();server.server_close();thread.join()
    report['catalog_unchanged_during_audit']=initial_memory==hashlib.sha256(json.dumps(service.catalog,sort_keys=True).encode()).hexdigest()
    gpu_fields=['power_connectors__pcie_'+f for f in ('6_pin','8_pin','12_vhpwr','12_v_2x6')]
    report['data_warnings']=dict(all_zero_gpu_connectors=[dict(part_id=p['part_id'],name=p['name']) for p in by['gpu'] if all(p.get(f)==0 for f in gpu_fields)],
                                note='All-zero connector rows are insufficient evidence of absent external power; some may truly be bus-powered. No universal hardware-accuracy percentage is claimed.')
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(dict(output=str(output),catalog_count=len(service.catalog),pairs=pair_count,constraints=total,disagreements=disagreements,http_errors=len(errors),leaks=report['http']['failed_candidate_leaks'],missing=report['http']['unexpected_missing'],extra=report['http']['unexpected_extra'])),flush=True)
    return report


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--output',type=Path,default=REPO/'docs/testing/main_catalog_audit.json');args=parser.parse_args();run(args.output)
