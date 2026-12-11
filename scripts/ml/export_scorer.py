"""Export the existing seed-42 validation-selected pooled CatBoost prototype.

Keeps the original test models held out. This is not a new independent evaluation.
"""
import hashlib
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from compare_models import configure_environment, FEATURES, native_features, split_hardware
from prepare_dataset import catalog_index, NUMERIC, CATEGORICAL, ROOT, OUTPUT, write_json


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    configure_environment()
    import importlib.metadata
    import numpy as np
    import pandas as pd
    from catboost import CatBoostRegressor
    rows = json.loads((OUTPUT / 'dataset.json').read_text(encoding='utf-8'))
    index, rejected = catalog_index(ROOT)
    by_hardware = {m['hardware_id']: m for m in index.values()}
    stable = NUMERIC + ['kind', 'maker', 'architecture', 'memory_type']
    for row in rows:
        current = by_hardware.get(row['hardware_id'])
        if current is None or any(current['features'][f] != row[f] for f in stable):
            raise ValueError('Catalog feature values changed; prepare and evaluate a new dataset before export')
    split = split_hardware(rows, 42)
    train = pd.DataFrame([r for r in rows if split[r['hardware_id']] == 'train'])
    trials = json.loads((OUTPUT / 'results/trials.json').read_text(encoding='utf-8'))
    selected = next(r for r in trials if r['seed'] == 42 and r['scope'] == 'pooled' and r['model'] == 'CatBoost')
    depth = int(selected['setting'].split('=')[1])
    model = CatBoostRegressor(iterations=300, depth=depth, learning_rate=.05, loss_function='RMSE',
                             random_seed=42, verbose=False, thread_count=2, allow_writing_files=False,
                             cat_features=CATEGORICAL)
    model.fit(native_features(train), np.log1p(train['target']))
    output = OUTPUT / 'scorer'; output.mkdir(parents=True, exist_ok=True)
    path = output / 'catboost.cbm'; model.save_model(str(path))
    write_json(output / 'catalog_features.json', sorted(index.values(), key=lambda r: r['hardware_id']))
    # Limits/vocabularies come ONLY from the fit partition, not held-out rows.
    domains = {}
    for kind in ('cpu', 'gpu'):
        frame = train[train['kind'] == kind]
        domains[kind] = dict(
            signatures=sorted({tuple(str(r[f]) for f in ('maker', 'architecture', 'memory_type', 'backend')) for _, r in frame.iterrows()}),
            numeric={f: [float(frame[f].min()), float(frame[f].max())] for f in NUMERIC if frame[f].notna().any()})
    metadata = dict(format_version=1, model_type='CatBoostRegressor', purpose='Blender throughput prototype; not FPS or compatibility',
                    features=FEATURES, numeric=NUMERIC, categorical=CATEGORICAL, domains=domains,
                    contexts=sorted(train['cohort'].unique().tolist()),
                    seed=42, fit_partition='train only', train_hardware=sorted(train['hardware_id'].unique().tolist()),
                    held_out_hardware=sorted(pid for pid, partition in split.items() if partition == 'test'),
                    selection='Existing seed-42 validation-selected depth; no new independent model-selection claim',
                    selected_parameters=dict(depth=depth, iterations=300, learning_rate=.05),
                    existing_test_metrics=selected['test'],
                    dataset_sha256=digest(OUTPUT / 'dataset.json'), model_sha256=digest(path),
                    catalog_feature_compatibility='All original measured hardware feature values match current catalog; optional schema extension only',
                    feature_catalog_sha256=digest(output / 'catalog_features.json'),
                    catalog_sha256={kind: digest(ROOT / '08_cleaned' / kind / 'parts.json') for kind in ('cpu', 'gpu')},
                    rejected_catalog_models=len(rejected), versions={p: importlib.metadata.version(p) for p in ('catboost', 'numpy', 'pandas')})
    # Round-trip actual predictions must reproduce saved holdout predictions.
    test = pd.DataFrame([r for r in rows if split[r['hardware_id']] == 'test'])
    reload = CatBoostRegressor(); reload.load_model(str(path))
    predictions = np.maximum(0, np.expm1(np.clip(reload.predict(native_features(test)), -20, 30)))
    expected = pd.read_csv(OUTPUT / 'results/predictions_42_pooled_CatBoost.csv')
    truth = {(r.hardware_id, r.cohort): r.prediction for r in expected.itertuples()}
    difference = max(abs(float(p) - truth[(r.hardware_id, r.cohort)]) for p, r in zip(predictions, test.itertuples()))
    if difference > 1e-5:
        raise ValueError(f'Export does not reproduce experiment predictions: {difference}')
    metadata['reload_holdout_max_absolute_difference'] = difference
    write_json(output / 'metadata.json', metadata)
    print(json.dumps(dict(model=str(path), training_hardware=len(metadata['train_hardware']),
                          held_out_hardware=len(metadata['held_out_hardware']), holdout_difference=difference)))


if __name__ == '__main__':
    main()
