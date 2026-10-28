"""Run all tests plus reproducibility checks and publish reviewable local reports.

No frontend, network calls or writes to production datasets. Nonzero on any failure
or skip, so an incomplete run cannot be reported as fully passed.
"""
import argparse
from collections import Counter
import contextlib
from datetime import datetime, timezone
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
import time
import unittest
import xml.etree.ElementTree as ET

REPO = Path(__file__).resolve().parents[2]
DATA = REPO / 'data/pc-builder-starter'


def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()


def protected_snapshot():
    return {str(p.relative_to(REPO)): digest(p) for folder in ('08_cleaned', '09_reports', '10_ml', '11_relations')
            for p in sorted((DATA / folder).rglob('*')) if p.is_file() and p.suffix in ('.json', '.csv', '.cbm', '.png', '.md')}


class ReportingResult(unittest.TextTestResult):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs); self.records = {}; self.subtests = 0

    def entry(self, test):
        key = test.id()
        if key not in self.records:
            self.records[key] = dict(test_id=key, group=key.split('.')[0], goal=test.shortDescription() or key.rsplit('.', 1)[-1],
                                     status='passed', started=time.perf_counter(), subtests=0)
        return self.records[key]

    def startTest(self, test):
        super().startTest(test); self.entry(test)

    def stopTest(self, test):
        row = self.entry(test); row['seconds'] = round(time.perf_counter() - row.pop('started'), 4)
        if hasattr(test, 'observation'):row['observation'] = test.observation
        super().stopTest(test)
        if self.testsRun % 25 == 0:print(f'Completed {self.testsRun} tests', file=sys.__stdout__, flush=True)

    def addFailure(self, test, err):
        super().addFailure(test, err); self.entry(test).update(status='failed', detail=self._exc_info_to_string(err, test))

    def addError(self, test, err):
        super().addError(test, err); self.entry(test).update(status='error', detail=self._exc_info_to_string(err, test))

    def addSkip(self, test, reason):
        super().addSkip(test, reason); self.entry(test).update(status='skipped', detail=reason)

    def addSubTest(self, test, subtest, err):
        super().addSubTest(test, subtest, err); self.subtests += 1; self.entry(test)['subtests'] += 1
        if err is not None:
            self.entry(test).update(status='failed', detail=self._exc_info_to_string(err, subtest))

    def addExpectedFailure(self, test, err):
        super().addExpectedFailure(test, err); self.entry(test).update(status='expected_failure', detail=self._exc_info_to_string(err, test))

    def addUnexpectedSuccess(self, test):
        super().addUnexpectedSuccess(test); self.entry(test)['status'] = 'unexpected_success'


def readiness():
    rows = [r for p in sorted((DATA / '08_cleaned').glob('*/parts.json')) for r in json.loads(p.read_text(encoding='utf-8'))]
    relations = json.loads((DATA / '11_relations/summary.json').read_text(encoding='utf-8'))['counts']
    fields = {}
    for field in ('max_power_w', 'speed_mts', 'height_mm', 'thickness_mm', 'radiator_mounts', 'ram_clearance_mm'):
        applicable = [r for r in rows if field in r]
        fields[field] = dict(applicable_records=len(applicable), known_records=sum(r[field] is not None for r in applicable))
    import csv
    with (DATA / '05_manual_data/prices_stock.csv').open(encoding='utf-8-sig', newline='') as stream:offers = len(list(csv.DictReader(stream)))
    return dict(status='partial', retained_records=len(rows), relation_counts=relations, offer_rows=offers, field_coverage=fields,
                gaps=['CPU QVL/BIOS and shared-resource tables currently empty.',
                      'Power/geometry fields missing on many products; unknown is not compatibility certification.',
                      'No current price/stock feed, no full-build budget feasibility guarantee.',
                      'Measured benchmarks currently cover Blender CPU/GPU, not gaming FPS or every category.',
                      'Existing website integration, physical assembly and sustained/transient load tests not executed.'])


def write_reports(output, report):
    output.mkdir(parents=True, exist_ok=True)
    (output / 'validation_results.json').write_text(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + '\n', encoding='utf-8')
    observations = [dict(test_id=r['test_id'], status=r['status'], **r['observation']) for r in report['tests'] if 'observation' in r]
    (output / 'scenario_results.json').write_text(json.dumps(observations, ensure_ascii=False, indent=2, allow_nan=False) + '\n', encoding='utf-8')
    suite = ET.Element('testsuite', name='pc-builder-validation', tests=str(report['summary']['tests_run']),
                       failures=str(report['summary']['failed']), errors=str(report['summary']['errors']), skipped=str(report['summary']['skipped']))
    for row in report['tests']:
        case = ET.SubElement(suite, 'testcase', name=row['test_id'].rsplit('.', 1)[-1], classname=row['test_id'].rsplit('.', 1)[0], time=str(row.get('seconds', 0)))
        if row['status'] == 'skipped':ET.SubElement(case, 'skipped', message=row.get('detail', ''))
        elif row['status'] not in ('passed',):ET.SubElement(case, 'failure', message=row['status']).text = row.get('detail', '')
    ET.ElementTree(suite).write(output / 'junit.xml', encoding='utf-8', xml_declaration=True)
    s = report['summary']; r = report['readiness']
    lines = ['# ผลทดสอบระบบจัดสเปค', '', f"เวลา UTC: {report['generated_at']}", '',
             f"ผลซอฟต์แวร์: **{report['software_status']}** — รัน {s['tests_run']} เคส, ผ่าน {s['passed']}, fail {s['failed']}, error {s['errors']}, skip {s['skipped']}",
             f"มี subtests เพิ่มเติม {s['subtests']} กรณี; เคสเริ่มจากหมวดใดก็ได้เป็น 72 คู่หมวด ไม่ใช่ 72 กฎฮาร์ดแวร์คนละกฎ", '',
             '**ความพร้อมของข้อมูลยังเป็น partial** เทสผ่านหมายถึงโค้ดทำตามเงื่อนไข ไม่ใช่ยืนยันว่าเครื่องจริงทุกชุดประกอบได้', '',
             '| เป้าหมาย | ผลที่ต้องได้กลับมา | หลักฐานทดสอบ |', '|---|---|---|',
             '| เริ่มจากอุปกรณ์ใดก็ได้ | คืนตัวเลือกหมวดถัดไปที่ไม่ขัดกับชุดปัจจุบัน | 72 คู่หมวด + เพิ่มครบ 9 หมวดทีละขั้น |',
             '| คัดก่อนเรียงประสิทธิภาพ | GPU คะแนน 999 แต่ยาวเกินต้องหาย เหลือคะแนน 240, 200 ตามลำดับ | goal02 — fixture สังเคราะห์ |',
             '| ประเมิน PSU | fixture โหลด 389W ต้องการ 487W เมื่อเผื่อ 25%; 487 ผ่าน, 486 ไม่ผ่าน | power boundary — fixture สังเคราะห์ |',
             '| เปลี่ยนสินค้าแล้วคิดงบใหม่ | เปลี่ยน GPU 7,000 เป็น 9,000 ยอดรวม 28,000 เหลือ 2,000 จากงบ 30,000 | goal03 — fixture สังเคราะห์ |',
             '| ข้อมูลไม่ครบ | unknown พร้อมเหตุผล; strict ซ่อนรายการนั้น; คะแนนไม่สามารถยกสถานะเป็น pass | goal04 + missing data cases |',
             '| ส่งข้อมูลกลับ Backend | HTTP/CLI/stdin คืน JSON ตรง contract; ข้อมูลผิดตอบ 400/413/415 | transport และ subprocess tests |',
             '| ข้อมูลจริง/ML | schema/CSV/FK/hash ถูกต้อง คะแนน finite แยก measured/predicted และใช้ context เดียว | artifact acceptance + ML protocol + prediction guards |', '',
             'ตัวเลขราคา/กำลังไฟ/คะแนนใน fixture ใช้ทดสอบซอฟต์แวร์ ไม่ใช่ผลวัดของสินค้าในร้าน', '',
             'รอบนี้เพิ่ม regression tests และแก้ 4 จุด: cooler/RAM ก่อนเลือก case, cooler/board ก่อนเลือก CPU,',
             'ราคาขัดกันที่ ID/เวลาเดียวกัน และ NaN/Infinity จากโมเดลที่ต้องไม่กลายเป็นคะแนนปลอม', '',
             '## ผลแต่ละกลุ่ม', '', '| กลุ่ม | ผ่าน | ไม่ผ่าน/skip |', '|---|---:|---:|']
    for group in sorted({row['group'] for row in report['tests']}):
        tests = [t for t in report['tests'] if t['group'] == group]
        lines.append(f"| {group} | {sum(t['status'] == 'passed' for t in tests)} | {sum(t['status'] != 'passed' for t in tests)} |")
    lines += ['', '## การตรวจเพิ่มเติม', '', '| การตรวจ | ผล |', '|---|---|']
    for check in report['checks']:lines.append(f"| {check['name']} | {check['status']} |")
    lines += ['', '## ช่องว่างข้อมูลจริง', '', f"retained {r['retained_records']:,} รายการ; ราคา/stock ใน feed {r['offer_rows']} แถว", '',
              '| Field | มีค่าที่ไม่ใช่ null | รายการที่มีคอลัมน์ |', '|---|---:|---:|']
    for field, coverage in r['field_coverage'].items():lines.append(f"| {field} | {coverage['known_records']:,} | {coverage['applicable_records']:,} |")
    lines += ['', 'จำนวนที่มีค่าไม่ใช่การรับรองว่าชุดประกอบครบหรือผ่านทดสอบโหลดจริง', '',
              'ตาราง CPU support/BIOS และกฎแชร์ช่องที่ว่างยังต้องเติมหลักฐานผู้ผลิต; ราคาและ benchmark หมวดอื่นยังต้องใช้ข้อมูลจริง', '',
              'ยังไม่ได้ทดสอบหน้าเว็บเดิม การประกอบจริง ความร้อน/เสียง/FPS หรือไฟกระชาก', '',
              '## รายละเอียดแต่ละเคส', '', '| เคส | เป้าหมาย/เงื่อนไข | ผล |', '|---|---|---|']
    for row in report['tests']:
        goal = row['goal'].replace('|', '/').replace('\n', ' ')
        lines.append(f"| {row['test_id']} | {goal} | {row['status']} |")
    lines += ['', '[ผล JSON ทุกเคส](validation_results.json) · [request/expected/actual ของสถานการณ์](scenario_results.json) · [JUnit](junit.xml)', '',
              'รันซ้ำ: `.tmp/python/python.exe -B scripts/testing/run_validation.py`', '']
    (output / 'validation_report_TH.md').write_text('\n'.join(lines), encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=REPO / 'docs/testing')
    args = parser.parse_args(); start = time.perf_counter(); before = protected_snapshot()
    sys.path.insert(0, str(REPO / 'tests'))
    log = io.StringIO(); suite = unittest.defaultTestLoader.discover(str(REPO / 'tests'))
    planned = suite.countTestCases(); print(f'Running {planned} test cases', flush=True)
    with contextlib.redirect_stdout(log):
        result = unittest.TextTestRunner(stream=log, resultclass=ReportingResult, verbosity=2).run(suite)
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / 'unittest.log').write_text(log.getvalue(), encoding='utf-8')
    print('Checking Python syntax and clean-data reproducibility', flush=True)
    syntax_errors = []
    for folder in ('scripts', 'tests'):
        for path in (REPO / folder).rglob('*.py'):
            try:compile(path.read_text(encoding='utf-8-sig'), str(path), 'exec')
            except SyntaxError as error:syntax_errors.append(str(error))
    checks = [dict(name='Python syntax in scripts/tests', status='passed' if not syntax_errors else 'failed', errors=syntax_errors)]
    try:
        run = subprocess.run([sys.executable, '-B', str(REPO / 'scripts/data/clean_catalog.py'), '--check'], cwd=REPO,
                             capture_output=True, timeout=180)
        (args.output / 'clean_reproducibility.log').write_text((run.stdout + run.stderr).decode('utf-8', errors='replace'), encoding='utf-8')
        checks.append(dict(name='clean_catalog --check (temporary rebuild)', status='passed' if run.returncode == 0 else 'failed', exit_code=run.returncode))
    except subprocess.TimeoutExpired:
        checks.append(dict(name='clean_catalog --check', status='failed', detail='Timed out after 180 seconds'))
    after = protected_snapshot(); changed = sorted(k for k in before.keys() | after.keys() if before.get(k) != after.get(k))
    checks.append(dict(name='Production data/artifacts unchanged by validation', status='passed' if not changed else 'failed', changed_files=changed))
    records = list(result.records.values())
    for row in records:
        if 'started' in row:row['seconds'] = round(time.perf_counter() - row.pop('started'), 4)
    counts = Counter(r['status'] for r in records)
    passed = result.wasSuccessful() and not result.skipped and not result.expectedFailures and all(c['status'] == 'passed' for c in checks)
    report = dict(generated_at=datetime.now(timezone.utc).isoformat(), software_status='passed' if passed else 'failed_or_incomplete',
                  seconds=round(time.perf_counter() - start, 3),
                  summary=dict(planned=planned, tests_run=result.testsRun, passed=counts['passed'], failed=counts['failed'], errors=counts['error'],
                               skipped=counts['skipped'], subtests=result.subtests), checks=checks, readiness=readiness(), tests=records)
    write_reports(args.output, report)
    print(json.dumps(dict(software_status=report['software_status'], summary=report['summary'], report=str(args.output / 'validation_report_TH.md')), ensure_ascii=False), flush=True)
    return 0 if passed else 1


if __name__ == '__main__':raise SystemExit(main())
