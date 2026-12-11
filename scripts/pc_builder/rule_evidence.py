"""Field-level provenance, never an inference from brand or a product-level badge."""
FIELDS={
 'cpu_ram_registration':{'cpu':['supported_registration_types'],'ram':['registered']},
 'motherboard_ram_registration':{'motherboard':['supported_registration_types'],'ram':['registered']},
 'cpu_socket':{'cpu':['socket'],'motherboard':['socket']},
 'ram_generation':{'ram':['ram_type'],'motherboard':['ram_type']},
 'cpu_ram_generation':{'cpu':['specifications__memory__types'],'ram':['ram_type']},
 'ram_module_format':{'ram':['module_format'],'motherboard':['supported_module_formats']},
 'ram_slot_count':{'ram':['module_count'],'motherboard':['memory_slot_count']},
 'board_memory_capacity':{'ram':['kit_capacity_gb'],'motherboard':['max_memory_gb']},
 'cpu_memory_capacity':{'ram':['kit_capacity_gb'],'cpu':['max_memory_gb']},
 'board_case_form':{'motherboard':['form_factor'],'case':['supported_motherboard_form_factors']},
 'rear_connectors':{'motherboard':['back_connect_connectors'],'case':['supports_rear_connecting_motherboard']},
 'cooler_socket':{'cpu':['socket'],'cpu_cooler':['cpu_sockets']},
 'cooler_board_socket':{'motherboard':['socket'],'cpu_cooler':['cpu_sockets']},
 'cooler_height':{'cpu_cooler':['height_mm'],'case':['max_cpu_cooler_height_mm']},
 'gpu_length':{'gpu':['length_mm'],'case':['max_gpu_length_mm']},
 'gpu_slots':{'gpu':['total_slot_width'],'case':['expansion_slots']},
 'psu_length':{'psu':['length_mm'],'case':['max_psu_length_mm']},
 'psu_case_form':{'psu':['form_factor'],'case':['supported_power_supply_form_factors']},
 'sata_ports':{'ssd':['interface_family','form_factor'],'hdd':['interface_family','form_factor'],'motherboard':['storage_devices__sata_3_gb_s','storage_devices__sata_6_gb_s']},
 'sata_power':{'ssd':['interface_family','form_factor'],'hdd':['interface_family','form_factor'],'psu':['connectors__sata']},
 'm2_slot_count':{'ssd':['form_factor'],'motherboard':['m2_slots']},
 'm2_interface_size':{'ssd':['form_factor','interface_family'],'motherboard':['m2_slots']},
 'board_main_power':{'motherboard':['power_connectors__main_power'],'psu':['connectors__atx_24_pin']},
 'gpu_6_8_pin':{'gpu':['power_connectors__pcie_6_pin','power_connectors__pcie_8_pin'],'psu':['connectors__pcie_6_plus_2_pin']},
 'gpu_12vhpwr':{'gpu':['power_connectors__pcie_12_vhpwr'],'psu':['connectors__pcie_12vhpwr','connectors__pcie_12v_2x6']},
 'gpu_12v_2x6':{'gpu':['power_connectors__pcie_12_v_2x6'],'psu':['connectors__pcie_12v_2x6','connectors__pcie_12vhpwr']},
}
PERFORMANCE={'cooling_capacity','mixed_memory_kits','ram_ecc_registered'}
CONFIGURATION={'radiator_fit','radiator_mount','slot_assignment','gpu_slot_resources','sata_shared_resources','m2_key_shared_resources','cpu_support_bios'}


def describe(check, index):
    fields=FIELDS.get(check['code'],{})
    inputs=[]
    for pid in check['part_ids']:
        part=index[pid]
        for field in fields.get(part['category'],[]):
            value=part.get(field)
            evidence=[e for e in part.get('compatibility_evidence',[]) if e.get('part_id')==pid and e.get('field')==field and e.get('value')==value and value is not None and e.get('source_url') and e.get('checked_at')]
            inputs.append(dict(part_id=pid,field=field,value=value,
                               source_kind='reviewed_field' if evidence else 'missing' if value is None else 'source_catalog',
                               sources=[{k:e.get(k) for k in ('source_url','checked_at','note')} for e in evidence],
                               source_record=part.get('source_record')))
    reviewed=sum(i['source_kind']=='reviewed_field' for i in inputs)
    level='reviewed_inputs' if inputs and reviewed==len(inputs) else 'mixed_inputs' if reviewed else 'catalog_inputs' if inputs else 'unclassified'
    if check.get('basis')=='estimate':level='policy_estimate'
    conflict=None
    if check['status']=='fail':conflict='reviewed_input_conflict' if level=='reviewed_inputs' else 'catalog_conflict_needs_review'
    return dict(check,input_evidence=inputs,evidence_level=level,conflict_class=conflict,
                rule_topic='performance_or_stability' if check['code'] in PERFORMANCE else 'hardware_compatibility',
                confirmation_needed='inspect_during_assembly' if check['status']=='advisory' else 'configuration_and_model_manual' if check['code'] in CONFIGURATION and check['status']=='unknown' else 'missing_specification' if check['status']=='unknown' else None,
                evidence_note='Reviewed inputs cover only listed fields and source conditions; not physical assembly certification. Unmapped rules remain unclassified.')
