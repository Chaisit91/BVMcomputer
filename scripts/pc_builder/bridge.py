"""One JSON request on stdin -> one response on stdout; suitable for subprocess calls."""
import argparse
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from service import BuilderService


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('evaluate', 'recommend'))
    parser.add_argument('--without-model', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2] / 'data/pc-builder-starter'
    model = root / '10_ml/scorer'
    try:
        def invalid(value):
            raise ValueError('Nonfinite JSON number: ' + value)
        raw = sys.stdin.buffer.read(65537)
        if len(raw) > 65536:
            raise ValueError('Request exceeds 64 KiB')
        payload = json.loads(raw, parse_constant=invalid)
        service = BuilderService(root, None if args.without_model or not model.exists() else model)
        result = service.request(args.action, payload)
        sys.stdout.buffer.write((json.dumps(result, ensure_ascii=False, allow_nan=False) + '\n').encode('utf-8'))
    except (ValueError, UnicodeDecodeError) as error:
        sys.stdout.buffer.write((json.dumps(dict(error='invalid_request', detail=str(error)), ensure_ascii=False) + '\n').encode('utf-8'))
        return 2
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
