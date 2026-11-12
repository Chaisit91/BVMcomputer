"""Gaming scores (0-100) for every catalog CPU/GPU: BottleneckPC where matched, CatBoost elsewhere.

Labels: BottleneckPC Hardware Gaming Scores (CC BY 4.0, attribution "BottleneckPC",
https://bottleneckpc.com). They are aggregated comparative estimates from published
reviews, not lab measurements. Unmatched parts get a CatBoost prediction trained on
spec features of matched parts; each score records its source.

Output: data/pc-builder-starter/10_ml/gaming_scores.json
Run:    .tmp/python/python.exe -B scripts/ml/gaming_scores.py
"""
import hashlib
import json
import re
from pathlib import Path

import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from sklearn.model_selection import KFold

ROOT = Path(__file__).resolve().parents[2] / 'data/pc-builder-starter'
SOURCE = ROOT / '04_benchmarks/bottleneckpc/data.json'
OUTPUT = ROOT / '10_ml/gaming_scores.json'
SEED = 42

CPU_NUMERIC = ['performance_boost_clock_ghz', 'performance_base_clock_ghz', 'cache__l3', 'cache__l2', 'core_count',
               'thread_count', 'cores__performance', 'cores__efficiency', 'tdp_w', 'metadata__release_year']
CPU_CATEGORICAL = ['manufacturer', 'microarchitecture', 'socket', 'series']
GPU_NUMERIC = ['core_count', 'boost_clock_mhz', 'base_clock_mhz', 'vram_gb', 'memory_bus_bits', 'tdp_w', 'metadata__release_year']
GPU_CATEGORICAL = ['chipset_manufacturer', 'memory_type', 'family']


def cpu_key(name):
    """'INTEL:14400F', 'AMD:9800X3D', 'INTEL:G6900'; vendor + last model token."""
    n = str(name or '').upper().replace('OEM/TRAY', '')
    tokens = re.findall(r'\b[A-Z]?\d{3,5}[A-Z0-9]*\b', n)
    if not tokens:
        return None
    vendor = 'INTEL' if any(k in n for k in ('INTEL', 'CORE', 'CELERON', 'PENTIUM')) else 'AMD'
    return vendor + ':' + tokens[-1]


def gpu_key(name):
    """('RTX4060TI', 16) or ('RTX4060TI', None): chip name without brand words, plus VRAM if stated."""
    n = str(name or '').upper()
    vram = re.search(r'\b(\d+)\s*GB\b', n)
    for word in ('NVIDIA', 'GEFORCE', 'AMD', 'RADEON', 'INTEL'):
        n = n.replace(word, '')
    n = re.sub(r'\b\d+\s*GB\b', '', n)
    return re.sub(r'[^A-Z0-9]', '', n), int(vram.group(1)) if vram else None


def gpu_family(chipset):
    """Product line + generation, e.g. 'RTX40', 'RX7', 'ARCB' - a cheap architecture proxy."""
    n = str(chipset or '').upper()
    m = re.search(r'\b(RTX|GTX|RX|ARC)\s*([A-Z]?)(\d+)', n)
    if not m:
        return 'OTHER'
    line, letter, number = m.groups()
    if line in ('RTX', 'GTX'):
        return line + number[:-2]            # RTX 4070 -> RTX40, GTX 980 -> GTX9
    if line == 'ARC':
        return line + (letter or number[0])  # Arc B580 -> ARCB
    return line + number[0]                  # RX 7900 -> RX7


def label_tables(data):
    cpus = {}
    for row in data['cpus']:
        cpus.setdefault(cpu_key(row['name']), []).append(row)
    gpus = {}
    for row in data['gpus']:
        gpus.setdefault(gpu_key(row['name']), []).append(row)
    return cpus, gpus


def match(part, cpus, gpus):
    """(score, [BottleneckPC names]) or None. Ambiguous CPU keys are skipped, not guessed."""
    if part['category'] == 'cpu':
        key = cpu_key(part['name'])
        rows = cpus.get(key, [])
        if not rows and key and key.startswith('INTEL:') and key.endswith('F'):
            # Intel F/KF = same silicon and clocks without iGPU: use the base model's score.
            rows = cpus.get(key[:-1], [])
        return (rows[0]['gaming_score'], [rows[0]['name']]) if len(rows) == 1 else None
    base, _ = gpu_key(part.get('chipset'))
    vram = part.get('vram_gb')
    exact = gpus.get((base, vram)) or gpus.get((base, None))
    if exact:
        return exact[0]['gaming_score'], [exact[0]['name']]
    variants = [r for (b, _), rows in gpus.items() if b == base for r in rows]
    if variants:  # VRAM variant not listed: mean of the listed variants of the same chip
        return float(np.mean([r['gaming_score'] for r in variants])), [r['name'] for r in variants]
    return None


def features(part):
    if part['category'] == 'cpu':
        row = {f: part.get(f) for f in CPU_NUMERIC + CPU_CATEGORICAL}
    else:
        row = {f: part.get(f) for f in GPU_NUMERIC + ['chipset_manufacturer', 'memory_type']}
        row['family'] = gpu_family(part.get('chipset'))
    return row


def frame(rows, category):
    numeric, categorical = (CPU_NUMERIC, CPU_CATEGORICAL) if category == 'cpu' else (GPU_NUMERIC, GPU_CATEGORICAL)
    df = pd.DataFrame(rows)[numeric + categorical]
    for f in numeric:
        df[f] = pd.to_numeric(df[f], errors='coerce').astype(float)
    for f in categorical:
        df[f] = df[f].fillna('__MISSING__').astype(str)
    return df, categorical


def model():
    return CatBoostRegressor(iterations=600, depth=4, learning_rate=0.05, loss_function='MAE', random_seed=SEED, verbose=False,
                             allow_writing_files=False)


def training_table(category, labelled):
    """(X, y, categorical columns): one row per chip/model (median specs of its SKUs)
    so popular chips do not dominate. Shared with compare_gaming_models.py."""
    groups = {}
    for part, score in labelled:
        key = cpu_key(part['name']) if category == 'cpu' else gpu_key(part.get('chipset'))[0] + ':' + str(part.get('vram_gb'))
        groups.setdefault(key, []).append((features(part), score))
    rows, y = [], []
    for members in groups.values():
        df, _ = frame([m[0] for m in members], category)
        row = {c: (df[c].median() if df[c].dtype.kind == 'f' else df[c].mode().iloc[0]) for c in df.columns}
        rows.append(row)
        y.append(members[0][1])
    X, cats = frame(rows, category)
    return X, np.array(y, dtype=float), cats


def labelled_parts(category, cpus, gpus):
    parts = json.loads((ROOT / '08_cleaned' / category / 'parts.json').read_text(encoding='utf-8'))
    return parts, [(p, m[0]) for p in parts for m in [match(p, cpus, gpus)] if m]


def train(category, labelled):
    X, y, cats = training_table(category, labelled)
    errors = []
    for train_idx, test_idx in KFold(5, shuffle=True, random_state=SEED).split(X):
        m = model().fit(X.iloc[train_idx], y[train_idx], cat_features=cats)
        errors.extend(np.abs(m.predict(X.iloc[test_idx]) - y[test_idx]))
    final = model().fit(X, y, cat_features=cats)
    return final, dict(training_rows=len(y), cv_mae=round(float(np.mean(errors)), 2),
                       cv_p90_abs_error=round(float(np.percentile(errors, 90)), 2))


def main():
    data = json.loads(SOURCE.read_text(encoding='utf-8'))
    cpus, gpus = label_tables(data)
    active = {p['part_id'] for p in json.loads((ROOT / '13_main_2020_2026/catalog.json').read_text(encoding='utf-8'))}
    scores, report = {}, {}
    for category in ('cpu', 'gpu'):
        parts, labelled = labelled_parts(category, cpus, gpus)
        reg, stats = train(category, labelled)
        matched = 0
        for p in parts:
            if p['part_id'] not in active:
                continue
            m = match(p, cpus, gpus)
            if m:
                matched += 1
                scores[p['part_id']] = dict(score=round(float(m[0]), 1), source='bottleneckpc', reference=m[1])
            else:
                X, _ = frame([features(p)], category)
                value = float(np.clip(reg.predict(X)[0], 0, 100))
                scores[p['part_id']] = dict(score=round(value, 1), source='predicted', model='CatBoost MAE seed42',
                                            cv_mae=stats['cv_mae'])
        report[category] = dict(stats, active=sum(p['part_id'] in active for p in parts), matched=matched)
    out = dict(format_version=1,
               attribution=dict(name='BottleneckPC', url='https://bottleneckpc.com', license=data['license'],
                                note='Comparative gaming estimates aggregated from published reviews; not lab measurements. Predicted values are CatBoost estimates from specs.'),
               source_updated=data['updated'], source_sha256=hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
               report=report, scores=scores)
    OUTPUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
