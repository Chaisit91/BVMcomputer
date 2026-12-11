# ML model comparison

Blender 4.5.0 throughput and benchmark ranking; not gaming FPS/build preference

Model selection uses validation data. Tables below report held-out test means over repeated hardware-group splits.

| Task | Scope | Model | Log-RMSE | MAE (samples/min) | NDCG@10 |
|---|---|---|---:|---:|---:|
| ranking | pooled | CatBoostRanker | - | - | 0.9965 |
| ranking | pooled | LightGBMRanker | - | - | 0.9933 |
| regression | cpu | CatBoost | 0.1287 | 9.6382 | 0.9915 |
| regression | cpu | LightGBM | 0.1462 | 11.2575 | 0.9924 |
| regression | cpu | Ridge | 0.1253 | 9.8008 | 0.9977 |
| regression | cpu | RandomForest | 0.1497 | 11.4528 | 0.9883 |
| regression | cpu | KNN | 0.1772 | 13.3339 | 0.9851 |
| regression | cpu | Dummy | 0.5441 | 44.0262 | 0.7424 |
| regression | gpu | CatBoost | 0.4588 | 158.6336 | 0.9957 |
| regression | gpu | KNN | 0.6061 | 269.4014 | 0.9793 |
| regression | gpu | Ridge | 0.4797 | 258.8129 | 0.9982 |
| regression | gpu | LightGBM | 0.5492 | 204.7640 | 0.9912 |
| regression | gpu | RandomForest | 0.5381 | 221.2839 | 0.9963 |
| regression | gpu | Dummy | 1.1161 | 687.5318 | 0.8052 |
| regression | pooled | CatBoost | 0.2646 | 64.9484 | 0.9982 |
| regression | pooled | Ridge | 0.3270 | 105.0679 | 0.9920 |
| regression | pooled | KNN | 0.3566 | 88.8043 | 0.9957 |
| regression | pooled | LightGBM | 0.3384 | 76.5282 | 0.9893 |
| regression | pooled | RandomForest | 0.3616 | 88.8954 | 0.9890 |
| regression | pooled | Dummy | 1.2196 | 363.7628 | 0.7794 |

## One pooled model versus two specialist models

- Seed 42: prefer 2 model(s); validation gain from specialists 19.3%; pooled CatBoost; specialists {'cpu': 'LightGBM', 'gpu': 'CatBoost'}.
- Seed 173: prefer 2 model(s); validation gain from specialists 15.9%; pooled CatBoost; specialists {'cpu': 'CatBoost', 'gpu': 'CatBoost'}.
- Seed 2026: prefer 2 model(s); validation gain from specialists 13.8%; pooled CatBoost; specialists {'cpu': 'CatBoost', 'gpu': 'KNN'}.

| Seed | Pooled test balanced log-RMSE | Specialist test balanced log-RMSE |
|---|---:|---:|
| 42 | 0.2406 | 0.2508 |
| 173 | 0.3168 | 0.3770 |
| 2026 | 0.2503 | 0.2243 |

Mean held-out balanced log-RMSE: pooled 0.2692, specialists 0.2841. Lower is better.
Validation preference does not establish a production architecture. If the specialist advantage does not persist on held-out hardware, collect more device groups and use a fresh final holdout before locking the model count.

NDCG is an ordering metric, not an accuracy percentage. Some test cohorts contain fewer than 10 hardware models.

## Limits

- Only 103 CPU and 58 GPU model groups in initial matched dataset; repeated splits overlap and are not independent experiments.
- Does not establish how many models are needed for budget optimization, user preference, FPS, or compatibility.
- No pricing/user choice labels; ranker evaluation ranks rendering throughput only.
- Prediction timing is a single batched measurement on this machine, not production latency.
- Two predeclared parameter configurations per learning family; not exhaustive hyperparameter search.
