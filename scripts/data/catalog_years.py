"""Separate the 2020..2026 main catalog from preserved non-main records.

Only an explicit integer metadata__release_year is accepted. No inference from
names, CPU generations, matching families or today's year is performed.
"""
import argparse
from collections import Counter
import copy
import hashlib
import json
from pathlib import Path
import sys

sys.path.insert(0,str(Path(__file__).resolve().parent))
from active_catalog import CATEGORIES, ROOT, RUNTIME_FIELDS, digest, load_active, read

FIRST_YEAR=2020
LAST_YEAR=2026
MAIN='13_main_2020_2026'
ARCHIVE='14_archive_others'


def year_group(value):
    if type(value) is not int:return 'unknown_release_year'
    return 'main_2020_2026' if FIRST_YEAR<=value<=LAST_YEAR else 'outside_2020_2026'


def generate(root=ROOT,check=False):
    usable,_=load_active(root)
    usable_index={p['part_id']:p for p in usable}
    excluded={p['part_id']:p for p in read(root/'12_verified/excluded.json')}
    main=[];archive=[];inputs={}
    for name in ['12_verified/catalog.json','12_verified/summary.json','12_verified/excluded.json']:
        inputs[name]=digest(root/name)
    seen=set()
    for category in sorted(CATEGORIES):
        path=root/'08_cleaned'/category/'parts.json';inputs[str(path.relative_to(root))]=digest(path)
        for raw in read(path):
            pid=raw['part_id']
            if pid in seen:raise ValueError('Duplicate archive part_id')
            seen.add(pid)
            group=year_group(raw.get('metadata__release_year'))
            if pid in usable_index and group=='main_2020_2026':
                item=copy.deepcopy(usable_index[pid]);item['catalog_group']='main_2020_2026';main.append(item)
            else:
                item=copy.deepcopy(usable_index[pid]) if pid in usable_index else {k:copy.deepcopy(v) for k,v in raw.items() if k in RUNTIME_FIELDS and v is not None}
                item['catalog_group']='archive'
                item['archive_reason']=group if group!='main_2020_2026' else 'not_supported_by_engine'
                if pid in excluded:item['compatibility_exclusion']=excluded[pid]
                archive.append(item)
    main.sort(key=lambda p:(p['category'],p['part_id']));archive.sort(key=lambda p:(p['category'],p['part_id']))
    assert not {p['part_id'] for p in main}&{p['part_id'] for p in archive}
    assert len(main)+len(archive)==len(seen)
    if {p['category'] for p in main}!=CATEGORIES:raise ValueError('Main catalog missing a category')
    summary=dict(format_version=1,year_field='metadata__release_year',year_min=FIRST_YEAR,year_max=LAST_YEAR,
                 policy='Explicit source-catalog release year only; unknown years are archived, never guessed. Main catalog also requires supported compatibility data.',
                 source_input_sha256=inputs,source_count=len(seen),main_count=len(main),archived_count=len(archive),
                 main_by_category=dict(sorted(Counter(p['category'] for p in main).items())),
                 main_by_year=dict(sorted(Counter(str(p['metadata__release_year']) for p in main).items())),
                 archived_by_reason=dict(Counter(p['archive_reason'] for p in archive)),
                 archived_by_category=dict(sorted(Counter(p['category'] for p in archive).items())),
                 review_status_counts=dict(Counter(p['review_status'] for p in main)))
    payloads={MAIN+'/catalog.json':main,ARCHIVE+'/catalog.json':archive}
    rendered={name:json.dumps(value,ensure_ascii=False,indent=2,allow_nan=False)+'\n' for name,value in payloads.items()}
    summary['catalog_sha256']=hashlib.sha256(rendered[MAIN+'/catalog.json'].encode()).hexdigest()
    summary['archive_sha256']=hashlib.sha256(rendered[ARCHIVE+'/catalog.json'].encode()).hexdigest()
    rendered[MAIN+'/summary.json']=json.dumps(summary,ensure_ascii=False,indent=2,allow_nan=False)+'\n'
    for name,data in rendered.items():
        path=root/name
        if check:
            if not path.exists() or path.read_text(encoding='utf-8')!=data:raise ValueError('Year catalog stale: '+name)
        else:
            path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data.encode('utf-8'))
    print(json.dumps({k:summary[k] for k in ['main_count','archived_count','main_by_category','archived_by_reason']},indent=2))
    return main,archive,summary


def load_main(root):
    summary=read(root/MAIN/'summary.json')
    if (summary['year_min'],summary['year_max'])!=(FIRST_YEAR,LAST_YEAR):raise ValueError('Main catalog year policy mismatch')
    for name,expected in summary['source_input_sha256'].items():
        if digest(root/name)!=expected:raise ValueError('Main year catalog stale; regenerate catalog_years.py')
    if digest(root/MAIN/'catalog.json')!=summary['catalog_sha256']:raise ValueError('Main year catalog artifact mismatch')
    parts=read(root/MAIN/'catalog.json')
    if any(year_group(p.get('metadata__release_year'))!='main_2020_2026' for p in parts):raise ValueError('Main catalog contains an unknown or out-of-range year')
    return parts,summary


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--check',action='store_true');parser.add_argument('--root',type=Path,default=ROOT)
    args=parser.parse_args();generate(args.root,args.check)
