"""Entirely synthetic PC/price/benchmark data; never manufacturer evidence."""
import csv
from datetime import datetime, timezone
import json
from pathlib import Path


def catalog():
    def p(category, **fields):
        return dict(part_id=category, name='Fixture ' + category, category=category,
                    power_profile='manufacturer_defaults', **fields)
    return [
        p('cpu', socket='AM5', core_count=6, thread_count=12, tdp_w=65, max_power_w=88,
          max_memory_gb=128, specifications__memory__types=['DDR5'], has_integrated_graphics=True),
        p('motherboard', socket='AM5', ram_type='DDR5', memory_slot_count=4, max_memory_gb=128,
          supported_module_formats=['DIMM'], form_factor='MICRO_ATX', has_display_output=True, max_power_w=50,
          pcie_slots=[dict(lanes=16, quantity=1, gen='4.0')],
          m2_slots=[dict(size='2280', interface='PCIe 4.0 x4', key='M'), dict(size='2280', interface='PCIe / SATA', key='M')],
          storage_devices__sata_3_gb_s=0, storage_devices__sata_6_gb_s=4,
          power_connectors__main_power='24-pin', power_connectors__cpu_power=['8-pin']),
        p('ram', ram_type='DDR5', module_format='DIMM', module_count=2, module_capacity_gb=16,
          kit_capacity_gb=32, height_mm=35, max_power_w=8, ecc='Non-ECC', registered='Unbuffered'),
        p('gpu', interface='PCIe x16', length_mm=280, total_slot_width=2, height_mm=120, thickness_mm=40,
          tdp_w=200, max_power_w=220, power_connectors__pcie_6_pin=0, power_connectors__pcie_8_pin=1,
          power_connectors__pcie_12_vhpwr=0, power_connectors__pcie_12_v_2x6=0),
        p('case', supported_motherboard_form_factors=['MICRO_ATX', 'MINI_ITX'], supported_power_supply_form_factors=['ATX'],
          max_gpu_length_mm=300, expansion_slots=4, max_cpu_cooler_height_mm=160, max_psu_length_mm=160,
          internal_2_5_bays=2, internal_3_5_bays=2, supports_rear_connecting_motherboard=False, max_power_w=0,
          radiator_mounts=[dict(mount_id='front', position='front', supported_sizes_mm=[240], max_stack_thickness_mm=55)],
          clearance_rules=[dict(radiator_mount_id='front', max_gpu_length_mm=250, max_gpu_height_mm=140, max_gpu_thickness_mm=50)]),
        p('psu', wattage_w=650, length_mm=150, form_factor='ATX', rated_12v_power_w=648,
          connectors__atx_24_pin=1, connectors__eps_8_pin=1, connectors__pcie_6_plus_2_pin=2,
          connectors__pcie_12vhpwr=0, connectors__pcie_12v_2x6=0, connectors__sata=4),
        p('cpu_cooler', cpu_sockets=['AM5'], cooler_type='air', water_cooled=False, height_mm=155,
          ram_clearance_mm=40, max_power_w=5),
        p('ssd', capacity_gb=1000, form_factor='M.2-2280', interface_family='PCIE', interface='M.2 PCIe', nvme=True, max_power_w=8),
        p('hdd', capacity_gb=2000, form_factor='3.5"', interface_family='SATA', interface='SATA', max_power_w=10),
    ]


PRICES = dict(cpu=5000, motherboard=3500, ram=2000, gpu=7000, case=1500, psu=2500, cpu_cooler=1000, ssd=2000, hdd=1500)


def write_root(root, rows=None, offers=True, gpu_scores=None):
    rows = catalog() if rows is None else rows
    for category in PRICES:
        path = root / '08_cleaned' / category / 'parts.json'; path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps([r for r in rows if r['category'] == category]), encoding='utf-8')
    manifest = root / '10_ml/join_manifest.json'; manifest.parent.mkdir(exist_ok=True)
    manifest.write_text('[]', encoding='utf-8')
    manual = root / '05_manual_data'; manual.mkdir(exist_ok=True)
    relations = manual / 'relations'; relations.mkdir(exist_ok=True)
    provenance = dict(source_url='https://fixture.example/spec', checked_at='2026-10-28', note='SYNTHETIC FIXTURE ONLY')
    support = dict(motherboard_id='motherboard', cpu_id='cpu', supported=True, minimum_bios_version='1000', compatible_bios_versions=['1001'], **provenance)
    (relations / 'cpu_motherboard_support.json').write_text(json.dumps([support]), encoding='utf-8')
    benchmarks = [dict(benchmark_id=pid, hardware_id='gpu:' + pid, workload_id='fixture-render', category='gpu', score=score,
                       unit='samples_per_minute', higher_is_better=True, measurement_context=dict(test='fixture-render', version='1'),
                       n_measurements=5, part_ids=[pid], **provenance) for pid, score in (gpu_scores or {'gpu': 200}).items()]
    (relations / 'benchmark_results.json').write_text(json.dumps(benchmarks), encoding='utf-8')
    if offers:
        offer_rows = [dict(part_id=p['part_id'], shop_sku=p['part_id'], price_thb=PRICES.get(p['part_id'], 9000), stock_quantity=3,
                           observed_at=datetime.now(timezone.utc).isoformat(), source_url='https://fixture.example/offer') for p in rows]
        write_offers(root, offer_rows)
    return rows


def write_offers(root, rows):
    path = root / '05_manual_data/prices_stock.csv'; path.parent.mkdir(exist_ok=True)
    with path.open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=['part_id', 'shop_sku', 'price_thb', 'stock_quantity', 'observed_at', 'source_url'])
        writer.writeheader(); writer.writerows(rows)
