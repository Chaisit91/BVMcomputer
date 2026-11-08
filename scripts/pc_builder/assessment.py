"""Exercise every product using bounded, real catalog reference counterparts.

This measures whether supported core rules can produce a verdict, not whether
those verdicts match physical hardware or whether a whole build is certified.
"""
from engine import evaluate

# Core probes: a product can be useful while some probes remain unknown.
CONTRACTS = [
    ('cpu', 'motherboard', ['cpu_socket']),
    ('cpu', 'ram', ['cpu_ram_generation', 'cpu_memory_capacity']),
    ('motherboard', 'ram', ['ram_generation', 'ram_module_format', 'ram_slot_count', 'board_memory_capacity']),
    ('motherboard', 'case', ['board_case_form']),
    ('cpu_cooler', 'cpu', ['cooler_socket']),
    ('cpu_cooler', 'motherboard', ['cooler_board_socket']),
    ('cpu_cooler', 'case', ['cooler_height']),
    ('gpu', 'case', ['gpu_length', 'gpu_slots']),
    ('psu', 'case', ['psu_case_form', 'psu_length']),
    ('psu', 'motherboard', ['board_main_power', 'cpu_power_connectors']),
    ('ssd', 'motherboard', ['m2_slot_count', 'm2_interface_size']),
    ('ssd', 'case', []),
    ('ssd', 'psu', []),
    ('hdd', 'motherboard', ['sata_ports']),
    ('hdd', 'psu', ['sata_power']),
    ('hdd', 'case', ['drive_bays_3.5']),
]


def assess(catalog):
    by_category={}
    for p in catalog:by_category.setdefault(p['category'],[]).append(p)
    references={c:next((p for p in parts if p.get('review_status')=='manufacturer_fields_reviewed'),parts[0]) for c,parts in by_category.items()}
    rows=[]
    checks_tested = 0
    for p in catalog:
        row=dict(part_id=p['part_id'],name=p['name'],category=p['category'],checks_tested=0,
                 pass_count=0,fail_count=0,issues=[],evaluated_rules=set(),review_status=p.get('review_status','source_catalog'))
        for left,right,contract in CONTRACTS:
            if p['category'] not in (left,right):continue
            other=references.get(right if p['category']==left else left)
            if other is None:continue
            a,b=(p,other) if p['category']==left else (other,p)
            codes=list(contract)
            if left=='cpu_cooler' and right=='case' and a.get('water_cooled') is True:codes=['radiator_fit']
            if left=='ssd':
                is_m2=str(a.get('form_factor','')).startswith('M.2')
                if right=='motherboard' and not is_m2:codes=['sata_ports']
                if right=='case' and not is_m2:codes=['drive_bays_'+str(a.get('form_factor',''))[:3]]
                if right=='psu' and not is_m2:codes=['sata_power']
            if left=='hdd' and right=='case':codes=['drive_bays_'+str(a.get('form_factor',''))[:3]]
            if not codes:continue
            observed={c['code']:c['status'] for c in evaluate([a,b])['checks']}
            for code in codes:
                verdict = observed.get(code, 'missing')
                checks_tested += 1
                row['checks_tested'] += 1
                if verdict in ('pass','fail'):
                    row['evaluated_rules'].add(code)
                    row[verdict+'_count']+=1
                else:row['issues'].append(dict(code=code,counterpart_id=other['part_id'],status=verdict))
        row['evaluated_rules'] = sorted(row['evaluated_rules'])
        row['evaluable']=bool(row['evaluated_rules'])
        row['fully_evaluable']=row['evaluable'] and not row['issues']
        rows.append(row)
    return dict(scope='Per-product core probes against real catalog reference parts; partial results allowed. Not all pairs, accuracy or full-build certification.',
                active_count=len(rows), evaluable_count=sum(r['evaluable'] for r in rows),
                fully_evaluable_count=sum(r['fully_evaluable'] for r in rows),
                partial_count=sum(r['evaluable'] and not r['fully_evaluable'] for r in rows),
                checks_tested=checks_tested, unresolved_core_checks=sum(len(r['issues']) for r in rows),
                limitations=['Installed BIOS and CPU support evidence', 'Whole-system maximum electrical load and GPU cables',
                             'Thermal capacity, RAM/cooler and cable clearance', 'CPU-dependent/shared lanes and exact slot placement',
                             'Prices, stock, overclock stability and real assembly'],
                parts=rows)
