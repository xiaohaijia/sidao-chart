import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile
sys.path.insert(0,str(Path(__file__).resolve().parents[1] / 'scripts'))
from build_html import ROOT, load, render, validate


def preview(path, *options):
    return json.loads(subprocess.check_output(
        [sys.executable, '-B', ROOT/'scripts/inspect_data.py', path, *options]))


def sample_workbook(path):
    try:
        from openpyxl import Workbook
    except ModuleNotFoundError as exc:
        if exc.name != 'openpyxl':
            raise
        raise unittest.SkipTest('Excel 测试需要 openpyxl，请安装 scripts/requirements.txt') from exc
    book = Workbook()
    for row in [['月份', '数值'], ['一月', 0], ['二月', '=B2+3'], ['三月']]:
        book.active.append(row)
    book.save(path)
    book.close()


class Contract(unittest.TestCase):
    def test_initial_focus_requires_canvas_board(self):
        doc = load(ROOT/'gallery/canvas.json')
        doc['page']['focusChart'] = 'bar'
        validate(doc)
        doc['page']['focusChart'] = 'absent'
        with self.assertRaisesRegex(ValueError, 'focusChart'):
            validate(doc)
        doc = load(ROOT/'charts/line/example.json')
        doc['page']['focusChart'] = 'line'
        with self.assertRaisesRegex(ValueError, 'focusChart'):
            validate(doc)

    def test_source_controls(self):
        doc = load(ROOT/'charts/line/example.json')
        amounts = doc['charts'][0]['dataset']['source']
        for row, value in zip(amounts, [0.1, 0.2, 0, 0]):
            row[1] = value
        rule = dict(chart='line', field='A', unit='万元', op='sum', expected=0.3, source='原表')
        doc['controls'] = [rule]
        validate(doc)
        rule.update(expected=0.4)
        with self.assertRaisesRegex(ValueError, r'产品 A（line[.]A） 合计为 0\.3万元.*相差 0\.1万元'):
            validate(doc)
        rule.update(op='value', category='Q2', expected=0.2)
        validate(doc)
        rule.update(category='Q9')
        with self.assertRaisesRegex(ValueError, '唯一分类'):
            validate(doc)
        rule.update(category='Q2', unit='元')
        with self.assertRaisesRegex(ValueError, '核对单位'):
            validate(doc)
        rule.pop('category')
        rule.update(op='missing', unit='项', expected=1)
        amounts[-1][1] = None
        validate(doc)
        amounts[-1][1] = 0
        with self.assertRaisesRegex(ValueError, '缺失数.*相差 1项'):
            validate(doc)

    def test_kpi_additivity_and_denominator(self):
        doc = load(ROOT/'gallery/canvas.json')
        kpi, bar = doc['charts'][:2]
        metric = dict(label='比率', chart='bar', field='B', op='ratio', denominator='A')
        kpi['metrics'] = [metric]
        for op in ['sum', 'mean', 'ratio']:
            metric.update(op=op)
            if op == 'ratio':
                metric['denominator'] = 'A'
            else:
                metric.pop('denominator', None)
            with self.assertRaisesRegex(ValueError, '未确认跨行可加'):
                validate(doc)
        bar['metric']['additiveFields'] = ['A', 'B']
        validate(doc)
        metric.update(denominator='B')
        with self.assertRaisesRegex(ValueError, '不同字段'):
            validate(doc)
        metric.update(denominator='A')
        for row in bar['dataset']['source']:
            row[1] = 0
        with self.assertRaisesRegex(ValueError, '分母'):
            validate(doc)
        metric.pop('denominator')
        with self.assertRaisesRegex(ValueError, 'denominator'):
            validate(doc)

    def test_additive_fields_are_checked(self):
        doc = load(ROOT/'charts/line/example.json')
        metric = doc['charts'][0]['metric']
        metric.pop('additiveAcross')
        metric['additiveFields'] = ['quarter']
        with self.assertRaisesRegex(ValueError, 'additiveFields'):
            validate(doc)
        metric.update(unit='%', additiveFields=['A'])
        with self.assertRaisesRegex(ValueError, '比率不能直接累加'):
            validate(doc)

    def test_ratio_totals_are_not_controls(self):
        for unit in ('%', '％', '‰'):
            with self.subTest(unit=unit):
                doc = load(ROOT/'charts/grouped-bar/example.json')
                chart = doc['charts'][0]
                chart['metric'].update(name='转化率', unit=unit, aggregation='原值')
                chart['dataset']['source'] = [['一月', 20, 30], ['二月', 30, 20]]
                first = dict(chart=chart['id'], field='new')
                second = dict(chart=chart['id'], field='repeat')
                doc['controls'] = [dict(first, op='sum', expected=50, unit=unit, source='错误合计')]
                with self.assertRaisesRegex(ValueError, '比率不能直接累加'):
                    validate(doc)
                del doc['controls']
                # Both sums equal 50, so equality alone would let this through.
                doc['checks'] = [dict(label='转化率', totals=[[first], [second]])]
                with self.assertRaisesRegex(ValueError, '比率不能直接累加'):
                    validate(doc)

    def test_stacks_and_pareto_use_raw_quantities(self):
        for kind in ('stacked-bar', 'percent-stacked-bar', 'stacked-area', 'pareto'):
            doc = load(ROOT/'charts'/kind/'example.json')
            validate(doc)
            for unit in ('%', '％', '‰'):
                with self.subTest(kind=kind, unit=unit):
                    doc['charts'][0]['metric'].update(name='转化率', unit=unit, aggregation='原值')
                    with self.assertRaisesRegex(ValueError, '比率不能直接累加'):
                        validate(doc)

    def test_rate_column_can_be_checked_without_summing(self):
        doc = load(ROOT/'charts/combo/example.json')
        ref = dict(chart=doc['charts'][0]['id'], field='growth', source='环比表')
        doc['controls'] = [
            dict(ref, op='value', category='Q2', expected=10.46, unit='%'),
            dict(ref, op='missing', expected=1, unit='项'),
            dict(ref, field='sales', op='sum', expected=7490, unit='万元'),
        ]
        validate(doc)
        # The secondary series has its own unit, independent of the main sales axis.
        doc['charts'][0]['dataset']['source'][0][-1] = 0
        doc['controls'] = [dict(ref, op='sum', expected=41.83, unit='%')]
        with self.assertRaisesRegex(ValueError, '比率不能直接累加'):
            validate(doc)

    def test_extended_chart_constraints(self):
        # Supply one invalid input per package, starting from a valid example.
        invalid_rows = {
            'horizontal-bar': [['华东', None]],
            'bubble': [['东', 1, 2, 0], ['西', 1, 2, 3]],
            'pareto': [['甲', 0], ['乙', 0]],
            'stacked-area': [['1月', 1, 2, 3], ['2月', 1, 2, None]],
            'stacked-bar': [['Q1', 12, -1, 6]],
            'percent-stacked-bar': [['Q1', 0, 0, 0]],
            'area': [['一月', 1], ['二月', None], ['三月', 3]],
            'treemap': [['桌椅', '家居', 32], ['桌椅', '家居', 54]],
            'heatmap': [['周一', '早', 1], ['周二', '晚', 2], ['周一', '早', 3]],
            'histogram': [[0, 10, 2], [11, 21, 3]],
            'boxplot': [['东店', 4, 8, 7, 17, 23]],
            'funnel': [['进入', 40], ['购买', 41]],
            'kpi-card': [['一月', 1], ['二月', None]],
            'gauge': [['零售业务', 121]],
            'bullet': [['东店', 40, 0]],
            'gantt': [['调研', '2025-05-01', '2025-04-30']],
            'wordcloud': [['体验', 0], ['价格', 2]],
        }
        for kind, rows in invalid_rows.items():
            with self.subTest(kind=kind):
                report = load(ROOT/'charts'/kind/'example.json')
                report['charts'][0]['dataset']['source'] = rows
                with self.assertRaises(ValueError):
                    validate(report)
        report = load(ROOT/'charts/grouped-bar/example.json')
        chart = report['charts'][0]
        chart['encoding']['series'].pop()
        chart['dataset']['dimensions'].pop()
        for row in chart['dataset']['source']:
            row.pop()
        with self.assertRaises(ValueError):
            validate(report)
        report = load(ROOT/'charts/waterfall/example.json')
        chart = report['charts'][0]
        chart['encoding']['totalLabel'] = chart['dataset']['source'][0][0]
        with self.assertRaisesRegex(ValueError, '重复录入合计'):
            validate(report)

    def test_extended_chart_boundaries(self):
        report = load(ROOT/'charts/gantt/example.json')
        row = report['charts'][0]['dataset']['source'][0]
        row[1:] = ['2024-02-29', '2024-02-29']
        validate(report)
        row[1] = '2025-02-29'
        with self.assertRaisesRegex(ValueError, '真实'):
            validate(report)
        report = load(ROOT/'charts/heatmap/example.json')
        rows = report['charts'][0]['dataset']['source']
        rows[0][-1], rows[1][-1] = 0, None
        validate(report)
        for kind in ('stacked-bar', 'percent-stacked-bar', 'stacked-area', 'pareto'):
            report = load(ROOT/'charts'/kind/'example.json')
            report['charts'][0]['metric']['aggregation'] = '平均值'
            with self.assertRaisesRegex(ValueError, '平均'):
                validate(report)

    def test_stacked_area_calendar(self):
        doc = load(ROOT/'charts/stacked-area/example.json')
        data = doc['charts'][0]['dataset']
        for a, b in [('2024-02-28', '2024-02-29'), ('2025-12', '2026-01'),
                     ('2025-Q4', '2026-Q1'), ('Q1', 'Q2'), ('2024', '2025')]:
            data['source'] = [[a, 0, 0, 0], [b, 1, 2, 3]]
            validate(doc)
        for a, b in [('2月', '1月'), ('1月', '3月'), ('Q1', '2月'),
                     ('2025-02-28', '2025-02-29'), ('2024', '2026')]:
            data['source'] = [[a, 1, 2, 3], [b, 1, 2, 3]]
            with self.assertRaises(ValueError):
                validate(doc)

    def test_bubble_size_and_units(self):
        doc = load(ROOT/'charts/bubble/example.json')
        c = doc['charts'][0]
        c['metric']['additiveFields'] = ['sales']
        doc['controls'] = [dict(chart='bubble', field='sales', op='sum',
                                expected=sum(r[3] for r in c['dataset']['source']),
                                unit='万元', source='模拟核对'),
                           dict(chart='bubble', field='sales', op='value', category='门店 01',
                                expected=10, unit='万元', source='门店报表')]
        validate(doc)
        for bad in [None, -1, 0, '2']:
            c['dataset']['source'][0][3] = bad
            with self.assertRaises(ValueError):
                validate(doc)
        c['dataset']['source'][0][3] = 10
        c['metric']['unit'] = '万元'
        with self.assertRaisesRegex(ValueError, '主指标'):
            validate(doc)

    def test_pareto_raw_totals(self):
        doc = load(ROOT/'charts/pareto/example.json')
        c = doc['charts'][0]
        c['dataset']['source'] = [['乙', 0], ['甲', 5]]
        validate(doc)
        for bad in [-1, None]:
            c['dataset']['source'][0][1] = bad
            with self.assertRaises(ValueError):
                validate(doc)

    def test_calendar_days_and_bounds(self):
        doc = load(ROOT/'charts/calendar-heatmap/example.json')
        c = doc['charts'][0]
        c['dataset']['source'] = [['2024-02-29', 0], ['2024-02-26', None]]
        validate(doc)
        for day in ['2024-02-30', '2024-04-01', '2023-12-31', '2024-02-29', '20240228']:
            c['dataset']['source'][1][0] = day
            with self.subTest(day=day), self.assertRaises(ValueError):
                validate(doc)
        c['dataset']['source'].pop()
        for bounds in [['2024-03-01', '2024-02-01'], ['2024-01-01', '2025-01-01']]:
            c['encoding']['range'] = bounds
            with self.assertRaises(ValueError):
                validate(doc)
        del c['encoding']['range']
        validate(doc)
        c['dataset']['source'][0][0] = '2025-02-29'
        with self.assertRaises(ValueError):
            validate(doc)

    def test_radar_scale_and_score(self):
        doc = load(ROOT/'charts/radar/example.json')
        c = doc['charts'][0]
        row = c['dataset']['source'][0]
        row[1:] = [0, 100]
        validate(doc)
        for v in [None, -1, 101]:
            row[2] = v
            with self.assertRaises(ValueError):
                validate(doc)
        row[2] = 0
        c['encoding']['max'] = 0
        with self.assertRaises(ValueError):
            validate(doc)
        c['encoding']['max'] = 100
        c['metric']['additiveFields'] = ['east']
        with self.assertRaises(ValueError):
            validate(doc)
        del c['metric']['additiveFields']
        c['encoding']['series'][1]['unit'] = '元'
        with self.assertRaises(ValueError):
            validate(doc)

    def test_tree_identity_and_root(self):
        doc = load(ROOT/'charts/tree/example.json')
        c = doc['charts'][0]
        rows = c['dataset']['source']
        rows[-1][-1] = rows[0][-1]
        validate(doc)
        for row in [rows[0], ['外部', '零售部', '新组'], ['总部', None, '组'],
                    ['总部', '零售部 ', '组'], ['总部', '', '组']]:
            rows[-1] = row
            with self.assertRaises(ValueError):
                validate(doc)

    def test_sunburst_paths_and_totals(self):
        doc = load(ROOT/'charts/sunburst/example.json')
        c = doc['charts'][0]
        rows = c['dataset']['source']
        rows[-1][-2] = rows[0][-2]
        validate(doc)
        for row in [rows[0], ['家具', '桌类', '合计', 21], ['家具', '椅类', '', 10],
                    ['灯具', '台灯', '新款', 0], ['灯具', '台灯', '新款', -1]]:
            rows[-1] = row
            with self.assertRaises(ValueError):
                validate(doc)

    def test_sankey_two_sets_of_nodes(self):
        doc = load(ROOT/'charts/sankey/example.json')
        c = doc['charts'][0]
        c['dataset']['source'] = [['甲', '甲', 2], ['甲', '乙', 3], ['乙', '甲', 5]]
        validate(doc)
        for row in [['甲', '甲', 8], ['甲', '', 5], [None, '甲', 5],
                    ['乙', '乙', 0], ['乙', '乙', -1], ['乙', '乙', None]]:
            c['dataset']['source'][-1] = row
            with self.assertRaises(ValueError):
                validate(doc)
        for kind in ['sankey', 'sunburst']:
            doc = load(ROOT/'charts'/kind/'example.json')
            doc['charts'][0]['metric']['unit'] = '%'
            with self.assertRaisesRegex(ValueError, '比率'):
                validate(doc)

    def test_choropleth_regions_and_embedding(self):
        doc = load(ROOT/'charts/choropleth/example.json')
        c = doc['charts'][0]
        self.assertEqual(len(c['dataset']['source']), 51)
        c['dataset']['source'] = [['US-CA', 0], ['US-NY', None]]
        self.assertIn('US-WY', render(doc))
        c['dataset']['source'] = [['US-XX', 1], ['US-CA', 2], ['US-CA', 3]]
        with self.assertRaisesRegex(ValueError, 'US-XX.*US-CA'):
            validate(doc)
        c['dataset']['source'] = [['US-CA', 2]]
        c['encoding']['map'] = '../external'
        with self.assertRaises(ValueError):
            validate(doc)

    def test_map_codes_match_boundary_file_and_spec(self):
        folder = ROOT/'charts/choropleth'
        features = load(folder/'us-states.geojson')['features']
        regions = [f['properties'] for f in features]
        codes = [r['name'] for r in regions]
        self.assertEqual(len(set(codes)), 51)
        self.assertTrue(all(f['geometry']['coordinates'] for f in features))
        sample = load(folder/'example.json')['charts'][0]
        column = sample['dataset']['dimensions'].index(sample['encoding']['category'])
        self.assertCountEqual(codes, [row[column] for row in sample['dataset']['source']])
        spec = (folder/'SPEC.md').read_text(encoding='utf-8')
        for region in regions:
            self.assertIn(f"{region['name']} {region['label']}", spec)

    def test_shared_modules_only_embedded_when_used(self):
        # Compare each generated page with its actual factory calls, independent of the builder's registry.
        helpers = ('columns', 'lineMarkers', 'stacks', 'hierarchy', 'points', 'itemChart')
        for path in ROOT.glob('charts/*/option.js'):
            kind = path.parent.name
            factory = path.read_text(encoding='utf-8')
            page = (ROOT/'gallery'/f'{kind}.html').read_text(encoding='utf-8')
            with self.subTest(kind=kind):
                for helper in helpers:
                    uses = re.search(rf'\b{helper}\s*\(|packages\.set\([^,]+,\s*{helper}\s*\)', factory) is not None
                    self.assertEqual(page.count(f'function {helper}('), int(uses), helper)
                self.assertEqual(page.count('const stateBoundaries = '), int(kind == 'choropleth'))
                needs_tip = 'itemChart(' in factory or 'paperTooltip(' in factory
                self.assertEqual(page.count('function paperTooltip('), int(needs_tip))
        library = (ROOT/'gallery/index.html').read_text(encoding='utf-8')
        for helper in helpers:
            self.assertEqual(library.count(f'function {helper}('), 1, helper)
        self.assertNotIn('function sourceLinks(', library)

    def test_dimension_mapping_by_name(self):
        for path in (ROOT/'charts').glob('*/example.json'):
            with self.subTest(kind=path.parent.name):
                report = load(path)
                dataset = report['charts'][0]['dataset']
                dataset['dimensions'].reverse()
                for row in dataset['source']:
                    row.reverse()
                validate(report)

    def test_canvas_fields_and_group_labels(self):
        report = load(ROOT/'charts/heatmap/example.json')
        chart = report['charts'][0]
        chart['span'] = 2
        with self.assertRaisesRegex(ValueError, 'span'):
            validate(report)
        del chart['span']
        report['page']['date'] = '2025 年'
        with self.assertRaisesRegex(ValueError, 'page.date'):
            validate(report)
        report['page']['type'] = 'canvas'
        chart['span'] = 2
        validate(report)
        rows = chart['dataset']['source']
        rows[0][1] += ' '
        with self.assertRaisesRegex(ValueError, '首尾空白'):
            validate(report)

    def test_library_coverage(self):
        # The same set of packages must be discoverable by users and by agents.
        folders = {p.name for p in (ROOT/'charts').iterdir() if p.is_dir() and not p.name.startswith('.')}
        for name in ('README.md', 'PRD.md', 'references/chart-selection.md'):
            with self.subTest(name=name):
                links = re.findall(r'charts/([^/\s]+)/SPEC\.md', (ROOT/name).read_text(encoding='utf-8'))
                self.assertEqual(set(links), folders)
        readme = (ROOT/'README.md').read_text(encoding='utf-8')
        previews = re.findall(r'!\[[^\]\n]+\]\(docs/images/charts/([\w-]+)\.jpg\)', readme)
        self.assertCountEqual(previews, folders, '每个图表包在 README 中应有一张截图')
        self.assertEqual({p.stem for p in (ROOT/'docs/images/charts').glob('*.jpg')}, folders)
        library = load(ROOT/'gallery/index.html')
        self.assertCountEqual([c['type'] for c in library['charts']], folders)
        for chart in library['charts']:
            with self.subTest(kind=chart['type']):
                package = ROOT/'charts'/chart['type']
                self.assertEqual(chart, load(package/'example.json')['charts'][0])
                spec = (package/'SPEC.md').read_text(encoding='utf-8')
                for block in re.findall(r'```json\s+(.*?)\s*```', spec, re.S):
                    fragment = json.loads(block)
                    if 'encoding' in fragment:
                        self.assertEqual(fragment['encoding'], chart['encoding'])

    def test_utf8_cli_output_with_ascii_environment(self):
        def run(script, *args):
            return subprocess.check_output(
                [sys.executable, '-B', ROOT/'scripts'/script, *args],
                env={**os.environ, 'PYTHONIOENCODING': 'ascii'},
            ).decode('utf-8')

        with tempfile.TemporaryDirectory() as folder:
            data = Path(folder)/'门店 数据.csv'
            data.write_text('门店,人数\n甲,0\n', encoding='utf-8')
            self.assertEqual(json.loads(run('inspect_data.py', data))['rows'],
                             [['门店', '人数'], ['甲', '0']])
            source = ROOT/'charts/bar/example.json'
            output = Path(folder)/'季度 对比.html'
            self.assertIn('通过', run('validate.py', source))
            self.assertEqual(run('build_html.py', source, output).strip(), str(output.resolve()))
            self.assertEqual(output.read_bytes(), render(load(source)).encode('utf-8'))
            self.assertIn('核对', run('build_gallery.py', '--check'))

    def test_build_outside_skill_without_client_metadata(self):
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder)
            skill = work / '技能 目录' / 'sidao-chart'
            for name in ('assets', 'charts', 'references', 'scripts'):
                shutil.copytree(ROOT/name, skill/name)
            shutil.copyfile(ROOT/'SKILL.md', skill/'SKILL.md')
            for name, source in [('bar', 'charts/bar/example.json'), ('canvas', 'gallery/canvas.json')]:
                with self.subTest(page=name):
                    output = work / f'{name}.html'
                    subprocess.run(
                        [sys.executable, '-B', skill/'scripts/build_html.py', ROOT/source, output],
                        cwd=work, check=True, capture_output=True,
                    )
                    self.assertEqual(output.read_text(encoding='utf-8'), render(load(ROOT/source)))

    def test_examples_round_trip_and_selection(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/'report.html'
            for source in [*ROOT.glob('charts/*/example.json'),ROOT/'gallery/canvas.json']:
                doc = load(source)
                result = render(doc)
                self.assertTrue('echarts-license' in result)
                path.write_text(result,encoding='utf-8')
                self.assertEqual(load(path),doc)
                self.assertEqual(set(re.findall(r"packages\.set\('([a-z-]+)'",result)),
                                 {c['type'] for c in doc['charts']}-{'kpi'})

    def test_single_template_and_additivity(self):
        doc=load(ROOT/'charts/bar/example.json')
        doc['charts'][0]['metric'].pop('additiveAcross')
        single=render(doc)
        canvas=render(load(ROOT/'gallery/canvas.json'))
        for tag in ('chartStage','legendBar','elInsight','btnMinimal','btnExportSvg','btnExportA4'):
            self.assertIn(f'id="{tag}"',single)
            self.assertNotIn(f'id="{tag}"',canvas)
        self.assertNotIn('additiveAcross": [',single)
        self.assertEqual(single.count('id="sidao-data"'), 1)
        for kind,axes in [('bar',['unknown']),('line',['series','series']),('combo',['series'])]:
            doc=load(ROOT/f'charts/{kind}/example.json')
            doc['charts'][0]['metric']['additiveAcross']=axes
            with self.assertRaises(ValueError):validate(doc)

    def test_malformed(self):
        for kind,case in [('bar',lambda c:c['dataset']['source'][0].pop()),
                          ('line',lambda c:c['encoding']['series'][0].update(unit='美元')),
                          ('bar',lambda c:c.update(color='red')),
                          ('bar',lambda c:c['dataset']['source'][2].__setitem__(1, '132')),
                          ('donut',lambda c:c['dataset']['source'][1].__setitem__(1,-5)),
                          ('donut',lambda c:c['dataset'].update(source=[['甲',0],['乙',0]])),
                          ('scatter',lambda c:c['dataset']['source'][0].__setitem__(2,None)),
                          ('combo',lambda c:c['encoding']['series'].pop()),
                          ('line',lambda c:c['provenance'].update(validRecords=13)),
                          ('bar',lambda c:c.update(type='unknown'))]:
            doc=load(ROOT/f'charts/{kind}/example.json')
            case(doc['charts'][0])
            with self.assertRaises(ValueError):validate(doc)

    def test_conflict(self):
        doc=load(ROOT/'gallery/canvas.json')
        doc['charts'][1]['dataset']['source'][0][1] += 1
        with self.assertRaisesRegex(ValueError,'合计不一致'):validate(doc)

    def test_plain_text(self):
        doc=load(ROOT/'charts/bar/example.json')
        raw='</script><em>文本 & "引号"</em>'
        doc['page']['title']=doc['charts'][0]['title']=raw
        self.assertNotIn(raw,render(doc))

    def test_single_page_title_matches_chart(self):
        doc = load(ROOT/'charts/bar/example.json')
        doc['page']['title'] = '另一个统计期'
        with self.assertRaisesRegex(ValueError, 'page.title'):
            render(doc)

    def test_existing_output_is_protected(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder)/'已保存的报表.html'
            output.write_bytes(b'previous')
            example = ROOT/'charts/bar/example.json'
            command = [sys.executable, '-B', ROOT/'scripts/build_html.py', example, output]
            result = subprocess.run(command, capture_output=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(b'--overwrite', result.stderr)
            self.assertEqual(output.read_bytes(), b'previous')
            subprocess.run([*command, '--overwrite'], check=True, capture_output=True)
            self.assertEqual(load(output), load(example))
            self.assertEqual(list(Path(folder).iterdir()), [output])

    def test_gallery_check_reports_extra_pages_without_deleting_them(self):
        with tempfile.TemporaryDirectory() as folder:
            skill = Path(folder)/'sidao-chart'
            for name in ('scripts', 'assets', 'charts', 'references', 'gallery'):
                shutil.copytree(ROOT/name, skill/name)
            extra = skill/'gallery'/'unused.html'
            extra.write_bytes(b'preserve')
            result = subprocess.run(
                [sys.executable, '-B', skill/'scripts/build_gallery.py', '--check'],
                capture_output=True, encoding='utf-8',
            )
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(extra.name, result.stderr)
            self.assertEqual(extra.read_bytes(), b'preserve')

    def test_every_package(self):
        from jsonschema import Draft202012Validator
        Draft202012Validator.check_schema(load(ROOT/'references/report.schema.json'))
        for path in ROOT.glob('charts/*/schema.json'):
            with self.subTest(kind=path.parent.name):
                Draft202012Validator.check_schema(load(path))
                doc=load(path.parent/'example.json')
                self.assertEqual(doc['charts'][0]['type'],path.parent.name)
                self.assertTrue((path.parent/'SPEC.md').is_file())
                self.assertTrue((path.parent/'option.js').is_file())
                self.assertEqual(validate(load(ROOT/'gallery'/(path.parent.name+'.html'))),doc)

    def test_kpi_and_duplicate_check(self):
        doc=load(ROOT/'gallery/canvas.json')
        bad=load(ROOT/'charts/scatter/example.json')['charts'][0]
        bad['type']='kpi'
        doc['charts'][0]=bad
        with self.assertRaises(ValueError):validate(doc)
        for repeated_group in [False,True]:
            doc=load(ROOT/'gallery/canvas.json')
            groups=doc['checks'][0]['totals']
            if repeated_group:
                groups.append(list(reversed(groups[0])))
            else:
                groups[0].append(groups[0][0])
            with self.assertRaisesRegex(ValueError,'重复'):validate(doc)

    def test_missing_and_zero(self):
        doc=load(ROOT/'charts/line/example.json')
        chart=doc['charts'][0]
        chart['dataset']['source']=[['甲',0,1,None],['乙',None,None,1],['丙',3,2,None],['丁',None,None,2]]
        with self.assertRaisesRegex(ValueError,'相邻'):validate(doc)
        chart['dataset']['source'][1][0:2]=['乙',0]
        self.assertIs(validate(doc),doc)

    def test_source_and_measure_metadata(self):
        for change in (
            lambda c:c['provenance'].update(urls=['https://?']),
            lambda c:c['provenance'].update(urls=['https://user:pass@example.org']),
            lambda c:c['encoding']['series'][1].update(name=' 产品 A '),
            lambda c:c['metric'].update(aggregation='平均值'),
        ):
            doc=load(ROOT/'charts/bar/example.json')
            change(doc['charts'][0])
            with self.assertRaises(ValueError):validate(doc)

    def test_invalid_numbers_and_files(self):
        with tempfile.TemporaryDirectory() as folder:
            src=Path(folder)/'source.json'
            def invalid(path,*args):
                proc=subprocess.run([sys.executable,'-B',ROOT/'scripts/inspect_data.py',path,*args],
                                    encoding='utf-8',capture_output=True)
                self.assertNotEqual(proc.returncode,0)
                self.assertNotIn('Traceback',proc.stderr)
            for raw in ['[0,NaN]','[1,Infinity]','[1e-900]','[1.000000000000000001]','{"x":1,"x":2}']:
                src.write_text(raw)
                with self.assertRaises(ValueError):load(src)
                invalid(src)
            src=Path(folder)/'bad.xlsx'
            src.write_text('not a workbook')
            invalid(src)
            src=Path(folder)/'bad.csv'
            src.write_text('a,b')
            invalid(src,'--delimiter','ab')
            invalid(src,'--encoding','unknown-csv-codec')

    def test_update_report_cli(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            source = root / 'sales.html'
            data = root / 'sales.json'
            revised = root / 'revised.html'
            command = [sys.executable, '-B', ROOT/'scripts/build_html.py']
            example = ROOT/'charts/bar/example.json'
            subprocess.run([*command, example, source], check=True, capture_output=True)
            original = source.read_bytes()
            subprocess.run([*command, source, data, '--extract'], check=True, capture_output=True)
            doc = load(data)
            self.assertEqual(doc, load(example))
            copy = root / 'copy.html'
            subprocess.run([*command, source, copy], check=True, capture_output=True)
            self.assertEqual(load(copy), doc)

            # The agent updates both the data and its narrative before rebuilding.
            chart = doc['charts'][0]
            rows = chart['dataset']['source']
            self.assertEqual(rows[-1][:2], ['Q4', 1020])
            rows[-1][1] = 1050
            total = sum(sum(row[1:]) for row in rows)
            self.assertEqual(total, 7520)
            chart['insight']['summary'] = f'Q4 产品 A 为 1,050 万元，全年合计 {total:,} 万元。'
            data.write_text(json.dumps(doc), encoding='utf-8')
            subprocess.run([*command, data, revised], check=True, capture_output=True)
            self.assertEqual(load(revised), doc)
            alias = root / 'alias.html'
            os.link(source, alias)
            self.assertNotEqual(subprocess.run([*command, source, alias, '--overwrite'], capture_output=True).returncode, 0)
            self.assertEqual(source.read_bytes(), original)

            invalid = root / 'invalid.html'
            output = root / 'invalid.json'
            invalid_data = json.dumps(dict(doc, schemaVersion='invalid'))
            for content, error in [
                ('<html></html>', 'sidao-data'),
                (json.dumps(doc), 'sidao-data'),
                (original.decode('utf-8') + revised.read_text(encoding='utf-8'), '多个'),
                ('<script id="sidao-data" type="application/json">{}', '不完整'),
                (f'<script id="sidao-data" type="application/json">{invalid_data}</script>',
                 'schemaVersion'),
            ]:
                invalid.write_text(content, encoding='utf-8')
                result = subprocess.run([*command, invalid, output, '--extract'], encoding='utf-8', capture_output=True)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(error, result.stderr)
                self.assertFalse(output.exists())

    def test_docs(self):
        # The two design masters use different Markdown link forms. Skip installed
        # dependency documentation when checking a local Skill installation.
        for folder, dirs, files in os.walk(ROOT):
            dirs[:] = [d for d in dirs if not d.startswith('.') and d != 'node_modules']
            for name in files:
                if not name.endswith('.md'):
                    continue
                p = Path(folder) / name
                text = p.read_text(encoding='utf-8')
                definitions = dict(re.findall(r'^\s*\[([^\]\n]+)\]:[ \t]*(<[^>\n]+>|\S+)', text, re.M))
                for ref in re.findall(r'\]\[([^\]\n]+)\]', text):
                    self.assertIn(ref, definitions, f'{p}: 未定义的链接 {ref}')
                for link in re.findall(r'\]\(([^)\n]+)\)', text) + list(definitions.values()):
                    target = urlsplit(link.strip('<>'))
                    if target.scheme or target.netloc or not target.path:
                        continue
                    with self.subTest(document=str(p.relative_to(ROOT)), link=link):
                        self.assertTrue((p.parent / unquote(target.path)).exists(), link)

    def test_missing_dependencies(self):
        # -S simulates a Python without site packages, regardless of the host Agent.
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            csv = base / 'sales.csv'
            csv.write_text('month,amount\n01,0', encoding='utf-8')
            python = [sys.executable, '-B', '-S']
            inspect = ROOT/'scripts/inspect_data.py'
            self.assertEqual(json.loads(subprocess.check_output([*python, inspect, csv]))['rows'][1], ['01', '0'])
            for script, source, dependency in [
                (inspect, base / 'sales.xlsx', 'openpyxl'),
                (ROOT/'scripts/validate.py', ROOT/'charts/bar/example.json', 'jsonschema'),
            ]:
                proc = subprocess.run([*python, script, source], encoding='utf-8', capture_output=True,
                                      env={**os.environ, 'PYTHONIOENCODING': 'ascii'})
                self.assertNotEqual(proc.returncode, 0)
                self.assertIn('无法导入', proc.stderr)
                self.assertIn(dependency, proc.stderr)
                self.assertIn('scripts/requirements.txt', proc.stderr)
                self.assertNotIn('Traceback', proc.stderr)

    def test_readers(self):
        with tempfile.TemporaryDirectory() as folder:
            csv=Path(folder)/'sales.csv'
            csv.write_text('编号,金额\n001,"1,200"\n002,0\n003,', encoding='utf-8-sig')
            self.assertEqual(preview(csv)['rows'][1:],[['001','1,200'],['002','0'],['003','']])
            tsv=Path(folder)/'sales.tsv'
            tsv.write_text('编号\t金额\n001\t10\n002\t0', encoding='gb18030')
            sample=preview(tsv, '--encoding', 'gb18030', '--rows', '2')
            self.assertEqual(sample['rows'], [['编号','金额'],['001','10']])
            self.assertEqual(sample['totalIncludingHeader'], 3)
            js=Path(folder)/'data.json'
            js.write_text('[{"金额":0},{"金额":null}]',encoding='utf-8')
            self.assertIsNone(preview(js)['rows'][1]['金额'])

    def test_excel_reader(self):
        with tempfile.TemporaryDirectory() as folder:
            xlsx=Path(folder)/'demo.xlsx'
            sample_workbook(xlsx)
            sheet=preview(xlsx)[0]
            self.assertEqual(sheet['rows'][1][1],0)
            self.assertIsNone(sheet['formulas'][0]['cached'])
            self.assertEqual(sheet['formulas'][0]['cell'],'B3')
            self.assertNotIn('warning', sheet)

    def test_excel_with_stale_range(self):
        with tempfile.TemporaryDirectory() as folder:
            good = Path(folder) / 'original.xlsx'
            stale = Path(folder) / 'stale.xlsx'
            sample_workbook(good)
            with ZipFile(good) as src, ZipFile(stale, 'w') as dst:
                for name in src.namelist():
                    data = src.read(name)
                    if name == 'xl/worksheets/sheet1.xml':
                        data = data.replace(b'ref="A1:B4"', b'ref="A1:A1"')
                    dst.writestr(name, data)
            sample = preview(stale, '--rows', '2')[0]
            self.assertEqual(sample['rows'], [['月份','数值'],['一月',0]])
            sheet = preview(stale, '--rows', '0')[0]
            self.assertEqual((sheet['declaredRows'], sheet['declaredColumns']), (1,1))
            self.assertIn('warning', sheet)
            self.assertEqual(sheet['rows'], sample['rows'] + [['二月',None],['三月',None]])
            self.assertEqual(sheet['formulas'], [{'cell':'B3','cached':None,'formula':'=B2+3'}])


if __name__=='__main__':unittest.main()
