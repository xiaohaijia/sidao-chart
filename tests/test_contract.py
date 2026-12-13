import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1] / 'scripts'))
from build_html import ROOT, load, render, validate


class Contract(unittest.TestCase):
    def test_examples_round_trip_and_selection(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/'report.html'
            for source in [*ROOT.glob('charts/*/example.json'),ROOT/'gallery/canvas.json']:
                doc = load(source)
                result = render(doc)
                self.assertTrue('echarts-license' in result)
                path.write_text(result,encoding='utf-8')
                self.assertEqual(load(path),doc)
                self.assertEqual(set(re.findall(r"packages\.set\('([a-z]+)'",result)),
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
        self.assertNotIn('id="plot"',single)
        self.assertNotIn('REPORT_SPEC',single)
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
                          ('bar',lambda c:c.update(type='funnel'))]:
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
        doc['charts'][0]['title']=raw
        self.assertNotIn(raw,render(doc))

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
                                    text=True,capture_output=True)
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

    def test_existing_report_cli(self):
        import os
        with tempfile.TemporaryDirectory() as folder:
            old=Path(folder)/'old.html'
            doc=load(ROOT/'charts/line/example.json')
            doc['charts'][0]['metric'].pop('additiveAcross')
            old.write_text('<script>throw Error()</script><script id="sidao-data" type="application/json">'
                           +json.dumps(doc)+'</script>',encoding='utf-8')
            copy=Path(folder)/'new.html'
            command=[sys.executable,'-B',ROOT/'scripts/build_html.py']
            subprocess.run([*command,old,copy],check=True,capture_output=True)
            self.assertEqual(load(copy),doc)
            restored=Path(folder)/'restored.json'
            subprocess.run([*command,copy,restored,'--extract'],check=True,capture_output=True)
            self.assertEqual(load(restored),doc)
            alias=Path(folder)/'alias.html'
            os.link(old,alias)
            original=old.read_bytes()
            self.assertNotEqual(subprocess.run([*command,old,alias],capture_output=True).returncode,0)
            self.assertEqual(old.read_bytes(),original)

    def test_docs(self):
        for p in ROOT.glob('**/*.md'):
            for link in re.findall(r'\]\(([^)]+)\)',p.read_text()):
                if '://' not in link:
                    self.assertTrue((p.parent/link).exists(),str(p)+': '+link)

    def test_readers(self):
        with tempfile.TemporaryDirectory() as folder:
            def preview(p):
                return json.loads(subprocess.check_output([sys.executable,'-B',ROOT/'scripts/inspect_data.py',p]))
            csv=Path(folder)/'sales.csv'
            csv.write_text('编号,金额\n001,"1,200"\n002,0\n003,', encoding='utf-8-sig')
            self.assertEqual(preview(csv)['rows'][1:],[['001','1,200'],['002','0'],['003','']])
            js=Path(folder)/'data.json'
            js.write_text('[{"金额":0},{"金额":null}]',encoding='utf-8')
            self.assertIsNone(preview(js)['rows'][1]['金额'])
            python=Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3'
            if not python.exists():python=sys.executable
            xlsx=Path(folder)/'demo.xlsx'
            subprocess.run([python,'-c',"""import openpyxl,sys
w=openpyxl.Workbook()
w.active.append(['月份','数值'])
w.active.append(['一月',0])
w.active.append(['二月','=B2+3'])
w.save(sys.argv[1])""",xlsx],check=True)
            sheet=preview(xlsx)[0]
            self.assertEqual(sheet['rows'][1][1],0)
            self.assertIsNone(sheet['formulas'][0]['cached'])
            self.assertEqual(sheet['formulas'][0]['cell'],'B3')


if __name__=='__main__':unittest.main()
