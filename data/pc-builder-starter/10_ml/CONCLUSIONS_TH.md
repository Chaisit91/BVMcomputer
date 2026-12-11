# ผลทดลอง ML วันที่ 2026-10-28

ทดลองจริงครบ 8 กลุ่มโมเดล: Dummy, Ridge, KNN, Random Forest, CatBoost, LightGBM, CatBoostRanker และ LightGBMRanker
ข้อมูลจับคู่ได้ CPU 103 รุ่น และ GPU 58 รุ่น รวม 864 hardware/cohort rows จาก Blender 4.5.0 ใช้ค่ากลางจาก submission จริงอย่างน้อย 5 ครั้งต่อรุ่น/เงื่อนไข
ทดสอบ 3 hardware-group splits แต่ละ split มี 99 รุ่นฝึก, 31 รุ่น validation และ 31 รุ่น test รุ่นเดียวกันไม่ข้ามฝั่ง

## โมเดลทำนายคะแนนรวม CPU/GPU

| โมเดล | Test log-RMSE เฉลี่ย ± SD (ต่ำดีกว่า) | MAE เฉลี่ย (samples/minute) |
|---|---:|---:|
| CatBoost | 0.2646 ± 0.0357 | 64.95 |
| Ridge | 0.3270 ± 0.0545 | 105.07 |
| LightGBM | 0.3384 ± 0.0179 | 76.53 |
| KNN | 0.3566 ± 0.0895 | 88.80 |
| Random Forest | 0.3616 ± 0.0297 | 88.90 |
| Dummy | 1.2196 ± 0.1100 | 363.76 |

CatBoost ถูกเลือกจาก validation เป็น pooled model ที่ดีที่สุดทั้ง 3 split และมี test log-RMSE เฉลี่ยต่ำที่สุดในกลุ่ม pooled ที่ทดลองนี้ ไม่ใช่ข้อสรุปว่าชนะทุกข้อมูลหรือทุกงาน
ถ้าแยก CPU อย่างเดียว Ridge มี test log-RMSE เฉลี่ย 0.1253 ใกล้กับ CatBoost 0.1287 จึงยังไม่ควรอ้างความแตกต่างอย่างมั่นใจจากข้อมูลเพียงชุดนี้

## งานจัดอันดับ

| วิธี | Test NDCG@10 เฉลี่ย |
|---|---:|
| ใช้คะแนนจาก CatBoost regressor แบบ pooled เรียงลำดับ | 0.9982 |
| CatBoostRanker | 0.9965 |
| LightGBMRanker | 0.9933 |

ทั้งหมดจัดอันดับ throughput งานเรนเดอร์ ภายใน cohort เดียวกัน NDCG ไม่ใช่เปอร์เซ็นต์ความแม่นยำ และบาง cohort มีอุปกรณ์ทดสอบน้อยกว่า 10 รุ่น
ยังไม่มีหลักฐานว่าต้องเพิ่มโมเดล ranker แยกสำหรับงานเรียง benchmark นี้ และผลนี้ยังไม่ทดสอบความชอบผู้ใช้หรือการจัดสเปกตามงบ

## จำเป็นต้องใช้กี่โมเดล

ทดสอบ pooled model 1 ตัว เทียบ specialist 2 ตัว (CPU/GPU) โดยเลือกโมเดลและ hyperparameter จาก validation เท่านั้น
กำหนดเกณฑ์ล่วงหน้าว่าเพิ่มโมเดลเมื่อ validation balanced log-RMSE ดีขึ้นอย่างน้อย 5%

| Seed | Validation ดีขึ้นเมื่อแยกโมเดล | Test balanced log-RMSE: 1 ตัว | Test balanced log-RMSE: 2 ตัว |
|---|---:|---:|---:|
| 42 | 19.3% | 0.2406 | 0.2508 |
| 173 | 15.9% | 0.3168 | 0.3770 |
| 2026 | 13.8% | 0.2503 | 0.2243 |
| เฉลี่ย | — | 0.2692 | 0.2841 |

Validation เลือก 2 ตัวทุก split แต่ข้อได้เปรียบไม่คงอยู่บน test: โมเดลรวมดีกว่า 2 จาก 3 split และค่าเฉลี่ย test ต่ำกว่า
จึงยังยืนยันไม่ได้ว่า 2 ตัวดีกว่าสำหรับใช้งานจริง ต้องเพิ่ม hardware groups และใช้ final holdout ใหม่ก่อนล็อกจำนวนโมเดล

ข้อเสนอสำหรับต้นแบบคือเริ่มทดลอง CatBoost pooled 1 ตัวเพื่อทำนายคะแนนเรนเดอร์และเรียงคะแนน พร้อมคง baseline ไว้เปรียบเทียบ ข้อเสนอนี้เป็นการตีความเชิงสำรวจหลังเห็นผล ไม่ใช่ผลทดสอบอิสระของระบบ production
งานตรวจความเข้ากันได้ควรใช้กฎที่มีหลักฐาน ส่วนงานจัดชุดตามงบยังต้องมีราคาและตัวแก้ข้อจำกัด จำนวนโมเดลที่เหมาะสมกับระบบทั้งหมดจึงยังตอบตายตัวจาก benchmark นี้ไม่ได้

## ข้อจำกัดและการย้อนตรวจ

- Snapshot เป็น crowdsourced benchmark อาจมี overclock, power limit หรือสภาพเครื่องที่ยืนยันไม่ได้ แม้จะคุมเวอร์ชัน/backend/scene/OS/script แล้ว
- GPU ใช้ค่ากลางของสเปกหลายบอร์ดใน configuration เดียว ไม่ใช่ผลตรงกับการ์ดร้านค้าแต่ละใบ
- หมวด CPU มีข้อมูลน้อยและถูกจำกัดจากการคัด cleaned catalog; ไม่เป็นตัวแทน CPU ทุกตลาด
- เปรียบเทียบ hyperparameter ขนาดเล็ก ไม่ใช่การค้นหาทุก configuration ที่เป็นไปได้
- ไม่มีข้อมูล FPS เกม ราคา หรือ label ความชอบผู้ใช้ในชุดฝึกนี้
- ดูผลครบทุก scope และ metric ใน results/leaderboard.csv; ดูผลราย split ใน results/trials.json และ splits.json
- รายการเชื่อมข้อมูลและ submission IDs อยู่ใน join_manifest.json; source hash อยู่ใน dataset_report.json
- กราฟอยู่ใน results/model_comparison.png; ยังไม่ติดตั้งโมเดลใดเข้า Backend API
