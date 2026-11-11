"""Conservative catalog constraints; pass means checked rules, not certified hardware.

Inputs are cleaned catalog records. Extra evidence fields must come from verified
manufacturer data, never predictions. No third-party Python dependencies.
"""
import math
import re
from storage import match_m2, non_storage_slot

CATEGORIES = {'cpu', 'gpu', 'motherboard', 'ram', 'case', 'psu', 'cpu_cooler', 'ssd', 'hdd'}
MULTIPLE = {'ram', 'ssd', 'hdd'}
# Reminders that no catalog field can resolve. They are reported with status
# 'advisory' and never decide the overall status, so a build whose resolvable
# rules all pass can reach 'pass' instead of being permanently 'unknown'.
ADVISORY = {'ram_ecc_registered', 'mixed_memory_kits', 'gpu_slot_resources', 'gpu_clearance',
            'cooling_capacity', 'radiator_fit', 'sata_shared_resources', 'm2_key_shared_resources'}


def number(value):
    try:
        return isinstance(value, (float, int)) and not isinstance(value, bool) and math.isfinite(value) and value >= 0
    except OverflowError:
        return False


# Manufacturer package-power limits under default settings.
# AMD AM4/AM5: PPT = 1.35 x TDP by AMD definition; Threadripper: PPT = TDP.
# Intel: highest "Maximum Turbo Power" (PL2, Intel ARK) within socket+TDP group.
INTEL_PL2 = {('LGA1200', 65): 224, ('LGA1700', 35): 106, ('LGA1700', 58): 110, ('LGA1700', 60): 110,
             ('LGA1700', 65): 219, ('LGA1700', 125): 253, ('LGA1700', 150): 253,
             ('LGA1851', 65): 182, ('LGA1851', 125): 250}
# Fixed policy allowance for parts whose maximum load manufacturers do not publish.
ALLOWANCE = dict(platform_w=75, per_ram_kit_w=10, per_drive_w=10, liquid_cooler_w=15)
HEADROOM = 1.25


def cpu_power_limit(cpu):
    """(watts, source) from manufacturer power-limit definitions, else (None, None)."""
    if number(cpu.get('max_power_w')) and cpu.get('power_profile') in (None, 'manufacturer_defaults'):
        return cpu['max_power_w'], 'catalog_max_power'
    tdp, socket = cpu.get('tdp_w'), str(cpu.get('socket') or '').upper()
    if not number(tdp) or not tdp:
        return None, None
    vendor = str(cpu.get('metadata__manufacturer') or cpu.get('name') or '').split()[0].upper()
    if vendor == 'AMD' and socket in ('AM4', 'AM5'):
        return math.ceil(tdp * 1.35), 'amd_ppt_1.35x_tdp'
    if vendor == 'AMD' and socket in ('STR5', 'STRX4', 'SWRX8', 'STR4'):
        return tdp, 'amd_threadripper_ppt_equals_tdp'
    if vendor == 'INTEL' and (socket, tdp) in INTEL_PL2:
        return INTEL_PL2[(socket, tdp)], 'intel_max_turbo_power_group_max'
    return None, None


def power_estimate(cpu, gpu, by):
    """Policy budget: published CPU/GPU limits + fixed allowance, x1.25 headroom."""
    cpu_w, cpu_source = cpu_power_limit(cpu)
    gpu_w = gpu.get('tdp_w') if gpu else 0
    if cpu_w is None or not number(gpu_w) or (gpu and not gpu_w):
        return None
    cooler = next(iter(by['cpu_cooler']), None)
    allowance = (ALLOWANCE['platform_w'] + ALLOWANCE['per_ram_kit_w'] * len(by['ram'])
                 + ALLOWANCE['per_drive_w'] * len(by['ssd'] + by['hdd'])
                 + (ALLOWANCE['liquid_cooler_w'] if cooler and cooler.get('water_cooled') is True else 0))
    total = cpu_w + gpu_w + allowance
    required = math.ceil(total * HEADROOM)
    return dict(cpu_w=cpu_w, cpu_source=cpu_source, gpu_w=gpu_w, allowance_w=allowance, total_w=total,
                headroom_fraction=HEADROOM - 1, required_w=required,
                summary=f'CPU {cpu_w}W ({cpu_source}) + GPU {gpu_w}W + allowance {allowance}W = {total}W; x{HEADROOM} = {required}W')


def overall_status(checks):
    """fail > unknown > pass; advisory reminders never decide the result."""
    decided = [c for c in checks if c['status'] != 'advisory']
    if any(c['status'] == 'fail' for c in decided):
        return 'fail'
    if any(c['status'] == 'unknown' for c in decided):
        return 'unknown'
    return 'pass' if decided else 'unknown'


def evaluate(parts, installed_bios=None, build_options=None):
    """Evaluate the entire selection, independent of the order parts were chosen."""
    checks = []
    options = build_options or {}
    def power_load(p):
        # Runtime operates under manufacturer defaults; a measured/configured cap
        # is not an active hardware limit merely because it is in the dataset.
        return p.get('max_power_w') if p.get('power_profile') in (None, 'manufacturer_defaults') else None
    by = {category: [] for category in CATEGORIES}

    def add(code, status, involved, detail):
        checks.append(dict(code=code, status=status, part_ids=sorted(p['part_id'] for p in involved), detail=detail))

    def advise(code, involved, detail):
        assert code in ADVISORY, code
        add(code, 'advisory', involved, detail)

    def test(code, involved, values, predicate, detail):
        known = all(v is not None and v != '' for v in values)
        add(code, 'unknown' if not known else ('pass' if predicate() else 'fail'), involved, detail)
        # Only JSON-safe equality/membership inputs; never emit regex matches.
        if code in ('cpu_socket', 'ram_generation', 'cpu_ram_generation', 'board_case_form',
                    'cooler_socket', 'cooler_board_socket', 'psu_case_form', 'rear_connectors'):
            checks[-1]['observed_values'] = values

    def limit(code, involved, actual, maximum):
        test(code, involved, [actual if number(actual) else None, maximum if number(maximum) else None],
             lambda: actual <= maximum, f'required={actual}; available={maximum}')
        checks[-1]['comparison'] = dict(required=actual if number(actual) else None,
                                       available=maximum if number(maximum) else None)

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
            (entry.get('bios_verified') is True or (bios is not None and (bios in supported_bios or bios == entry.get('minimum_bios_version'))))
            else 'fail' if isinstance(entry, dict) and entry.get('supported') is False else 'advisory',
            [cpu, board], 'Requires official CPU support and verified installed BIOS; without a QVL row or installed BIOS, '
            'check the support list and update BIOS during assembly (socket and memory type are checked separately)')
        if isinstance(entry,dict):
            checks[-1]['support_requirement']=dict(supported=entry.get('supported'),minimum_bios_version=entry.get('minimum_bios_version'),installed_bios=bios)
    for ram in by['ram']:
        for owner in (cpu,board):
            if owner and owner.get('supported_registration_types'):
                test(owner['category']+'_ram_registration', [owner,ram],
                     [ram.get('registered'),owner['supported_registration_types']],
                     lambda: ram['registered'] in owner['supported_registration_types'],
                     'Registered/unbuffered memory must match explicit platform support; DDR generation alone is insufficient')
        if board:
            test('ram_generation', [ram, board], [ram.get('ram_type'), board.get('ram_type')],
                 lambda: ram['ram_type'] == board['ram_type'], 'DDR generations must match')
            # Catalog desktop boards expose no module-format support evidence.
            formats = board.get('supported_module_formats')
            add('ram_module_format', 'pass' if formats and ram.get('module_format') in formats else
                'fail' if formats and ram.get('module_format') else 'unknown', [ram, board], 'Requires verified DIMM/SODIMM support')
            if ram.get('ecc') not in (None, 'Non-ECC', False) or ram.get('registered') not in (None, 'Unbuffered', False):
                advise('ram_ecc_registered', [ram, board], 'ECC/registered operation requires explicit CPU and board validation')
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
            advise('mixed_memory_kits', ram, 'Different kits require validation even when DDR generation matches')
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
        advise('gpu_slot_resources', [board, gpu], 'Physical slot length, occupied lanes and shared-slot restrictions not catalogued')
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
        advise('gpu_clearance', [gpu, case], 'Height, power-cable bend and radiator-dependent clearance require verification')
        if cooler and cooler.get('water_cooled') is True and options.get('case_id') == case['part_id']:
            for rule in case.get('clearance_rules') or []:
                if rule['radiator_mount_id'] == options.get('radiator_mount_id'):
                    for dimension in ('length', 'height', 'thickness'):
                        key = 'max_gpu_' + dimension + '_mm'
                        if rule.get(key) is not None:
                            limit('gpu_' + dimension + '_with_radiator', [gpu, case, cooler], gpu.get(dimension + '_mm'), rule[key])
    if cooler and cpu:
        sockets = cooler.get('cpu_sockets')
        test('cooler_socket', [cooler, cpu], [sockets or None, cpu.get('socket')],
             lambda: cpu['socket'] in sockets, 'Mounting kit must support CPU socket')
        advise('cooling_capacity', [cooler, cpu], 'Socket support alone does not establish thermal capacity')
    # With a CPU on the same known socket, cooler_socket already decides this.
    if cooler and board and not (cpu and cpu.get('socket') and cpu.get('socket') == board.get('socket')):
        sockets = cooler.get('cpu_sockets')
        test('cooler_board_socket', [cooler, board], [sockets or None, board.get('socket')],
             lambda: board['socket'] in sockets, 'Cooler mounting kit must support selected motherboard socket, even before CPU selection')
    if cooler and case:
        # Only an explicit liquid flag skips the tower-height limit; a missing
        # flag must not silently drop the height check (matches assessment.py).
        if cooler.get('water_cooled') is not True:
            limit('cooler_height', [cooler, case], cooler.get('height_mm'), case.get('max_cpu_cooler_height_mm'))
        else:
            advise('radiator_fit', [cooler, case], 'Radiator location, thickness, fans and GPU clearance need verified layout')
            mount_id = options.get('radiator_mount_id') if options.get('case_id') == case['part_id'] else None
            if mount_id is not None:
                mounts = case.get('radiator_mounts')
                mount = next((m for m in mounts or [] if m['mount_id'] == mount_id), None)
                if mounts is None:
                    add('radiator_mount', 'unknown', [cooler, case], 'No verified radiator mounts')
                elif mount is None:
                    add('radiator_mount', 'fail', [cooler, case], 'Selected radiator mount not supported')
                else:
                    test('radiator_nominal_size', [cooler, case], [cooler.get('radiator_size_mm')],
                         lambda: cooler['radiator_size_mm'] in mount['supported_sizes_mm'], 'Nominal radiator size at selected mount')
                    thicknesses = [cooler.get('radiator_thickness_mm'), cooler.get('fan_thickness_mm')]
                    limit('radiator_stack_thickness', [cooler, case], sum(thicknesses) if all(number(v) for v in thicknesses) else None, mount.get('max_stack_thickness_mm'))
    if cooler and by['ram']:
        height = max(p['height_mm'] for p in by['ram']) if all(number(p.get('height_mm')) for p in by['ram']) else None
        if cooler.get('ram_clearance_unlimited') is True:
            add('cooler_ram_clearance','pass',[cooler]+by['ram'],'Manufacturer explicitly states unlimited RAM clearance for this arrangement')
        elif number(height) and number(cooler.get('ram_clearance_mm')):
            limit('cooler_ram_clearance', [cooler] + by['ram'], height, cooler.get('ram_clearance_mm'))
        else:
            # No published clearance: a fit check at assembly, not a reason to withhold compatibility.
            add('cooler_ram_clearance', 'advisory', [cooler] + by['ram'],
                'No manufacturer RAM clearance on record; check RAM heat-spreader height against the cooler during assembly')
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
        if pins and all(x in ('8pin', '4pin') for x in pins):
            required = board.get('required_cpu_power_connectors')
            # Catalog lists physical sockets; extra EPS sockets can be optional.
            # A manufacturer-verified minimum is needed before rejecting on count.
            # A PSU EPS 4+4 lead also fits a 4-pin socket, so 8+4 boards count
            # each socket as one lead. Zero leads cannot power any desktop board.
            sufficient=board.get('cpu_power_8pin_sufficient') is True
            demand = required if number(required) else 1 if sufficient else len(pins)
            limit('cpu_power_connectors', [psu, board], demand, psu.get('connectors__eps_8_pin'))
            if (checks[-1]['status'] == 'fail' and required is None and (len(pins) > 1 or sufficient)
                    and psu['connectors__eps_8_pin'] >= 1):
                checks[-1]['status'] = 'unknown'
                checks[-1]['detail'] += '; additional EPS sockets may be optional; verify manual'
        else:
            add('cpu_power_connectors', 'unknown', [psu, board], 'EPS 4-pin/optional sockets require verified connector layout')
    if psu and gpu:
        fields = ['power_connectors__pcie_' + s for s in ('6_pin', '8_pin', '12_vhpwr', '12_v_2x6')]
        counts = [gpu.get(f) for f in fields]
        # All-zero source rows also occur on cards with external power. Without
        # explicit absence evidence this cannot certify cables.
        if all(number(v) for v in counts) and sum(counts)>0:
            if sum(counts[:2]):  # 16-pin-only cards need no 6+2 leads; avoid a spurious unknown
                limit('gpu_6_8_pin', [gpu, psu], sum(counts[:2]), psu.get('connectors__pcie_6_plus_2_pin'))
            # GPU-side 16-pin generations are interoperable, but catalog counts
            # do not establish this PSU's cable rating, pinout or supplied cable.
            # See docs/compatibility_standards_TH.md; never invent an adapter.
            for index, code, own, alternate in (
                (2, 'gpu_12vhpwr', 'connectors__pcie_12vhpwr', 'connectors__pcie_12v_2x6'),
                (3, 'gpu_12v_2x6', 'connectors__pcie_12v_2x6', 'connectors__pcie_12vhpwr'),
            ):
                if not counts[index]:
                    continue
                limit(code, [gpu, psu], counts[index], psu.get(own))
                if checks[-1]['status'] == 'fail' and (not number(psu.get(alternate)) or psu[alternate] > 0):
                    checks[-1]['status'] = 'unknown'
                    checks[-1]['detail'] = ('GPU-side 12VHPWR/12V-2x6 interoperate; verify the exact PSU-approved cable, '
                                           'available cable count and power rating. Alternate connector evidence is incomplete.')
        else:
            add('gpu_power_connectors', 'unknown', [gpu, psu], 'Missing or all-zero GPU connector counts; external-power absence not verified')
    if psu and cpu and number(psu.get('wattage_w')):
        # Retail-style wattage filter: hides PSUs below the policy recommendation as
        # soon as CPU (and GPU, if chosen) are known. Skipped when inputs are missing.
        estimate = power_estimate(cpu, gpu, by)
        if estimate:
            add('psu_recommended_wattage', 'pass' if estimate['required_w'] <= psu['wattage_w'] else 'fail',
                [p for p in (cpu, gpu, psu) if p], f"Recommended {estimate['required_w']}W ({estimate['summary']}); PSU {psu['wattage_w']}W")
            checks[-1].update(basis='estimate', estimate=estimate,
                              comparison=dict(required=estimate['required_w'], available=psu['wattage_w']))
    if psu:
        loads = [power_load(p) for p in parts if p['category'] != 'psu']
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
            estimate = power_estimate(cpu, gpu, by) if complete else None
            if estimate and number(psu.get('wattage_w')) and estimate['required_w'] <= psu['wattage_w']:
                # Policy estimate may only clear a build; it never proves a conflict.
                add('psu_power_budget', 'pass', parts, 'Policy estimate: ' + estimate['summary'])
                checks[-1].update(basis='estimate', estimate=estimate)
            else:
                add('psu_power_budget', 'unknown', parts, 'Requires complete selection and verified maximum loads; TDP is not maximum power. Policy headroom=25%, excludes unlisted peripherals'
                    + ('; policy estimate ' + estimate['summary'] + ' exceeds PSU rating' if estimate else ''))
                if estimate:
                    checks[-1].update(basis='estimate', estimate=estimate)
    storage = by['ssd'] + by['hdd']
    if board and options.get('motherboard_id') == board['part_id']:
        assignments = {pid: sid for pid, sid in options.get('slot_assignments', {}).items() if pid in seen}
        layout = {r['slot_id']: r for r in board.get('slot_layout', [])}
        owners = {}
        for pid, sid in assignments.items():
            owners.setdefault(sid, []).append(pid)
            occupant = next(p for p in parts if p['part_id'] == pid)
            slot = layout.get(sid)
            if slot is None:
                add('slot_assignment', 'unknown', [board, occupant], 'Unknown slot ID: ' + sid)
                continue
            expected = 'PCIE' if occupant['category'] == 'gpu' else 'M2' if str(occupant.get('form_factor', '')).startswith('M.2') else 'SATA' if occupant.get('interface_family') == 'SATA' else None
            add('slot_assignment', 'pass' if expected == slot['kind'] else 'fail' if expected else 'unknown', [board, occupant], 'Assigned slot kind: ' + sid)
            if expected == 'M2':
                match = match_m2([occupant], [dict(size='/'.join(slot['supported_sizes']) if slot['supported_sizes'] else slot['size_expression'],
                                                   interface='/'.join(slot['interfaces'] or []),key=slot.get('key'))])
                add('assigned_m2_interface_size', match['status'], [board, occupant], 'Check exact assigned M.2 slot: ' + sid)
        for sid, occupants in owners.items():
            if len(occupants) > 1:
                add('slot_double_booking', 'fail', [board] + [p for p in parts if p['part_id'] in occupants], 'Multiple components assigned to slot ' + sid)
        for rule in board.get('slot_resource_rules', []):
            if all(sid in owners for sid in rule['occupied_slot_ids']) and rule['affected_slot_id'] in owners:
                involved_ids = [pid for sid in rule['occupied_slot_ids'] + [rule['affected_slot_id']] for pid in owners[sid]]
                add('slot_shared_resource', 'fail' if rule['effect'] == 'disabled' else 'unknown', [board] + [p for p in parts if p['part_id'] in involved_ids],
                    'Verified resource rule ' + rule['rule_id'] + ': ' + rule['effect'] + '; remaining lanes=' + str(rule['available_lanes']))
    sata = [p for p in storage if p.get('interface_family') == 'SATA']
    m2 = [p for p in storage if str(p.get('form_factor', '')).startswith('M.2')]
    # M.2 SATA drives use the M.2 slot, not a SATA port or SATA power lead.
    cabled_sata = [p for p in sata if p not in m2]
    if board and cabled_sata:
        ports = [board.get('storage_devices__sata_' + s) for s in ('3_gb_s', '6_gb_s')]
        limit('sata_ports', cabled_sata + [board], len(cabled_sata), sum(ports) if all(number(v) for v in ports) else None)
    if board and sata:
        advise('sata_shared_resources', sata + [board], 'SATA ports may be disabled by occupied M.2/PCIe slots; requires motherboard manual')
    if board and m2:
        slots = board.get('m2_slots')
        limit('m2_slot_count', m2 + [board], len(m2), sum(not non_storage_slot(s) for s in slots) if isinstance(slots, list) else None)
        match = match_m2(m2, slots)
        add('m2_interface_size', match['status'], m2 + [board],
            'Interface/length assignment: ' + str(match['assignment']))
        advise('m2_key_shared_resources', m2 + [board], 'Key, CPU-dependent slots and PCIe/SATA resource sharing require manual validation')
    if psu and cabled_sata:
        limit('sata_power', cabled_sata + [psu], len(cabled_sata), psu.get('connectors__sata'))
    if case:
        drives = {size: [p for p in storage if str(p.get('form_factor', '')).startswith(size)] for size in ('2.5', '3.5')}
        bays = {size: case.get('internal_' + size.replace('.', '_') + '_bays') for size in ('2.5', '3.5')}
        if drives['3.5']:
            limit('drive_bays_3.5', drives['3.5'] + [case], len(drives['3.5']), bays['3.5'])
        if drives['2.5']:
            limit('drive_bays_2.5', drives['2.5'] + [case], len(drives['2.5']), bays['2.5'])
            if checks[-1]['status'] == 'fail':
                # Spare 3.5" trays often, but not always, accept 2.5" drives.
                spare = bays['3.5'] - len(drives['3.5']) if number(bays['3.5']) else None
                if spare is None or len(drives['2.5']) <= bays['2.5'] + max(spare, 0):
                    checks[-1]['status'] = 'unknown'
                    checks[-1]['detail'] += '; spare 3.5" bays may accept 2.5" drives; verify tray support'
    for drive in storage:
        if drive not in sata and drive not in m2:
            add('storage_interface', 'unknown', [drive], 'Unsupported storage interface or form factor')
    if cpu and not gpu:
        display = cpu.get('has_integrated_graphics') is True and board and board.get('has_display_output') is True
        add('display_path', 'pass' if display else 'unknown', [cpu] + ([board] if board else []),
            'Requires CPU integrated graphics and motherboard display output, or select a discrete GPU')
    checks.sort(key=lambda x: (x['code'], x['part_ids']))
    status = overall_status(checks)
    known = [p for p in parts if p['category'] != 'psu' and number(power_load(p))]
    power = dict(known_max_load_w=sum(power_load(p) for p in known),
                 missing_load_part_ids=sorted(p['part_id'] for p in parts if p['category'] != 'psu' and not number(power_load(p))),
                 headroom_fraction=.25, psu_wattage_w=psu.get('wattage_w') if psu else None,
                 assumptions=['Manufacturer/default power limits enforced; excludes overclock/unlimited settings',
                              'Only listed loads counted; include fans and accessories in supplied maximum loads'])
    evidence = sorted([e for p in parts for e in p.get('compatibility_evidence', [])], key=lambda e: (e['part_id'], e['field']))
    return dict(status=status, checks=checks, power=power, evidence=evidence, missing_categories=sorted(c for c in ('cpu', 'motherboard', 'ram', 'case', 'psu', 'cpu_cooler') if not by[c]),
                scope='checked constraints only; not a complete-build certification')


def recommend(catalog, selected, category, scores=None, include_unknown=True, replace_part_id=None, installed_bios=None, build_options=None):
    """Replace a single category, append RAM/storage; filter against WHOLE build.

    scores is an explicit part_id -> score map from ONE comparable workload/cohort.
    Unscored parts remain visible with null score; no fabricated performance proxy.
    """
    if category not in CATEGORIES:
        raise ValueError('Unsupported category')
    evaluate(selected, installed_bios, build_options)
    if replace_part_id is not None and not any(p['part_id'] == replace_part_id and p['category'] == category for p in selected):
        raise ValueError('replace_part_id must be selected and belong to requested category')
    base = [p for p in selected if category in MULTIPLE or p['category'] != category]
    base = [p for p in base if p['part_id'] != replace_part_id]
    ids = {p['part_id'] for p in base}
    rows = []
    for p in catalog:
        if p.get('category') != category or p['part_id'] in ids:
            continue
        result = evaluate(base + [p], installed_bios, build_options)
        if result['status'] == 'fail' or (not include_unknown and result['status'] != 'pass'):
            continue
        score = (scores or {}).get(p['part_id'])
        rows.append(dict(part_id=p['part_id'], name=p.get('name'), category=category,
                         performance_score=score if number(score) else None, **result))
    rows.sort(key=lambda r: (r['performance_score'] is None, -(r['performance_score'] or 0), r['part_id']))
    return rows
