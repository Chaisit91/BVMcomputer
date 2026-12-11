# ชุดข้อมูลและคอลัมน์ปัจจุบัน

รายงานนี้อ่านจากไฟล์จริง ไม่แก้ชุดข้อมูล สร้างวันที่ 2026-10-28

cleaned catalog รวม **20,961 รายการ** ใน **10 หมวด**
ตัวคัดกรอง/API รองรับ 9 หมวด รวม 20,939 รายการ; SSHD อีก 22 รายการยังไม่รวมใน API

JSON และ CSV ของแต่ละหมวดมีคอลัมน์ตรงกัน คอลัมน์ที่มี __ มาจากโครงสร้างซ้อน เช่น connectors__sata
ผ่าน clean ไม่ได้แปลว่าทุก field มีค่า; จำนวน non-null ด้านล่างนับ []/{} เป็นค่าที่ไม่ใช่ null ด้วย
จำนวน non-null ไม่ใช่จำนวนสเปกที่ผู้ผลิตยืนยัน และคอลัมน์ที่เป็น null ทั้งหมวดยังอยู่ใน schema

| หมวด | รายการ | คอลัมน์ | ไฟล์ข้อมูล |
|---|---:|---:|---|
| case | 47 | 68 | [JSON](../data/pc-builder-starter/08_cleaned/case/parts.json) / [CSV](../data/pc-builder-starter/08_cleaned/case/parts.csv) / [schema](../data/pc-builder-starter/08_cleaned/case/schema.json) |
| cpu | 172 | 69 | [JSON](../data/pc-builder-starter/08_cleaned/cpu/parts.json) / [CSV](../data/pc-builder-starter/08_cleaned/cpu/parts.csv) / [schema](../data/pc-builder-starter/08_cleaned/cpu/schema.json) |
| cpu_cooler | 2,243 | 56 | [JSON](../data/pc-builder-starter/08_cleaned/cpu_cooler/parts.json) / [CSV](../data/pc-builder-starter/08_cleaned/cpu_cooler/parts.csv) / [schema](../data/pc-builder-starter/08_cleaned/cpu_cooler/schema.json) |
| gpu | 3,361 | 82 | [JSON](../data/pc-builder-starter/08_cleaned/gpu/parts.json) / [CSV](../data/pc-builder-starter/08_cleaned/gpu/parts.csv) / [schema](../data/pc-builder-starter/08_cleaned/gpu/schema.json) |
| hdd | 966 | 46 | [JSON](../data/pc-builder-starter/08_cleaned/hdd/parts.json) / [CSV](../data/pc-builder-starter/08_cleaned/hdd/parts.csv) / [schema](../data/pc-builder-starter/08_cleaned/hdd/schema.json) |
| motherboard | 3,688 | 87 | [JSON](../data/pc-builder-starter/08_cleaned/motherboard/parts.json) / [CSV](../data/pc-builder-starter/08_cleaned/motherboard/parts.csv) / [schema](../data/pc-builder-starter/08_cleaned/motherboard/schema.json) |
| psu | 3,159 | 56 | [JSON](../data/pc-builder-starter/08_cleaned/psu/parts.json) / [CSV](../data/pc-builder-starter/08_cleaned/psu/parts.csv) / [schema](../data/pc-builder-starter/08_cleaned/psu/schema.json) |
| ram | 4,803 | 58 | [JSON](../data/pc-builder-starter/08_cleaned/ram/parts.json) / [CSV](../data/pc-builder-starter/08_cleaned/ram/parts.csv) / [schema](../data/pc-builder-starter/08_cleaned/ram/schema.json) |
| ssd | 2,500 | 46 | [JSON](../data/pc-builder-starter/08_cleaned/ssd/parts.json) / [CSV](../data/pc-builder-starter/08_cleaned/ssd/parts.csv) / [schema](../data/pc-builder-starter/08_cleaned/ssd/schema.json) |
| sshd | 22 | 46 | [JSON](../data/pc-builder-starter/08_cleaned/sshd/parts.json) / [CSV](../data/pc-builder-starter/08_cleaned/sshd/parts.csv) / [schema](../data/pc-builder-starter/08_cleaned/sshd/schema.json) |

## คอลัมน์ร่วมทุกหมวด

`category`, `compatibility_evidence`, `enrichment_evidence`, `general_product_information__adorama_sku`, `general_product_information__amazon_sku`, `general_product_information__bestbuy_sku`, `general_product_information__hyte_sku`, `general_product_information__ibuypower_sku`, `general_product_information__lttstore_sku`, `general_product_information__manufacturer_url`, `general_product_information__newegg_sku`, `general_product_information__walmart_sku`, `identifiers__identifiers`, `identifiers__retailer_listings`, `identifiers__version`, `inherited_fields`, `manufacturer`, `manufacturer_url`, `manufacturer_verified_fields`, `metadata__last_manually_spec_verified_at`, `metadata__manufacturer`, `metadata__name`, `metadata__part_numbers`, `metadata__release_year`, `metadata__series`, `metadata__variant`, `name`, `part_id`, `pipeline_version`, `quality_issue_codes`, `quality_status`, `source_category`, `source_commit`, `source_record`

ราคา/stock อยู่ใน [feed แยก](../data/pc-builder-starter/05_manual_data/prices_stock.csv) ซึ่งปัจจุบันมีเฉพาะ header
หลักฐานเพิ่มเติมอยู่ใน [compatibility evidence](../data/pc-builder-starter/05_manual_data/compatibility_evidence.json)
ตั้งแต่ v1.6 คอลัมน์ใหม่อยู่ใน cleaned catalog/schema แล้ว หากไม่มีหลักฐานจะเป็น null; compatibility_evidence เป็น [] เมื่อไม่มีหลักฐาน
สร้างรายงานนี้ใหม่ด้วย python scripts/data/describe_dataset.py

## case: 47 รายการ / 68 คอลัมน์

ตัวอย่างรายการจริง โดยแสดงเฉพาะคอลัมน์หลัก:

```json
{
  "part_id": "0000caee-142c-48f6-99be-9c6f4dd18845",
  "name": "Fractal Design Meshify C ATX Mid Tower Black",
  "supported_motherboard_form_factors": [
    "ATX",
    "MICRO_ATX",
    "MINI_ITX"
  ],
  "max_gpu_length_mm": 315,
  "max_cpu_cooler_height_mm": 170,
  "max_psu_length_mm": 175
}
```

คอลัมน์ทั้งหมด:

| คอลัมน์ | ชนิดที่ schema รองรับ | non-null / รายการทั้งหมด | คำอธิบาย |
|---|---|---:|---|
| `category` | null, string | 47 / 47 | Derived/provenance column; see README_TH.md |
| `clearance_rules` | array, null | 0 / 47 | Conditional upper limits activated by selected radiator_mount_id; does not certify cable clearance. |
| `color` | array, null | 47 / 47 | The color(s) of this product. Each color of the product should be included in the array. Do not use RGB here to describe lighting; use the Lighting field for RGB, ARGB, display, or fixed-color lighting. Includes exterior and interior colors |
| `compatibility_evidence` | array | 47 / 47 | Exact-ID field evidence with source URL/date and conditions. |
| `dimensions` | null, string | 35 / 47 | The dimensions of the case in mm (e.g., '466 x 290 x 495') |
| `dimensions_mm__depth` | integer, null, number | 17 / 47 | Part length (depth) in mm |
| `dimensions_mm__height` | integer, null, number | 17 / 47 | Part height in mm |
| `dimensions_mm__width` | integer, null | 17 / 47 | Part width in mm |
| `enrichment_evidence` | array, null | 47 / 47 | Derived/provenance column; see README_TH.md |
| `expansion_slots` | integer, null | 42 / 47 | The number of expansion slots |
| `external_3_5_bays` | null | 0 / 47 | The number of external 3.5" drive bays |
| `external_5_25_bays` | null | 0 / 47 | The number of external 5.25" drive bays |
| `form_factor` | null, string | 47 / 47 | The form factor of the case (e.g., ATX Mid Tower, Full Tower, Mini-ITX) |
| `front_panel_usb` | null, string | 35 / 47 | Legacy front panel USB descriptor (deprecated). Deprecated field. Populate front_usb_ports instead. |
| `front_usb_ports` | array, null | 47 / 47 | Array of front panel USB port types |
| `general_product_information__adorama_sku` | null | 0 / 47 | Adorama product SKU |
| `general_product_information__amazon_sku` | null | 0 / 47 | Amazon product SKU |
| `general_product_information__bestbuy_sku` | null | 0 / 47 | Best Buy product SKU |
| `general_product_information__hyte_sku` | null | 0 / 47 | HYTE product SKU |
| `general_product_information__ibuypower_sku` | null | 0 / 47 | iBuyPower product SKU |
| `general_product_information__lttstore_sku` | null | 0 / 47 | LTTStore product SKU |
| `general_product_information__manufacturer_url` | null, string | 12 / 47 | Official manufacturer product URL |
| `general_product_information__newegg_sku` | null | 0 / 47 | Newegg product SKU |
| `general_product_information__walmart_sku` | null | 0 / 47 | Walmart product SKU |
| `has_transparent_side_panel` | boolean, null | 42 / 47 | Whether the case has a transparent side panel |
| `identifiers__identifiers` | array, null | 47 / 47 | Canonical product identifiers |
| `identifiers__retailer_listings` | array, null | 47 / 47 | Canonical retailer product listings used for pricing |
| `identifiers__version` | integer, null | 47 / 47 | Monotonically increasing identity snapshot version |
| `inherited_fields` | array, null | 47 / 47 | Derived/provenance column; see README_TH.md |
| `internal_2_5_bays` | integer, null | 42 / 47 | The number of internal 2.5" drive bays |
| `internal_3_5_bays` | integer, null | 42 / 47 | The number of internal 3.5" drive bays |
| `lighting` | array, null | 47 / 47 | Lighting capabilities for this product. Use RGB for non-addressable RGB, ARGB for addressable RGB, Multicolor for non-RGB multi-color lighting, Fixed for a single fixed lighting color, None when the product has no lighting, Display for configurable displays, and Fixed Color Display for displays limited to fixed colors such as black and white. |
| `manufacturer` | null, string | 47 / 47 | Derived/provenance column; see README_TH.md |
| `manufacturer_url` | null, string | 12 / 47 | Derived/provenance column; see README_TH.md |
| `manufacturer_verified_fields` | array, null | 47 / 47 | Derived/provenance column; see README_TH.md |
| `max_cpu_cooler_height_mm` | integer, null | 47 / 47 | The maximum supported CPU cooler height in mm |
| `max_gpu_length_mm` | integer, null | 47 / 47 | The maximum supported video card length in mm |
| `max_power_w` | number, null | 0 / 47 | Verified power envelope in W under power_profile/power_basis, not TDP or unrestricted electrical peak. |
| `max_psu_length_mm` | integer, null | 21 / 47 | The maximum supported power supply length in mm |
| `metadata__last_manually_spec_verified_at` | null, string | 10 / 47 | ISO 8601 timestamp of when the part specs were last manually verified by a human |
| `metadata__manufacturer` | null, string | 47 / 47 | Case manufacturer |
| `metadata__manufacturer_color` | null, string | 17 / 47 | Manufacturer's official color name for this product variant. The manufacturer's official marketed colorway name, verbatim — most case manufacturers brand their colorways. If the manufacturer doesn't give a fancy name, fall back to a simple human-readable color ('Black', 'White', 'White / Silver'). Branded / collab colorways belong here when the rest of the hardware is unchanged. Examples: HYTE Y70 in Snow White → 'Snow White'. Fractal Design North in Charcoal Black → 'Charcoal Black'. HYTE Y70 Persona 3 Reload Edition → 'Persona 3 Reload Edition'. Do NOT put hardware sub-model differentiators like 'Momentum Edition', 'RC', or 'Flow' in manufacturer_color — those are either the variant or part of the series. |
| `metadata__name` | null, string | 47 / 47 | Full product name |
| `metadata__part_numbers` | array, null | 47 / 47 | Array of manufacturer's part numbers/SKUs |
| `metadata__release_year` | integer, null | 9 / 47 | Year of release |
| `metadata__series` | null, string | 43 / 47 | Product series name The manufacturer's product line / model name that groups related cases. Manufacturer and 'form_factor' are stored separately and used as the default grouping, so do NOT repeat them in the series. The same family CAN span multiple form factors ('North' is its own series; 'North XL' is a separate series, not a variant). Examples: 'Fractal Design North ATX Mid Tower' → series='North'. 'HYTE Y70 ATX Mid Tower Snow White' → series='Y70'. 'NZXT H3 Flow Micro ATX Mid Tower' → series='H3 Flow'. |
| `metadata__variant` | null, string | 13 / 47 | Specific variant in the series Most cases should have an empty variant — color/finish belongs in 'manufacturer_color', not here. Only set a variant when a sub-model needs to be distinguished from the base model within the same (manufacturer, series, form_factor) group: limited / collab editions that change more than paint, refreshed revisions, or named sub-models. Examples: 'Fractal Design North ATX Mid Tower Black' → variant='' (color is the only difference). 'Fractal Design North Momentum Edition' → variant='Momentum Edition'. 'Fractal Design North XL RC' → variant='RC'. The variant must be unique within a (manufacturer, series, form_factor, manufacturer_color) group — if every case collapses to the same value, leave it empty. |
| `name` | null, string | 47 / 47 | Derived/provenance column; see README_TH.md |
| `part_id` | null, string | 47 / 47 | Derived/provenance column; see README_TH.md |
| `pipeline_version` | null, string | 47 / 47 | Derived/provenance column; see README_TH.md |
| `power_basis` | string, null | 0 / 47 | Definition/test conditions of the power envelope; preserve manufacturer terminology. |
| `power_profile` | string, null | 0 / 47 | Operating profile for max_power_w. |
| `power_supply` | null, string | 36 / 47 | If included with the case, could detail the PSU model. |
| `power_supply_included` | boolean, null | 9 / 47 | Whether the case includes a power supply. |
| `power_supply_shroud` | boolean, null | 10 / 47 | Whether the case has a power supply shroud |
| `quality_issue_codes` | array, null | 47 / 47 | Derived/provenance column; see README_TH.md |
| `quality_status` | null, string | 47 / 47 | Derived/provenance column; see README_TH.md |
| `radiator_mounts` | array, null | 0 / 47 | Verified radiator positions, nominal sizes and maximum fan+radiator stack. |
| `riser_expansion_slots` | integer, null | 4 / 47 | The number of riser expansion slots |
| `side_panel` | null, string | 47 / 47 | The type of side panel (e.g., Tempered Glass, Acrylic, Solid) |
| `source_category` | null, string | 47 / 47 | Derived/provenance column; see README_TH.md |
| `source_commit` | null, string | 47 / 47 | Derived/provenance column; see README_TH.md |
| `source_record` | null, string | 47 / 47 | Derived/provenance column; see README_TH.md |
| `source_weight_lb` | null, number | 12 / 47 | Product weight in pounds for one complete, usable case of this exact variant. Exclude retail packaging and shipping materials. |
| `supported_motherboard_form_factors` | array, null | 47 / 47 | Array of motherboard form factors this case can accommodate (e.g., ['ATX', 'Micro ATX', 'Mini-ITX']) |
| `supported_power_supply_form_factors` | array, null | 47 / 47 | The PSU form factors that the case can support. |
| `supports_rear_connecting_motherboard` | boolean, null | 9 / 47 | Whether the case supports rear connecting motherboard (BTF, Project Zero, etc) |
| `volume_l` | null, number | 40 / 47 | The internal volume of the case in liters |

## cpu: 172 รายการ / 69 คอลัมน์

ตัวอย่างรายการจริง โดยแสดงเฉพาะคอลัมน์หลัก:

```json
{
  "part_id": "01c38047-7ff9-4c99-9e81-402b8aa3bb58",
  "name": "Intel Core i9 13900T OEM/Tray",
  "socket": "LGA1700",
  "core_count": 24,
  "thread_count": 32,
  "tdp_w": 35,
  "max_memory_gb": 192
}
```

คอลัมน์ทั้งหมด:

| คอลัมน์ | ชนิดที่ schema รองรับ | non-null / รายการทั้งหมด | คำอธิบาย |
|---|---|---:|---|
| `cache__l1` | null, string | 164 / 172 | Breakdown of L1 cache configuration |
| `cache__l2` | integer, null, number | 172 / 172 | The total amount of L2 cache in MB |
| `cache__l3` | integer, null | 172 / 172 | The total amount of L3 cache in MB |
| `category` | null, string | 172 / 172 | Derived/provenance column; see README_TH.md |
| `compatibility_evidence` | array | 172 / 172 | Exact-ID field evidence with source URL/date and conditions. |
| `core_count` | integer, null | 172 / 172 | The number of independent processing units (physical cores) within the CPU |
| `core_family` | null, string | 171 / 172 | The specific core family (e.g., Raptor Cove, Granite Ridge) |
| `cores__efficiency` | integer, null | 164 / 172 | The number of efficiency cores (hybrid CPUs only) |
| `cores__performance` | integer, null | 171 / 172 | The number of performance cores (hybrid CPUs only) |
| `demo_scope` | null, string | 172 / 172 | Derived/provenance column; see README_TH.md |
| `efficiency_base_clock_ghz` | integer, null, number | 164 / 172 | The base clock speed of the efficiency cores in GHz (if applicable) |
| `efficiency_boost_clock_ghz` | integer, null, number | 164 / 172 | The maximum boost clock speed of the efficiency cores in GHz (if applicable) |
| `enrichment_evidence` | array, null | 172 / 172 | Derived/provenance column; see README_TH.md |
| `general_product_information__adorama_sku` | null | 0 / 172 | Adorama product SKU |
| `general_product_information__amazon_sku` | null | 0 / 172 | Amazon product SKU |
| `general_product_information__bestbuy_sku` | null | 0 / 172 | Best Buy product SKU |
| `general_product_information__hyte_sku` | null | 0 / 172 | HYTE product SKU |
| `general_product_information__ibuypower_sku` | null | 0 / 172 | iBuyPower product SKU |
| `general_product_information__lttstore_sku` | null | 0 / 172 | LTTStore product SKU |
| `general_product_information__manufacturer_url` | null, string | 159 / 172 | Official manufacturer product URL |
| `general_product_information__newegg_sku` | null | 0 / 172 | Newegg product SKU |
| `general_product_information__walmart_sku` | null | 0 / 172 | Walmart product SKU |
| `has_integrated_graphics` | boolean, null | 1 / 172 | Verified presence of integrated graphics. |
| `identifiers__identifiers` | array, null | 170 / 172 | Canonical product identifiers |
| `identifiers__retailer_listings` | array, null | 170 / 172 | Canonical retailer product listings used for pricing |
| `identifiers__version` | integer, null | 170 / 172 | Monotonically increasing identity snapshot version |
| `inherited_fields` | array, null | 172 / 172 | Derived/provenance column; see README_TH.md |
| `manufacturer` | null, string | 171 / 172 | Derived/provenance column; see README_TH.md |
| `manufacturer_url` | null, string | 159 / 172 | Derived/provenance column; see README_TH.md |
| `manufacturer_verified_fields` | array, null | 172 / 172 | Derived/provenance column; see README_TH.md |
| `max_memory_gb` | integer, null | 172 / 172 | Max supported memory in GB |
| `max_power_w` | number, null | 1 / 172 | Verified power envelope in W under power_profile/power_basis, not TDP or unrestricted electrical peak. |
| `metadata__last_manually_spec_verified_at` | null, string | 6 / 172 | ISO 8601 timestamp of when the part specs were last manually verified by a human |
| `metadata__manufacturer` | null, string | 171 / 172 | CPU manufacturer |
| `metadata__name` | null, string | 172 / 172 | Full product name Prefer manufacturer + product family + processor number/suffix. Exclude generic category words like 'processor' or 'CPU' unless they are part of the marketed family name. Exclude cache, frequency, and other trailing spec text. Example: Intel Core Ultra 5 250K Plus, AMD Ryzen 7 9800X3D |
| `metadata__part_numbers` | array, null | 172 / 172 | Array of manufacturer's part numbers/SKUs |
| `metadata__release_year` | integer, null | 165 / 172 | Year of release |
| `metadata__series` | null, string | 170 / 172 | Product series name Use the exact reference name first; if there is no reliable reference name, use the exact source product name. Return the normalized family bucket that groups nearby SKUs together — not the full SKU and not the bare tier alone. Include the family number when the naming scheme uses one. Do NOT include the manufacturer name (Intel/AMD) in Series — that belongs in 'manufacturer'. Full SKU identifiers belong in 'variant'. Reject broad marketing labels like 'Intel Core Ultra Processors (Series 2)' unless they exactly match the canonical family bucket. Examples: 'Intel Core Ultra 5 250K Plus' → series='Core Ultra 5 200'. 'Intel Core i7-14700K' → series='Core i7 14000'. 'AMD Ryzen 7 9800X3D' → series='Ryzen 7 9000'. Wrong outputs for the same examples would be: 'Intel Core Ultra 5 200', 'Core Ultra 5', '250K Plus', or 'Series 2'. |
| `metadata__variant` | null, string | 163 / 172 | Specific variant in the series Use the exact model number and suffix that identify the specific SKU inside the series family bucket. Examples: 'Intel Core Ultra 5 250K Plus' → variant='250K Plus' (with series='Core Ultra 5 200'). 'Intel Core i9-14900KS' → variant='14900KS'. 'AMD Ryzen 7 9800X3D' → variant='9800X3D' (with series='Ryzen 7 9000'). |
| `microarchitecture` | null, string | 172 / 172 | The underlying design and organization of the processor's core logic (e.g., Raptor Lake Refresh, Zen 4) |
| `name` | null, string | 172 / 172 | Derived/provenance column; see README_TH.md |
| `part_id` | null, string | 172 / 172 | Derived/provenance column; see README_TH.md |
| `performance_base_clock_ghz` | integer, null, number | 172 / 172 | The base clock speed of the performance cores in GHz |
| `performance_boost_clock_ghz` | integer, null, number | 172 / 172 | The maximum boost clock speed of the performance cores in GHz |
| `pipeline_version` | null, string | 172 / 172 | Derived/provenance column; see README_TH.md |
| `power_basis` | string, null | 1 / 172 | Definition/test conditions of the power envelope; preserve manufacturer terminology. |
| `power_limit_source_w` | integer, null | 161 / 172 | The Package Power Tracking limit of the CPU in Watts (maximum sustained power consumption) |
| `power_profile` | string, null | 1 / 172 | Operating profile for max_power_w. |
| `quality_issue_codes` | array, null | 172 / 172 | Derived/provenance column; see README_TH.md |
| `quality_status` | null, string | 172 / 172 | Derived/provenance column; see README_TH.md |
| `series` | null, string | 172 / 172 | The normalized CPU family bucket the product belongs to (e.g., Ryzen 7 9000, Core i7 14000, Core Ultra 5 200) |
| `socket` | null, string | 172 / 172 | The physical connector on the motherboard that the CPU plugs into (e.g., LGA 1851, AM5, LGA 1700) |
| `source_category` | null, string | 172 / 172 | Derived/provenance column; see README_TH.md |
| `source_commit` | null, string | 172 / 172 | Derived/provenance column; see README_TH.md |
| `source_record` | null, string | 172 / 172 | Derived/provenance column; see README_TH.md |
| `source_weight_g` | null | 0 / 172 | Product weight in grams for one complete, usable unit of this exact variant. Exclude retail packaging, shipping materials, multipack totals, and load capacity. Leave unset when the product is digital, the weight is unknown, or the source does not clearly identify product weight. |
| `specifications__ecc_support` | boolean, null | 172 / 172 | Whether the CPU supports Error-Correcting Code memory |
| `specifications__includes_cooler` | boolean, null | 172 / 172 | Whether a cooling solution is bundled with the processor in the box |
| `specifications__integrated_graphics__base_clock` | integer, null | 163 / 172 | Base clock of integrated graphics |
| `specifications__integrated_graphics__boost_clock` | integer, null, number | 165 / 172 | Boost clock of integrated graphics |
| `specifications__integrated_graphics__model` | null, string | 172 / 172 | The built-in graphics processor included on the CPU die (e.g., Intel UHD 770, AMD Radeon Graphics) |
| `specifications__integrated_graphics__shader_count` | integer, null | 165 / 172 | Number of shaders in the integrated graphics |
| `specifications__lithography` | null, string | 172 / 172 | The manufacturing process technology used. Can be multiple process technologies if chiplet design |
| `specifications__memory__channels` | integer, null | 165 / 172 | Max supported memory channels |
| `specifications__memory__types` | array, null | 172 / 172 | The type of RAM supported by the CPU's memory controller (e.g., DDR4, DDR5) |
| `specifications__packaging` | null, string | 172 / 172 | The type of packaging the CPU comes in (e.g., Boxed, OEM/Tray) |
| `specifications__simultaneous_multithreading` | boolean, null | 172 / 172 | Whether the CPU supports simultaneous multithreading (SMT), also known as hyperthreading |
| `tdp_w` | integer, null | 172 / 172 | Thermal Design Power: the maximum heat the CPU generates that the cooling system must dissipate, in Watts |
| `thread_count` | integer, null | 172 / 172 | The number of logical threads the CPU can handle |

## cpu_cooler: 2,243 รายการ / 56 คอลัมน์

ตัวอย่างรายการจริง โดยแสดงเฉพาะคอลัมน์หลัก:

```json
{
  "part_id": "0009985c-4992-46ca-92ff-7f4d5a8f96f9",
  "name": "Gelid Solutions Liquid 240 Water 240mm Black",
  "cooler_type": "liquid",
  "cpu_sockets": [
    "AM2",
    "AM3",
    "AM4",
    "AM5",
    "FM1",
    "FM2",
    "LGA1150",
    "LGA1151",
    "LGA1155",
    "LGA1156",
    "LGA1200",
    "LGA1366",
    "LGA1700",
    "LGA1851",
    "LGA2011",
    "LGA2066"
  ],
  "height_mm": 56,
  "radiator_size_mm": 240
}
```

คอลัมน์ทั้งหมด:

| คอลัมน์ | ชนิดที่ schema รองรับ | non-null / รายการทั้งหมด | คำอธิบาย |
|---|---|---:|---|
| `category` | null, string | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `color` | array, null | 2,243 / 2,243 | The color(s) of this product. Each color of the product should be included in the array. Do not use RGB here to describe lighting; use the Lighting field for RGB, ARGB, display, or fixed-color lighting. Includes heatsink or radiator assembly colors |
| `compatibility_evidence` | array | 2,243 / 2,243 | Exact-ID field evidence with source URL/date and conditions. |
| `cooler_type` | null, string | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `cpu_sockets` | array, null | 2,243 / 2,243 | An array of CPU socket types supported by the cooler (e.g., AM4, AM5, LGA 1700, LGA 1200) |
| `enrichment_evidence` | array, null | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `fan_quantity` | integer, null | 427 / 2,243 | Number of included fans |
| `fan_size_mm` | integer, null | 437 / 2,243 | Size of the included fan(s) in mm (e.g. 140, 120) |
| `fan_thickness_mm` | number, null | 0 / 2,243 | Installed fan stack thickness along radiator axis; include push/pull layers, in mm. |
| `fanless` | boolean, null | 2,227 / 2,243 | Whether the cooler can operate fanless |
| `general_product_information__adorama_sku` | null | 0 / 2,243 | Adorama product SKU |
| `general_product_information__amazon_sku` | null | 0 / 2,243 | Amazon product SKU |
| `general_product_information__bestbuy_sku` | null | 0 / 2,243 | Best Buy product SKU |
| `general_product_information__hyte_sku` | null | 0 / 2,243 | HYTE product SKU |
| `general_product_information__ibuypower_sku` | null | 0 / 2,243 | iBuyPower product SKU |
| `general_product_information__lttstore_sku` | null | 0 / 2,243 | LTTStore product SKU |
| `general_product_information__manufacturer_url` | null, string | 363 / 2,243 | Official manufacturer product URL |
| `general_product_information__newegg_sku` | null | 0 / 2,243 | Newegg product SKU |
| `general_product_information__walmart_sku` | null | 0 / 2,243 | Walmart product SKU |
| `height_mm` | integer, null, number | 1,562 / 2,243 | The height of the CPU cooler in mm |
| `identifiers__identifiers` | array, null | 2,239 / 2,243 | Canonical product identifiers |
| `identifiers__retailer_listings` | array, null | 2,239 / 2,243 | Canonical retailer product listings used for pricing |
| `identifiers__version` | integer, null | 2,239 / 2,243 | Monotonically increasing identity snapshot version |
| `inherited_fields` | array, null | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `lighting` | array, null | 2,243 / 2,243 | Lighting capabilities for this product. Use RGB for non-addressable RGB, ARGB for addressable RGB, Multicolor for non-RGB multi-color lighting, Fixed for a single fixed lighting color, None when the product has no lighting, Display for configurable displays, and Fixed Color Display for displays limited to fixed colors such as black and white. |
| `manufacturer` | null, string | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `manufacturer_url` | null, string | 363 / 2,243 | Derived/provenance column; see README_TH.md |
| `manufacturer_verified_fields` | array, null | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `max_fan_rpm` | integer, null | 1,755 / 2,243 | Max value of the fan's rotational speed in RPM. If constant, fill in min_fan_rpm and ignore max_fan_rpm |
| `max_noise_dba` | integer, null, number | 863 / 2,243 | The max noise level of the cooler in dB. If constant, fill in min_noise_level and ignore max_noise_level |
| `max_power_w` | number, null | 0 / 2,243 | Verified power envelope in W under power_profile/power_basis, not TDP or unrestricted electrical peak. |
| `metadata__last_manually_spec_verified_at` | null, string | 143 / 2,243 | ISO 8601 timestamp of when the part specs were last manually verified by a human |
| `metadata__manufacturer` | null, string | 2,243 / 2,243 | CPU Cooler manufacturer |
| `metadata__manufacturer_color` | null, string | 393 / 2,243 | Manufacturer's official color name for this product variant. The manufacturer's marketed colorway / finish name, verbatim. Common values: 'Black', 'White', 'Black / White'. Multi-tone coolers use ' / '. Branded special / collab colorways belong here when the rest of the SKU is identical (e.g., 'Hatsune Miku Edition'). Noctua's signature finishes ('Brown / Beige', 'chromax.black') also go here. Most stock coolers are 'Black'. Do NOT put radiator size, fan size, 'RGB', or family / model words in manufacturer_color — those belong in dedicated fields or the series. |
| `metadata__name` | null, string | 2,243 / 2,243 | Full product name |
| `metadata__part_numbers` | array, null | 2,239 / 2,243 | Array of manufacturer's part numbers/SKUs |
| `metadata__release_year` | integer, null | 415 / 2,243 | Year of release |
| `metadata__series` | null, string | 2,235 / 2,243 | Product series name The manufacturer's marketed product line / family for the cooler. Manufacturer and 'water_cooled' (Liquid vs Air) are stored separately and form the default grouping; 'radiator_size', 'fan_size', 'manufacturer_color', and fan count are also separate fields and MUST NOT be in the series. Examples: 'NZXT Kraken Plus 360mm Black' → series='Kraken Plus' (liquid). 'Corsair iCUE H150i Elite Capellix XT' → series='iCUE Elite Capellix XT' (the H150i prefix encodes radiator size, which lives in 'radiator_size'). 'Noctua NH-D15' → series='NH-D15' (air). The series stays consistent across radiator-size / color SKUs of the same product line. |
| `metadata__variant` | null, string | 1,619 / 2,243 | Specific variant in the series Most coolers should have an empty variant. Radiator size lives in 'radiator_size', fan size in 'fan_size', fan count in 'fan_quantity', color (including Noctua's 'chromax.black' / 'chromax.black.swap') in 'manufacturer_color'. Only fill 'variant' when the manufacturer ships a genuinely distinct sub-model under the same series name that is NOT captured by another field (different cold-plate, regional / OEM-only spin, named accessory kit). Examples: 'NZXT Kraken Plus 240mm Black' / 'NZXT Kraken Plus 360mm Black' → variant='' for both (only 'radiator_size' differs). 'Noctua NH-D15 chromax.black' → variant='' with manufacturer_color='chromax.black'. 'be quiet! Dark Rock Pro 5' (single SKU per family) → variant=''. The variant must be unique within a (manufacturer, series, water_cooled, manufacturer_color, radiator_size, fan_size) group; if every cooler collapses to the same value, leave it empty. |
| `min_fan_rpm` | integer, null | 2,142 / 2,243 | Min value of the fan's rotational speed in RPM. If constant, fill in min_fan_rpm and ignore max_fan_rpm |
| `min_noise_dba` | integer, null, number | 2,043 / 2,243 | The min noise level of the cooler in dB. If constant, fill in min_noise_level and ignore max_noise_level |
| `name` | null, string | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `part_id` | null, string | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `pipeline_version` | null, string | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `power_basis` | string, null | 0 / 2,243 | Definition/test conditions of the power envelope; preserve manufacturer terminology. |
| `power_profile` | string, null | 0 / 2,243 | Operating profile for max_power_w. |
| `quality_issue_codes` | array, null | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `quality_status` | null, string | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `radiator_size_mm` | integer, null | 1,246 / 2,243 | Radiator size in mm (e.g. 360, 280, 240). Populate this for water-cooled models. |
| `radiator_thickness_mm` | number, null | 0 / 2,243 | Radiator thickness excluding fans, in mm. |
| `ram_clearance_mm` | number, null | 0 / 2,243 | Verified RAM clearance for the unmodified cooler/fan arrangement, in mm. |
| `source_category` | null, string | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `source_commit` | null, string | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `source_record` | null, string | 2,243 / 2,243 | Derived/provenance column; see README_TH.md |
| `source_weight_g` | null | 0 / 2,243 | Product weight in grams for one complete, usable unit of this exact variant. Exclude retail packaging, shipping materials, multipack totals, and load capacity. Leave unset when the product is digital, the weight is unknown, or the source does not clearly identify product weight. |
| `water_cooled` | boolean, null | 2,243 / 2,243 | Indicates if the cooler is water-cooled |

## gpu: 3,361 รายการ / 82 คอลัมน์

ตัวอย่างรายการจริง โดยแสดงเฉพาะคอลัมน์หลัก:

```json
{
  "part_id": "00034350-61f0-4057-ad9d-9aaea84645d0",
  "name": "Asus ROG STRIX Radeon RX 570 4GB GDDR5 Black",
  "chipset": "Radeon RX 570",
  "vram_gb": 4,
  "memory_type": "GDDR5",
  "length_mm": 240,
  "total_slot_width": 2,
  "tdp_w": 150
}
```

คอลัมน์ทั้งหมด:

| คอลัมน์ | ชนิดที่ schema รองรับ | non-null / รายการทั้งหมด | คำอธิบาย |
|---|---|---:|---|
| `base_clock_mhz` | integer, null | 3,356 / 3,361 | The base clock speed of the GPU core in MHz |
| `boost_clock_mhz` | integer, null | 3,355 / 3,361 | The boost clock speed of the GPU core in MHz |
| `case_expansion_slot_width` | integer, null, number | 1,322 / 3,361 | The number of case expansion slot widths the card occupies |
| `category` | null, string | 3,361 / 3,361 | Derived/provenance column; see README_TH.md |
| `chipset` | null, string | 3,361 / 3,361 | The specific GPU chipset (e.g., GeForce RTX 4090, Radeon RX 7900 XTX, ARC B580) |
| `chipset_manufacturer` | null, string | 3,361 / 3,361 | Manufacturer of the GPU chipset (e.g., NVIDIA, AMD, Intel) |
| `color` | array, null | 3,361 / 3,361 | The color(s) of this product. Each color of the product should be included in the array. Do not use RGB here to describe lighting; use the Lighting field for RGB, ARGB, display, or fixed-color lighting. Includes shroud and backplate colors |
| `compatibility_evidence` | array | 3,361 / 3,361 | Exact-ID field evidence with source URL/date and conditions. |
| `cooling` | null, string | 3,352 / 3,361 | The type of cooling solution (e.g., 3 Fans, 2 Fans, Blower, Water Cooled) |
| `core_count` | integer, null | 2,473 / 3,361 | Number of cores/shaders in the GPU |
| `display_outputs` | array, null | 2 / 3,361 | Confirmed video output groups that send video from this exact source product to an external display. Do not enter input-only ports, ordinary USB data ports, or raw legacy connector text. Legacy video-port counts are migration candidates, not automatic evidence. |
| `enrichment_evidence` | array, null | 3,361 / 3,361 | Derived/provenance column; see README_TH.md |
| `fan_quantity` | integer, null | 119 / 3,361 | Number of fans included with the external GPU radiator |
| `fan_size` | integer, null | 119 / 3,361 | Size of the included external-radiator fan(s) in mm (for example 120 or 140) |
| `frame_sync` | null, string | 1,215 / 3,361 | The frame synchronization technology supported (e.g., G-Sync, FreeSync, None) |
| `general_product_information__adorama_sku` | null | 0 / 3,361 | Adorama product SKU |
| `general_product_information__amazon_sku` | null | 0 / 3,361 | Amazon product SKU |
| `general_product_information__bestbuy_sku` | null | 0 / 3,361 | Best Buy product SKU |
| `general_product_information__hyte_sku` | null | 0 / 3,361 | HYTE product SKU |
| `general_product_information__ibuypower_sku` | null | 0 / 3,361 | iBuyPower product SKU |
| `general_product_information__lttstore_sku` | null | 0 / 3,361 | LTTStore product SKU |
| `general_product_information__manufacturer_url` | null, string | 984 / 3,361 | Official manufacturer product URL |
| `general_product_information__newegg_sku` | null | 0 / 3,361 | Newegg product SKU |
| `general_product_information__walmart_sku` | null | 0 / 3,361 | Walmart product SKU |
| `height_mm` | number, null | 0 / 3,361 | Card height perpendicular to the PCIe edge, in mm. |
| `identifiers__identifiers` | array, null | 3,360 / 3,361 | Canonical product identifiers |
| `identifiers__retailer_listings` | array, null | 3,360 / 3,361 | Canonical retailer product listings used for pricing |
| `identifiers__version` | integer, null | 3,360 / 3,361 | Monotonically increasing identity snapshot version |
| `inherited_fields` | array, null | 3,361 / 3,361 | Derived/provenance column; see README_TH.md |
| `interface` | null, string | 3,357 / 3,361 | The interface used by the graphics card (e.g., PCIe 4.0 x16, PCIe 5.0 x16) |
| `length_mm` | integer, null, number | 3,361 / 3,361 | The length of the graphics card in mm |
| `lighting` | array, null | 3,361 / 3,361 | Lighting capabilities for this product. Use RGB for non-addressable RGB, ARGB for addressable RGB, Multicolor for non-RGB multi-color lighting, Fixed for a single fixed lighting color, None when the product has no lighting, Display for configurable displays, and Fixed Color Display for displays limited to fixed colors such as black and white. |
| `manufacturer` | null, string | 3,360 / 3,361 | Derived/provenance column; see README_TH.md |
| `manufacturer_url` | null, string | 984 / 3,361 | Derived/provenance column; see README_TH.md |
| `manufacturer_verified_fields` | array, null | 3,361 / 3,361 | Derived/provenance column; see README_TH.md |
| `max_power_w` | number, null | 0 / 3,361 | Verified power envelope in W under power_profile/power_basis, not TDP or unrestricted electrical peak. |
| `memory_bus_bits` | integer, null | 3,361 / 3,361 | Memory bus width in bits |
| `memory_type` | null, string | 3,361 / 3,361 | The type of video memory (e.g., GDDR6X, GDDR6) |
| `metadata__last_manually_spec_verified_at` | null, string | 404 / 3,361 | ISO 8601 timestamp of when the part specs were last manually verified by a human |
| `metadata__manufacturer` | null, string | 3,360 / 3,361 | GPU manufacturer Use the board partner / card manufacturer, not the chipset designer unless they are the same. Examples: ASUS, MSI, EVGA, Gigabyte, Zotac, Sapphire, XFX, PowerColor. |
| `metadata__manufacturer_color` | null, string | 1,077 / 3,361 | Manufacturer's official color name for this product variant. The manufacturer's marketed colorway / finish name, verbatim. Common values: 'Black', 'Black / Silver', 'White'. Multi-tone cards use ' / ' (e.g., 'Black / Silver'). Branded special / collab editions belong here when the rest of the SKU is identical to a same-tier card (e.g., 'HATSUNE MIKU Edition', 'Noctua Edition'). Most stock cards are 'Black'. Do NOT put clock-tier or SKU descriptors like 'OC', 'OC Edition', 'FTW3', 'Vapor-X' in manufacturer_color — those belong in the variant. |
| `metadata__name` | null, string | 3,361 / 3,361 | Full product name |
| `metadata__part_numbers` | array, null | 3,361 / 3,361 | Array of manufacturer's part numbers/SKUs |
| `metadata__release_year` | integer, null | 1,164 / 3,361 | Year of release |
| `metadata__series` | null, string | 3,336 / 3,361 | Product series name The manufacturer's sub-brand or product line that groups related cards. Manufacturer and chipset are stored separately and combined automatically, so do NOT repeat them here. Examples: 'ASUS ROG Astral OC GeForce RTX 5090' → series='ROG Astral'. 'MSI Gaming X Trio GeForce RTX 4090' → series='Gaming X Trio'. 'Sapphire Nitro+ Radeon RX 7900 XTX Vapor-X' → series='Nitro+'. Do NOT include OC/variant suffixes, memory size, or color in the series. |
| `metadata__variant` | null, string | 3,030 / 3,361 | Specific variant in the series The SKU-level differentiator inside a (manufacturer, chipset, series) group. It is almost always a clock tier or model line suffix ('OC', 'OC Edition', 'Vapor-X', 'FTW3'). It is NOT the color and NOT the named edition (those go in 'manufacturer_color'). Examples: 'Asus ROG Astral OC GeForce RTX 5080 16GB' → variant='OC'. 'Asus ROG Astral OC HATSUNE MIKU EDITION GeForce RTX 5080' → variant='OC' with manufacturer_color='HATSUNE MIKU Edition'. 'MSI Gaming X Trio GeForce RTX 4090' (base) → variant=''. The variant must be unique within a (manufacturer, chipset, series, manufacturer_color) group — if two cards collapse to the same variant AND the same manufacturer_color, you are missing a differentiator. |
| `name` | null, string | 3,361 / 3,361 | Derived/provenance column; see README_TH.md |
| `part_id` | null, string | 3,361 / 3,361 | Derived/provenance column; see README_TH.md |
| `pipeline_version` | null, string | 3,361 / 3,361 | Derived/provenance column; see README_TH.md |
| `power_basis` | string, null | 0 / 3,361 | Definition/test conditions of the power envelope; preserve manufacturer terminology. |
| `power_connector_location` | string, null | 0 / 3,361 | Power connector position. |
| `power_connectors__pcie_12_v_2x6` | integer, null | 3,295 / 3,361 | Number of 12V_2x6 PCIe connectors (12V-2x6/ATX 3.1, 600W) |
| `power_connectors__pcie_12_vhpwr` | integer, null | 3,281 / 3,361 | Number of 12VHPWR PCIe connectors (12VHPWR/PCIe 5.0, 600W) |
| `power_connectors__pcie_6_pin` | integer, null | 3,280 / 3,361 | Number of 6-pin PCIe connectors (75W each) |
| `power_connectors__pcie_8_pin` | integer, null | 3,333 / 3,361 | Number of 8-pin PCIe connectors (150W each). A 16-pin PCIe connector is 2x 8-pin PCIe connectors. |
| `power_profile` | string, null | 0 / 3,361 | Operating profile for max_power_w. |
| `quality_issue_codes` | array, null | 3,361 / 3,361 | Derived/provenance column; see README_TH.md |
| `quality_status` | null, string | 3,361 / 3,361 | Derived/provenance column; see README_TH.md |
| `radiator_size` | integer, null | 119 / 3,361 | External radiator size in mm (for example 120, 240, or 360) Populate this only for liquid or hybrid GPUs that include an external radiator. |
| `source_category` | null, string | 3,361 / 3,361 | Derived/provenance column; see README_TH.md |
| `source_commit` | null, string | 3,361 / 3,361 | Derived/provenance column; see README_TH.md |
| `source_effective_memory_clock_mhz` | integer, null | 3,359 / 3,361 | Effective memory clock in MHz |
| `source_record` | null, string | 3,361 / 3,361 | Derived/provenance column; see README_TH.md |
| `source_weight_g` | null | 0 / 3,361 | Product weight in grams for one complete, usable unit of this exact variant. Exclude retail packaging, shipping materials, multipack totals, and load capacity. Leave unset when the product is digital, the weight is unknown, or the source does not clearly identify product weight. |
| `tdp_w` | integer, null | 3,361 / 3,361 | The Thermal Design Power of the graphics card in Watts |
| `thickness_mm` | number, null | 0 / 3,361 | Physical thickness across expansion slots, in mm. |
| `total_slot_width` | integer, null, number | 3,361 / 3,361 | The total slot width the card occupies, accounting for cooler size |
| `video_outputs__displayport_1_4a` | integer, null | 3,317 / 3,361 | Number of DisplayPort 1.4a ports |
| `video_outputs__displayport_2_1` | integer, null | 3,276 / 3,361 | Number of DisplayPort 2.1 ports |
| `video_outputs__displayport_2_1_b` | integer, null | 949 / 3,361 | Number of DisplayPort 2.1b ports |
| `video_outputs__displayport_2_1a` | integer, null | 3,272 / 3,361 | Number of DisplayPort 2.1a ports |
| `video_outputs__dvi_d` | integer, null | 3,294 / 3,361 | Number of DVI-D ports |
| `video_outputs__hdmi_2_0` | integer, null | 3,298 / 3,361 | Number of HDMI 2.0 ports |
| `video_outputs__hdmi_2_0a` | integer, null | 857 / 3,361 | Number of HDMI 2.0a ports |
| `video_outputs__hdmi_2_0b` | integer, null | 858 / 3,361 | Number of HDMI 2.0b ports |
| `video_outputs__hdmi_2_1` | integer, null | 3,307 / 3,361 | Number of HDMI 2.1 ports |
| `video_outputs__hdmi_2_1a` | integer, null | 884 / 3,361 | Number of HDMI 2.1a ports |
| `video_outputs__hdmi_2_1b` | integer, null | 909 / 3,361 | Number of HDMI 2.1b ports |
| `video_outputs__hdmi_2_2` | integer, null | 887 / 3,361 | Number of HDMI 2.2 ports |
| `video_outputs__usb_c` | integer, null | 875 / 3,361 | Number of USB-C ports |
| `video_outputs__vga` | integer, null | 3,289 / 3,361 | Number of VGA ports |
| `vram_gb` | integer, null | 3,361 / 3,361 | The amount of video memory in GB |

## hdd: 966 รายการ / 46 คอลัมน์

ตัวอย่างรายการจริง โดยแสดงเฉพาะคอลัมน์หลัก:

```json
{
  "part_id": "00274e77-58c3-4fec-a978-180eaa79bee8",
  "name": "Seagate Barracuda Compute 2TB 3.5\" HDD 5400RPM SATA 6.0 Gb/s",
  "storage_type": "HDD",
  "capacity_gb": 2000,
  "form_factor": "3.5\"",
  "interface": "SATA 6.0 Gb/s",
  "interface_family": "SATA",
  "nvme": false
}
```

คอลัมน์ทั้งหมด:

| คอลัมน์ | ชนิดที่ schema รองรับ | non-null / รายการทั้งหมด | คำอธิบาย |
|---|---|---:|---|
| `cache_mb` | integer, null | 41 / 966 | The cache size of the drive in MB. |
| `capacity_gb` | integer, null | 966 / 966 | The storage capacity of the drive in GB (e.g., 4000 GB) |
| `category` | null, string | 966 / 966 | Derived/provenance column; see README_TH.md |
| `compatibility_evidence` | array | 966 / 966 | Exact-ID field evidence with source URL/date and conditions. |
| `enrichment_evidence` | array, null | 966 / 966 | Derived/provenance column; see README_TH.md |
| `form_factor` | null, string | 966 / 966 | The physical size and shape of the drive (e.g., M.2-2280, 2.5", 3.5") |
| `general_product_information__adorama_sku` | null | 0 / 966 | Adorama product SKU |
| `general_product_information__amazon_sku` | null | 0 / 966 | Amazon product SKU |
| `general_product_information__bestbuy_sku` | null | 0 / 966 | Best Buy product SKU |
| `general_product_information__hyte_sku` | null | 0 / 966 | HYTE product SKU |
| `general_product_information__ibuypower_sku` | null | 0 / 966 | iBuyPower product SKU |
| `general_product_information__lttstore_sku` | null | 0 / 966 | LTTStore product SKU |
| `general_product_information__manufacturer_url` | null, string | 1 / 966 | Official manufacturer product URL |
| `general_product_information__newegg_sku` | null | 0 / 966 | Newegg product SKU |
| `general_product_information__walmart_sku` | null | 0 / 966 | Walmart product SKU |
| `identifiers__identifiers` | array, null | 966 / 966 | Canonical product identifiers |
| `identifiers__retailer_listings` | array, null | 966 / 966 | Canonical retailer product listings used for pricing |
| `identifiers__version` | integer, null | 966 / 966 | Monotonically increasing identity snapshot version |
| `inherited_fields` | array, null | 966 / 966 | Derived/provenance column; see README_TH.md |
| `interface` | null, string | 966 / 966 | The interface used by the drive (e.g., M.2 PCIe 4.0 X4, SATA 6Gb/s) |
| `interface_family` | null, string | 962 / 966 | Derived/provenance column; see README_TH.md |
| `lighting` | array, null | 966 / 966 | Lighting capabilities for this product. Use RGB for non-addressable RGB, ARGB for addressable RGB, Multicolor for non-RGB multi-color lighting, Fixed for a single fixed lighting color, None when the product has no lighting, Display for configurable displays, and Fixed Color Display for displays limited to fixed colors such as black and white. |
| `manufacturer` | null, string | 966 / 966 | Derived/provenance column; see README_TH.md |
| `manufacturer_url` | null, string | 1 / 966 | Derived/provenance column; see README_TH.md |
| `manufacturer_verified_fields` | array, null | 966 / 966 | Derived/provenance column; see README_TH.md |
| `max_power_w` | number, null | 0 / 966 | Verified power envelope in W under power_profile/power_basis, not TDP or unrestricted electrical peak. |
| `metadata__last_manually_spec_verified_at` | null | 0 / 966 | ISO 8601 timestamp of when the part specs were last manually verified by a human |
| `metadata__manufacturer` | null, string | 966 / 966 | Storage manufacturer |
| `metadata__name` | null, string | 966 / 966 | Full product name |
| `metadata__part_numbers` | array, null | 966 / 966 | Array of manufacturer's part numbers/SKUs |
| `metadata__release_year` | integer, null | 18 / 966 | Year of release |
| `metadata__series` | null, string | 964 / 966 | Product series name The manufacturer's marketed product line / family for the drive. Manufacturer, 'capacity', 'form_factor', 'interface', 'storage_type' (SSD vs HDD), and 'nvme' are all stored separately and MUST NOT be repeated in the series. Capacity is NEVER part of the series. Examples: 'Samsung 990 Pro 2TB M.2-2280' → series='990 Pro'. 'WD_BLACK SN850X 2TB' → series='WD_BLACK SN850X' (the color tier is part of WD's marketed family name and IS part of the series for WD). 'Crucial MX500 1TB 2.5" SATA' → series='MX500'. The series stays consistent across capacity tiers of the same product line. |
| `metadata__variant` | null, string | 960 / 966 | Specific variant in the series Most drives should have an empty variant — capacity, form factor, interface, NVMe, and storage type are all stored in their own fields. The most common non-empty case is a heatsink-bundled SKU vs the bare-drive SKU of the same series + capacity. Examples: 'Samsung 990 Pro 2TB' (bare) → variant=''. 'Samsung 990 Pro 2TB with Heatsink' → variant='Heatsink'. 'Seagate FireCuda 530 1TB Heatsink (PS5)' → variant='Heatsink'. The variant must be unique within a (manufacturer, series, capacity, form_factor, interface) group; if every drive collapses to the same value, leave it empty. |
| `name` | null, string | 966 / 966 | Derived/provenance column; see README_TH.md |
| `nvme` | boolean, null | 965 / 966 | Whether the drive uses the NVMe protocol. Only applicable to SSDs |
| `part_id` | null, string | 966 / 966 | Derived/provenance column; see README_TH.md |
| `pipeline_version` | null, string | 966 / 966 | Derived/provenance column; see README_TH.md |
| `power_basis` | string, null | 0 / 966 | Definition/test conditions of the power envelope; preserve manufacturer terminology. |
| `power_profile` | string, null | 0 / 966 | Operating profile for max_power_w. |
| `quality_issue_codes` | array, null | 966 / 966 | Derived/provenance column; see README_TH.md |
| `quality_status` | null, string | 966 / 966 | Derived/provenance column; see README_TH.md |
| `source_category` | null, string | 966 / 966 | Derived/provenance column; see README_TH.md |
| `source_commit` | null, string | 966 / 966 | Derived/provenance column; see README_TH.md |
| `source_record` | null, string | 966 / 966 | Derived/provenance column; see README_TH.md |
| `source_weight_g` | null | 0 / 966 | Product weight in grams for one complete, usable unit of this exact variant. Exclude retail packaging, shipping materials, multipack totals, and load capacity. Leave unset when the product is digital, the weight is unknown, or the source does not clearly identify product weight. |
| `storage_type` | null, string | 966 / 966 | The type of storage drive (either HDD or SSD) |

## motherboard: 3,688 รายการ / 87 คอลัมน์

ตัวอย่างรายการจริง โดยแสดงเฉพาะคอลัมน์หลัก:

```json
{
  "part_id": "000deb7d-a2c6-4134-9d33-ffc0508cb277",
  "name": "ASUS B760M-AYW WIFI D4 LGA1700 DDR4 Micro-ATX",
  "socket": "LGA1700",
  "chipset": "Intel B760",
  "form_factor": "MICRO_ATX",
  "ram_type": "DDR4",
  "memory_slot_count": 2,
  "max_memory_gb": 64,
  "m2_slots": [
    {
      "size": "2242/2260/2280",
      "key": "M",
      "interface": "PCIe 4.0 x4"
    },
    {
      "size": "2242/2260/2280",
      "key": "M",
      "interface": "PCIe 4.0 x4"
    }
  ]
}
```

คอลัมน์ทั้งหมด:

| คอลัมน์ | ชนิดที่ schema รองรับ | non-null / รายการทั้งหมด | คำอธิบาย |
|---|---|---:|---|
| `audio__channels` | null, string | 3,680 / 3,688 | Number of audio channels supported |
| `audio__chipset` | null, string | 3,679 / 3,688 | Details on the audio chipset used |
| `back_connect_connectors` | boolean, null | 3,676 / 3,688 | Whether the motherboard uses back-connect connectors |
| `back_panel_ports` | array, null | 3,688 / 3,688 | This is a list of ports on the back of the motherboard. |
| `bios_features__clear_cmos` | boolean, null | 3,678 / 3,688 | Whether the board has a clear CMOS button |
| `bios_features__flashback` | boolean, null | 3,672 / 3,688 | Whether the board has BIOS flashback capability |
| `category` | null, string | 3,688 / 3,688 | Derived/provenance column; see README_TH.md |
| `chipset` | null, string | 3,688 / 3,688 | The chipset used by the motherboard (e.g., Intel Z790, AMD X670E) |
| `color` | array, null | 3,688 / 3,688 | The color(s) of this product. Each color of the product should be included in the array. Do not use RGB here to describe lighting; use the Lighting field for RGB, ARGB, display, or fixed-color lighting. Includes PCB and heatsink colors |
| `compatibility_evidence` | array | 3,688 / 3,688 | Exact-ID field evidence with source URL/date and conditions. |
| `display_outputs` | array, null | 3 / 3,688 | Confirmed video output groups that send video from this exact source product to an external display. Do not enter input-only ports, ordinary USB data ports, or raw legacy connector text. Legacy video-port counts are migration candidates, not automatic evidence. |
| `ecc_support` | boolean, null | 3,682 / 3,688 | Whether the motherboard supports ECC memory |
| `enrichment_evidence` | array, null | 3,688 / 3,688 | Derived/provenance column; see README_TH.md |
| `fan_headers__case_fan` | integer, null | 578 / 3,688 | Number of case/chassis fan headers (typically 4-pin PWM) |
| `fan_headers__cpu_fan` | integer, null | 577 / 3,688 | Number of CPU fan headers (typically 4-pin PWM) |
| `fan_headers__cpu_opt` | integer, null | 418 / 3,688 | Number of CPU optional fan headers |
| `fan_headers__pump` | integer, null | 528 / 3,688 | Number of dedicated pump headers for AIO coolers |
| `form_factor` | null, string | 3,688 / 3,688 | The physical size and layout of the motherboard (e.g., ATX, Micro ATX, Mini-ITX) |
| `front_panel_headers__hdd_led` | boolean, null | 573 / 3,688 | Whether the motherboard has an HDD activity LED header |
| `front_panel_headers__power_button` | boolean, null | 574 / 3,688 | Whether the motherboard has a power button header |
| `front_panel_headers__power_led` | boolean, null | 574 / 3,688 | Whether the motherboard has a power LED header |
| `front_panel_headers__reset_button` | boolean, null | 573 / 3,688 | Whether the motherboard has a reset button header |
| `general_product_information__adorama_sku` | null | 0 / 3,688 | Adorama product SKU |
| `general_product_information__amazon_sku` | null | 0 / 3,688 | Amazon product SKU |
| `general_product_information__bestbuy_sku` | null | 0 / 3,688 | Best Buy product SKU |
| `general_product_information__hyte_sku` | null | 0 / 3,688 | HYTE product SKU |
| `general_product_information__ibuypower_sku` | null | 0 / 3,688 | iBuyPower product SKU |
| `general_product_information__lttstore_sku` | null | 0 / 3,688 | LTTStore product SKU |
| `general_product_information__manufacturer_url` | null, string | 563 / 3,688 | Official manufacturer product URL |
| `general_product_information__newegg_sku` | null | 0 / 3,688 | Newegg product SKU |
| `general_product_information__walmart_sku` | null | 0 / 3,688 | Walmart product SKU |
| `has_display_output` | boolean, null | 1 / 3,688 | Verified motherboard display output; requires suitable CPU. |
| `identifiers__identifiers` | array, null | 3,685 / 3,688 | Canonical product identifiers |
| `identifiers__retailer_listings` | array, null | 3,685 / 3,688 | Canonical retailer product listings used for pricing |
| `identifiers__version` | integer, null | 3,685 / 3,688 | Monotonically increasing identity snapshot version |
| `inherited_fields` | array, null | 3,688 / 3,688 | Derived/provenance column; see README_TH.md |
| `lighting` | array, null | 3,688 / 3,688 | Lighting capabilities for this product. Use RGB for non-addressable RGB, ARGB for addressable RGB, Multicolor for non-RGB multi-color lighting, Fixed for a single fixed lighting color, None when the product has no lighting, Display for configurable displays, and Fixed Color Display for displays limited to fixed colors such as black and white. |
| `m2_slots` | array, null | 3,688 / 3,688 | M.2 slots on the motherboard. For every slot that is supported, add an object to the array. E.g. for a motherboard with 4 M.2 slots, add 4 objects to the array. |
| `manufacturer` | null, string | 3,688 / 3,688 | Derived/provenance column; see README_TH.md |
| `manufacturer_url` | null, string | 563 / 3,688 | Derived/provenance column; see README_TH.md |
| `manufacturer_verified_fields` | array, null | 3,688 / 3,688 | Derived/provenance column; see README_TH.md |
| `max_memory_gb` | integer, null | 3,688 / 3,688 | The maximum amount of RAM the motherboard can support in GB |
| `max_power_w` | number, null | 0 / 3,688 | Verified power envelope in W under power_profile/power_basis, not TDP or unrestricted electrical peak. |
| `memory_slot_count` | integer, null | 3,688 / 3,688 | The number of RAM slots on the motherboard |
| `metadata__last_manually_spec_verified_at` | null, string | 225 / 3,688 | ISO 8601 timestamp of when the part specs were last manually verified by a human |
| `metadata__manufacturer` | null, string | 3,688 / 3,688 | Motherboard manufacturer |
| `metadata__manufacturer_color` | null, string | 971 / 3,688 | Manufacturer's official color name for this product variant. The manufacturer's marketed colorway name when one exists; otherwise derive a simple human-readable color from the product images (do not infer color from words in the title). Common values: 'Black' (most stock boards), 'White', 'White / Silver'. Branded special editions belong here when the manufacturer markets them as a distinct colorway (e.g., 'HATSUNE MIKU EDITION'). Examples: standard ROG STRIX X870E-E in black → 'Black'. White ROG CROSSHAIR X870E GLACIAL → 'White' (GLACIAL is the model variant, not the colorway). Hatsune Miku ROG STRIX X870E-H Gaming → 'HATSUNE MIKU EDITION'. Do NOT put model descriptors like 'HERO', 'APEX', 'EXTREME', 'GLACIAL', 'Creator' in manufacturer_color — those belong in the variant. |
| `metadata__name` | null, string | 3,688 / 3,688 | Full product name |
| `metadata__part_numbers` | array, null | 3,688 / 3,688 | Array of manufacturer's part numbers/SKUs |
| `metadata__release_year` | integer, null | 757 / 3,688 | Year of release |
| `metadata__series` | null, string | 3,653 / 3,688 | Product series name The manufacturer's sub-brand or product line that groups related boards. Manufacturer, chipset, and memory type are stored separately and used as the default variant grouping, so do NOT repeat any of them in the series. Examples: 'Asus ROG CROSSHAIR X870E HERO WIFI DDR5 ATX' → series='ROG CROSSHAIR'. 'Gigabyte X870E AORUS MASTER' → series='AORUS'. 'MSI MEG X870E GODLIKE' → series='MEG'. The series stays consistent across multiple chipset generations of the same product line. |
| `metadata__variant` | null, string | 1,093 / 3,688 | Specific variant in the series The full board model identifier inside the series. It MUST include the chipset SKU as the manufacturer prints it (e.g., 'X870E', 'X870E-E', 'X870E-PLUS', 'B650M-A') plus any model descriptor that distinguishes it from siblings ('HERO', 'APEX', 'EXTREME', 'MASTER', 'Creator', etc.). Include 'WIFI' / 'WIFI7' / 'BT' tokens ONLY when they appear in the manufacturer's printed model name on the box; the full WiFi standard still goes in 'wireless_networking'. Do NOT include the manufacturer, the broad series, the form factor, or memory type — those are stored separately. Examples: 'Asus ROG CROSSHAIR X870E HERO WIFI DDR5 ATX' → variant='X870E HERO WIFI'. 'Asus X870E-PLUS TUF GAMING WIFI7' → variant='X870E-PLUS WIFI7'. 'ASUS ROG CROSSHAIR X870E GLACIAL' → variant='X870E GLACIAL'. The variant must be unique within a (manufacturer, chipset, memory type) group — if two boards collapse to the same variant string, you are missing a model descriptor. |
| `name` | null, string | 3,688 / 3,688 | Derived/provenance column; see README_TH.md |
| `onboard_ethernet` | array, null | 3,688 / 3,688 | Source field; see upstream schema/raw record |
| `other_headers__com_port` | integer, null | 463 / 3,688 | Number of COM port headers |
| `other_headers__temperature_sensor` | integer, null | 398 / 3,688 | Number of temperature sensor headers |
| `other_headers__thunderbolt` | integer, null | 396 / 3,688 | Number of Thunderbolt headers |
| `part_id` | null, string | 3,688 / 3,688 | Derived/provenance column; see README_TH.md |
| `pcie_slots` | array, null | 3,688 / 3,688 | PCIe slots on the motherboard. E.g. a motherboard with 4 PCIe x16 slots, 2 PCIe x8 slots, and 1 PCIe x4 slot would be represented as an array with 3 objects. Be careful on this section and use all available info to make your decision including obvious pcie slots on the motherboard images if provided. |
| `pipeline_version` | null, string | 3,688 / 3,688 | Derived/provenance column; see README_TH.md |
| `power_basis` | string, null | 0 / 3,688 | Definition/test conditions of the power envelope; preserve manufacturer terminology. |
| `power_connectors__cpu_power` | array, null | 3,688 / 3,688 | CPU power connector specifications (e.g., ['8-pin', '8-pin'] for dual 8-pin) |
| `power_connectors__main_power` | null, string | 577 / 3,688 | Main power connector specification (e.g., '24-pin') |
| `power_profile` | string, null | 0 / 3,688 | Operating profile for max_power_w. |
| `quality_issue_codes` | array, null | 3,688 / 3,688 | Derived/provenance column; see README_TH.md |
| `quality_status` | null, string | 3,688 / 3,688 | Derived/provenance column; see README_TH.md |
| `raid_support` | boolean, null | 3,682 / 3,688 | Whether the motherboard supports RAID configurations |
| `ram_type` | null, string | 3,688 / 3,688 | The type of RAM supported (e.g., DDR5, DDR4) |
| `required_cpu_power_connectors` | integer, null | 0 / 3,688 | Verified minimum native 8-pin EPS count, not physical socket count. |
| `rgb_headers__argb_5v` | integer, null | 555 / 3,688 | Number of addressable RGB headers (5V, 3-pin) |
| `rgb_headers__rgb_12v` | integer, null | 498 / 3,688 | Number of standard RGB headers (12V, 4-pin) |
| `socket` | null, string | 3,688 / 3,688 | The CPU socket type supported by the motherboard. E.g. AM4, AM5, LGA 1700, LGA 2066, TR5, etc. |
| `source_category` | null, string | 3,688 / 3,688 | Derived/provenance column; see README_TH.md |
| `source_commit` | null, string | 3,688 / 3,688 | Derived/provenance column; see README_TH.md |
| `source_record` | null, string | 3,688 / 3,688 | Derived/provenance column; see README_TH.md |
| `source_weight_g` | null | 0 / 3,688 | Product weight in grams for one complete, usable unit of this exact variant. Exclude retail packaging, shipping materials, multipack totals, and load capacity. Leave unset when the product is digital, the weight is unknown, or the source does not clearly identify product weight. |
| `storage_devices__sata_3_gb_s` | integer, null | 3,560 / 3,688 | Number of SATA 3 Gb/s ports |
| `storage_devices__sata_6_gb_s` | integer, null | 3,688 / 3,688 | Number of SATA 6 Gb/s ports |
| `storage_devices__u2` | integer, null | 3,562 / 3,688 | Number of U.2 ports |
| `supported_module_formats` | array, null | 1 / 3,688 | Verified module formats. SO_DIMM is canonical. |
| `usb_headers__usb_2_0` | integer, null | 3,688 / 3,688 | Number of USB 2.0 headers |
| `usb_headers__usb_3_2_gen_1` | integer, null | 3,688 / 3,688 | Number of USB 3.2 Gen 1 headers. This is also known as USB 5Gbps. |
| `usb_headers__usb_3_2_gen_2` | integer, null | 3,593 / 3,688 | Number of USB 3.2 Gen 2 headers. This is also known as USB 10Gbps. |
| `usb_headers__usb_3_2_gen_2x2` | integer, null | 3,592 / 3,688 | Number of USB 3.2 Gen 2x2 headers. This is also known as USB 20Gbps. |
| `usb_headers__usb_4` | integer, null | 3,560 / 3,688 | Number of USB 4 headers. This is also known as USB 40Gbps. |
| `usb_headers__usb_4_80g` | integer, null | 343 / 3,688 | Number of USB 4 headers. This is also known as USB 80Gbps. |
| `wireless_networking` | null, string | 512 / 3,688 | Supported wifi standards. E.g. Wifi 6E, Wifi 7, etc |

## psu: 3,159 รายการ / 56 คอลัมน์

ตัวอย่างรายการจริง โดยแสดงเฉพาะคอลัมน์หลัก:

```json
{
  "part_id": "001370cb-f65c-4532-b65a-b0195485f07d",
  "name": "Antec Earthwatts 550W 80+ Bronze Certified Non-Modular",
  "wattage_w": 550,
  "form_factor": "ATX",
  "length_mm": 140,
  "efficiency_rating": "80+ Bronze",
  "connectors__eps_8_pin": 1,
  "connectors__pcie_6_plus_2_pin": 2
}
```

คอลัมน์ทั้งหมด:

| คอลัมน์ | ชนิดที่ schema รองรับ | non-null / รายการทั้งหมด | คำอธิบาย |
|---|---|---:|---|
| `atx_version` | string, null | 0 / 3,159 | Manufacturer ATX power specification version; not transient test certification. |
| `category` | null, string | 3,159 / 3,159 | Derived/provenance column; see README_TH.md |
| `color` | array, null | 3,159 / 3,159 | The color(s) of this product. Each color of the product should be included in the array. Do not use RGB here to describe lighting; use the Lighting field for RGB, ARGB, display, or fixed-color lighting. Includes the casing color |
| `compatibility_evidence` | array | 3,159 / 3,159 | Exact-ID field evidence with source URL/date and conditions. |
| `connectors__atx_24_pin` | integer, null | 3,158 / 3,159 | The number of ATX 24-pin (20+4) connectors (main motherboard power) |
| `connectors__eps_8_pin` | integer, null | 3,158 / 3,159 | The number of EPS12V 8-pin (4+4) connectors (CPU power) |
| `connectors__floppy_4_pin` | integer, null | 3,125 / 3,159 | The number of Floppy 4-pin connectors. Increasingly rare. |
| `connectors__molex_4_pin` | integer, null | 3,155 / 3,159 | The number of Molex 4-pin peripheral connectors (for older devices) |
| `connectors__pcie_12v_2x6` | integer, null | 0 / 3,159 | Native verified 12V-2x6 output/cable count; do not assume adapters. |
| `connectors__pcie_12vhpwr` | integer, null | 3,159 / 3,159 | The number of PCIe 5.0 12VHPWR (12+4) pin connectors (for high-end GPUs). Also referred to as 16-pin (12+4). |
| `connectors__pcie_6_plus_2_pin` | integer, null | 3,159 / 3,159 | The number of PCIe 6+2-pin connectors (commonly used for GPUs) |
| `connectors__sata` | integer, null | 3,158 / 3,159 | The number of SATA power connectors |
| `cybernetics_efficiency_rating` | null, string | 56 / 3,159 | The Cybernetics efficiency rating of the PSU (e.g., Cybenetics Titanium) |
| `cybernetics_noise_rating` | null, string | 54 / 3,159 | The Cybernetics noise rating of the PSU (e.g., Cybernetics A++) |
| `efficiency_rating` | null, string | 2,931 / 3,159 | The 80 PLUS efficiency certification level (e.g., 80 PLUS Gold) |
| `enrichment_evidence` | array, null | 3,159 / 3,159 | Derived/provenance column; see README_TH.md |
| `fanless` | boolean, null | 3,144 / 3,159 | Whether the PSU operates without a fan |
| `form_factor` | null, string | 3,159 / 3,159 | The physical size and shape of the PSU (e.g., ATX) |
| `general_product_information__adorama_sku` | null | 0 / 3,159 | Adorama product SKU |
| `general_product_information__amazon_sku` | null | 0 / 3,159 | Amazon product SKU |
| `general_product_information__bestbuy_sku` | null | 0 / 3,159 | Best Buy product SKU |
| `general_product_information__hyte_sku` | null | 0 / 3,159 | HYTE product SKU |
| `general_product_information__ibuypower_sku` | null | 0 / 3,159 | iBuyPower product SKU |
| `general_product_information__lttstore_sku` | null | 0 / 3,159 | LTTStore product SKU |
| `general_product_information__manufacturer_url` | null, string | 94 / 3,159 | Official manufacturer product URL |
| `general_product_information__newegg_sku` | null | 0 / 3,159 | Newegg product SKU |
| `general_product_information__walmart_sku` | null | 0 / 3,159 | Walmart product SKU |
| `identifiers__identifiers` | array, null | 3,157 / 3,159 | Canonical product identifiers |
| `identifiers__retailer_listings` | array, null | 3,157 / 3,159 | Canonical retailer product listings used for pricing |
| `identifiers__version` | integer, null | 3,157 / 3,159 | Monotonically increasing identity snapshot version |
| `inherited_fields` | array, null | 3,159 / 3,159 | Derived/provenance column; see README_TH.md |
| `length_mm` | integer, null | 3,159 / 3,159 | The length of the PSU in mm (e.g., 140) |
| `lighting` | array, null | 3,154 / 3,159 | Lighting capabilities for this product. Use RGB for non-addressable RGB, ARGB for addressable RGB, Multicolor for non-RGB multi-color lighting, Fixed for a single fixed lighting color, None when the product has no lighting, Display for configurable displays, and Fixed Color Display for displays limited to fixed colors such as black and white. |
| `manufacturer` | null, string | 3,159 / 3,159 | Derived/provenance column; see README_TH.md |
| `manufacturer_url` | null, string | 94 / 3,159 | Derived/provenance column; see README_TH.md |
| `manufacturer_verified_fields` | array, null | 3,159 / 3,159 | Derived/provenance column; see README_TH.md |
| `metadata__last_manually_spec_verified_at` | null, string | 56 / 3,159 | ISO 8601 timestamp of when the part specs were last manually verified by a human |
| `metadata__manufacturer` | null, string | 3,159 / 3,159 | Power Supply manufacturer |
| `metadata__manufacturer_color` | null, string | 63 / 3,159 | Manufacturer's official color name for this product variant. The manufacturer's marketed colorway / casing finish name, verbatim. Common values: 'Black', 'White', 'Black / White'. Branded special / collab colorways belong here when the rest of the SKU is identical (e.g., 'Hatsune Miku Edition'). Most stock PSUs are 'Black'. Do NOT put wattage, efficiency, modularity, form factor, or family / model words like 'RMx', 'Prime' in manufacturer_color — those belong in dedicated fields or the series. |
| `metadata__name` | null, string | 3,159 / 3,159 | Full product name |
| `metadata__part_numbers` | array, null | 3,156 / 3,159 | Array of manufacturer's part numbers/SKUs |
| `metadata__release_year` | integer, null | 125 / 3,159 | Year of release |
| `metadata__series` | null, string | 3,158 / 3,159 | Product series name The manufacturer's marketed product line / family for the PSU. Manufacturer, wattage ('wattage'), form factor ('form_factor'), modularity ('modular'), and efficiency rating ('efficiency_rating') are stored separately, so do NOT repeat any of them in the series. Wattage is NEVER part of the series. Examples: 'Corsair RM1000x 1000W 80+ Gold' → series='RMx'. 'Seasonic Prime TX-1600 ATX 3.1' → series='Prime TX'. 'ASUS ROG Loki SFX-L 1000W Platinum' → series='ROG Loki SFX-L'. |
| `metadata__variant` | null, string | 3,117 / 3,159 | Specific variant in the series Most PSUs should have an empty variant. Wattage, efficiency rating, form factor, modularity, length, and color are all stored in their own fields. Only fill 'variant' when the manufacturer ships a genuinely distinct sub-model under the same series + wattage that needs its own selector — for example a marketed hardware revision ('2024' refresh, 'R2') or an ATX spec refresh sold next to the previous SKU. Examples: 'Corsair RM1000x' → variant=''. 'Corsair RM1000x 2024' → variant='2024'. The variant must be unique within a (manufacturer, series, wattage, manufacturer_color) group; if every PSU in a group ends up with the same value, leave it empty. |
| `modular` | null, string | 3,159 / 3,159 | The modularity of the PSU cables (e.g., Full, Semi-Modular, Non-Modular) |
| `name` | null, string | 3,159 / 3,159 | Derived/provenance column; see README_TH.md |
| `part_id` | null, string | 3,159 / 3,159 | Derived/provenance column; see README_TH.md |
| `pipeline_version` | null, string | 3,159 / 3,159 | Derived/provenance column; see README_TH.md |
| `quality_issue_codes` | array, null | 3,159 / 3,159 | Derived/provenance column; see README_TH.md |
| `quality_status` | null, string | 3,159 / 3,159 | Derived/provenance column; see README_TH.md |
| `rated_12v_power_w` | number, null | 0 / 3,159 | Combined rated +12V output in W. |
| `source_category` | null, string | 3,159 / 3,159 | Derived/provenance column; see README_TH.md |
| `source_commit` | null, string | 3,159 / 3,159 | Derived/provenance column; see README_TH.md |
| `source_record` | null, string | 3,159 / 3,159 | Derived/provenance column; see README_TH.md |
| `source_weight_g` | null | 0 / 3,159 | Product weight in grams for one complete, usable unit of this exact variant. Exclude retail packaging, shipping materials, multipack totals, and load capacity. Leave unset when the product is digital, the weight is unknown, or the source does not clearly identify product weight. |
| `wattage_w` | integer, null | 3,159 / 3,159 | The total power output of the PSU in watts (e.g., 1000) |

## ram: 4,803 รายการ / 58 คอลัมน์

ตัวอย่างรายการจริง โดยแสดงเฉพาะคอลัมน์หลัก:

```json
{
  "part_id": "000c0c27-8b0a-4760-92ec-89ef39e630d8",
  "name": "TEAMGROUP T-Create Expert Black / Gold DDR5-6400 CL32 48GB (2x24GB)",
  "ram_type": "DDR5",
  "module_format": "DIMM",
  "module_count": 2,
  "module_capacity_gb": 24,
  "kit_capacity_gb": 48,
  "cas_latency": 32,
  "source_speed_mhz": 6400
}
```

คอลัมน์ทั้งหมด:

| คอลัมน์ | ชนิดที่ schema รองรับ | non-null / รายการทั้งหมด | คำอธิบาย |
|---|---|---:|---|
| `cas_latency` | integer, null | 4,802 / 4,803 | The CAS latency of the RAM. Looks for hints of this in the product name. |
| `category` | null, string | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `color` | array, null | 4,803 / 4,803 | The color(s) of this product. Each color of the product should be included in the array. Do not use RGB here to describe lighting; use the Lighting field for RGB, ARGB, display, or fixed-color lighting. Includes PCB and heat spreader colors. Looks for hints of this in the product name. |
| `compatibility_evidence` | array | 4,803 / 4,803 | Exact-ID field evidence with source URL/date and conditions. |
| `ecc` | null, string | 4,785 / 4,803 | Whether the RAM supports Error-Correcting Code (e.g., Non-ECC, ECC) |
| `enrichment_evidence` | array, null | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `form_factor` | null, string | 4,803 / 4,803 | The physical form factor of the RAM module (e.g., 288-pin DIMM, 260-pin SO-DIMM) |
| `general_product_information__adorama_sku` | null | 0 / 4,803 | Adorama product SKU |
| `general_product_information__amazon_sku` | null | 0 / 4,803 | Amazon product SKU |
| `general_product_information__bestbuy_sku` | null | 0 / 4,803 | Best Buy product SKU |
| `general_product_information__hyte_sku` | null | 0 / 4,803 | HYTE product SKU |
| `general_product_information__ibuypower_sku` | null | 0 / 4,803 | iBuyPower product SKU |
| `general_product_information__lttstore_sku` | null | 0 / 4,803 | LTTStore product SKU |
| `general_product_information__manufacturer_url` | null, string | 838 / 4,803 | Official manufacturer product URL |
| `general_product_information__newegg_sku` | null | 0 / 4,803 | Newegg product SKU |
| `general_product_information__walmart_sku` | null | 0 / 4,803 | Walmart product SKU |
| `heat_spreader` | boolean, null | 4,507 / 4,803 | Whether the RAM modules have a heat spreader |
| `height_mm` | integer, null, number | 782 / 4,803 | The height of the RAM module in mm |
| `identifiers__identifiers` | array, null | 4,798 / 4,803 | Canonical product identifiers |
| `identifiers__retailer_listings` | array, null | 4,798 / 4,803 | Canonical retailer product listings used for pricing |
| `identifiers__version` | integer, null | 4,798 / 4,803 | Monotonically increasing identity snapshot version |
| `inherited_fields` | array, null | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `kit_capacity_gb` | integer, null | 4,803 / 4,803 | Total capacity of the RAM kit in GB. Looks for hints of this in the product name. |
| `lighting` | array, null | 4,803 / 4,803 | Lighting capabilities for this product. Use RGB for non-addressable RGB, ARGB for addressable RGB, Multicolor for non-RGB multi-color lighting, Fixed for a single fixed lighting color, None when the product has no lighting, Display for configurable displays, and Fixed Color Display for displays limited to fixed colors such as black and white. |
| `manufacturer` | null, string | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `manufacturer_url` | null, string | 838 / 4,803 | Derived/provenance column; see README_TH.md |
| `manufacturer_verified_fields` | array, null | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `max_power_w` | number, null | 0 / 4,803 | Verified power envelope in W under power_profile/power_basis, not TDP or unrestricted electrical peak. |
| `metadata__last_manually_spec_verified_at` | null, string | 477 / 4,803 | ISO 8601 timestamp of when the part specs were last manually verified by a human |
| `metadata__manufacturer` | null, string | 4,803 / 4,803 | RAM manufacturer Use the memory kit manufacturer. Examples: Corsair, G.Skill, Kingston. |
| `metadata__manufacturer_color` | null, string | 2,064 / 4,803 | Manufacturer's official color name for this product variant. The manufacturer's marketed colorway / heat-spreader finish name, verbatim. Common values: 'Black', 'White', 'Black / Red'. Multi-tone heat spreaders use ' / '. Branded special / collab colorways belong here when the rest of the SKU is identical (e.g., 'Royal Silver', 'Hatsune Miku Edition'). Most stock kits are 'Black'. Do NOT put speed, CL, capacity, RGB, or model-line names like 'Trident Z5', 'Aegis', 'Neo' in manufacturer_color — those belong in series / dedicated fields. |
| `metadata__name` | null, string | 4,803 / 4,803 | Full product name |
| `metadata__part_numbers` | array, null | 4,803 / 4,803 | Array of manufacturer's part numbers/SKUs |
| `metadata__release_year` | integer, null | 515 / 4,803 | Year of release |
| `metadata__series` | null, string | 4,802 / 4,803 | Product series name The manufacturer's marketed product line / family for the kit. Manufacturer and 'ram_type' are stored separately and used as the default grouping. Speed, CAS latency, capacity, and module count are ALSO stored separately and MUST NOT be in the series. Color goes in 'manufacturer_color'. The series string MUST be identical across kits the manufacturer markets under the same product line, regardless of speed/capacity/timing/color. Examples: 'G.Skill Aegis Black / Red DDR4-3200 CL16 32GB' → series='Aegis'. 'G.Skill Trident Z5 Neo RGB DDR5-6000 CL30' → series='Trident Z5 Neo' (only include 'RGB' in the series when it's part of a distinct product line like 'Vengeance RGB Pro'). 'Corsair Vengeance LPX DDR4-3200' → series='Vengeance LPX'. |
| `metadata__variant` | null, string | 3,719 / 4,803 | Specific variant in the series Most RAM kits should have an empty variant — speed, CAS latency, timings, capacity, modules, and color are all stored in their own fields and are NOT variants. Only fill 'variant' when the manufacturer ships a genuine sub-model within the same (manufacturer, series, ram_type) group (separately marketed revision, regional / OEM-only spin, distinct binning tier sold under the same series name). Examples: 'G.Skill Aegis DDR4-3200 CL16 32GB (Black / Red)' → variant=''. 'G.Skill Trident Z5 Neo RGB DDR5-6000 CL30' → variant='' (RGB is captured by the 'rgb' flag and 'Neo' is part of the series). 'Corsair Vengeance LPX DDR4-3200' → variant=''. If you find yourself wanting to put speed, CAS, timings, capacity, kit count, or color into variant — stop and use the dedicated field instead. The variant must be unique within a (manufacturer, series, ram_type, manufacturer_color) group; if every kit collapses to the same value, leave it empty. |
| `module_capacity_gb` | integer, null | 4,803 / 4,803 | Capacity per module in GB. Looks for hints of this in the product name. |
| `module_count` | integer, null | 4,803 / 4,803 | Number of modules in the kit. Looks for hints of this in the product name. |
| `module_format` | null, string | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `name` | null, string | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `part_id` | null, string | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `pipeline_version` | null, string | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `power_basis` | string, null | 0 / 4,803 | Definition/test conditions of the power envelope; preserve manufacturer terminology. |
| `power_profile` | string, null | 0 / 4,803 | Operating profile for max_power_w. |
| `profile_support` | array, null | 4,803 / 4,803 | Overclocking profile support tags (xmp_only, expo_only) |
| `quality_issue_codes` | array, null | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `quality_status` | null, string | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `ram_type` | null, string | 4,803 / 4,803 | DDR generation (e.g., DDR4, DDR5) |
| `registered` | null, string | 4,785 / 4,803 | Whether the RAM is registered or unbuffered (e.g., Unbuffered, Registered, Load Reduced) |
| `rgb` | boolean, null | 4,414 / 4,803 | Whether the RAM has RGB lighting |
| `source_category` | null, string | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `source_commit` | null, string | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `source_record` | null, string | 4,803 / 4,803 | Derived/provenance column; see README_TH.md |
| `source_speed_mhz` | integer, null | 4,803 / 4,803 | The speed of the RAM in MHz (e.g., 6000, 3200). Looks for hints of this in the product name. |
| `source_weight_g` | null | 0 / 4,803 | Product weight in grams for one complete, usable unit of this exact variant. Exclude retail packaging, shipping materials, multipack totals, and load capacity. Leave unset when the product is digital, the weight is unknown, or the source does not clearly identify product weight. |
| `speed_mts` | number, null | 0 / 4,803 | Verified data rate in MT/s; never inferred from source_speed_mhz. |
| `timings` | null, string | 3,241 / 4,803 | The complete timing specification of the RAM (e.g., 30-36-36-76). Looks for hints of this in the product name. |
| `voltage_v` | integer, null, number | 1,217 / 4,803 | The operating voltage of the RAM |

## ssd: 2,500 รายการ / 46 คอลัมน์

ตัวอย่างรายการจริง โดยแสดงเฉพาะคอลัมน์หลัก:

```json
{
  "part_id": "0003d658-2e15-416c-b260-d2882258b170",
  "name": "Inland Premium 512GB SSD M.2 2280 PCIe NVMe 3.0 x4 3D NAND Internal Solid State Drive, High-Speed Read/Write Speed up to 3100 MBps and 1900 MBps, NVMe 1.3 & PCIe 3.1 Compatible",
  "storage_type": "SSD",
  "capacity_gb": 512,
  "form_factor": "M.2-2280",
  "interface": "M.2 PCIe 3.0 x4",
  "interface_family": "PCIE",
  "nvme": true
}
```

คอลัมน์ทั้งหมด:

| คอลัมน์ | ชนิดที่ schema รองรับ | non-null / รายการทั้งหมด | คำอธิบาย |
|---|---|---:|---|
| `cache_mb` | integer, null | 24 / 2,500 | The cache size of the drive in MB. |
| `capacity_gb` | integer, null | 2,500 / 2,500 | The storage capacity of the drive in GB (e.g., 4000 GB) |
| `category` | null, string | 2,500 / 2,500 | Derived/provenance column; see README_TH.md |
| `compatibility_evidence` | array | 2,500 / 2,500 | Exact-ID field evidence with source URL/date and conditions. |
| `enrichment_evidence` | array, null | 2,500 / 2,500 | Derived/provenance column; see README_TH.md |
| `form_factor` | null, string | 2,500 / 2,500 | The physical size and shape of the drive (e.g., M.2-2280, 2.5", 3.5") |
| `general_product_information__adorama_sku` | null | 0 / 2,500 | Adorama product SKU |
| `general_product_information__amazon_sku` | null | 0 / 2,500 | Amazon product SKU |
| `general_product_information__bestbuy_sku` | null | 0 / 2,500 | Best Buy product SKU |
| `general_product_information__hyte_sku` | null | 0 / 2,500 | HYTE product SKU |
| `general_product_information__ibuypower_sku` | null | 0 / 2,500 | iBuyPower product SKU |
| `general_product_information__lttstore_sku` | null | 0 / 2,500 | LTTStore product SKU |
| `general_product_information__manufacturer_url` | null, string | 20 / 2,500 | Official manufacturer product URL |
| `general_product_information__newegg_sku` | null | 0 / 2,500 | Newegg product SKU |
| `general_product_information__walmart_sku` | null | 0 / 2,500 | Walmart product SKU |
| `identifiers__identifiers` | array, null | 2,500 / 2,500 | Canonical product identifiers |
| `identifiers__retailer_listings` | array, null | 2,500 / 2,500 | Canonical retailer product listings used for pricing |
| `identifiers__version` | integer, null | 2,500 / 2,500 | Monotonically increasing identity snapshot version |
| `inherited_fields` | array, null | 2,500 / 2,500 | Derived/provenance column; see README_TH.md |
| `interface` | null, string | 2,500 / 2,500 | The interface used by the drive (e.g., M.2 PCIe 4.0 X4, SATA 6Gb/s) |
| `interface_family` | null, string | 2,492 / 2,500 | Derived/provenance column; see README_TH.md |
| `lighting` | array, null | 2,500 / 2,500 | Lighting capabilities for this product. Use RGB for non-addressable RGB, ARGB for addressable RGB, Multicolor for non-RGB multi-color lighting, Fixed for a single fixed lighting color, None when the product has no lighting, Display for configurable displays, and Fixed Color Display for displays limited to fixed colors such as black and white. |
| `manufacturer` | null, string | 2,500 / 2,500 | Derived/provenance column; see README_TH.md |
| `manufacturer_url` | null, string | 20 / 2,500 | Derived/provenance column; see README_TH.md |
| `manufacturer_verified_fields` | array, null | 2,500 / 2,500 | Derived/provenance column; see README_TH.md |
| `max_power_w` | number, null | 0 / 2,500 | Verified power envelope in W under power_profile/power_basis, not TDP or unrestricted electrical peak. |
| `metadata__last_manually_spec_verified_at` | null, string | 17 / 2,500 | ISO 8601 timestamp of when the part specs were last manually verified by a human |
| `metadata__manufacturer` | null, string | 2,500 / 2,500 | Storage manufacturer |
| `metadata__name` | null, string | 2,500 / 2,500 | Full product name |
| `metadata__part_numbers` | array, null | 2,497 / 2,500 | Array of manufacturer's part numbers/SKUs |
| `metadata__release_year` | integer, null | 61 / 2,500 | Year of release |
| `metadata__series` | null, string | 2,499 / 2,500 | Product series name The manufacturer's marketed product line / family for the drive. Manufacturer, 'capacity', 'form_factor', 'interface', 'storage_type' (SSD vs HDD), and 'nvme' are all stored separately and MUST NOT be repeated in the series. Capacity is NEVER part of the series. Examples: 'Samsung 990 Pro 2TB M.2-2280' → series='990 Pro'. 'WD_BLACK SN850X 2TB' → series='WD_BLACK SN850X' (the color tier is part of WD's marketed family name and IS part of the series for WD). 'Crucial MX500 1TB 2.5" SATA' → series='MX500'. The series stays consistent across capacity tiers of the same product line. |
| `metadata__variant` | null, string | 2,479 / 2,500 | Specific variant in the series Most drives should have an empty variant — capacity, form factor, interface, NVMe, and storage type are all stored in their own fields. The most common non-empty case is a heatsink-bundled SKU vs the bare-drive SKU of the same series + capacity. Examples: 'Samsung 990 Pro 2TB' (bare) → variant=''. 'Samsung 990 Pro 2TB with Heatsink' → variant='Heatsink'. 'Seagate FireCuda 530 1TB Heatsink (PS5)' → variant='Heatsink'. The variant must be unique within a (manufacturer, series, capacity, form_factor, interface) group; if every drive collapses to the same value, leave it empty. |
| `name` | null, string | 2,500 / 2,500 | Derived/provenance column; see README_TH.md |
| `nvme` | boolean, null | 2,500 / 2,500 | Whether the drive uses the NVMe protocol. Only applicable to SSDs |
| `part_id` | null, string | 2,500 / 2,500 | Derived/provenance column; see README_TH.md |
| `pipeline_version` | null, string | 2,500 / 2,500 | Derived/provenance column; see README_TH.md |
| `power_basis` | string, null | 0 / 2,500 | Definition/test conditions of the power envelope; preserve manufacturer terminology. |
| `power_profile` | string, null | 0 / 2,500 | Operating profile for max_power_w. |
| `quality_issue_codes` | array, null | 2,500 / 2,500 | Derived/provenance column; see README_TH.md |
| `quality_status` | null, string | 2,500 / 2,500 | Derived/provenance column; see README_TH.md |
| `source_category` | null, string | 2,500 / 2,500 | Derived/provenance column; see README_TH.md |
| `source_commit` | null, string | 2,500 / 2,500 | Derived/provenance column; see README_TH.md |
| `source_record` | null, string | 2,500 / 2,500 | Derived/provenance column; see README_TH.md |
| `source_weight_g` | null | 0 / 2,500 | Product weight in grams for one complete, usable unit of this exact variant. Exclude retail packaging, shipping materials, multipack totals, and load capacity. Leave unset when the product is digital, the weight is unknown, or the source does not clearly identify product weight. |
| `storage_type` | null, string | 2,500 / 2,500 | The type of storage drive (either HDD or SSD) |

## sshd: 22 รายการ / 46 คอลัมน์

ตัวอย่างรายการจริง โดยแสดงเฉพาะคอลัมน์หลัก:

```json
{
  "part_id": "097f4884-ad64-4c84-bec3-f81f83116e6b",
  "name": "Seagate FireCuda Compute 2TB Hybrid 2.5\" 5400 RPM SATA",
  "storage_type": "SSHD",
  "capacity_gb": 2000,
  "form_factor": "2.5\"",
  "interface": "SATA 6.0 Gb/s",
  "interface_family": "SATA",
  "nvme": false
}
```

คอลัมน์ทั้งหมด:

| คอลัมน์ | ชนิดที่ schema รองรับ | non-null / รายการทั้งหมด | คำอธิบาย |
|---|---|---:|---|
| `cache_mb` | null | 0 / 22 | The cache size of the drive in MB. |
| `capacity_gb` | integer, null | 22 / 22 | The storage capacity of the drive in GB (e.g., 4000 GB) |
| `category` | null, string | 22 / 22 | Derived/provenance column; see README_TH.md |
| `compatibility_evidence` | array | 22 / 22 | Exact-ID field evidence with source URL/date and conditions. |
| `enrichment_evidence` | array, null | 22 / 22 | Derived/provenance column; see README_TH.md |
| `form_factor` | null, string | 22 / 22 | The physical size and shape of the drive (e.g., M.2-2280, 2.5", 3.5") |
| `general_product_information__adorama_sku` | null | 0 / 22 | Adorama product SKU |
| `general_product_information__amazon_sku` | null | 0 / 22 | Amazon product SKU |
| `general_product_information__bestbuy_sku` | null | 0 / 22 | Best Buy product SKU |
| `general_product_information__hyte_sku` | null | 0 / 22 | HYTE product SKU |
| `general_product_information__ibuypower_sku` | null | 0 / 22 | iBuyPower product SKU |
| `general_product_information__lttstore_sku` | null | 0 / 22 | LTTStore product SKU |
| `general_product_information__manufacturer_url` | null | 0 / 22 | Official manufacturer product URL |
| `general_product_information__newegg_sku` | null | 0 / 22 | Newegg product SKU |
| `general_product_information__walmart_sku` | null | 0 / 22 | Walmart product SKU |
| `identifiers__identifiers` | array, null | 22 / 22 | Canonical product identifiers |
| `identifiers__retailer_listings` | array, null | 22 / 22 | Canonical retailer product listings used for pricing |
| `identifiers__version` | integer, null | 22 / 22 | Monotonically increasing identity snapshot version |
| `inherited_fields` | array, null | 22 / 22 | Derived/provenance column; see README_TH.md |
| `interface` | null, string | 22 / 22 | The interface used by the drive (e.g., M.2 PCIe 4.0 X4, SATA 6Gb/s) |
| `interface_family` | null, string | 22 / 22 | Derived/provenance column; see README_TH.md |
| `lighting` | array, null | 22 / 22 | Lighting capabilities for this product. Use RGB for non-addressable RGB, ARGB for addressable RGB, Multicolor for non-RGB multi-color lighting, Fixed for a single fixed lighting color, None when the product has no lighting, Display for configurable displays, and Fixed Color Display for displays limited to fixed colors such as black and white. |
| `manufacturer` | null, string | 22 / 22 | Derived/provenance column; see README_TH.md |
| `manufacturer_url` | null | 0 / 22 | Derived/provenance column; see README_TH.md |
| `manufacturer_verified_fields` | array, null | 22 / 22 | Derived/provenance column; see README_TH.md |
| `max_power_w` | number, null | 0 / 22 | Verified power envelope in W under power_profile/power_basis, not TDP or unrestricted electrical peak. |
| `metadata__last_manually_spec_verified_at` | null | 0 / 22 | ISO 8601 timestamp of when the part specs were last manually verified by a human |
| `metadata__manufacturer` | null, string | 22 / 22 | Storage manufacturer |
| `metadata__name` | null, string | 22 / 22 | Full product name |
| `metadata__part_numbers` | array, null | 22 / 22 | Array of manufacturer's part numbers/SKUs |
| `metadata__release_year` | null | 0 / 22 | Year of release |
| `metadata__series` | null, string | 22 / 22 | Product series name The manufacturer's marketed product line / family for the drive. Manufacturer, 'capacity', 'form_factor', 'interface', 'storage_type' (SSD vs HDD), and 'nvme' are all stored separately and MUST NOT be repeated in the series. Capacity is NEVER part of the series. Examples: 'Samsung 990 Pro 2TB M.2-2280' → series='990 Pro'. 'WD_BLACK SN850X 2TB' → series='WD_BLACK SN850X' (the color tier is part of WD's marketed family name and IS part of the series for WD). 'Crucial MX500 1TB 2.5" SATA' → series='MX500'. The series stays consistent across capacity tiers of the same product line. |
| `metadata__variant` | null, string | 22 / 22 | Specific variant in the series Most drives should have an empty variant — capacity, form factor, interface, NVMe, and storage type are all stored in their own fields. The most common non-empty case is a heatsink-bundled SKU vs the bare-drive SKU of the same series + capacity. Examples: 'Samsung 990 Pro 2TB' (bare) → variant=''. 'Samsung 990 Pro 2TB with Heatsink' → variant='Heatsink'. 'Seagate FireCuda 530 1TB Heatsink (PS5)' → variant='Heatsink'. The variant must be unique within a (manufacturer, series, capacity, form_factor, interface) group; if every drive collapses to the same value, leave it empty. |
| `name` | null, string | 22 / 22 | Derived/provenance column; see README_TH.md |
| `nvme` | boolean, null | 22 / 22 | Whether the drive uses the NVMe protocol. Only applicable to SSDs |
| `part_id` | null, string | 22 / 22 | Derived/provenance column; see README_TH.md |
| `pipeline_version` | null, string | 22 / 22 | Derived/provenance column; see README_TH.md |
| `power_basis` | string, null | 0 / 22 | Definition/test conditions of the power envelope; preserve manufacturer terminology. |
| `power_profile` | string, null | 0 / 22 | Operating profile for max_power_w. |
| `quality_issue_codes` | array, null | 22 / 22 | Derived/provenance column; see README_TH.md |
| `quality_status` | null, string | 22 / 22 | Derived/provenance column; see README_TH.md |
| `source_category` | null, string | 22 / 22 | Derived/provenance column; see README_TH.md |
| `source_commit` | null, string | 22 / 22 | Derived/provenance column; see README_TH.md |
| `source_record` | null, string | 22 / 22 | Derived/provenance column; see README_TH.md |
| `source_weight_g` | null | 0 / 22 | Product weight in grams for one complete, usable unit of this exact variant. Exclude retail packaging, shipping materials, multipack totals, and load capacity. Leave unset when the product is digital, the weight is unknown, or the source does not clearly identify product weight. |
| `storage_type` | null, string | 22 / 22 | The type of storage drive (either HDD or SSD) |

## ชุดฝึก ML: 864 แถว / 21 คอลัมน์

[เปิด dataset.json](../data/pc-builder-starter/10_ml/dataset.json)

CPU 103 รุ่น + GPU 58 รุ่น หนึ่งรุ่นอาจมีหลายแถวจาก backend/scene/OS/script ต่างกัน
ไม่ได้ใช้สินค้าทั้ง 20,961 รายการเป็นตัวอย่างฝึก โมเดลนี้ทำนาย Blender throughput ไม่ใช่ FPS

| กลุ่ม | คอลัมน์ |
|---|---|
| ตัวระบุ/บริบท (ไม่ใช่ features) | hardware_id, cohort |
| เป้าหมาย/จำนวนผลวัด (ไม่ใช่ features) | target, n_measurements |
| Numeric features 9 ช่อง | cores, threads, base_clock, boost_clock, tdp, vram, bus, release_year, memory_clock |
| Categorical features 8 ช่อง | kind, maker, architecture, memory_type, backend, scene, os, script |

target = median samples_per_minute ใน cohort เดียวกัน; นาฬิกา base_clock/boost_clock ใน feature space ใช้ GHz

ตัวอย่างแถวจริงครบทุกคอลัมน์:

```json
{
  "hardware_id": "cpu:amdryzen53500x",
  "cohort": "cpu|4.5.0|CPU|8ff812a02f720433de1403dab447be9541eecca71cc919224a7790d017c1b2ce|Windows|5a706e14279da13b2bed2dbb9e0a47c2588b9ea4f37cf8f9c7d79c8b7c634c1f",
  "target": 38.98188287756852,
  "n_measurements": 5,
  "cores": 6,
  "threads": 6,
  "base_clock": 3.6,
  "boost_clock": 4.1,
  "tdp": 65,
  "vram": null,
  "bus": null,
  "release_year": 2019,
  "memory_clock": null,
  "kind": "cpu",
  "maker": "AMD",
  "architecture": "Zen 2",
  "memory_type": "not_applicable",
  "backend": "CPU",
  "scene": "8ff812a02f720433de1403dab447be9541eecca71cc919224a7790d017c1b2ce",
  "os": "Windows",
  "script": "5a706e14279da13b2bed2dbb9e0a47c2588b9ea4f37cf8f9c7d79c8b7c634c1f"
}
```

## ตารางความสัมพันธ์เพิ่มเติม

| ตาราง | แถว | ไฟล์ |
|---|---:|---|
| cpu_motherboard_support | 0 | [rows.json](../data/pc-builder-starter/11_relations/cpu_motherboard_support/rows.json) / [schema](../data/pc-builder-starter/11_relations/cpu_motherboard_support/schema.json) |
| motherboard_slots | 23,629 | [rows.json](../data/pc-builder-starter/11_relations/motherboard_slots/rows.json) / [schema](../data/pc-builder-starter/11_relations/motherboard_slots/schema.json) |
| slot_resource_rules | 0 | [rows.json](../data/pc-builder-starter/11_relations/slot_resource_rules/rows.json) / [schema](../data/pc-builder-starter/11_relations/slot_resource_rules/schema.json) |
| benchmark_results | 864 | [rows.json](../data/pc-builder-starter/11_relations/benchmark_results/rows.json) / [schema](../data/pc-builder-starter/11_relations/benchmark_results/schema.json) |

Slot rows จาก catalog ยังไม่รับรอง manufacturer support; physical/electrical lanes ไม่ถูกเดา
CPU support/BIOS และ shared-resource rules ที่ยังไม่มีหลักฐานเป็นตารางว่าง ไม่ใช่การรับรองว่ารองรับทุกคู่
