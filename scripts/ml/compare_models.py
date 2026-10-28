"""Comparable rendering-score and ranking trials; no synthetic target labels."""
import argparse
import collections
import json
import math
import os
import random
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from prepare_dataset import NUMERIC, CATEGORICAL, OUTPUT, write_json

FEATURES = NUMERIC + CATEGORICAL
SEEDS = (42, 173, 2026)


def split_hardware(rows, seed):
    """Stratify device kinds; every observation of one model stays together."""
    assignment = {}
    for kind in ('cpu', 'gpu'):
        ids = sorted({r['hardware_id'] for r in rows if r['kind'] == kind})
        if len(ids) < 15: raise ValueError(f'{kind}: need at least 15 distinct models, got {len(ids)}')
        random.Random(str(seed) + ':' + kind).shuffle(ids)
        held = max(3, int(len(ids) * .2))
        for i, pid in enumerate(ids):
            assignment[pid] = 'test' if i < held else 'validation' if i < 2 * held else 'train'
    return assignment


def model_count_decision(global_error, specialist_error, minimum_gain=.05):
    gain = (global_error - specialist_error) / max(global_error, 1e-12)
    return dict(models=2 if gain >= minimum_gain else 1, relative_validation_gain=gain,
                threshold=minimum_gain, basis='validation balanced log-RMSE; prefer simpler architecture below threshold')


def configure_environment():
    os.environ.setdefault('OMP_NUM_THREADS', '2')
    os.environ.setdefault('OPENBLAS_NUM_THREADS', '2')
    cache = Path(__file__).resolve().parents[2] / '.tmp/ml/matplotlib'
    cache.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault('MPLCONFIGDIR', str(cache))


def metrics(frame, predictions, rank_edges):
    import numpy as np
    from scipy.stats import spearmanr
    from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score, ndcg_score
    truth = frame['target'].to_numpy(); predictions = np.asarray(predictions)
    repetitions = frame['hardware_id'].value_counts()
    weights = frame['hardware_id'].map(lambda key: 1 / repetitions[key]).to_numpy()
    output = {}
    finite = np.all(np.isfinite(predictions))
    if not finite: raise ValueError('Nonfinite model predictions')
    output.update(mae=float(mean_absolute_error(truth, predictions, sample_weight=weights)),
                  rmse=float(math.sqrt(mean_squared_error(truth, predictions, sample_weight=weights))),
                  log_rmse=float(math.sqrt(mean_squared_error(np.log1p(truth), np.log1p(np.maximum(0, predictions)), sample_weight=weights))),
                  r2=float(r2_score(truth, predictions, sample_weight=weights)))
    ndcg = []; correlations = []
    for cohort in sorted(frame['cohort'].unique()):
        mask = frame['cohort'].to_numpy() == cohort
        if sum(mask) < 3 or cohort not in rank_edges: continue
        grades = np.searchsorted(rank_edges[cohort], truth[mask], side='right')
        if sum(grades) > 0:
            ndcg.append(float(ndcg_score([grades], [predictions[mask]], k=min(10, sum(mask)))))
        if np.ptp(predictions[mask]) > 0 and np.ptp(truth[mask]) > 0:
            correlations.append(float(spearmanr(truth[mask], predictions[mask]).statistic))
    output.update(ndcg10=float(np.mean(ndcg)) if ndcg else None,
                  spearman=float(np.mean(correlations)) if correlations else None,
                  ranking_queries=len(ndcg), hardware=int(frame['hardware_id'].nunique()), rows=len(frame))
    return output


def fit_rank_edges(train):
    import numpy as np
    return {cohort: np.unique(np.quantile(group['target'], [.2, .4, .6, .8]))
            for cohort, group in train.groupby('cohort') if len(group) >= 3}


def preprocessor():
    from sklearn.compose import ColumnTransformer
    from sklearn.impute import SimpleImputer
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import OneHotEncoder, StandardScaler
    return ColumnTransformer([
        ('number', make_pipeline(SimpleImputer(strategy='median', add_indicator=True, keep_empty_features=True), StandardScaler()), NUMERIC),
        ('category', OneHotEncoder(handle_unknown='ignore', sparse_output=False), CATEGORICAL),
    ])


def native_features(frame):
    result = frame[FEATURES].copy()
    for field in NUMERIC: result[field] = result[field].astype(float)
    for field in CATEGORICAL: result[field] = result[field].fillna('__MISSING__').astype(str)
    return result


def candidates(seed):
    from catboost import CatBoostRegressor
    from lightgbm import LGBMRegressor
    from sklearn.dummy import DummyRegressor
    from sklearn.ensemble import RandomForestRegressor
    from sklearn.linear_model import Ridge
    from sklearn.neighbors import KNeighborsRegressor
    return {
        'Dummy': [('mean', lambda: DummyRegressor(strategy='mean'))],
        'Ridge': [(f'alpha={a}', lambda a=a: Ridge(alpha=a)) for a in (1., 10.)],
        'KNN': [(f'neighbors={k}', lambda k=k: KNeighborsRegressor(n_neighbors=k, weights='distance', n_jobs=2)) for k in (3, 7)],
        'RandomForest': [(f'depth={d}', lambda d=d: RandomForestRegressor(n_estimators=200, max_depth=d, min_samples_leaf=2, random_state=seed, n_jobs=2)) for d in (12, None)],
        'CatBoost': [(f'depth={d}', lambda d=d: CatBoostRegressor(iterations=300, depth=d, learning_rate=.05, loss_function='RMSE', random_seed=seed, verbose=False, thread_count=2, allow_writing_files=False, cat_features=CATEGORICAL)) for d in (4, 6)],
        'LightGBM': [(f'leaves={leaves}', lambda leaves=leaves: LGBMRegressor(n_estimators=300, num_leaves=leaves, learning_rate=.05, min_child_samples=10, random_state=seed, n_jobs=2, verbosity=-1, deterministic=True, force_col_wise=True)) for leaves in (15, 31)],
    }


def evaluate_regression(frames, seed, scope, result_dir):
    import numpy as np
    train, val, test = (frames[name] for name in ('train', 'validation', 'test'))
    edges = fit_rank_edges(train)
    prep = preprocessor()
    xt = prep.fit_transform(train[FEATURES]); xv = prep.transform(val[FEATURES]); xs = prep.transform(test[FEATURES])
    native = {name: native_features(frame) for name, frame in frames.items()}
    results = []; models = {}
    for family, choices in candidates(seed).items():
        best = None
        for setting, factory in choices:
            model = factory(); start = time.perf_counter()
            model.fit(native['train'] if family == 'CatBoost' else xt, np.log1p(train['target']))
            elapsed = time.perf_counter() - start
            val_log = model.predict(native['validation'] if family == 'CatBoost' else xv)
            val_pred = np.maximum(0, np.expm1(np.clip(val_log, -20, 30)))
            val_metrics = metrics(val, val_pred, edges)
            # Balance CPU/GPU before selecting hyperparameters of a pooled model.
            per_kind_val = {kind: metrics(val[val['kind'] == kind], val_pred[val['kind'].to_numpy() == kind], edges)
                            for kind in sorted(val['kind'].unique())}
            objective = float(np.mean([m['log_rmse'] for m in per_kind_val.values()]))
            if best is None or objective < best['validation_objective']:
                best = dict(model=model, setting=setting, validation_objective=objective,
                            validation=val_metrics, validation_by_kind=per_kind_val, fit_seconds=elapsed)
        start = time.perf_counter()
        prediction = np.maximum(0, np.expm1(np.clip(best['model'].predict(native['test'] if family == 'CatBoost' else xs), -20, 30)))
        latency = (time.perf_counter() - start) / max(len(test), 1) * 1000
        test_metrics = metrics(test, prediction, edges)
        per_kind_test = {kind: metrics(test[test['kind'] == kind], prediction[test['kind'].to_numpy() == kind], edges)
                         for kind in sorted(test['kind'].unique())}
        row = dict(task='regression', seed=seed, scope=scope, model=family,
                   setting=best['setting'], validation_objective=best['validation_objective'],
                   validation=best['validation'], validation_by_kind=best['validation_by_kind'],
                   test=test_metrics, test_by_kind=per_kind_test,
                   fit_seconds=best['fit_seconds'], predict_ms_per_row=latency)
        results.append(row); models[family] = best
        print(f'{seed} {scope} {family}: val log-RMSE {row["validation_objective"]:.4f}, test {test_metrics["log_rmse"]:.4f}', flush=True)
        records = test[['hardware_id', 'cohort', 'kind', 'target']].copy()
        records['prediction'] = prediction
        records.to_csv(result_dir / f'predictions_{seed}_{scope}_{family}.csv', index=False)
    return results


def evaluate_rankers(frames, seed):
    import numpy as np
    from catboost import CatBoostRanker
    from lightgbm import LGBMRanker
    train, val, test = (frames[name].sort_values('cohort').reset_index(drop=True) for name in ('train', 'validation', 'test'))
    sizes = train.groupby('cohort').size()
    train = train[train['cohort'].isin(sizes[sizes >= 3].index)].reset_index(drop=True)
    edges = fit_rank_edges(train)
    grades = np.array([np.searchsorted(edges[row.cohort], row.target, side='right') for row in train.itertuples()])
    prep = preprocessor(); xt = prep.fit_transform(train[FEATURES]); xv = prep.transform(val[FEATURES]); xs = prep.transform(test[FEATURES])
    results = []
    for family in ('CatBoostRanker', 'LightGBMRanker'):
        best = None
        for depth in (4, 6):
            start = time.perf_counter()
            if family == 'CatBoostRanker':
                model = CatBoostRanker(iterations=250, depth=depth, learning_rate=.05, loss_function='YetiRank', random_seed=seed, verbose=False, thread_count=2, allow_writing_files=False, cat_features=CATEGORICAL)
                model.fit(native_features(train), grades, group_id=train['cohort'].tolist())
                vp = model.predict(native_features(val))
            else:
                model = LGBMRanker(n_estimators=250, learning_rate=.05, num_leaves=2 ** depth - 1, min_child_samples=5, random_state=seed, n_jobs=2, verbosity=-1, deterministic=True, force_col_wise=True)
                model.fit(xt, grades, group=train.groupby('cohort', sort=False).size().to_list())
                vp = model.predict(xv)
            duration = time.perf_counter() - start
            # Ranker scores have no physical units. Evaluate only ordering.
            vm = metrics(val, np.exp(np.clip(vp, -20, 20)), edges)
            score = vm['ndcg10']
            if score is None: raise ValueError('Not enough validation queries to evaluate ranking')
            if best is None or score > best['validation']['ndcg10']:
                best = dict(model=model, depth=depth, validation={k: vm[k] for k in ('ndcg10', 'spearman', 'ranking_queries')}, fit_seconds=duration)
        tp = best['model'].predict(native_features(test) if family == 'CatBoostRanker' else xs)
        tm = metrics(test, np.exp(np.clip(tp, -20, 20)), edges)
        results.append(dict(task='ranking', seed=seed, scope='pooled', model=family, setting=f'depth={best["depth"]}',
                            validation=best['validation'], test={k: tm[k] for k in ('ndcg10', 'spearman', 'ranking_queries')}, fit_seconds=best['fit_seconds']))
        print(f'{seed} {family}: validation NDCG {best["validation"]["ndcg10"]:.4f}', flush=True)
    return results


def run(output=OUTPUT, seeds=SEEDS):
    configure_environment()
    import numpy as np
    import pandas as pd
    import importlib.metadata
    rows = json.loads((output / 'dataset.json').read_text(encoding='utf-8'))
    frame = pd.DataFrame(rows)
    results_dir = output / 'results'; results_dir.mkdir(parents=True, exist_ok=True)
    all_results = []; plans = []; split_manifest = {}
    for seed in seeds:
        split = split_hardware(rows, seed); split_manifest[str(seed)] = split
        frames = {part: frame[frame['hardware_id'].map(split) == part].reset_index(drop=True) for part in ('train', 'validation', 'test')}
        print('Split', seed, {k: v['hardware_id'].nunique() for k, v in frames.items()}, flush=True)
        for scope in ('pooled', 'cpu', 'gpu'):
            subset = frames if scope == 'pooled' else {k: v[v['kind'] == scope].reset_index(drop=True) for k, v in frames.items()}
            all_results.extend(evaluate_regression(subset, seed, scope, results_dir))
        all_results.extend(evaluate_rankers(frames, seed))
        eligible = [r for r in all_results if r['seed'] == seed and r['task'] == 'regression' and r['model'] != 'Dummy']
        global_best = min((r for r in eligible if r['scope'] == 'pooled'), key=lambda r: r['validation_objective'])
        specialist_best = {kind: min((r for r in eligible if r['scope'] == kind), key=lambda r: r['validation_objective']) for kind in ('cpu', 'gpu')}
        specialist_error = float(np.mean([r['validation_objective'] for r in specialist_best.values()]))
        decision = model_count_decision(global_best['validation_objective'], specialist_error)
        decision.update(seed=seed, global_model=global_best['model'], specialist_models={k: r['model'] for k, r in specialist_best.items()},
                        global_validation=global_best['validation_objective'], specialist_validation=specialist_error,
                        global_test=float(np.mean([m['log_rmse'] for m in global_best['test_by_kind'].values()])),
                        specialist_test=float(np.mean([r['test']['log_rmse'] for r in specialist_best.values()])))
        plans.append(decision)
        write_json(results_dir / 'trials.json', all_results)
    write_json(results_dir / 'splits.json', split_manifest)
    leaderboard = []
    for task, scope, model in sorted({(r['task'], r['scope'], r['model']) for r in all_results}):
        trials = [r for r in all_results if (r['task'], r['scope'], r['model']) == (task, scope, model)]
        row = dict(task=task, scope=scope, model=model, repeats=len(trials),
                   mean_fit_seconds=float(np.mean([r['fit_seconds'] for r in trials])))
        keys = ('mae', 'rmse', 'log_rmse', 'r2', 'ndcg10', 'spearman') if task == 'regression' else ('ndcg10', 'spearman')
        for key in keys:
            values = [r['test'][key] for r in trials if r['test'].get(key) is not None]
            row[key] = float(np.mean(values)) if values else None
            row[key + '_std'] = float(np.std(values)) if values else None
        row['validation_selection_score'] = float(np.mean([r['validation_objective'] if task == 'regression' else -r['validation']['ndcg10'] for r in trials]))
        leaderboard.append(row)
    pd.DataFrame(leaderboard).to_csv(results_dir / 'leaderboard.csv', index=False)
    report = dict(experiment='Blender 4.5.0 throughput and benchmark ranking; not gaming FPS/build preference',
                  seeds=list(seeds), features=FEATURES, forbidden_features=['hardware_id', 'part_id', 'name', 'target', 'n_measurements', 'price'],
                  split='60/20/20 approximate, stratified by CPU/GPU, grouped by normalized hardware model',
                  target_transform='log1p; regression predictions returned to samples/minute',
                  model_selection='hyperparameters and model count selected on validation only; test held out',
                  categorical_handling='CatBoost native categories; other models train-only imputation/scaling/one-hot',
                  rank_relevance='5 ordinal throughput grades from training-only quantiles within each measurement cohort; not user relevance labels',
                  architecture_trials=plans, leaderboard=leaderboard,
                  versions={p: importlib.metadata.version(p) for p in ('numpy', 'pandas', 'scipy', 'scikit-learn', 'catboost', 'lightgbm')},
                  limitations=['Only 103 CPU and 58 GPU model groups in initial matched dataset; repeated splits overlap and are not independent experiments.',
                               'Does not establish how many models are needed for budget optimization, user preference, FPS, or compatibility.',
                               'No pricing/user choice labels; ranker evaluation ranks rendering throughput only.',
                               'Prediction timing is a single batched measurement on this machine, not production latency.',
                               'Two predeclared parameter configurations per learning family; not exhaustive hyperparameter search.'])
    write_json(results_dir / 'experiment_report.json', report)
    write_report(output, report)
    print(json.dumps(plans, indent=2), flush=True)
    return report


def write_report(output, report):
    rows = report['leaderboard']
    lines = ['# ML model comparison', '', report['experiment'], '',
             'Model selection uses validation data. Tables below report held-out test means over repeated hardware-group splits.', '',
             '| Task | Scope | Model | Log-RMSE | MAE (samples/min) | NDCG@10 |',
             '|---|---|---|---:|---:|---:|']
    def fmt(v): return '-' if v is None else f'{v:.4f}'
    for row in sorted(rows, key=lambda r: (r['task'], r['scope'], r['validation_selection_score'])):
        lines.append(f"| {row['task']} | {row['scope']} | {row['model']} | {fmt(row.get('log_rmse'))} | {fmt(row.get('mae'))} | {fmt(row.get('ndcg10'))} |")
    lines += ['', '## One pooled model versus two specialist models', '']
    for plan in report['architecture_trials']:
        lines.append(f"- Seed {plan['seed']}: prefer {plan['models']} model(s); validation gain from specialists {plan['relative_validation_gain']:.1%}; pooled {plan['global_model']}; specialists {plan['specialist_models']}.")
    lines += ['', '| Seed | Pooled test balanced log-RMSE | Specialist test balanced log-RMSE |',
              '|---|---:|---:|']
    plans = report['architecture_trials']
    for plan in plans:
        lines.append(f"| {plan['seed']} | {plan['global_test']:.4f} | {plan['specialist_test']:.4f} |")
    pooled_mean = sum(p['global_test'] for p in plans) / len(plans)
    specialist_mean = sum(p['specialist_test'] for p in plans) / len(plans)
    lines += ['', f'Mean held-out balanced log-RMSE: pooled {pooled_mean:.4f}, specialists {specialist_mean:.4f}. Lower is better.',
              'Validation preference does not establish a production architecture. If the specialist advantage does not persist on held-out hardware, collect more device groups and use a fresh final holdout before locking the model count.',
              '', 'NDCG is an ordering metric, not an accuracy percentage. Some test cohorts contain fewer than 10 hardware models.']
    lines += ['', '## Limits', ''] + ['- ' + line for line in report['limitations']]
    (output / 'RESULTS.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    fig, axes = plt.subplots(1, 2, figsize=(13, 5))
    for axis, scope in zip(axes, ('cpu', 'gpu')):
        selected = sorted((r for r in rows if r['task'] == 'regression' and r['scope'] == scope), key=lambda r: r['log_rmse'])
        axis.barh([r['model'] for r in selected], [r['log_rmse'] for r in selected], xerr=[r['log_rmse_std'] for r in selected], color='#159c92', capsize=3)
        axis.invert_yaxis(); axis.set_title(scope.upper() + ' rendering score prediction'); axis.set_xlabel('Test log-RMSE (lower is better)')
    fig.suptitle(f'Hardware-group holdout: mean +/- standard deviation across {len(report["seeds"])} splits')
    fig.tight_layout(); fig.savefig(output / 'results/model_comparison.png', dpi=170); plt.close(fig)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--seeds', nargs='+', type=int, default=list(SEEDS))
    parser.add_argument('--report-only', action='store_true', help='Render saved results without training again')
    args = parser.parse_args()
    if args.report_only:
        configure_environment()
        write_report(OUTPUT, json.loads((OUTPUT / 'results/experiment_report.json').read_text(encoding='utf-8')))
    else:
        run(seeds=args.seeds)
