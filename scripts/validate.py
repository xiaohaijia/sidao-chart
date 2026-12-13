"""Check a Sidao document before rendering. No data inference or network I/O."""
import sys
from fractions import Fraction
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit

from json_input import parse_json

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8', errors='backslashreplace')

try:
    from jsonschema import Draft202012Validator
except ImportError:
    raise SystemExit(
        "当前 Python 无法导入 jsonschema>=4.18，无法校验报表。请使用已安装依赖的 Python，"
        "或在 Skill 根目录用同一解释器执行 python -m pip install -r scripts/requirements.txt"
    )

ROOT = Path(__file__).resolve().parents[1]
DATA_TAG = '<script id="sidao-data" type="application/json">'


def load(path, *, require_embedded=False):
    raw = Path(path).read_text(encoding='utf-8-sig')
    if require_embedded or raw.lstrip().startswith('<'):
        # Only read the data block emitted by our own template. Never execute the HTML.
        start = raw.find(DATA_TAG)
        if start < 0:
            raise ValueError("没有找到内嵌的 sidao-data，请提供思岛图表生成的 HTML")
        start += len(DATA_TAG)
        if raw.find(DATA_TAG, start) >= 0:
            raise ValueError("发现多个 sidao-data 数据块，无法确定要更新的报表")
        end = raw.find('</script>', start)
        if end < 0:
            raise ValueError("内嵌的 sidao-data 数据块不完整")
        raw = raw[start:end]
    return parse_json(raw)


def require(ok, msg):
    if not ok:
        raise ValueError(msg)


@lru_cache(maxsize=32)
def schema_validator(path):
    return Draft202012Validator(load(ROOT / path))


def check_shape(value, path, label):
    for err in schema_validator(path).iter_errors(value):
        if err.validator == 'oneOf' and err.context and isinstance(err.instance, dict):
            index = int(err.instance.get('type') == 'kpi')
            err = next((x for x in err.context if x.schema_path[0] == index), err)
        raise ValueError(f"{label} {err.json_path}: {err.message[:350]}")


def chart_columns(chart):
    kind, cid = chart['type'], chart['id']
    schema = Path('charts') / kind / 'schema.json'
    require((ROOT / schema).is_file(), f"{cid} 不支持图表 {kind}")
    check_shape(chart, schema, cid)
    enc, metric, data = chart['encoding'], chart['metric'], chart['dataset']
    prov = chart['provenance']
    require(prov['validRecords'] <= prov['totalRecords'], f"{cid} 有效记录超过总记录数")
    if prov['validRecords'] < prov['totalRecords']:
        require('note' in prov, f"{cid} 请说明记录排除原因")
    for url in prov.get('urls', []):
        try:
            parsed = urlsplit(url)
            valid = parsed.hostname and parsed.username is None and parsed.port != 0
        except ValueError:
            valid = False
        require(valid, f"{cid} 来源链接缺少有效主机名、端口无效或包含登录信息")
    dims, rows = data['dimensions'], data['source']
    scatter = 'x' in enc
    keys = [enc['x'], enc['y']] if scatter else enc['series']
    label = enc.get('label') if scatter else enc['category']
    fields = [s['field'] for s in keys] + ([label] if label else [])
    require(len(fields) == len(set(fields)) and set(fields) == set(dims),
            f"{cid} 映射字段 {fields} 与列 {dims} 不一一对应")
    require(len({s['name'].strip() for s in keys}) == len(keys), f"{cid} 系列重名")
    if 'additiveAcross' in metric:
        require(kind in ('bar', 'line'), f"{cid} 仅同轴柱状图和折线图可声明跨维度汇总")
        require(metric['aggregation'].strip() not in {'平均', '平均值', '均值', '加权平均', '加权平均值'},
                f"{cid} 不能直接累加平均值，请核对原始分子和权重")
    units = [s.get('unit', metric['unit']) for s in keys]
    require(units[-1 if scatter else 0] == metric['unit'], f"{cid} 主指标单位不符")
    if kind not in ('combo', 'scatter'):
        require(len(set(units)) == 1, f"{cid} 同轴不能混用单位")
    if kind == 'combo':
        require(units[0] != units[1], f"{cid} 双轴单位相同，请考虑同轴对比")
    labels = set()
    for i, row in enumerate(rows, 1):
        require(len(row) == len(dims), f"{cid} 第 {i} 行列数错误")
        if label:
            name = row[dims.index(label)]
            require(isinstance(name, str) and name.strip(), f"{cid} 第 {i} 行标签必须为非空字符串")
            require(scatter or name.strip() not in labels, f"{cid} 出现重复分类 {name}，请核实统计口径")
            labels.add(name.strip())
    columns = {}
    for key, unit in zip(keys, units):
        f = key['field']
        values = [r[dims.index(f)] for r in rows]
        real = [x for x in values if x is not None]
        require(real and all(type(x) in (int, float) and abs(x) <= 2**53-1 for x in real),
                f"{cid}.{f} 没有有效数字、含非数值或超出安全范围")
        if kind in ('donut', 'scatter'):
            require(len(real) == len(values), f"{cid}.{f} 不能有空值")
        if kind == 'donut':
            require(min(real) >= 0 and max(real) > 0, f"{cid} 构成值需非负且总和大于零")
        if kind == 'line':
            require(len(real) >= 2, f"{cid}.{f} 趋势至少需要两个有效观测")
        columns[cid, f] = (values, unit)
    if kind == 'line':
        require(any(a is not None and b is not None for values, _ in columns.values()
                    for a, b in zip(values, values[1:])),
                f"{cid} 所有系列均无相邻有效观测，无法连线，请补充数据或改用柱状图")
    return columns


def validate(doc):
    check_shape(doc, 'references/report.schema.json', '报表')
    charts = doc['charts']
    require(len(set(x['id'] for x in charts)) == len(charts), "画板 id 重复")
    if doc['page']['type'] == 'single':
        require(len(charts) == 1 and charts[0]['type'] != 'kpi', "单图页面只接受一张图表")
        require(doc['page']['title'] == charts[0]['title'],
                "单图的 page.title 和 charts[0].title 必须一致，请核对报表标题")
    cols = {}
    for c in charts:
        if c['type'] != 'kpi':
            cols.update(chart_columns(c))
    require(cols, "看板至少需要一张图表")

    check_totals(doc, cols)
    return doc


def check_totals(doc, cols):
    def resolve(item):
        key = item['chart'], item['field']
        require(key in cols, f"找不到指标 {key}")
        values, unit = cols[key]
        require(None not in values, f"{key} 含缺失值，无法核对完整范围")
        return key, unit

    @lru_cache(maxsize=None)
    def column_total(key):
        # Compare the original decimal inputs exactly, without a floating point reduction.
        return sum(Fraction(str(n)) for n in cols[key][0])

    for c in doc['charts']:
        for metric in c.get('metrics', []):
            resolve(metric)
    for check in doc.get('checks', []):
        seen = set()
        for group in check['totals']:
            refs = frozenset((ref['chart'], ref['field']) for ref in group)
            require(refs not in seen, f"{check['label']} 核对组重复，请使用独立的指标组")
            seen.add(refs)
            require(len(refs) == len(group), f"{check['label']} 同组重复引用指标")
        groups = [[resolve(ref) for ref in group] for group in check['totals']]
        require(len({u for group in groups for _, u in group}) == 1, f"{check['label']} 核对单位不一致")
        totals = [sum(column_total(key) for key, _ in group) for group in groups]
        require(len(set(totals)) == 1, f"{check['label']} 跨图合计不一致 {totals}")


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit("用法：python3 scripts/validate.py report.json")
    try:
        validate(load(sys.argv[1]))
        print("结构和已声明的数值检查通过")
    except (ValueError, OSError, OverflowError) as exc:
        sys.exit(str(exc))
