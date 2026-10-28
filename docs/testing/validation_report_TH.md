# ผลทดสอบระบบจัดสเปค

เวลา UTC: 2026-10-28T16:47:02.156318+00:00

ผลซอฟต์แวร์: **passed** — รัน 212 เคส, ผ่าน 212, fail 0, error 0, skip 0
มี subtests เพิ่มเติม 28 กรณี; เคสเริ่มจากหมวดใดก็ได้เป็น 72 คู่หมวด ไม่ใช่ 72 กฎฮาร์ดแวร์คนละกฎ

**ความพร้อมของข้อมูลยังเป็น partial** เทสผ่านหมายถึงโค้ดทำตามเงื่อนไข ไม่ใช่ยืนยันว่าเครื่องจริงทุกชุดประกอบได้

| เป้าหมาย | ผลที่ต้องได้กลับมา | หลักฐานทดสอบ |
|---|---|---|
| เริ่มจากอุปกรณ์ใดก็ได้ | คืนตัวเลือกหมวดถัดไปที่ไม่ขัดกับชุดปัจจุบัน | 72 คู่หมวด + เพิ่มครบ 9 หมวดทีละขั้น |
| คัดก่อนเรียงประสิทธิภาพ | GPU คะแนน 999 แต่ยาวเกินต้องหาย เหลือคะแนน 240, 200 ตามลำดับ | goal02 — fixture สังเคราะห์ |
| ประเมิน PSU | fixture โหลด 389W ต้องการ 487W เมื่อเผื่อ 25%; 487 ผ่าน, 486 ไม่ผ่าน | power boundary — fixture สังเคราะห์ |
| เปลี่ยนสินค้าแล้วคิดงบใหม่ | เปลี่ยน GPU 7,000 เป็น 9,000 ยอดรวม 28,000 เหลือ 2,000 จากงบ 30,000 | goal03 — fixture สังเคราะห์ |
| ข้อมูลไม่ครบ | unknown พร้อมเหตุผล; strict ซ่อนรายการนั้น; คะแนนไม่สามารถยกสถานะเป็น pass | goal04 + missing data cases |
| ส่งข้อมูลกลับ Backend | HTTP/CLI/stdin คืน JSON ตรง contract; ข้อมูลผิดตอบ 400/413/415 | transport และ subprocess tests |
| ข้อมูลจริง/ML | schema/CSV/FK/hash ถูกต้อง คะแนน finite แยก measured/predicted และใช้ context เดียว | artifact acceptance + ML protocol + prediction guards |

ตัวเลขราคา/กำลังไฟ/คะแนนใน fixture ใช้ทดสอบซอฟต์แวร์ ไม่ใช่ผลวัดของสินค้าในร้าน

รอบนี้เพิ่ม regression tests และแก้ 4 จุด: cooler/RAM ก่อนเลือก case, cooler/board ก่อนเลือก CPU,
ราคาขัดกันที่ ID/เวลาเดียวกัน และ NaN/Infinity จากโมเดลที่ต้องไม่กลายเป็นคะแนนปลอม

## ผลแต่ละกลุ่ม

| กลุ่ม | ผ่าน | ไม่ผ่าน/skip |
|---|---:|---:|
| test_artifact_acceptance | 8 | 0 |
| test_builder_goals | 103 | 0 |
| test_builder_service | 11 | 0 |
| test_catalog_extensions | 11 | 0 |
| test_clean_catalog | 5 | 0 |
| test_cleaned_dataset | 8 | 0 |
| test_duplicate_review | 4 | 0 |
| test_enrichment | 9 | 0 |
| test_ml_protocol | 12 | 0 |
| test_pc_builder | 20 | 0 |
| test_prediction_guards | 4 | 0 |
| test_transport_and_feeds | 17 | 0 |

## การตรวจเพิ่มเติม

| การตรวจ | ผล |
|---|---|
| Python syntax in scripts/tests | passed |
| clean_catalog --check (temporary rebuild) | passed |
| Production data/artifacts unchanged by validation | passed |

## ช่องว่างข้อมูลจริง

retained 20,961 รายการ; ราคา/stock ใน feed 0 แถว

| Field | มีค่าที่ไม่ใช่ null | รายการที่มีคอลัมน์ |
|---|---:|---:|
| max_power_w | 1 | 17,802 |
| speed_mts | 0 | 4,803 |
| height_mm | 2,344 | 10,407 |
| thickness_mm | 0 | 3,361 |
| radiator_mounts | 0 | 47 |
| ram_clearance_mm | 0 | 2,243 |

จำนวนที่มีค่าไม่ใช่การรับรองว่าชุดประกอบครบหรือผ่านทดสอบโหลดจริง

ตาราง CPU support/BIOS และกฎแชร์ช่องที่ว่างยังต้องเติมหลักฐานผู้ผลิต; ราคาและ benchmark หมวดอื่นยังต้องใช้ข้อมูลจริง

ยังไม่ได้ทดสอบหน้าเว็บเดิม การประกอบจริง ความร้อน/เสียง/FPS หรือไฟกระชาก

## รายละเอียดแต่ละเคส

| เคส | เป้าหมาย/เงื่อนไข | ผล |
|---|---|---|
| test_artifact_acceptance.RealArtifactAcceptance.test_art01_all_optional_fields_and_nested_values_match_declared_schema | ตรวจ optional fields ทุกแถวทั้ง 20,961 รายการ รวม nested array และหน่วยที่ยังไม่ทราบ | passed |
| test_artifact_acceptance.RealArtifactAcceptance.test_art02_dictionary_and_coverage_have_every_column_exactly_once | ทุกคอลัมน์มี dictionary และ coverage ตรงกับค่าจริง ไม่ตกหล่นหรือซ้ำ | passed |
| test_artifact_acceptance.RealArtifactAcceptance.test_art03_all_relation_schemas_keys_and_foreign_keys | ตรวจทุกแถวของตารางความสัมพันธ์ พร้อม foreign key และไม่เดา lanes จาก source catalog | passed |
| test_artifact_acceptance.RealArtifactAcceptance.test_art04_every_relation_csv_cell_matches_json | CSV/JSON ของทุกตารางตรงกัน รวม list/object/null/boolean และ schema ของตารางว่าง | passed |
| test_artifact_acceptance.RealArtifactAcceptance.test_art05_relation_input_hashes_and_counts_are_current | ผล relation ไม่เก่ากว่า input และจำนวนแถวตรง summary | passed |
| test_artifact_acceptance.RealArtifactAcceptance.test_art06_relations_regenerate_deterministically_in_temp | สร้าง relation ใหม่ใน temp แล้วได้ JSON/CSV/schema ตรงทุก byte โดยไม่ทับชุดจริง | passed |
| test_artifact_acceptance.RealRecommendationAcceptance.test_real01_all_nine_categories_filter_against_real_case | คัดทุกหมวดจาก catalog จริง ตรวจทุก candidate ว่าไม่มี fail และ GPU ไม่เกินความยาวเคส | passed |
| test_artifact_acceptance.RealRecommendationAcceptance.test_real02_measured_and_predicted_rankings_in_comparable_context | CPU/GPU จริง: คะแนนเรียงถูก มีที่มา ค่า finite และไม่เอาคนละ workload มาเรียงรวม | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_board_memory_capacity_above | board_memory_capacity: ค่า 129 เทียบขีดจำกัด 128 ต้อง fail | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_board_memory_capacity_below | board_memory_capacity: ค่า 127 เทียบขีดจำกัด 128 ต้อง pass | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_board_memory_capacity_equal | board_memory_capacity: ค่า 128 เทียบขีดจำกัด 128 ต้อง pass | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_cooler_height_above | cooler_height: ค่า 161 เทียบขีดจำกัด 160 ต้อง fail | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_cooler_height_below | cooler_height: ค่า 159 เทียบขีดจำกัด 160 ต้อง pass | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_cooler_height_equal | cooler_height: ค่า 160 เทียบขีดจำกัด 160 ต้อง pass | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_gpu_length_above | gpu_length: ค่า 301 เทียบขีดจำกัด 300 ต้อง fail | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_gpu_length_below | gpu_length: ค่า 299 เทียบขีดจำกัด 300 ต้อง pass | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_gpu_length_equal | gpu_length: ค่า 300 เทียบขีดจำกัด 300 ต้อง pass | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_gpu_slots_above | gpu_slots: ค่า 5 เทียบขีดจำกัด 4 ต้อง fail | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_gpu_slots_below | gpu_slots: ค่า 3 เทียบขีดจำกัด 4 ต้อง pass | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_gpu_slots_equal | gpu_slots: ค่า 4 เทียบขีดจำกัด 4 ต้อง pass | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_psu_length_above | psu_length: ค่า 161 เทียบขีดจำกัด 160 ต้อง fail | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_psu_length_below | psu_length: ค่า 159 เทียบขีดจำกัด 160 ต้อง pass | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_psu_length_equal | psu_length: ค่า 160 เทียบขีดจำกัด 160 ต้อง pass | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_ram_slot_count_above | ram_slot_count: ค่า 5 เทียบขีดจำกัด 4 ต้อง fail | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_ram_slot_count_below | ram_slot_count: ค่า 3 เทียบขีดจำกัด 4 ต้อง pass | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_boundary_ram_slot_count_equal | ram_slot_count: ค่า 4 เทียบขีดจำกัด 4 ต้อง pass | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_cpu_memory_capacity_aggregate_and_module_format | test_cpu_memory_capacity_aggregate_and_module_format | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_display_path_and_required_gpu_are_not_fabricated | test_display_path_and_required_gpu_are_not_fabricated | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_m2_assignment_against_independent_bruteforce_oracle | ตรวจ 216 แบบของ SSD 3 ลูก/ช่อง 3 ช่อง เทียบการไล่ permutation อย่างอิสระ | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_missing_power_connector_counts_not_treated_as_zero | test_missing_power_connector_counts_not_treated_as_zero | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_power_exact_headroom_boundary_and_missing_load | โหลด 389W เผื่อ 25% ต้องการ 487W; 486W fail และข้อมูลขาดต้อง unknown | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_power_profile_not_assumed_active | configured_limit/measured_peak ไม่ถือเป็นกำลังไฟโรงงานที่ยืนยันแล้ว | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_regression01_ram_clearance_checked_before_case_selected | เลือก RAM สูง 45 mm กับ cooler รองรับ 40 mm ต้องตัดออกได้แม้ยังไม่เลือกเคส | passed |
| test_builder_goals.BoundaryAndRegressionTests.test_regression02_board_filters_cooler_without_cpu | เลือกบอร์ด AM5 ก่อน: cooler ที่รองรับเฉพาะ LGA1700 ต้องไม่ปรากฏ | passed |
| test_builder_goals.GoalWorkflows.test_goal01_build_step_by_step_recomputes_all_components | เพิ่มครบ 9 หมวด: ทุกชิ้นผ่านกฎที่รู้ และข้อที่ไม่มีหลักฐานยังเป็น unknown | passed |
| test_builder_goals.GoalWorkflows.test_goal02_fastest_incompatible_gpu_is_never_recommended | GPU คะแนน 999 แต่ยาวเกินเคสต้องหายจากผลลัพธ์; ตัวที่ใส่ได้เรียง 240 > 200 | passed |
| test_builder_goals.GoalWorkflows.test_goal03_replacement_does_not_double_charge_budget | เปลี่ยน GPU ราคา 7,000 เป็น 9,000: รวม 28,000 และเหลือ 2,000 ไม่คิด GPU เก่าซ้ำ | passed |
| test_builder_goals.GoalWorkflows.test_goal04_strict_filter_does_not_certify_unknown_full_build | strict ซ่อนตัวที่ยังมี unknown; pass ของชุดย่อยยังรายงานหมวดที่ขาด | passed |
| test_builder_goals.GoalWorkflows.test_goal05_order_and_input_immutability | เปลี่ยนลำดับการเลือก 30 แบบได้ผลเดิมและไม่แก้สเปก/รายการเดิม | passed |
| test_builder_goals.GoalWorkflows.test_start_case_to_cpu | เริ่มจาก case แล้วเลือก cpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_case_to_cpu_cooler | เริ่มจาก case แล้วเลือก cpu_cooler: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_case_to_gpu | เริ่มจาก case แล้วเลือก gpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_case_to_hdd | เริ่มจาก case แล้วเลือก hdd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_case_to_motherboard | เริ่มจาก case แล้วเลือก motherboard: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_case_to_psu | เริ่มจาก case แล้วเลือก psu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_case_to_ram | เริ่มจาก case แล้วเลือก ram: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_case_to_ssd | เริ่มจาก case แล้วเลือก ssd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_cooler_to_case | เริ่มจาก cpu_cooler แล้วเลือก case: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_cooler_to_cpu | เริ่มจาก cpu_cooler แล้วเลือก cpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_cooler_to_gpu | เริ่มจาก cpu_cooler แล้วเลือก gpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_cooler_to_hdd | เริ่มจาก cpu_cooler แล้วเลือก hdd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_cooler_to_motherboard | เริ่มจาก cpu_cooler แล้วเลือก motherboard: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_cooler_to_psu | เริ่มจาก cpu_cooler แล้วเลือก psu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_cooler_to_ram | เริ่มจาก cpu_cooler แล้วเลือก ram: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_cooler_to_ssd | เริ่มจาก cpu_cooler แล้วเลือก ssd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_to_case | เริ่มจาก cpu แล้วเลือก case: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_to_cpu_cooler | เริ่มจาก cpu แล้วเลือก cpu_cooler: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_to_gpu | เริ่มจาก cpu แล้วเลือก gpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_to_hdd | เริ่มจาก cpu แล้วเลือก hdd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_to_motherboard | เริ่มจาก cpu แล้วเลือก motherboard: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_to_psu | เริ่มจาก cpu แล้วเลือก psu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_to_ram | เริ่มจาก cpu แล้วเลือก ram: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_cpu_to_ssd | เริ่มจาก cpu แล้วเลือก ssd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_gpu_to_case | เริ่มจาก gpu แล้วเลือก case: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_gpu_to_cpu | เริ่มจาก gpu แล้วเลือก cpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_gpu_to_cpu_cooler | เริ่มจาก gpu แล้วเลือก cpu_cooler: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_gpu_to_hdd | เริ่มจาก gpu แล้วเลือก hdd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_gpu_to_motherboard | เริ่มจาก gpu แล้วเลือก motherboard: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_gpu_to_psu | เริ่มจาก gpu แล้วเลือก psu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_gpu_to_ram | เริ่มจาก gpu แล้วเลือก ram: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_gpu_to_ssd | เริ่มจาก gpu แล้วเลือก ssd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_hdd_to_case | เริ่มจาก hdd แล้วเลือก case: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_hdd_to_cpu | เริ่มจาก hdd แล้วเลือก cpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_hdd_to_cpu_cooler | เริ่มจาก hdd แล้วเลือก cpu_cooler: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_hdd_to_gpu | เริ่มจาก hdd แล้วเลือก gpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_hdd_to_motherboard | เริ่มจาก hdd แล้วเลือก motherboard: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_hdd_to_psu | เริ่มจาก hdd แล้วเลือก psu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_hdd_to_ram | เริ่มจาก hdd แล้วเลือก ram: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_hdd_to_ssd | เริ่มจาก hdd แล้วเลือก ssd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_motherboard_to_case | เริ่มจาก motherboard แล้วเลือก case: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_motherboard_to_cpu | เริ่มจาก motherboard แล้วเลือก cpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_motherboard_to_cpu_cooler | เริ่มจาก motherboard แล้วเลือก cpu_cooler: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_motherboard_to_gpu | เริ่มจาก motherboard แล้วเลือก gpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_motherboard_to_hdd | เริ่มจาก motherboard แล้วเลือก hdd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_motherboard_to_psu | เริ่มจาก motherboard แล้วเลือก psu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_motherboard_to_ram | เริ่มจาก motherboard แล้วเลือก ram: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_motherboard_to_ssd | เริ่มจาก motherboard แล้วเลือก ssd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_psu_to_case | เริ่มจาก psu แล้วเลือก case: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_psu_to_cpu | เริ่มจาก psu แล้วเลือก cpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_psu_to_cpu_cooler | เริ่มจาก psu แล้วเลือก cpu_cooler: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_psu_to_gpu | เริ่มจาก psu แล้วเลือก gpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_psu_to_hdd | เริ่มจาก psu แล้วเลือก hdd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_psu_to_motherboard | เริ่มจาก psu แล้วเลือก motherboard: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_psu_to_ram | เริ่มจาก psu แล้วเลือก ram: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_psu_to_ssd | เริ่มจาก psu แล้วเลือก ssd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ram_to_case | เริ่มจาก ram แล้วเลือก case: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ram_to_cpu | เริ่มจาก ram แล้วเลือก cpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ram_to_cpu_cooler | เริ่มจาก ram แล้วเลือก cpu_cooler: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ram_to_gpu | เริ่มจาก ram แล้วเลือก gpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ram_to_hdd | เริ่มจาก ram แล้วเลือก hdd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ram_to_motherboard | เริ่มจาก ram แล้วเลือก motherboard: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ram_to_psu | เริ่มจาก ram แล้วเลือก psu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ram_to_ssd | เริ่มจาก ram แล้วเลือก ssd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ssd_to_case | เริ่มจาก ssd แล้วเลือก case: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ssd_to_cpu | เริ่มจาก ssd แล้วเลือก cpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ssd_to_cpu_cooler | เริ่มจาก ssd แล้วเลือก cpu_cooler: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ssd_to_gpu | เริ่มจาก ssd แล้วเลือก gpu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ssd_to_hdd | เริ่มจาก ssd แล้วเลือก hdd: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ssd_to_motherboard | เริ่มจาก ssd แล้วเลือก motherboard: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ssd_to_psu | เริ่มจาก ssd แล้วเลือก psu: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_goals.GoalWorkflows.test_start_ssd_to_ram | เริ่มจาก ssd แล้วเลือก ram: ต้องคืนชิ้นที่ผ่านกฎที่ตรวจได้ | passed |
| test_builder_service.RealScorerTests.test_api08_artifact_split_integrity_and_real_predictions | test_api08_artifact_split_integrity_and_real_predictions | passed |
| test_builder_service.RealScorerTests.test_api09_real_evidence_loaded_and_cpu_default_power | test_api09_real_evidence_loaded_and_cpu_default_power | passed |
| test_builder_service.RealScorerTests.test_api10_no_unsupported_domain_prediction_or_measurement_overwrite | test_api10_no_unsupported_domain_prediction_or_measurement_overwrite | passed |
| test_builder_service.RealScorerTests.test_api11_tampered_model_rejected_before_loading | test_api11_tampered_model_rejected_before_loading | passed |
| test_builder_service.ServiceTests.test_api01_whole_selection_measured_context_and_pagination | test_api01_whole_selection_measured_context_and_pagination | passed |
| test_builder_service.ServiceTests.test_api02_invalid_requests_and_no_spec_injection | test_api02_invalid_requests_and_no_spec_injection | passed |
| test_builder_service.ServiceTests.test_api03_price_missing_remains_unknown_no_fake_budget | test_api03_price_missing_remains_unknown_no_fake_budget | passed |
| test_builder_service.ServiceTests.test_api04_sourced_evidence_does_not_mutate_catalog_and_identity_guard | test_api04_sourced_evidence_does_not_mutate_catalog_and_identity_guard | passed |
| test_builder_service.ServiceTests.test_api05_offer_freshness_budget_and_stock | test_api05_offer_freshness_budget_and_stock | passed |
| test_builder_service.ServiceTests.test_api06_m2_unknown_range_is_not_rejection | test_api06_m2_unknown_range_is_not_rejection | passed |
| test_builder_service.ServiceTests.test_api07_http_roundtrip_and_bad_json | test_api07_http_roundtrip_and_bad_json | passed |
| test_catalog_extensions.ExtensionTests.test_ext01_nullable_fields_have_real_contract_and_reject_invalid_values | test_ext01_nullable_fields_have_real_contract_and_reject_invalid_values | passed |
| test_catalog_extensions.ExtensionTests.test_ext02_ram_rate_never_inferred_and_sodimm_canonical | test_ext02_ram_rate_never_inferred_and_sodimm_canonical | passed |
| test_catalog_extensions.ExtensionTests.test_ext03_nested_evidence_identity_and_idempotence | test_ext03_nested_evidence_identity_and_idempotence | passed |
| test_catalog_extensions.ExtensionTests.test_ext04_selected_radiator_layout_changes_fit | test_ext04_selected_radiator_layout_changes_fit | passed |
| test_catalog_extensions.ExtensionTests.test_ext05_ram_cooler_clearance_and_12v_connector | test_ext05_ram_cooler_clearance_and_12v_connector | passed |
| test_catalog_extensions.RelationTests.test_rel01_missing_tables_do_not_invent_cpu_support | test_rel01_missing_tables_do_not_invent_cpu_support | passed |
| test_catalog_extensions.RelationTests.test_rel02_qvl_minimum_is_not_lexicographically_compared | test_rel02_qvl_minimum_is_not_lexicographically_compared | passed |
| test_catalog_extensions.RelationTests.test_rel03_slot_disabled_and_double_booking | test_rel03_slot_disabled_and_double_booking | passed |
| test_catalog_extensions.RelationTests.test_rel04_empty_tables_export_schema_json_csv | test_rel04_empty_tables_export_schema_json_csv | passed |
| test_catalog_extensions.RelationTests.test_rel05_generic_benchmark_rejects_mixed_context | test_rel05_generic_benchmark_rejects_mixed_context | passed |
| test_catalog_extensions.RelationTests.test_rel06_api_can_rank_storage_with_verified_lower_is_better_score | test_rel06_api_can_rank_storage_with_verified_lower_is_better_score | passed |
| test_clean_catalog.CleaningTests.test_conditional_cooler_issues_use_source_field_paths | test_conditional_cooler_issues_use_source_field_paths | passed |
| test_clean_catalog.CleaningTests.test_reclassification_removes_stale_generated_files_only | test_reclassification_removes_stale_generated_files_only | passed |
| test_clean_catalog.CleaningTests.test_release_year_rejects_typo_zero_and_wrong_types | test_release_year_rejects_typo_zero_and_wrong_types | passed |
| test_clean_catalog.CleaningTests.test_socket_does_not_merge_different_platforms | test_socket_does_not_merge_different_platforms | passed |
| test_clean_catalog.CleaningTests.test_zero_measurement_and_connector_multiplicity | test_zero_measurement_and_connector_multiplicity | passed |
| test_cleaned_dataset.CleanedDatasetTests.test_tc01_counts_match_summary | TC01: Retained category counts and totals match the report. | passed |
| test_cleaned_dataset.CleanedDatasetTests.test_tc02_partition_has_no_lost_or_repeated_ids | TC02: Every source ID occurs once in retained or excluded data. | passed |
| test_cleaned_dataset.CleanedDatasetTests.test_tc03_retained_records_have_no_quality_flags | TC03: No flagged record remains in the active catalog. | passed |
| test_cleaned_dataset.CleanedDatasetTests.test_tc04_exclusions_have_matching_audit_reasons | TC04: Every exclusion is explained by the issue audit, and vice versa. | passed |
| test_cleaned_dataset.CleanedDatasetTests.test_tc05_records_conform_to_published_schema | TC05: All rows have the declared columns and allowed JSON types. | passed |
| test_cleaned_dataset.CleanedDatasetTests.test_tc06_csv_matches_json_without_losing_lists_or_zeroes | TC06: CSV cells preserve JSON values, ordering, lists and objects. | passed |
| test_cleaned_dataset.CleanedDatasetTests.test_tc07_provenance_points_to_original_records | TC07: IDs, source category, commit and raw references stay traceable. | passed |
| test_cleaned_dataset.CleanedDatasetTests.test_tc08_no_stale_or_partial_category_outputs | TC08: Generated JSON/CSV/schema files exist for the same categories. | passed |
| test_duplicate_review.DuplicateReviewTests.test_family_number_does_not_merge_capacities | test_family_number_does_not_merge_capacities | passed |
| test_duplicate_review.DuplicateReviewTests.test_metadata_differences_do_not_change_spec_comparison | test_metadata_differences_do_not_change_spec_comparison | passed |
| test_duplicate_review.DuplicateReviewTests.test_missing_value_and_equal_objects_are_not_a_conflict | test_missing_value_and_equal_objects_are_not_a_conflict | passed |
| test_duplicate_review.DuplicateReviewTests.test_missing_value_is_not_confirmed_variant | test_missing_value_is_not_confirmed_variant | passed |
| test_enrichment.EnrichmentTests.test_conflicting_donors_stay_unknown | test_conflicting_donors_stay_unknown | passed |
| test_enrichment.EnrichmentTests.test_connector_map_preserves_zero_counts_and_variant_guard | test_connector_map_preserves_zero_counts_and_variant_guard | passed |
| test_enrichment.EnrichmentTests.test_cpu_tdp_requires_complete_variant_signature | test_cpu_tdp_requires_complete_variant_signature | passed |
| test_enrichment.EnrichmentTests.test_exact_identity_fill_keeps_input_unchanged | test_exact_identity_fill_keeps_input_unchanged | passed |
| test_enrichment.EnrichmentTests.test_manufacturer_override_rejects_wrong_sku | test_manufacturer_override_rejects_wrong_sku | passed |
| test_enrichment.EnrichmentTests.test_reference_catalog_requires_complete_unambiguous_configuration | test_reference_catalog_requires_complete_unambiguous_configuration | passed |
| test_enrichment.EnrichmentTests.test_reference_rule_respects_memory_variant_and_existing_values | test_reference_rule_respects_memory_variant_and_existing_values | passed |
| test_enrichment.EnrichmentTests.test_same_name_different_part_is_not_donor | test_same_name_different_part_is_not_donor | passed |
| test_enrichment.EnrichmentTests.test_support_list_order_does_not_create_donor_conflict | test_support_list_order_does_not_create_donor_conflict | passed |
| test_ml_protocol.MLProtocolTests.test_ml01_name_matching_preserves_meaningful_model_suffixes | test_ml01_name_matching_preserves_meaningful_model_suffixes | passed |
| test_ml_protocol.MLProtocolTests.test_ml02_gpu_ambiguity_checked_against_all_source_variants | test_ml02_gpu_ambiguity_checked_against_all_source_variants | passed |
| test_ml_protocol.MLProtocolTests.test_ml03_target_is_measured_throughput_not_a_spec_formula | test_ml03_target_is_measured_throughput_not_a_spec_formula | passed |
| test_ml_protocol.MLProtocolTests.test_ml04_multi_gpu_results_are_not_single_card_labels | test_ml04_multi_gpu_results_are_not_single_card_labels | passed |
| test_ml_protocol.MLProtocolTests.test_ml05_cpu_thread_and_socket_controls | test_ml05_cpu_thread_and_socket_controls | passed |
| test_ml_protocol.MLProtocolTests.test_ml06_versions_and_incomplete_context_are_rejected | test_ml06_versions_and_incomplete_context_are_rejected | passed |
| test_ml_protocol.MLProtocolTests.test_ml07_group_split_is_reproducible_and_disjoint | test_ml07_group_split_is_reproducible_and_disjoint | passed |
| test_ml_protocol.MLProtocolTests.test_ml08_features_exclude_targets_and_identity | test_ml08_features_exclude_targets_and_identity | passed |
| test_ml_protocol.MLProtocolTests.test_ml09_second_model_requires_predeclared_validation_gain | test_ml09_second_model_requires_predeclared_validation_gain | passed |
| test_ml_protocol.MLProtocolTests.test_ml10_nonpositive_or_nonfinite_targets_are_rejected | test_ml10_nonpositive_or_nonfinite_targets_are_rejected | passed |
| test_ml_protocol.MLProtocolTests.test_ml11_experiment_contains_all_requested_models_and_metrics | test_ml11_experiment_contains_all_requested_models_and_metrics | passed |
| test_ml_protocol.MLProtocolTests.test_ml12_saved_predictions_only_use_the_declared_holdout | test_ml12_saved_predictions_only_use_the_declared_holdout | passed |
| test_pc_builder.PCBuilderTests.test_pc01_socket_mismatch_and_bios_unknown | test_pc01_socket_mismatch_and_bios_unknown | passed |
| test_pc_builder.PCBuilderTests.test_pc02_ram_generation_slots_and_capacity | test_pc02_ram_generation_slots_and_capacity | passed |
| test_pc_builder.PCBuilderTests.test_pc03_case_rejects_large_board_gpu_and_psu | test_pc03_case_rejects_large_board_gpu_and_psu | passed |
| test_pc_builder.PCBuilderTests.test_pc04_cooler_mount_height_and_liquid_unknown | test_pc04_cooler_mount_height_and_liquid_unknown | passed |
| test_pc_builder.PCBuilderTests.test_pc05_psu_tdp_is_not_maximum_and_connectors_count | test_pc05_psu_tdp_is_not_maximum_and_connectors_count | passed |
| test_pc_builder.PCBuilderTests.test_pc06_full_build_power_with_verified_loads_headroom | test_pc06_full_build_power_with_verified_loads_headroom | passed |
| test_pc_builder.PCBuilderTests.test_pc07_sata_resources_aggregate | test_pc07_sata_resources_aggregate | passed |
| test_pc_builder.PCBuilderTests.test_pc08_missing_measurement_never_passes | test_pc08_missing_measurement_never_passes | passed |
| test_pc_builder.PCBuilderTests.test_pc09_selection_order_invariant | test_pc09_selection_order_invariant | passed |
| test_pc_builder.PCBuilderTests.test_pc10_candidates_check_whole_build_and_replace | test_pc10_candidates_check_whole_build_and_replace | passed |
| test_pc_builder.PCBuilderTests.test_pc11_sort_scores_unknown_separate_strict_and_null | test_pc11_sort_scores_unknown_separate_strict_and_null | passed |
| test_pc_builder.PCBuilderTests.test_pc12_input_validation_and_empty_selection | test_pc12_input_validation_and_empty_selection | passed |
| test_pc_builder.PCBuilderTests.test_pc13_mixed_kits_and_back_connector_unknown | test_pc13_mixed_kits_and_back_connector_unknown | passed |
| test_pc_builder.PCBuilderTests.test_pc14_m2_count_and_interface_pending | test_pc14_m2_count_and_interface_pending | passed |
| test_pc_builder.PCBuilderTests.test_pc15_cpu_qvl_evidence_and_bios_both_required | test_pc15_cpu_qvl_evidence_and_bios_both_required | passed |
| test_pc_builder.PCBuilderTests.test_pc16_start_from_psu_and_electrical_lanes_not_physical_size | test_pc16_start_from_psu_and_electrical_lanes_not_physical_size | passed |
| test_pc_builder.PCBuilderTests.test_pc17_m2_assignment_not_greedy_and_interface_mismatch | test_pc17_m2_assignment_not_greedy_and_interface_mismatch | passed |
| test_pc_builder.PCBuilderTests.test_pc18_partial_known_power_and_bios_versions | test_pc18_partial_known_power_and_bios_versions | passed |
| test_pc_builder.PCBuilderTests.test_pc19_replace_one_storage_and_display_path | test_pc19_replace_one_storage_and_display_path | passed |
| test_pc_builder.PCBuilderTests.test_pc20_additional_eps_is_not_automatically_required | test_pc20_additional_eps_is_not_automatically_required | passed |
| test_prediction_guards.PredictionGuards.test_pred01_log_prediction_returns_original_units | test_pred01_log_prediction_returns_original_units | passed |
| test_prediction_guards.PredictionGuards.test_pred03_essential_missing_and_ood_values_skip_inference | test_pred03_essential_missing_and_ood_values_skip_inference | passed |
| test_prediction_guards.PredictionGuards.test_pred04_measurement_wins_and_unknown_context_does_not_predict | test_pred04_measurement_wins_and_unknown_context_does_not_predict | passed |
| test_prediction_guards.PredictionGuards.test_regression_pred02_nonfinite_prediction_must_not_become_a_fake_score | โมเดลคืน NaN/Infinity ต้องไม่สร้างคะแนนศูนย์หรือคะแนนสูงปลอมหลัง clamp | passed |
| test_transport_and_feeds.FeedSemanticsTests.test_feed01_exact_seven_day_boundary | test_feed01_exact_seven_day_boundary | passed |
| test_transport_and_feeds.FeedSemanticsTests.test_feed02_invalid_prices_stock_and_dates | test_feed02_invalid_prices_stock_and_dates | passed |
| test_transport_and_feeds.FeedSemanticsTests.test_feed03_latest_observation_wins_independent_of_order | test_feed03_latest_observation_wins_independent_of_order | passed |
| test_transport_and_feeds.FeedSemanticsTests.test_feed05_out_of_stock_and_unknown_prices_do_not_pass_stock_filter | test_feed05_out_of_stock_and_unknown_prices_do_not_pass_stock_filter | passed |
| test_transport_and_feeds.FeedSemanticsTests.test_regression_feed04_equal_timestamp_conflict_rejected | ราคาสองค่าของ ID/เวลาเดียวกันต้องแจ้งขัดแย้ง ไม่เลือกตามลำดับบรรทัด | passed |
| test_transport_and_feeds.HTTPContractTests.test_http01_all_get_endpoints | test_http01_all_get_endpoints | passed |
| test_transport_and_feeds.HTTPContractTests.test_http02_post_matches_application_results | test_http02_post_matches_application_results | passed |
| test_transport_and_feeds.HTTPContractTests.test_http03_query_rejections | test_http03_query_rejections | passed |
| test_transport_and_feeds.HTTPContractTests.test_http04_oversized_body_is_413 | test_http04_oversized_body_is_413 | passed |
| test_transport_and_feeds.HTTPContractTests.test_http05_nonfinite_and_invalid_utf8_are_400 | test_http05_nonfinite_and_invalid_utf8_are_400 | passed |
| test_transport_and_feeds.HTTPContractTests.test_http06_missing_or_negative_content_length | test_http06_missing_or_negative_content_length | passed |
| test_transport_and_feeds.HTTPContractTests.test_http07_content_type_and_unknown_routes | test_http07_content_type_and_unknown_routes | passed |
| test_transport_and_feeds.HTTPContractTests.test_http08_internal_errors_have_no_trace_or_paths | test_http08_internal_errors_have_no_trace_or_paths | passed |
| test_transport_and_feeds.HTTPContractTests.test_http09_invalid_build_options_and_workload_rejected | test_http09_invalid_build_options_and_workload_rejected | passed |
| test_transport_and_feeds.SubprocessAdapterTests.test_subprocess01_bridge_success_real_catalog_and_utf8 | test_subprocess01_bridge_success_real_catalog_and_utf8 | passed |
| test_transport_and_feeds.SubprocessAdapterTests.test_subprocess02_bridge_rejects_bad_requests_and_large_body | test_subprocess02_bridge_rejects_bad_requests_and_large_body | passed |
| test_transport_and_feeds.SubprocessAdapterTests.test_subprocess03_cli_real_ids_and_json_file | test_subprocess03_cli_real_ids_and_json_file | passed |

[ผล JSON ทุกเคส](validation_results.json) · [request/expected/actual ของสถานการณ์](scenario_results.json) · [JUnit](junit.xml)

รันซ้ำ: `.tmp/python/python.exe -B scripts/testing/run_validation.py`
