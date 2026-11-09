# ผลตรวจ 15 รายการที่เดิมยังหาชุดไม่พบ

ตรวจคู่ที่เกี่ยวข้องครบทุกตัวในแคตตาล็อกปัจจุบัน และดูผลค้นหาชุดใหม่ ไม่ตีความว่าไม่มีชุดตัวอย่างแล้วสินค้าจะใช้ไม่ได้จริง

| สินค้า | ผลตรวจ |
|---|---|
| AMD Ryzen Threadripper 7970X | ค่า RAM สูงสุด 1 GB น่าสงสัย ยังไม่ใช้การเดาแก้ค่า |
| Cooler Master Wraith Ripper Threadripper TR4 CPU Air Cooler | ไม่มีคู่บางหมวดตามข้อมูลและกฎปัจจุบัน |
| Arctic Liquid Freezer WS360-4710 | ไม่มีคู่บางหมวดตามข้อมูลและกฎปัจจุบัน |
| Arctic Liquid Freezer WS360-SP5 | ไม่มีคู่บางหมวดตามข้อมูลและกฎปัจจุบัน |
| MSI MPG Z390M GAMING EDGE AC LGA 1151 (300 Series) Intel Z390 SATA 6Gb/s Micro ATX Intel Motherboard | ไม่มีคู่บางหมวดตามข้อมูลและกฎปัจจุบัน |
| ASUS PRIME H570-PLUS LGA1200 (Intel® 11th/10th Gen) ATX motherboard (PCIe 4.0, 8 power stages, HDMI, DVI, DisplayPort, dual M.2, Intel 1Gb LAN, USB 3.2 Gen 2 Type-C®, Thunderbolt™ 4) | แก้ข้อมูลแล้ว หาชุดตัวอย่างได้ |
| Gigabyte B365M DS3H | ไม่มีคู่บางหมวดตามข้อมูลและกฎปัจจุบัน |
| MSIMEGZ390GODLIKE | ไม่มีคู่บางหมวดตามข้อมูลและกฎปัจจุบัน |
| ASUS Pro WS TRX50-SAGE WIFI | ค่า RAM สูงสุด 1 GB น่าสงสัย ยังไม่ใช้การเดาแก้ค่า |
| Lian Li SP Platinum 1000W Black SP1000P | ไม่มีคู่บางหมวดตามข้อมูลและกฎปัจจุบัน |
| Lian Li SP Platinum 850W Black SP0850P | ไม่มีคู่บางหมวดตามข้อมูลและกฎปัจจุบัน |
| Lian Li SP Platinum 850W White SP0850P | ไม่มีคู่บางหมวดตามข้อมูลและกฎปัจจุบัน |
| Seasonic G12 GM-650 (2024) | แก้ข้อมูลแล้ว หาชุดตัวอย่างได้ |
| NZXT C850 (2026) SFX Gold | ไม่มีคู่บางหมวดตามข้อมูลและกฎปัจจุบัน |
| Lian Li SP Platinum 1000W White SP1000P | ไม่มีคู่บางหมวดตามข้อมูลและกฎปัจจุบัน |

## ข้อมูลที่แก้พร้อมหลักฐาน

- PRIME H570-PLUS: RAM สูงสุด 1 → 128 GB ตาม [Kingston รุ่นตรง](https://www.kingston.com/en/memory/search/model/102513/asus-prime-h570-plus) ไม่รับรอง BIOS หรือความเร็ว XMP
- G12 GM-650: รูปแบบติดตั้ง ATX/EPS → ATX ตาม [Seasonic](https://seasonic.com/g12-gm/) เฉพาะ ID นี้ ชื่อ MPN FOCUS ที่ปะปนยังต้องตรวจตัวตนก่อนใช้ข้อมูลสายไฟร่วมกัน
- Threadripper 7970X และ TRX50-SAGE ยังมีค่า 1 GB ที่ต้องทบทวนร่วมกับข้อกำหนด RDIMM ไม่แก้เป็น 1 TB แล้วถือว่า DDR5 ทั่วไปใช้ได้ รุ่นบอร์ดยังต้องตรวจ SSI-CEB กับเคสด้วย
- Cooler ที่ไม่มีคู่ socket, บอร์ด LGA1151 และ PSU SFX ยังเก็บไว้ ไม่เดาว่า socket ใกล้เคียงหรือเคส ATX จะรองรับโดยไม่มีชุดยึดที่ยืนยัน

## ลำดับข้อค้างในชุดตัวอย่าง

| กฎ | จำนวนชุดตัวอย่างที่ติด | จำนวนชิ้นส่วนไม่ซ้ำที่ถูกอ้างในข้อค้าง |
|---|---:|---:|
| cooling_capacity | 2839 | 540 |
| psu_power_budget | 2839 | 2839 |
| cooler_ram_clearance | 2839 | 887 |
| cpu_support_bios | 2839 | 811 |
| m2_key_shared_resources | 2832 | 702 |
| radiator_fit | 2738 | 303 |
| gpu_clearance | 2177 | 998 |
| gpu_slot_resources | 2177 | 1610 |
| ram_module_format | 1233 | 1130 |
| psu_length | 1202 | 11 |
| gpu_12v_2x6 | 465 | 238 |
| cpu_power_connectors | 261 | 256 |
| gpu_pcie_slot | 233 | 221 |
| board_main_power | 139 | 133 |
| display_path | 107 | 109 |
| gpu_power_connectors | 97 | 99 |
| gpu_12vhpwr | 91 | 92 |
| sata_shared_resources | 18 | 20 |
| m2_interface_size | 14 | 15 |
| gpu_slots | 4 | 5 |
| ram_ecc_registered | 4 | 6 |

จำนวนชุดตัวอย่างมีการใช้ชิ้นส่วนซ้ำ จึงไม่ใช่จำนวนสินค้าที่ข้อมูลขาดจริง จำนวนชิ้นส่วนที่ถูกอ้างรวมคู่ที่เกี่ยวข้องด้วย ไม่ได้หมายความว่าทุกชิ้นในคู่นั้นขาดข้อมูล

ต้องเติม CPU support/BIOS ที่ติดตั้งจริง, ระยะ cooler–RAM, ความร้อนตาม CPU/power limits, โหลดไฟสูงสุด, และตำแหน่งสล็อต/หม้อน้ำจากคู่มือเฉพาะรุ่น การตรวจครั้งนี้ไม่สร้างหลักฐานแทนข้อมูลที่ขาด

รายละเอียดรายคู่และ ID ที่ควรตรวจต่อ: [blocked_products_review.json](blocked_products_review.json)
