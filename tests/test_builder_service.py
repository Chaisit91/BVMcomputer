"""JSON and real loopback HTTP integration, trusted evidence and scoring cases."""
import copy
from datetime import datetime, timezone, timedelta
import http.client
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import sys
import tempfile
import threading
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/pc_builder'))
from engine import CATEGORIES
from evidence import apply_evidence
from service import BuilderService
from server import handler_for
from storage import match_m2
from scoring import Scorer

ROOT = Path(__file__).resolve().parents[1] / 'data/pc-builder-starter'


class ServiceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        records = [dict(category='cpu', part_id='cpu', name='CPU', socket='AM5'),
                   dict(category='motherboard', part_id='board', name='Board', socket='AM5', form_factor='ATX'),
                   dict(category='case', part_id='case', name='Case', supported_motherboard_form_factors=['ATX']),
                   dict(category='gpu', part_id='gpu', name='GPU')]
        for category in CATEGORIES:
            path = self.root / '08_cleaned' / category / 'parts.json'; path.parent.mkdir(parents=True)
            path.write_text(json.dumps([p for p in records if p['category'] == category]), encoding='utf-8')
        path = self.root / '10_ml/join_manifest.json'; path.parent.mkdir()
        path.write_text(json.dumps([dict(cohort='cpu|4.5.0|CPU|scene|Windows|script', scene_label='monster',
                                        hardware_id='cpu:model', part_ids=['cpu'], target_median=123, n_measurements=10)]), encoding='utf-8')
        (self.root / '05_manual_data').mkdir()
        self.service = BuilderService(self.root, catalog_policy='archive')

    def test_api01_whole_selection_measured_context_and_pagination(self):
        workload = self.service.scorer.workloads()[0]['workload_id']
        result = self.service.request('recommend', dict(selected_ids=['board', 'case'], category='cpu', workload_id=workload, limit=1))
        self.assertEqual(result['candidates'][0]['score_detail']['source'], 'measured')
        self.assertEqual(result['candidates'][0]['performance_score'], 123)
        self.assertEqual(self.service.request('recommend', dict(category='cpu', offset=1))['candidates'], [])

    def test_api02_invalid_requests_and_no_spec_injection(self):
        for payload in ([], {'category': []}, {'category': 'cpu', 'selected_ids': ['missing']},
                        {'category': 'cpu', 'selected_ids': ['cpu', 'cpu']},
                        {'category': 'cpu', 'include_unknown': 'false'}, {'category': 'cpu', 'limit': True},
                        {'category': 'cpu', 'scores': {'cpu': 1000}}, {'category': 'cpu', 'budget_thb': float('nan')},
                        {'category': 'cpu', 'budget_thb': 10 ** 1000},
                        {'category': 'cpu', 'installed_bios': {'board': '1000'}}):
            with self.subTest(payload=str(payload)[:60]), self.assertRaises(ValueError):
                self.service.request('recommend', payload)
        wid = self.service.scorer.workloads()[0]['workload_id']
        with self.assertRaises(ValueError):
            self.service.request('recommend', dict(category='gpu', workload_id=wid))

    def test_api03_price_missing_remains_unknown_no_fake_budget(self):
        result = self.service.request('evaluate', dict(selected_ids=['cpu'], budget_thb=1000))
        self.assertEqual(result['budget']['status'], 'unknown')
        self.assertEqual(result['budget']['missing_price_part_ids'], ['cpu'])
        self.assertEqual(self.service.request('recommend', dict(category='cpu', in_stock_only=True))['candidate_count'], 0)

    def test_api04_sourced_evidence_does_not_mutate_catalog_and_identity_guard(self):
        record = self.service.index['cpu']; original = copy.deepcopy(record)
        entry = dict(part_id='cpu', expected_name='CPU', field='max_power_w', value=106,
                     source_url='https://manufacturer.example/spec', checked_at='2026-10-28', note='Fixture evidence')
        doc = dict(format_version=1, entries=[entry])
        self.assertEqual(apply_evidence([record], doc)[0]['max_power_w'], 106)
        self.assertEqual(record, original)
        for field, value in [('expected_name', 'different'), ('field', 'socket'), ('value', -1), ('source_url', 'http://insecure.example')]:
            bad = copy.deepcopy(doc); bad['entries'][0][field] = value
            with self.assertRaises(ValueError):
                apply_evidence([record], bad)

    def test_api05_offer_freshness_budget_and_stock(self):
        now = datetime.now(timezone.utc)
        path = self.root / '05_manual_data/prices_stock.csv'
        def write(observed):
            path.write_text('part_id,shop_sku,price_thb,stock_quantity,observed_at,source_url\n'
                            f'cpu,sku,2000,1,{observed.isoformat()},https://supplier.example/item\n', encoding='utf-8')
        write(now - timedelta(days=8))
        self.assertEqual(BuilderService(self.root, catalog_policy='archive').health()['offers_count'], 0)
        write(now - timedelta(minutes=1))
        service = BuilderService(self.root, catalog_policy='archive')
        self.assertEqual(service.request('recommend', dict(category='cpu', budget_thb=1000))['candidate_count'], 0)
        self.assertEqual(service.request('recommend', dict(category='cpu', budget_thb=3000, in_stock_only=True))['candidate_count'], 1)

    def test_api06_m2_unknown_range_is_not_rejection(self):
        drive = dict(part_id='ssd', form_factor='M.2-2260', interface_family='PCIE')
        self.assertEqual(match_m2([drive], [dict(size='2242-2280', interface='PCIe')])['status'], 'unknown')
        self.assertEqual(match_m2([drive], [dict(size='2280', interface='PCIe')])['status'], 'fail')

    def test_api07_http_roundtrip_and_bad_json(self):
        server = ThreadingHTTPServer(('127.0.0.1', 0), handler_for(self.service))
        thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
        try:
            def request(method, path, body=None, content_type='application/json'):
                connection = http.client.HTTPConnection(*server.server_address, timeout=5)
                try:
                    connection.request(method, path, body=body, headers={'Content-Type': content_type})
                    response = connection.getresponse()
                    return response.status, json.loads(response.read())
                finally:
                    connection.close()
            self.assertEqual(request('GET', '/health')[0], 200)
            self.assertEqual(request('GET', '/v1/parts?category=cpu&limit=1')[1]['total'], 1)
            self.assertEqual(request('POST', '/v1/recommend', '{"category":"cpu"}')[1]['candidate_count'], 1)
            for body in ('{', '[]', '{"category":[]}', '{"category":"cpu","budget_thb":NaN}'):
                self.assertEqual(request('POST', '/v1/recommend', body)[0], 400)
            self.assertEqual(request('POST', '/v1/evaluate', '{}', 'text/plain')[0], 415)
            self.assertEqual(request('GET', '/unknown')[0], 404)
        finally:
            server.shutdown(); server.server_close(); thread.join(timeout=2)


class RealScorerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        model_dir = ROOT / '10_ml/scorer'
        if not model_dir.exists():
            raise unittest.SkipTest('Export scorer first')
        try:
            import catboost
        except ImportError:
            raise unittest.SkipTest('Install requirements-ml.txt for inference tests')
        cls.service = BuilderService(ROOT, model_dir, catalog_policy='archive')

    def test_api08_artifact_split_integrity_and_real_predictions(self):
        meta = self.service.scorer.metadata
        self.assertFalse(set(meta['train_hardware']) & set(meta['held_out_hardware']))
        self.assertLess(meta['reload_holdout_max_absolute_difference'], 1e-5)
        counts = dict(measured=0, predicted=0)
        for category in ('cpu', 'gpu'):
            workload = next(c for c in self.service.scorer.workloads() if c['kind'] == category)
            scores = self.service.scorer.score(category, workload['workload_id'])
            for record in scores.values():
                self.assertGreaterEqual(record['score'], 0)
                counts[record['source']] += 1
        self.assertGreater(counts['measured'], 0)
        self.assertGreater(counts['predicted'], 0)

    def test_api09_real_evidence_loaded_and_cpu_default_power(self):
        cpu = self.service.index['01c38047-7ff9-4c99-9e81-402b8aa3bb58']
        self.assertEqual(cpu['max_power_w'], 106)
        self.assertEqual(self.service.health()['evidence_fields'], 6)

    def test_api10_no_unsupported_domain_prediction_or_measurement_overwrite(self):
        scorer = self.service.scorer
        original = scorer.models
        try:
            context = next(c for c in scorer.workloads() if c['kind'] == 'cpu')
            sample = copy.deepcopy(next(m for m in original if m['features']['kind'] == 'cpu'))
            sample['part_ids'] = ['out-of-domain']; sample['features']['architecture'] = 'unknown-future-architecture'
            scorer.models = [sample]
            scores = scorer.score('cpu', context['workload_id'])
            self.assertNotIn('out-of-domain', scores)
            for row in scorer.manifest:
                if row['cohort'] == context['cohort']:
                    for pid in row['part_ids']:
                        self.assertEqual(scores[pid]['score'], row['target_median'])
                        self.assertEqual(scores[pid]['source'], 'measured')
        finally:
            scorer.models = original

    def test_api11_tampered_model_rejected_before_loading(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)
            (path / 'metadata.json').write_text(json.dumps(self.service.scorer.metadata), encoding='utf-8')
            (path / 'catboost.cbm').write_bytes(b'tampered-model')
            with self.assertRaisesRegex(ValueError, 'hash mismatch'):
                Scorer(ROOT, path)


if __name__ == '__main__':
    unittest.main()
