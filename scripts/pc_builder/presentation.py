"""Public product specs and exact, category-specific catalog filters."""
FIELDS = {
    'cpu': [('socket','Socket'),('max_memory_gb','RAM สูงสุด (GB)')],
    'motherboard': [('socket','Socket'),('ram_type','ชนิด RAM'),('form_factor','ขนาดบอร์ด')],
    'ram': [('ram_type','ชนิด RAM'),('kit_capacity_gb','ความจุ (GB)'),('module_count','จำนวนแผง')],
    'gpu': [('interface','การเชื่อมต่อ'),('length_mm','ความยาว (mm)'),('total_slot_width','จำนวน slot')],
    'psu': [('wattage_w','กำลังไฟ (W)'),('form_factor','รูปแบบ'),('length_mm','ความยาว (mm)')],
    'cpu_cooler': [('cpu_sockets','Socket ที่รองรับ'),('height_mm','ความสูง (mm)'),('cooler_type','ชนิด')],
    'case': [('supported_motherboard_form_factors','ขนาดบอร์ดที่รองรับ'),('max_gpu_length_mm','GPU ยาวสูงสุด (mm)'),('max_cpu_cooler_height_mm','Cooler สูงสุด (mm)')],
    'ssd': [('capacity_gb','ความจุ (GB)'),('form_factor','รูปแบบ'),('interface_family','การเชื่อมต่อ')],
    'hdd': [('capacity_gb','ความจุ (GB)'),('form_factor','รูปแบบ'),('interface_family','การเชื่อมต่อ')],
}
SORTS = {'default','name_asc','name_desc','price_asc','price_desc'}


def specs(part):
    return [dict(key=key,label=label,value=part[key]) for key,label in FIELDS[part['category']] if part.get(key) is not None]


def validate(category,key,value,sort):
    if not isinstance(sort,str) or sort not in SORTS: raise ValueError('Invalid sort')
    if (key is None)!=(value is None): raise ValueError('Filter requires key and value')
    if key is not None and (not isinstance(key,str) or key not in dict(FIELDS[category]) or not isinstance(value,str) or not value or len(value)>200):
        raise ValueError('Invalid specification filter')


def matches(part,key,value):
    if key is None:return True
    values=part.get(key)
    return any(str(v).casefold()==value.casefold() for v in (values if isinstance(values,list) else [values]) if v is not None)


def ordered(rows,sort,offers):
    if sort=='default':return rows
    if sort.startswith('name_'):return sorted(rows,key=lambda p:(p['name'].casefold(),p['part_id']),reverse=sort=='name_desc')
    # Unknown prices always stay last, including descending order.
    direction=-1 if sort=='price_desc' else 1
    return sorted(rows,key=lambda p:(p['part_id'] not in offers,direction*offers.get(p['part_id'],{}).get('price_thb',0),p['part_id']))
