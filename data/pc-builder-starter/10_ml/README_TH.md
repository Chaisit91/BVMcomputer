# การทดลองเลือกโมเดล ML

งานทดลองนี้ใช้คะแนน Blender จริงเพื่อประเมิน throughput งานเรนเดอร์ และจัดอันดับอุปกรณ์ตามคะแนนดังกล่าว ยังไม่ใช่โมเดลทำนาย FPS เกม ความชอบผู้ใช้ การจัดสเปกตามราคา หรือการยืนยันความเข้ากันได้

## โมเดลที่เปรียบเทียบ

| งาน | โมเดล |
|---|---|
| ทำนาย samples/minute | Dummy mean, Ridge, KNN, Random Forest, CatBoost, LightGBM |
| จัดอันดับ throughput ภายใต้เงื่อนไขเดียวกัน | CatBoostRanker, LightGBMRanker |

Dummy เป็นจุดอ้างอิงขั้นต่ำ Ridge เป็นจุดอ้างอิงแบบเชิงเส้น ส่วน KNN ใช้เพื่อนบ้านเพื่อทำนายคะแนน ไม่ใช่การประเมินระบบค้นหาสินค้าทดแทนโดยผู้ใช้

## ข้อมูลและวิธีทดลอง

1. อ่าน Blender snapshot จาก ZIP ทั้งหมดแบบ streaming ใช้เฉพาะ schema v4 และ Blender 4.5.0 ที่มี samples_per_minute จริง
2. จับคู่กับ CPU/GPU ใน 08_cleaned ด้วยชื่อรุ่นที่ normalize ตามกฎที่กำหนด ไม่ใช้ fuzzy matching; GPU ที่แยกความจุ/ชนิดหน่วยความจำจากชื่อ benchmark ไม่ได้จะถูกตัดออก โดยตรวจความกำกวมจาก 02_catalog ทั้งหมด
3. ไม่ใช้ผล multi-GPU กับโมเดลการ์ดเดี่ยว; CPU ต้องระบุ socket เดียวและจำนวน threads ตรงสเปก
4. แยก cohort ตามชนิดอุปกรณ์ เวอร์ชัน Blender, backend, scene checksum, OS และ benchmark script checksum ไม่เฉลี่ยข้ามเงื่อนไข
5. ใช้ median ของอย่างน้อย 5 submission IDs ต่อ hardware/cohort ไม่ถือว่าทุกรายการ crowdsourced ได้รับการยืนยันสภาพเครื่องหรือการ overclock
6. แบ่ง hardware model ประมาณ 60/20/20 เป็น train/validation/test ทำซ้ำด้วย seeds 42, 173, 2026 อุปกรณ์รุ่นเดียวกันทุก scene/OS อยู่ฝั่งเดียวกัน
7. เลือก hyperparameter จาก validation เท่านั้น ใช้ test รายงานผลครั้งสุดท้ายของแต่ละ trial ไม่ใช้เลือก hyperparameter
8. ฟีเจอร์ไม่รวมชื่อรุ่น part_id, hardware_id, คะแนน benchmark หรือจำนวน submission; numeric preprocessing fit เฉพาะ train ส่วน CatBoost ใช้ categorical features โดยตรง

## เกณฑ์เลือก

- Regression: MAE และ RMSE ในหน่วย samples/minute, log-RMSE สำหรับเทียบอุปกรณ์ต่างระดับ และ R² ใช้น้ำหนักให้แต่ละ hardware model มีน้ำหนักรวมเท่ากันใน scope
- การเลือก pooled model ใช้ค่าเฉลี่ย log-RMSE ของ CPU/GPU จาก validation เพื่อไม่ให้หมวดที่มีแถวมากกว่าครอบงำ
- Ranking: NDCG@10 และ Spearman ภายใน cohort เท่านั้น แบ่งระดับ relevance 0–4 จาก quantile ของคะแนน train ใน cohort เดียวกัน ไม่ใช่ label ความชอบผู้ใช้
- ทดลอง 1 pooled model เทียบ 2 specialist models (CPU/GPU); เลือก 2 เมื่อ validation balanced log-RMSE ดีขึ้นอย่างน้อย 5% ตามเกณฑ์ที่กำหนดก่อนทดลอง มิฉะนั้นเลือก 1 เพื่อลดความซับซ้อน
- ห้ามเทียบ MAE ของ ranker กับ regressor เพราะคะแนน ranker ไม่มีหน่วย samples/minute
- ผลจากสาม split เป็นความแปรปรวนเบื้องต้น ไม่ใช่การทดลองอิสระสามชุดหรือข้อพิสูจน์ว่าโมเดลชนะทุกงาน

## ไฟล์ผลลัพธ์

- RESULTS.md: ตารางผลและการเปรียบเทียบจำนวนโมเดล
- dataset_report.json: coverage, จำนวนที่รับ/ตัดออก และ hash ของแหล่งข้อมูล
- dataset.json: ฟีเจอร์และ target ที่ใช้ทดลอง
- join_manifest.json: รายการจับคู่ part IDs, submission IDs และการสรุป target
- results/leaderboard.csv: คะแนนเฉลี่ยและส่วนเบี่ยงเบนมาตรฐาน
- results/trials.json: ผลและ hyperparameter ที่เลือกของแต่ละ trial
- results/splits.json: hardware IDs ที่อยู่ในแต่ละส่วนของทุก seed
- results/experiment_report.json: protocol, architecture decisions และเวอร์ชัน library
- results/predictions_*.csv: target/prediction บนชุด test สำหรับตรวจข้อผิดพลาด
- results/model_comparison.png: กราฟผล regression ของ CPU/GPU

ยังไม่ export โมเดลไปใช้งานจริง ต้องทบทวนผลและกำหนดงานเป้าหมายก่อน โมเดลสำหรับราคา/ความชอบ/เกมต้องใช้ข้อมูลเป้าหมายของงานนั้นเพิ่ม

## วิธีรันจาก root โปรเจกต์

ใช้ Python 3.11+ โดย Python ที่ใช้ทดลองครั้งนี้คือ portable ใน .tmp/python (3.12) ติดตั้ง dependency ด้วย requirements-ml.txt หรือใช้ requirements-ml-lock.txt เพื่อทำซ้ำเวอร์ชันที่ทดลองจริง

```powershell
.\.tmp\python\python.exe -m pip install -r requirements-ml-lock.txt
.\.tmp\python\python.exe -B scripts/ml/prepare_dataset.py
.\.tmp\python\python.exe -B scripts/ml/compare_models.py
.\.tmp\python\python.exe -B -m unittest discover -s tests -p test_ml_protocol.py -v
```

ต้องมี ZIP benchmark ต้นฉบับตาม 04_benchmarks/README_TH.md สคริปต์ทดลองไม่แก้ 02_catalog หรือ 08_cleaned
