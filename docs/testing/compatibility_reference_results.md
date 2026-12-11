# ผลประเมิน compatibility เทียบเอกสารผู้ผลิต

เป็นการตรวจข้อจำกัดรายข้อในชุดนำร่องที่เลือกเอง ไม่ใช่ความถูกต้องของเครื่องทั้งชุดหรือสินค้าทั้งตลาด

วันที่ทบทวนแหล่งข้อมูล: 2026-11-04

- ข้อที่มีคำตอบ pass/fail จากเอกสาร: 15
- ตรงกับเอกสาร: 15 ข้อ
- บอกผ่านทั้งที่ควรไม่ผ่าน: 0 ข้อ
- บอกไม่ผ่านทั้งที่ควรผ่าน: 0 ข้อ
- ยังยืนยันไม่ได้ในข้อที่มีคำตอบ: 0 ข้อ
- ไม่มีผลตรวจหรือ error: 0 ข้อ
- ความตรงกันบนข้อที่มีคำตอบ: 100.0%
- Coverage ที่ระบบตัดสิน pass/fail ได้: 100.0%
- ทดสอบการตอบ unknown เมื่อข้อมูลไม่พอ: 2/2 (แยกจาก accuracy)

## ผลรายกรณี

| กรณี | ข้อที่ตรวจ | อ้างอิง | ระบบตอบ | ตรงกัน |
|---|---|---|---|---|
| CPU กับบอร์ด socket ตรงกัน | `cpu_socket` | pass | pass | ใช่ |
| CPU กับบอร์ด socket ไม่ตรงกัน | `cpu_socket` | fail | fail | ใช่ |
| RAM DDR4 กับบอร์ด DDR4 | `ram_generation` | pass | pass | ใช่ |
| RAM DDR5 กับบอร์ด DDR4 | `ram_generation` | fail | fail | ใช่ |
| RAM สองแผงกับบอร์ดสองช่อง | `ram_slot_count` | pass | pass | ใช่ |
| RAM สี่แผงเกินบอร์ดสองช่อง | `ram_slot_count` | fail | fail | ใช่ |
| RAM 64GB ไม่เกินความจุบอร์ด | `board_memory_capacity` | pass | pass | ใช่ |
| ตัวควบคุมหน่วยความจำ CPU รองรับ DDR4 | `cpu_ram_generation` | pass | pass | ใช่ |
| บอร์ด mATX กับเคส Meshify C | `board_case_form` | pass | pass | ใช่ |
| PSU ATX กับเคสที่รองรับ ATX | `psu_case_form` | pass | pass | ใช่ |
| PSU ยาว 160mm ในพื้นที่ 175mm | `psu_length` | pass | pass | ใช่ |
| ความสูง cooler ไม่เกินเคส | `cooler_height` | pass | pass | ใช่ |
| การ์ดจอยาวเกินเคส | `gpu_length` | fail | fail | ใช่ |
| SSD M.2 หนึ่งตัวกับบอร์ดสองช่อง | `m2_slot_count` | pass | pass | ใช่ |
| SSD M.2 2280 PCIe กับช่องที่รองรับ | `m2_interface_size` | pass | pass | ใช่ |
| ไม่ได้ระบุ BIOS ที่ติดตั้ง | `cpu_support_bios` | unknown | unknown | ใช่ |
| ยังไม่ได้เลือกอุปกรณ์ครบสำหรับตรวจไฟ | `psu_power_budget` | unknown | unknown | ใช่ |

## ที่มาของ label

กำหนด expected ใน cases.json จากเอกสารผู้ผลิตก่อนรัน ไม่ได้คัดลอกคำตอบ engine มาเป็นเฉลย ผล pass จำกัดเฉพาะข้อที่ระบุใน reason เช่น socket ตรงกันไม่ยืนยัน BIOS ส่วน unknown เป็นการทดสอบนโยบายเมื่อหลักฐานไม่พอ

- [intel](https://www.intel.com/content/www/us/en/products/sku/230498/intel-core-i913900t-processor-36m-cache-up-to-5-30-ghz/specifications.html): i9-13900T: LGA1700; DDR4/DDR5 memory controller; 106W maximum turbo power at manufacturer limits. Does not establish motherboard BIOS support.
- [asus](https://www.asus.com/ph/motherboards-components/motherboards/others/b760m-ayw-wifi-d4/techspec/): B760M-AYW WIFI D4: LGA1700, two DDR4 DIMM slots, maximum 64GB, mATX, two PCIe M.2 slots accepting 2280. CPU support list must be checked separately.
- [msi](https://www.msi.com/Motherboard/A320M-PRO-VD-PLUS/Specification): A320M PRO-VD PLUS: AM4, two DDR4 slots, mATX. Not an LGA1700 board.
- [case](https://www.fractal-design.com/products/cases/meshify-series/meshify-c/meshify-c/): Meshify C FD-CA-MESH-C-BKO: supports ATX/mATX/ITX boards and ATX PSUs; cooler height 170mm, GPU length 315mm, PSU length 175mm in the stated configuration. Changed fan/radiator/cage layouts require separate checks.
- [cooler](https://www.noctua.at/en/products/nh-d15-chromax-black/specifications): NH-D15 chromax.black current page lists AM4/LGA1700 and 168mm fan-installed height. Correct mounting kit and stock fan position assumed for nominal fit only. Catalog says 165mm; revision/fan position requires review.
- [psu](https://www.corsair.com/us/en/p/psu/cp-9020200-na/rmx-series-rm850x-850-watt-80-plus-gold-fully-modular-atx-psu-cp-9020200-na): RM850x CP-9020200-NA: ATX, body length 160mm, 850W. Wattage alone does not establish full-system sufficiency or cable clearance.
- [gpu](https://www.asus.com/motherboards-components/graphics-cards/tuf-gaming/tuf-rtx4090-o24g-og-gaming/techspec/): TUF-RTX4090-O24G-OG-GAMING length 325.9mm; exceeds Meshify C 315mm stock-layout limit. 850W is a manufacturer recommendation under stated configuration, not a universal minimum.
- [ddr4](https://www.corsair.com/eu/en/p/memory/cmk64gx4m2g4000c18/vengeancea-lpx-64gb-2-x-32gb-ddr4-dram-4000mhz-c18-memory-kit-black-cmk64gx4m2g4000c18): CMK64GX4M2G4000C18: DDR4, 64GB, two 32GB modules. Generation/count/capacity fit does not establish QVL or advertised overclock speed.
  Official product title and SKU in web search result; direct page fetch returned cache miss. Lower evidence depth than full-page sources; recheck before external validation.
- [ddr5](https://www.corsair.com/us/en/p/memory/cmh64gx5m4b6600c32/vengeance-rgb-64gb-4x16gb-ddr5-dram-6600mhz-c32-memory-kit-black-cmh64gx5m4b6600c32): CMH64GX5M4B6600C32: DDR5, four 16GB modules. Does not fit a two-slot DDR4 board.
- [ssd](https://www.samsung.com/uk/memory-storage/nvme-ssd/970-evo-plus-nvme-m-2-ssd-1tb-mz-v7s1t0bw/): 970 EVO Plus 1TB: M.2 2280, PCIe Gen3 x4 NVMe. Nominal interface/length compatibility only; boot firmware and lane sharing separate.

## ข้อมูลสเปกที่ต้องทบทวน

- cooler.height_mm: catalog=165, reference=168. Current manufacturer page differs from 165mm catalog. Do not silently correct during evaluation; investigate revision/fan placement. Both are below 170mm case limit.

## ข้อจำกัดและการทำซ้ำ

- Check-level labels only; pass does not label the whole build compatible.
- Small purposive set, correlated cases and repeated parts; no population accuracy or confidence interval.
- Some devices/sources already used in development; not a blinded external holdout.
- Unknown-reference cases measure abstention policy, excluded from binary accuracy.
- No physical assembly, thermal, electrical transient, BIOS boot or game/FPS validation.
- No engine/catalog corrections made while evaluating. Source pages may change after review.

ตัวเลขนี้เป็นผลตรวจเอกสารโดยผู้จัดทำระบบ ยังต้องมีผู้ตรวจอีกคนและชุดประกอบจริงที่ไม่เคยใช้พัฒนาระบบก่อนอ้างความถูกต้องในการใช้งานจริง

รันจาก root:

```powershell
.\.tmp\python\python.exe -B scripts/testing/evaluate_compatibility_reference.py
```

JSON แนบ hash ของ reference, engine และข้อมูลที่ใช้ รวมผลรายข้อและ confusion matrix เพื่อย้อนตรวจ ไม่มีการเขียนทับ catalog หรือปรับกฎให้ตรงเฉลย
