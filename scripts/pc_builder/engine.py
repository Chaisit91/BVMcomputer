"""Conservative catalog constraints; pass means checked rules, not certified hardware.

Inputs are cleaned catalog records. Extra evidence fields must come from verified
manufacturer data, never predictions. No third-party Python dependencies.
"""
import math
import re
from storage import match_m2

CATEGORIES = {'cpu', 'gpu', 'motherboard', 'ram', 'case', 'psu', 'cpu_cooler', 'ssd', 'hdd'}
MULTIPLE = {'ram', 'ssd', 'hdd'}


def number(value):
    try:
        return isinstance(value, (float, int)) and not isinstance(value, bool) and math.isfinite(value) and value >= 0
    except OverflowError:
        return False


def evaluate(parts, installed_bios=None):
    """Evaluate the entire selection, independent of the order parts were chosen."""
    checks = []
    by = {category: [] for category in CATEGORIES}

    def add(code, status, involved, detail):
        checks.append(dict(code=code, status=status, part_ids=sorted(p['part_id'] for p in involved), detail=detail))

    def test(code, involved, values, predicate, detail):
        known = all(v is not None and v != '' for v in values)
        add(code, 'unknown' if not known else ('pass' if predicate() else 'fail'), involved, detail)

    def limit(code, involved, actual, maximum):
        test(code, involved, [actual if number(actual) else None, maximum if number(maximum) else None],
             lambda: actual <= maximum, f'required={actual}; available={maximum}')

    seen = set()
    for p in parts:
        if p.get('category') not in CATEGORIES or not p.get('part_id'):
            raise ValueError('Each part needs a supported category and part_id')
        if p['part_id'] in seen:
            raise ValueError('Duplicate part_id; use distinct records, one RAM record represents a kit')
        seen.add(p['part_id'])
        by[p['category']].append(p)
    for cat, rows in by.items():
        if cat not in MULTIPLE and len(rows) > 1:
            raise ValueError(f'Only one {cat} supported')

    def one(cat):
        return next(iter(by[cat]), None)

    cpu, board, gpu, case, psu, cooler = (one(c) for c in ('cpu', 'motherboard', 'gpu', 'case', 'psu', 'cpu_cooler'))
    if cpu and board:
        test('cpu_socket', [cpu, board], [cpu.get('socket'), board.get('socket')],
             lambda: cpu['socket'] == board['socket'], 'CPU and motherboard sockets must match')
        # A complete, verified CPU QVL and installed BIOS are distinct evidence.
        support = board.get('verified_cpu_support')
        entry = support.get(cpu['part_id']) if isinstance(support, dict) else None
        bios = (installed_bios or {}).get(board['part_id'])
        supported_bios = entry.get('compatible_bios_versions', []) if isinstance(entry, dict) else []
        add('cpu_support_bios', 'pass' if isinstance(entry, dict) and entry.get('supported') is True and
            (entry.get('bios_verified') is True or (bios is not None and bios in supported_bios))
            else 'fail' if isinstance(entry, dict) and entry.get('supported') is False else 'unknown',
            [cpu, board], 'Requires official CPU support and verified installed BIOS')
    for ram in by['ram']:
        if board:
            test('ram_generation', [ram, board], [ram.get('ram_type'), board.get('ram_type')],
                 lambda: ram['ram_type'] == board['ram_type'], 'DDR generations must match')
            # Catalog desktop boards expose no module-format support evidence.
            formats = board.get('supported_module_formats')
            add('ram_module_format', 'pass' if formats and ram.get('module_format') in formats else
                'fail' if formats and ram.get('module_format') else 'unknown', [ram, board], 'Requires verified DIMM/SODIMM support')
            if ram.get('ecc') not in (None, 'Non-ECC', False) or ram.get('registered') not in (None, 'Unbuffered', False):
                add('ram_ecc_registered', 'unknown', [ram, board], 'ECC/registered operation requires explicit CPU and board validation')
        if cpu:
            types = cpu.get('specifications__memory__types')
            test('cpu_ram_generation', [cpu, ram], [types or None, ram.get('ram_type')],
                 lambda: ram['ram_type'] in types, 'CPU memory controller must support DDR generation')
    if by['ram']:
        ram = by['ram']
        for owner, field, code in ((board, 'memory_slot_count', 'ram_slot_count'), (board, 'max_memory_gb', 'board_memory_capacity'), (cpu, 'max_memory_gb', 'cpu_memory_capacity')):
            if owner:
                rf = 'module_count' if code == 'ram_slot_count' else 'kit_capacity_gb'
                total = sum(p[rf] for p in ram) if all(number(p.get(rf)) for p in ram) else None
                limit(code, ram + [owner], total, owner.get(field))
        if len(ram) > 1:
            add('mixed_memory_kits', 'unknown', ram, 'Different kits require validation even when DDR generation matches')
    if board and gpu:
        slots = board.get('pcie_slots')
        interface = gpu.get('interface')
        lanes = re.search(r'x(\d+)', interface or '', re.I)
        test('gpu_pcie_slot', [board, gpu], [slots if slots else None, lanes],
             lambda: any(number(s.get('lanes')) and s['lanes'] >= int(lanes.group(1)) and s.get('quantity', 0) > 0 for s in slots),
             'Conservative lane check; slot wiring/physical slot and shared resources require manual confirmation')
        if checks[-1]['status'] == 'fail':
            # A physical x16 slot may be wired x4; lane count alone cannot reject it.
            checks[-1]['status'] = 'unknown'
        add('gpu_slot_resources', 'unknown', [board, gpu], 'Physical slot length, occupied lanes and shared-slot restrictions not catalogued')
    if board and case:
        forms = case.get('supported_motherboard_form_factors')
        test('board_case_form', [board, case], [forms or None, board.get('form_factor')],
             lambda: board['form_factor'] in forms, 'Case must explicitly support board form factor')
        if board.get('back_connect_connectors') is True:
            test('rear_connectors', [board, case], [case.get('supports_rear_connecting_motherboard')],
                 lambda: case['supports_rear_connecting_motherboard'] is True, 'Rear connector cutouts required')
    if gpu and case:
        limit('gpu_length', [gpu, case], gpu.get('length_mm'), case.get('max_gpu_length_mm'))
        limit('gpu_slots', [gpu, case], gpu.get('total_slot_width'), case.get('expansion_slots'))
        add('gpu_clearance', 'unknown', [gpu, case], 'Height, power-cable bend and radiator-dependent clearance require verification')
    if cooler and cpu:
        sockets = cooler.get('cpu_sockets')
        test('cooler_socket', [cooler, cpu], [sockets or None, cpu.get('socket')],
             lambda: cpu['socket'] in sockets, 'Mounting kit must support CPU socket')
        add('cooling_capacity', 'unknown', [cooler, cpu], 'Socket support alone does not establish thermal capacity')
    if cooler and case:
        if cooler.get('water_cooled') is False:
            limit('cooler_height', [cooler, case], cooler.get('height_mm'), case.get('max_cpu_cooler_height_mm'))
        else:
            add('radiator_fit', 'unknown', [cooler, case], 'Radiator location, thickness, fans and GPU clearance need verified layout')
        if by['ram']:
            add('cooler_ram_clearance', 'unknown', [cooler] + by['ram'], 'Requires cooler RAM clearance and fan position')
    if psu and case:
        forms = case.get('supported_power_supply_form_factors')
        test('psu_case_form', [psu, case], [forms or None, psu.get('form_factor')],
             lambda: psu['form_factor'] in forms, 'PSU mounting form factor')
        limit('psu_length', [psu, case], psu.get('length_mm'), case.get('max_psu_length_mm'))
    if psu and board:
        main = board.get('power_connectors__main_power')
        main = re.sub(r'[^a-z0-9]', '', str(main).lower()) if main else None
        if main == '24pin':
            limit('board_main_power', [psu, board], 1, psu.get('connectors__atx_24_pin'))
        else:
            add('board_main_power', 'unknown', [psu, board], 'Missing or nonstandard main power socket; requires manufacturer cable layout')
        eps = board.get('power_connectors__cpu_power')
        pins = [re.sub(r'[^a-z0-9]', '', str(x).lower()) for x in eps] if isinstance(eps, list) else []
        if pins and all(x == '8pin' for x in pins):
            required = board.get('required_cpu_power_connectors')
            # Catalog lists physical sockets; extra EPS sockets can be optional.
            # A manufacturer-verified minimum is needed before rejecting on count.
            demand = required if number(required) else len(pins)
            limit('cpu_power_connectors', [psu, board], demand, psu.get('connectors__eps_8_pin'))
            if checks[-1]['status'] == 'fail' and required is None and len(pins) > 1:
                checks[-1]['status'] = 'unknown'
                checks[-1]['detail'] += '; additional EPS sockets may be optional; verify manual'
        else:
            add('cpu_power_connectors', 'unknown', [psu, board], 'EPS 4-pin/optional sockets require verified connector layout')
    if psu and gpu:
        fields = ['power_connectors__pcie_' + s for s in ('6_pin', '8_pin', '12_vhpwr', '12_v_2x6')]
        counts = [gpu.get(f) for f in fields]
        if all(number(v) for v in counts):
            limit('gpu_6_8_pin', [gpu, psu], sum(counts[:2]), psu.get('connectors__pcie_6_plus_2_pin'))
            # Do not assume interchangeable cables or adapters.
            if counts[2]:
                limit('gpu_12vhpwr', [gpu, psu], counts[2], psu.get('connectors__pcie_12vhpwr'))
            if counts[3]:
                limit('gpu_12v_2x6', [gpu, psu], counts[3], psu.get('connectors__pcie_12v_2x6'))
        else:
            add('gpu_power_connectors', 'unknown', [gpu, psu], 'Missing GPU connector counts')
    if psu:
        loads = [p.get('max_power_w') for p in parts if p['category'] != 'psu']
        complete = all(by[c] for c in ('cpu', 'motherboard', 'ram', 'case', 'cpu_cooler'))
        # GPU optional (integrated graphics); display capability checked below.
        known_load = sum(v for v in loads if number(v))
        if number(psu.get('wattage_w')) and known_load > psu['wattage_w']:
            add('psu_verified_load_exceeds_rating', 'fail', parts, f'Known maximum-load budget alone requires {known_load}W')
        if complete and all(number(v) for v in loads) and number(psu.get('wattage_w')):
            limit('psu_power_budget', parts, math.ceil(sum(loads) * 1.25), psu['wattage_w'])
        else:
            tdp = sum(p.get('tdp_w', 0) for p in parts if number(p.get('tdp_w')))
            if number(psu.get('wattage_w')) and tdp > psu['wattage_w']:
                add('psu_power_lower_bound', 'fail', parts, f'CPU/GPU TDP alone ({tdp}W) exceeds PSU rating')
            add('psu_power_budget', 'unknown', parts, 'Requires complete selection and verified maximum loads; TDP is not maximum power. Policy headroom=25%, excludes unlisted peripherals')
    storage = by['ssd'] + by['hdd']
    sata = [p for p in storage if p.get('interface_family') == 'SATA']
    m2 = [p for p in storage if str(p.get('form_factor', '')).startswith('M.2')]
    if board and sata:
        ports = [board.get('storage_devices__sata_' + s) for s in ('3_gb_s', '6_gb_s')]
        limit('sata_ports', sata + [board], len([p for p in sata if p not in m2]), sum(ports) if all(number(v) for v in ports) else None)
        add('sata_shared_resources', 'unknown', sata + [board], 'SATA ports may be disabled by occupied M.2/PCIe slots; requires motherboard manual')
    if board and m2:
        slots = board.get('m2_slots')
        limit('m2_slot_count', m2 + [board], len(m2), len(slots) if isinstance(slots, list) else None)
        match = match_m2(m2, slots)
        add('m2_interface_size', match['status'], m2 + [board],
            'Interface/length assignment: ' + str(match['assignment']))
        add('m2_key_shared_resources', 'unknown', m2 + [board], 'Key, CPU-dependent slots and PCIe/SATA resource sharing require manual validation')
    if psu and sata:
        limit('sata_power', sata + [psu], len([p for p in sata if p not in m2]), psu.get('connectors__sata'))
    if case:
        for size in ('2.5', '3.5'):
            drives = [p for p in storage if str(p.get('form_factor', '')).startswith(size)]
            if drives:
                limit('drive_bays_' + size, drives + [case], len(drives), case.get('internal_' + size.replace('.', '_') + '_bays'))
    for drive in storage:
        if drive not in sata and drive not in m2:
            add('storage_interface', 'unknown', [drive], 'Unsupported storage interface or form factor')
    if cpu and not gpu:
        display = cpu.get('has_integrated_graphics') is True and board and board.get('has_display_output') is True
        add('display_path', 'pass' if display else 'unknown', [cpu] + ([board] if board else []),
            'Requires CPU integrated graphics and motherboard display output, or select a discrete GPU')
    checks.sort(key=lambda x: (x['code'], x['part_ids']))
    status = 'fail' if any(c['status'] == 'fail' for c in checks) else 'unknown' if any(c['status'] == 'unknown' for c in checks) else 'pass' if checks else 'unknown'
    known = [p for p in parts if p['category'] != 'psu' and number(p.get('max_power_w'))]
    power = dict(known_max_load_w=sum(p['max_power_w'] for p in known),
                 missing_load_part_ids=sorted(p['part_id'] for p in parts if p['category'] != 'psu' and not number(p.get('max_power_w'))),
                 headroom_fraction=.25, psu_wattage_w=psu.get('wattage_w') if psu else None,
                 assumptions=['Manufacturer/default power limits enforced; excludes overclock/unlimited settings',
                              'Only listed loads counted; include fans and accessories in supplied maximum loads'])
    evidence = sorted([e for p in parts for e in p.get('compatibility_evidence', [])], key=lambda e: (e['part_id'], e['field']))
    return dict(status=status, checks=checks, power=power, evidence=evidence, missing_categories=sorted(c for c in ('cpu', 'motherboard', 'ram', 'case', 'psu', 'cpu_cooler') if not by[c]),
                scope='checked constraints only; not a complete-build certification')


def recommend(catalog, selected, category, scores=None, include_unknown=True, replace_part_id=None, installed_bios=None):
    """Replace a single category, append RAM/storage; filter against WHOLE build.

    scores is an explicit part_id -> score map from ONE comparable workload/cohort.
    Unscored parts remain visible with null score; no fabricated performance proxy.
    """
    if category not in CATEGORIES:
        raise ValueError('Unsupported category')
    evaluate(selected, installed_bios)
    if replace_part_id is not None and not any(p['part_id'] == replace_part_id and p['category'] == category for p in selected):
        raise ValueError('replace_part_id must be selected and belong to requested category')
    base = [p for p in selected if category in MULTIPLE or p['category'] != category]
    base = [p for p in base if p['part_id'] != replace_part_id]
    ids = {p['part_id'] for p in base}
    rows = []
    for p in catalog:
        if p.get('category') != category or p['part_id'] in ids:
            continue
        result = evaluate(base + [p], installed_bios)
        if result['status'] == 'fail' or (not include_unknown and result['status'] != 'pass'):
            continue
        score = (scores or {}).get(p['part_id'])
        rows.append(dict(part_id=p['part_id'], name=p.get('name'), category=category,
                         performance_score=score if number(score) else None, **result))
    rows.sort(key=lambda r: (r['performance_score'] is None, -(r['performance_score'] or 0), r['part_id']))
    return rows
