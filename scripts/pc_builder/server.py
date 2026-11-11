"""Loopback-only HTTP adapter for testing from an existing backend.

Use a production application server/authenticated reverse proxy for deployment.
Includes a local browser workbench for testing the same application service.
"""
import argparse
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys
import threading
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))
from service import BuilderService
from engine import CATEGORIES

ROOT = Path(__file__).resolve().parents[2] / 'data/pc-builder-starter'
WEB = Path(__file__).resolve().parents[2] / 'web/pc-builder'


def handler_for(service):
    lock = threading.Lock()
    class Handler(BaseHTTPRequestHandler):
        server_version = 'PCBuilderLocal/1'
        def setup(self):
            super().setup()
            self.connection.settimeout(15)

        def send_json(self, status, body):
            data = (json.dumps(body, ensure_ascii=False, allow_nan=False) + '\n').encode('utf-8')
            self.send_response(status)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Connection', 'close')
            self.end_headers()
            self.wfile.write(data)
            self.close_connection = True

        def do_GET(self):
            parsed = urlsplit(self.path)
            try:
                assets = {'/': ('index.html', 'text/html'), '/app.js': ('app.js', 'text/javascript'), '/style.css': ('style.css', 'text/css'), '/examples.json': ('examples.json', 'application/json')}
                assets.update({'/assets/'+c+'.svg':('assets/'+c+'.svg','image/svg+xml') for c in CATEGORIES})
                if parsed.path in assets and not parsed.query:
                    name, mime = assets[parsed.path]
                    data = (WEB / name).read_bytes()
                    self.send_response(200)
                    self.send_header('Content-Type', mime + '; charset=utf-8')
                    self.send_header('Content-Length', str(len(data)))
                    self.send_header('Cache-Control', 'no-store')
                    self.send_header('X-Content-Type-Options', 'nosniff')
                    self.end_headers()
                    self.wfile.write(data)
                    return
                if parsed.path == '/health' and not parsed.query:
                    body = service.health()
                elif parsed.path == '/v1/categories' and not parsed.query:
                    body = dict(categories=sorted({p['category'] for p in service.catalog}))
                elif parsed.path == '/v1/workloads' and not parsed.query:
                    body = dict(workloads=service.scorer.workloads())
                elif parsed.path == '/v1/catalog-coverage':
                    args=parse_qs(parsed.query,keep_blank_values=True)
                    if set(args)-{'category','offset','limit'} or any(len(v)!=1 for v in args.values()):raise ValueError('Invalid coverage query')
                    body=service.coverage(args.get('category',[None])[0],int(args.get('offset',['0'])[0]),int(args.get('limit',['50'])[0]))
                elif parsed.path == '/v1/brands':
                    args = parse_qs(parsed.query, keep_blank_values=True)
                    if set(args) != {'category'} or len(args['category']) != 1:
                        raise ValueError('Expected one category parameter')
                    body = service.brands(args['category'][0])
                elif parsed.path == '/v1/filters':
                    args=parse_qs(parsed.query,keep_blank_values=True)
                    if set(args)!={'category'} or len(args['category'])!=1:raise ValueError('Expected one category')
                    body=service.filters(args['category'][0])
                elif parsed.path == '/v1/validation' and not parsed.query:
                    report = ROOT.parents[1] / 'docs/testing/compatibility_reference_results.json'
                    if not report.exists():
                        self.send_json(404, dict(error='validation_not_run')); return
                    body = json.loads(report.read_text(encoding='utf-8'))
                elif parsed.path == '/v1/main-audit' and not parsed.query:
                    report=ROOT.parents[1]/'docs/testing/main_audit_summary.json'
                    if not report.exists():self.send_json(404,dict(error='main_audit_not_run'));return
                    body=json.loads(report.read_text(encoding='utf-8'))
                    body['stale']=(body['catalogue_count']!=len(service.catalog) or
                        hashlib.sha256((ROOT/'13_main_2020_2026/catalog.json').read_bytes()).hexdigest()!=body['catalog_sha256'] or
                        hashlib.sha256((Path(__file__).parent/'engine.py').read_bytes()).hexdigest()!=body['engine_sha256'])
                elif parsed.path == '/v1/parts':
                    args = parse_qs(parsed.query, keep_blank_values=True)
                    if set(args) - {'category', 'offset', 'limit', 'q', 'brand','filter_key','filter_value','sort','purpose'} or any(len(v) != 1 for v in args.values()):
                        raise ValueError('Unknown or repeated query parameters')
                    body = service.parts(args.get('category', [None])[0], int(args.get('offset', ['0'])[0]), int(args.get('limit', ['20'])[0]), args.get('q', [''])[0], args.get('brand', [None])[0],args.get('filter_key',[None])[0],args.get('filter_value',[None])[0],args.get('sort',['default'])[0],args.get('purpose',['gaming'])[0])
                else:
                    self.send_json(404, dict(error='not_found')); return
                self.send_json(200, body)
            except ValueError as error:
                self.send_json(400, dict(error='invalid_request', detail=str(error)))

        def do_POST(self):
            if self.path not in ('/v1/evaluate', '/v1/recommend', '/v1/resolve'):
                self.send_json(404, dict(error='not_found')); return
            if self.headers.get_content_type() != 'application/json':
                self.send_json(415, dict(error='content_type_must_be_application_json')); return
            if self.headers.get('Transfer-Encoding'):
                self.send_json(400, dict(error='chunked_requests_not_supported')); return
            try:
                length = int(self.headers.get('Content-Length', '0'))
                if length <= 0:
                    raise ValueError('JSON body is required')
                if length > 65536:
                    self.send_json(413, dict(error='request_too_large')); return
                raw = self.rfile.read(length)
                if len(raw) != length:
                    raise ValueError('Incomplete request body')
                def bad_constant(value):
                    raise ValueError('Nonfinite JSON number: ' + value)
                payload = json.loads(raw, parse_constant=bad_constant)
                with lock:
                    body = service.resolve(payload) if self.path=='/v1/resolve' else service.request(self.path.rsplit('/', 1)[1], payload)
                self.send_json(200, body)
            except (ValueError, UnicodeDecodeError) as error:
                self.send_json(400, dict(error='invalid_request', detail=str(error)))
            except Exception:
                # No catalog paths, traces or model internals in the HTTP response.
                self.send_json(500, dict(error='internal_error'))

        def log_message(self, format, *args):
            pass
    return Handler


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8765)
    parser.add_argument('--without-model', action='store_true')
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error('Port must be 1..65535')
    model_dir = ROOT / '10_ml/scorer'
    if args.without_model or not model_dir.exists():
        model_dir = None
    service = BuilderService(ROOT, model_dir)
    server = ThreadingHTTPServer(('127.0.0.1', args.port), handler_for(service))
    print(f'PC builder local API http://127.0.0.1:{args.port} (model={model_dir is not None})', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
