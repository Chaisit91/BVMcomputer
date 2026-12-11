"""Compare regressors for the gaming-score model on the exact training table it uses.

Same rows as scripts/ml/gaming_scores.py (one row per CPU model / GPU chip+VRAM,
BottleneckPC labels). 5-fold cross-validation repeated with 3 seeds; every model
sees identical folds. Lower MAE/RMSE is better; Spearman measures ranking order.

This machine's application-control policy blocks sklearn.linear_model and
sklearn.ensemble DLLs, so Ridge is the standard closed-form solution in NumPy and
Random Forest uses LightGBM's random-forest mode. Preprocessing (median impute,
one-hot, standardise) is fitted on each training fold only.

Output: data/pc-builder-starter/10_ml/gaming_model_comparison.json and .md
Run:    .tmp/python/python.exe -B scripts/ml/compare_gaming_models.py
"""
import json
from pathlib import Path
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))  # embeddable Python omits the script dir

import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor
from scipy.stats import spearmanr
from sklearn.model_selection import KFold
from sklearn.neighbors import KNeighborsRegressor

from gaming_scores import ROOT, SOURCE, label_tables, labelled_parts, training_table, model as production_catboost

SEEDS = (42, 173, 2026)
OUT = ROOT / '10_ml/gaming_model_comparison'
MODELS = ('Dummy (mean)', 'Ridge', 'KNN (k=5)', 'Random Forest', 'LightGBM', 'CatBoost')


def design(train, test, categorical, scale):
    """Numeric: train-fold median impute (+ standardise); categorical: one-hot from train-fold levels."""
    numeric = [c for c in train.columns if c not in categorical]
    med = train[numeric].median()
    a, b = train[numeric].fillna(med).fillna(0), test[numeric].fillna(med).fillna(0)
    if scale:
        mu, sd = a.mean(), a.std().replace(0, 1).fillna(1)
        a, b = (a - mu) / sd, (b - mu) / sd
    oa = pd.get_dummies(train[categorical].astype(str), dtype=float)
    ob = pd.get_dummies(test[categorical].astype(str), dtype=float).reindex(columns=oa.columns, fill_value=0.0)
    return np.hstack([a.to_numpy(float), oa.to_numpy()]), np.hstack([b.to_numpy(float), ob.to_numpy()])


def ridge(Xa, ya, Xb, alpha=1.0):
    """Closed-form ridge regression with an unpenalised intercept."""
    mu_x, mu_y = Xa.mean(axis=0), ya.mean()
    A = Xa - mu_x
    w = np.linalg.solve(A.T @ A + alpha * np.eye(A.shape[1]), A.T @ (ya - mu_y))
    return (Xb - mu_x) @ w + mu_y


def fit_predict(name, X, y, train, test, categorical, seed):
    Xa, Xb, ya = X.iloc[train], X.iloc[test], y[train]
    if name == 'Dummy (mean)':
        return np.full(len(test), ya.mean())
    if name == 'Ridge':
        A, B = design(Xa, Xb, categorical, True)
        return ridge(A, ya, B)
    if name == 'KNN (k=5)':
        A, B = design(Xa, Xb, categorical, True)
        return KNeighborsRegressor(n_neighbors=5).fit(A, ya).predict(B)
    if name in ('Random Forest', 'LightGBM'):
        Ca, Cb = Xa.copy(), Xb.copy()
        for c in categorical:
            levels = pd.CategoricalDtype(sorted(Ca[c].unique()))
            # A level unseen in the training fold becomes missing, as for CatBoost.
            Ca[c], Cb[c] = Ca[c].astype(levels), Cb[c].where(Cb[c].isin(levels.categories)).astype(levels)
        params = dict(n_estimators=400, num_leaves=15, min_child_samples=3, random_state=seed, verbose=-1)
        if name == 'Random Forest':
            params.update(boosting_type='rf', bagging_freq=1, bagging_fraction=0.8, feature_fraction=0.7)
        else:
            params.update(learning_rate=0.05)
        return LGBMRegressor(**params).fit(Ca, ya, categorical_feature=categorical).predict(Cb)
    m = production_catboost().set_params(random_seed=seed)
    return m.fit(Xa, ya, cat_features=categorical).predict(Xb)


def evaluate(category, X, y, categorical):
    results = {}
    for name in MODELS:
        per_seed, started = [], time.time()
        for seed in SEEDS:
            pred = np.zeros(len(y))
            for train, test in KFold(5, shuffle=True, random_state=seed).split(X):
                pred[test] = fit_predict(name, X, y, train, test, categorical, seed)
            err = pred - y
            per_seed.append(dict(mae=float(np.mean(np.abs(err))), rmse=float(np.sqrt(np.mean(err ** 2))),
                                 spearman=float(spearmanr(pred, y).correlation) if np.std(pred) > 0 else 0.0))
        results[name] = {k: dict(mean=round(float(np.mean([s[k] for s in per_seed])), 3),
                                 sd=round(float(np.std([s[k] for s in per_seed])), 3)) for k in ('mae', 'rmse', 'spearman')}
        results[name]['seconds'] = round(time.time() - started, 1)
        print(category, name, results[name]['mae'], flush=True)
    return results


def markdown(report):
    lines = ['# เปรียบเทียบโมเดลคะแนนเกม (BottleneckPC)', '',
             f"5-fold cross-validation × {len(SEEDS)} seeds ({', '.join(map(str, SEEDS))}) ทุกโมเดลใช้ fold เดียวกัน · คะแนนสเกล 0–100 · MAE/RMSE ต่ำดีกว่า, Spearman สูงดีกว่า",
             'Ridge ใช้สูตรปิดใน NumPy และ Random Forest ใช้โหมด rf ของ LightGBM (นโยบายเครื่องบล็อก sklearn.linear_model/ensemble)', '']
    for category, title in (('cpu', 'CPU'), ('gpu', 'การ์ดจอ')):
        r = report['results'][category]
        lines += [f"## {title} ({report['rows'][category]} แถว)", '', '| โมเดล | MAE ± SD | RMSE ± SD | Spearman |', '|---|---:|---:|---:|']
        for name, v in sorted(r.items(), key=lambda kv: kv[1]['mae']['mean']):
            lines.append(f"| {name} | {v['mae']['mean']:.2f} ± {v['mae']['sd']:.2f} | {v['rmse']['mean']:.2f} ± {v['rmse']['sd']:.2f} | {v['spearman']['mean']:.3f} |")
        lines.append('')
    return '\n'.join(lines)


def main():
    cpus, gpus = label_tables(json.loads(SOURCE.read_text(encoding='utf-8')))
    report = dict(protocol=f'5-fold CV x seeds {list(SEEDS)}, identical folds per model; rows = one per CPU model / GPU chip+VRAM',
                  rows={}, results={})
    for category in ('cpu', 'gpu'):
        _, labelled = labelled_parts(category, cpus, gpus)
        X, y, categorical = training_table(category, labelled)
        report['rows'][category] = len(y)
        report['results'][category] = evaluate(category, X, y, categorical)
    OUT.with_suffix('.json').write_text(json.dumps(report, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    OUT.with_suffix('.md').write_text(markdown(report) + '\n', encoding='utf-8')
    print('written', OUT.with_suffix('.md'))


if __name__ == '__main__':
    main()
