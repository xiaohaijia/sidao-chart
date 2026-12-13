"""Check a Sidao document before rendering. No data inference or network I/O."""
import sys
from datetime import date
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


def check_special(kind, cid, enc, metric, rows, dims, vectors):
    """Validate relationships between columns that JSON Schema cannot express."""
    def col(role):
        return [row[dims.index(enc[role])] for row in rows]

    if kind == 'gantt':
        require(metric['unit'] == '天', f'{cid} 甘特图按日历天计算')
        for i, (start, end) in enumerate(zip(col('start'), col('end')), 1):
            try:
                a, b = date.fromisoformat(start), date.fromisoformat(end)
                require(a.isoformat() == start and b.isoformat() == end, f'{cid} 日期格式应为 YYYY-MM-DD')
            except (TypeError, ValueError) as exc:
                raise ValueError(f'{cid} 第 {i} 行需提供真实的 YYYY-MM-DD 日期') from exc
            require(a <= b, f'{cid} 第 {i} 行结束日期早于开始日期')
        return
    values = vectors[0]
    if kind == 'histogram':
        width = previous = None
        for i, (lo, hi, n) in enumerate(zip(col('lower'), col('upper'), values), 1):
            require(is_number(lo) and is_number(hi) and lo < hi, f'{cid} 第 {i} 个分箱边界无效')
            gap = Fraction(str(hi)) - Fraction(str(lo))
            require(previous is None or (lo == previous and gap == width), f'{cid} 分箱必须连续且等宽')
            require(n >= 0 and int(n) == n, f'{cid} 频数必须是非负整数')
            previous, width = hi, gap
        require(any(values), f'{cid} 分箱中没有有效观测')
    elif kind == 'boxplot':
        for i, stats in enumerate(zip(*vectors), 1):
            require(list(stats) == sorted(stats), f'{cid} 第 {i} 行须按下须、Q1、中位数、Q3、上须排列')
    elif kind in ('stacked-bar', 'percent-stacked-bar'):
        for i, group in enumerate(zip(*vectors), 1):
            require(min(group) >= 0, f'{cid} 第 {i} 行包含负数，构成项应非负')
            if kind == 'percent-stacked-bar':
                require(any(group), f'{cid} 第 {i} 行合计为零，无法计算占比')
    elif kind in ('treemap', 'wordcloud'):
        require(min(values) > 0, f'{cid} 权重必须为正值')
    elif kind == 'funnel':
        require(values[0] > 0 and min(values) >= 0 and values == sorted(values, reverse=True),
                f'{cid} 漏斗首项须为正，各阶段数值须非负且不递增')
    elif kind == 'gauge':
        lo, hi = enc['min'], enc['max']
        require(is_number(lo) and is_number(hi) and lo < hi and lo <= values[0] <= hi,
                f'{cid} 量程必须递增且包含指标值')
    elif kind == 'bullet':
        require(min(values) >= 0 and min(vectors[1]) > 0, f'{cid} 实际值须非负，目标须为正')
    elif kind == 'waterfall':
        require(enc['totalLabel'].strip() not in {x.strip() for x in col('category')},
                f'{cid} 末项由期初与增减项推算，不能重复录入合计')
    elif kind == 'heatmap':
        require(len(set(col('category'))) > 1 and len(set(col('group'))) > 1,
                f'{cid} 热力图两个维度都至少需要两个类别')


def is_number(x):
    return type(x) in (int, float) and abs(x) <= 2**53-1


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
    keys = [enc['x'], enc['y']] if scatter else enc.get('series', [])
    label = enc.get('label') if scatter else enc.get('category')
    labels = [field for field in (label, enc.get('group')) if field]
    fields = [s['field'] for s in keys] + labels
    fields.extend(enc[k] for k in ('start', 'end', 'lower', 'upper') if k in enc)
    require(len(fields) == len(set(fields)) and set(fields) == set(dims),
            f"{cid} 映射字段 {fields} 与列 {dims} 不一一对应")
    require(len({s['name'].strip() for s in keys}) == len(keys), f"{cid} 系列重名")
    if 'additiveAcross' in metric:
        require(kind in ('bar', 'line', 'grouped-bar', 'area', 'stacked-bar', 'percent-stacked-bar'), f"{cid} 该图表不支持声明跨维度汇总")
    if 'additiveAcross' in metric or kind in ('stacked-bar', 'percent-stacked-bar'):
        require(metric['aggregation'].strip() not in {'平均', '平均值', '均值', '加权平均', '加权平均值'},
                f"{cid} 不能直接累加平均值，请核对原始分子和权重")
    units = [s.get('unit', metric['unit']) for s in keys]
    if keys:
        require(units[-1 if scatter else 0] == metric['unit'], f"{cid} 主指标单位不符")
        if kind not in ('combo', 'scatter'):
            require(len(set(units)) == 1, f"{cid} 同轴不能混用单位")
    if kind == 'combo':
        require(units[0] != units[1], f"{cid} 双轴单位相同，请考虑同轴对比")
    seen = set()
    for i, row in enumerate(rows, 1):
        require(len(row) == len(dims), f"{cid} 第 {i} 行列数错误")
        if labels:
            parts = [row[dims.index(field)] for field in labels]
            require(all(isinstance(v, str) and v.strip() for v in parts),
                    f"{cid} 第 {i} 行标签必须为非空字符串")
            key = tuple(v.strip() for v in parts)
            if 'group' in enc:
                require(key == tuple(parts), f"{cid} 第 {i} 行分组或分类含首尾空白，会产生额外分组，请核实")
            require(scatter or key not in seen, f"{cid} 出现重复分类 {key}，请核实统计口径")
            seen.add(key)
    columns = {}
    for key, unit in zip(keys, units):
        f = key['field']
        values = [r[dims.index(f)] for r in rows]
        real = [x for x in values if x is not None]
        require(real and all(is_number(x) for x in real),
                f"{cid}.{f} 没有有效数字、含非数值或超出安全范围")
        if kind not in ('bar', 'line', 'grouped-bar', 'area', 'combo', 'horizontal-bar', 'heatmap'):
            require(len(real) == len(values), f"{cid}.{f} 不能有空值")
        if kind == 'donut':
            require(min(real) >= 0 and max(real) > 0, f"{cid} 构成值需非负且总和大于零")
        if kind in ('line', 'area'):
            require(len(real) >= 2, f"{cid}.{f} 趋势至少需要两个有效观测")
        columns[cid, f] = (values, unit)
    if kind in ('line', 'area'):
        require(any(a is not None and b is not None for values, _ in columns.values()
                    for a, b in zip(values, values[1:])),
                f"{cid} 所有系列均无相邻有效观测，无法连线，请补充数据或改用柱状图")
    check_special(kind, cid, enc, metric, rows, dims, [v for v, _ in columns.values()])
    return columns


def validate(doc):
    check_shape(doc, 'references/report.schema.json', '报表')
    charts = doc['charts']
    require(len(set(x['id'] for x in charts)) == len(charts), "画板 id 重复")
    if doc['page']['type'] == 'single':
        require(len(charts) == 1 and charts[0]['type'] != 'kpi', "单图页面只接受一张图表")
        require('date' not in doc['page'] and 'span' not in charts[0],
                "page.date 和图表 span 仅用于看板，单图请在副标题和 provenance.period 中说明时间")
        require(doc['page']['title'] == charts[0]['title'],
                "单图的 page.title 和 charts[0].title 必须一致，请核对报表标题")
    cols = {}
    for c in charts:
        if c['type'] != 'kpi':
            cols.update(chart_columns(c))
    require(any(c['type'] != 'kpi' for c in charts), "看板至少需要一张图表")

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
