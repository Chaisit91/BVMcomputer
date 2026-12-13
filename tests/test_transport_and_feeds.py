"""HTTP/JSON boundaries, real subprocess adapters and price-feed semantics."""
import copy
from datetime import datetime, timezone, timedelta
import http.client
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / 'scripts/pc_builder'))
from service import BuilderService
from server import handler_for
from builder_fixture import write_root, write_offers


class HTTPContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory(); cls.root = Path(cls.temp.name); write_root(cls.root)
        cls.service = BuilderService(cls.root, catalog_policy='archive')
        cls.server = ThreadingHTTPServer(('127.0.0.1', 0), handler_for(cls.service))
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True); cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown(); cls.server.server_close(); cls.thread.join(timeout=3); cls.temp.cleanup()

    def call(self, method, path, body=None, headers=None):
        connection = http.client.HTTPConnection(*self.server.server_address, timeout=10)
        try:
            connection.request(method, path, body=body, headers=headers or {'Content-Type': 'application/json'})
            result = connection.getresponse(); raw = result.read()
            self.assertIn('application/json', result.getheader('Content-Type'))
            self.assertEqual(int(result.getheader('Content-Length')), len(raw))
            self.assertEqual(result.getheader('Cache-Control'), 'no-store')
            return result.status, json.loads(raw.decode('utf-8'))
        finally:connection.close()

    def test_http01_all_get_endpoints(self):
        for path, key in [('/health', 'status'), ('/v1/categories', 'categories'), ('/v1/workloads', 'workloads'), ('/v1/parts?category=cpu', 'parts')]:
            with self.subTest(path=path):
                status, body = self.call('GET', path); self.assertEqual(status, 200); self.assertIn(key, body)

    def test_no_web_ui_and_parts_search(self):
        # The storefront is the UI now; the service only answers JSON.
        self.assertEqual(self.call('GET', '/')[0], 404)
        status, result = self.call('GET', '/v1/parts?category=cpu&q=no-such-hardware-xyz')
        self.assertEqual(status, 200)
        self.assertEqual(result['total'], 0)
        cpu = self.service.parts('cpu')['parts'][0]
        from urllib.parse import urlencode
        status, result = self.call('GET', '/v1/parts?' + urlencode({'category': 'cpu', 'q': cpu['name'].swapcase()}))
        self.assertEqual(status, 200)
        self.assertIn(cpu['part_id'], [p['part_id'] for p in result['parts']])
        self.assertEqual(self.call('GET', '/v1/parts?category=cpu&q=' + 'a' * 201)[0], 400)
        # Backend-web sends purpose for performance tiers.
        status, result = self.call('GET', '/v1/parts?category=cpu&purpose=general')
        self.assertEqual(status, 200)
        self.assertIn('performance_tier', result['parts'][0])
        self.assertEqual(self.call('GET', '/v1/parts?category=cpu&purpose=mining')[0], 400)
        self.assertEqual(self.call('GET', '/../README.md')[0], 404)

    def test_check_candidates_keeps_failures_and_judges_each_candidate(self):
        payload = dict(selected_ids=['cpu'], candidate_ids=['motherboard', 'case'])
        status, result = self.call('POST', '/v1/check-candidates', json.dumps(payload).encode())
        self.assertEqual(status, 200)
        self.assertEqual([r['part_id'] for r in result['results']], ['motherboard', 'case'])
        self.assertEqual(result, json.loads(json.dumps(self.service.check_candidates(payload))))
        for row in result['results']:
            self.assertIn(row['status'], {'pass', 'fail', 'unknown', 'unchecked'})
            self.assertTrue(all(row['part_id'] in c['part_ids'] and c['status'] in ('fail', 'unknown') for c in row['checks']))
        # With nothing selected there is nothing to check a part against yet.
        first = self.service.check_candidates(dict(selected_ids=[], candidate_ids=['cpu']))
        self.assertEqual(first['results'][0]['status'], 'unchecked')
        for bad in [dict(selected_ids=[]), dict(selected_ids=[], candidate_ids=[]), dict(selected_ids=[], candidate_ids=['nope']),
                    dict(selected_ids=[], candidate_ids=['cpu', 'cpu']), dict(selected_ids=[], candidate_ids=['cpu'], extra=1)]:
            with self.subTest(bad=bad):
                self.assertEqual(self.call('POST', '/v1/check-candidates', json.dumps(bad).encode())[0], 400)

    def test_brand_browsing_routes(self):
        status, result = self.call('GET', '/v1/brands?category=cpu')
        self.assertEqual(status, 200)
        self.assertEqual(result['brands'][0]['key'], '__unknown__')
        status, result = self.call('GET', '/v1/parts?category=cpu&brand=__unknown__&limit=1')
        self.assertEqual(status, 200)
        self.assertEqual(result['total'], 1)
        self.assertEqual(self.call('GET', '/v1/brands?category=cpu&category=gpu')[0], 400)
        self.assertEqual(self.call('GET', '/v1/parts?category=cpu&brand=a&brand=b')[0], 400)

    def test_http02_post_matches_application_results(self):
        for action, payload in [('evaluate', dict(selected_ids=['cpu', 'motherboard'], installed_bios={'motherboard': '1001'})),
                                ('recommend', dict(category='gpu', selected_ids=['case'], workload_id='fixture-render'))]:
            status, result = self.call('POST', '/v1/' + action, json.dumps(payload).encode())
            self.assertEqual(status, 200); self.assertEqual(result, self.service.request(action, payload))

    def test_http03_query_rejections(self):
        for query in ('', '?category=cpu&limit=0', '?category=cpu&limit=101', '?category=cpu&offset=-1',
                      '?category=cpu&limit=abc', '?category=cpu&category=gpu', '?category=cpu&specs=override'):
            self.assertEqual(self.call('GET', '/v1/parts' + query)[0], 400, query)

    def test_http04_oversized_body_is_413(self):
        self.assertEqual(self.call('POST', '/v1/evaluate', b'{}' + b' ' * 65534)[0], 200)
        self.assertEqual(self.call('POST', '/v1/evaluate', b' ' * 65537)[0], 413)

    def test_http05_nonfinite_and_invalid_utf8_are_400(self):
        for body in (b'\xff', b'{"budget_thb":Infinity}', b'{"budget_thb":-Infinity}', b'{"budget_thb":NaN}', b'null', b'false', b'[]'):
            self.assertEqual(self.call('POST', '/v1/evaluate', body)[0], 400)

    def test_http06_missing_or_negative_content_length(self):
        for length in ('0', '-1', 'invalid'):
            self.assertEqual(self.call('POST', '/v1/evaluate', b'', {'Content-Type': 'application/json', 'Content-Length': length})[0], 400)
        self.assertEqual(self.call('POST', '/v1/evaluate', b'0\r\n\r\n', {'Content-Type': 'application/json', 'Transfer-Encoding': 'chunked'})[0], 400)

    def test_http07_content_type_and_unknown_routes(self):
        self.assertEqual(self.call('POST', '/v1/evaluate', b'{}', {'Content-Type': 'text/plain'})[0], 415)
        self.assertEqual(self.call('POST', '/v1/missing', b'{}')[0], 404)
        self.assertEqual(self.call('GET', '/v1/missing')[0], 404)
        self.assertEqual(self.call('POST', '/v1/evaluate', b'{}', {'Content-Type': 'application/json; charset=utf-8'})[0], 200)

    def test_http08_internal_errors_have_no_trace_or_paths(self):
        with patch.object(self.service, 'request', side_effect=RuntimeError('private-path-and-stack')):
            status, result = self.call('POST', '/v1/evaluate', b'{}')
        self.assertEqual(status, 500); self.assertEqual(result, {'error': 'internal_error'})

    def test_http09_invalid_build_options_and_workload_rejected(self):
        for payload in (
            dict(category='gpu', workload_id='missing'), dict(category='cpu', workload_id=[]),
            dict(category='cpu', installed_bios=[]), dict(category='cpu', budget_thb=True),
            dict(category='cpu', build_options=dict(case_id='case')),
            dict(category='cpu', selected_ids=['case'], build_options=dict(case_id=42)),
            dict(category='cpu', build_options=dict(radiator_mount_id='front')),
            dict(category='ssd', selected_ids=['motherboard'], build_options=dict(motherboard_id='motherboard', slot_assignments={'cpu': 'm2_0'})),
            dict(category='cpu', selected_ids=['cpu'] * 21), dict(category='cpu', replace_part_id='not-selected'),
        ):
            self.assertEqual(self.call('POST', '/v1/recommend', json.dumps(payload).encode())[0], 400, payload)


class FeedSemanticsTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup); self.root = Path(self.temp.name); write_root(self.root, offers=False)
        self.now = datetime(2026, 10, 28, 12, tzinfo=timezone.utc)
        self.offer = dict(part_id='cpu', shop_sku='cpu', price_thb=5000, stock_quantity=1,
                          observed_at=self.now.isoformat(), source_url='https://fixture.example/offer')

    def load(self, rows):
        write_offers(self.root, rows)
        fixed = self.now
        class Clock(datetime):
            @classmethod
            def now(cls, tz=None):return fixed if tz else fixed.replace(tzinfo=None)
        with patch('service.datetime', Clock):return BuilderService(self.root, catalog_policy='archive')

    def test_feed01_exact_seven_day_boundary(self):
        for age, expected in [(timedelta(days=7), 1), (timedelta(days=7, microseconds=1), 0)]:
            row = dict(self.offer, observed_at=(self.now - age).isoformat())
            self.assertEqual(self.load([row]).health()['offers_count'], expected)

    def test_feed02_invalid_prices_stock_and_dates(self):
        invalid = [('price_thb', 0), ('price_thb', -1), ('price_thb', 'nan'), ('price_thb', 'inf'),
                   ('stock_quantity', -1), ('stock_quantity', '1.5'), ('observed_at', '2026-10-28T12:00:00'),
                   ('observed_at', (self.now + timedelta(seconds=1)).isoformat()), ('part_id', 'missing')]
        for key, value in invalid:
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):self.load([dict(self.offer, **{key: value})])

    def test_feed03_latest_observation_wins_independent_of_order(self):
        old = dict(self.offer, price_thb=6000, observed_at=(self.now - timedelta(minutes=1)).isoformat())
        self.assertEqual(self.load([self.offer, old]).offers['cpu']['price_thb'], 5000)
        self.assertEqual(self.load([old, self.offer]).offers['cpu']['price_thb'], 5000)

    def test_regression_feed04_equal_timestamp_conflict_rejected(self):
        """ราคาสองค่าของ ID/เวลาเดียวกันต้องแจ้งขัดแย้ง ไม่เลือกตามลำดับบรรทัด"""
        with self.assertRaises(ValueError):self.load([self.offer, dict(self.offer, price_thb=6000)])

    def test_feed05_out_of_stock_and_unknown_prices_do_not_pass_stock_filter(self):
        service = self.load([dict(self.offer, stock_quantity=0)])
        self.assertEqual(service.request('recommend', dict(category='cpu', in_stock_only=True))['candidate_count'], 0)
        response = service.request('evaluate', dict(selected_ids=['cpu', 'case'], budget_thb=10000))
        self.assertEqual(response['budget']['status'], 'unknown')
        self.assertEqual(response['budget']['known_total_thb'], 5000)
        self.assertEqual(response['budget']['missing_price_part_ids'], ['case'])


class SubprocessAdapterTests(unittest.TestCase):
    def run_script(self, name, args, payload=None):
        return subprocess.run([sys.executable, '-B', str(REPO / 'scripts/pc_builder' / name), *args],
                              input=payload, capture_output=True, cwd=REPO, timeout=60)

    def test_subprocess01_bridge_success_real_catalog_and_utf8(self):
        result = self.run_script('bridge.py', ['recommend', '--without-model'], b'{"category":"cpu","limit":1}')
        self.assertEqual(result.returncode, 0, result.stderr.decode(errors='replace'))
        data = json.loads(result.stdout); self.assertEqual(len(data['candidates']), 1)
        self.assertGreater(data['candidate_count'], 0)

    def test_subprocess02_bridge_rejects_bad_requests_and_large_body(self):
        for body in (b'{', b'{"category":"invalid"}', b' ' * 65537):
            result = self.run_script('bridge.py', ['recommend', '--without-model'], body)
            self.assertEqual(result.returncode, 2)
            self.assertEqual(json.loads(result.stdout)['error'], 'invalid_request')

    def test_subprocess03_cli_real_ids_and_json_file(self):
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp) / 'response.json'
            result = self.run_script('cli.py', ['--category', 'motherboard', '--selected', '4dcfffec-423b-4052-8aca-db6c0f84bb43',
                '--without-model', '--limit', '1', '--output', str(output)])
            self.assertEqual(result.returncode, 0, result.stderr.decode(errors='replace'))
            self.assertGreater(json.loads(output.read_text(encoding='utf-8'))['candidate_count'], 0)


if __name__ == '__main__':unittest.main()
