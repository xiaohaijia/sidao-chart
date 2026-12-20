"""Check a Sidao document before rendering. No data inference or network I/O."""
import re
import sys
from datetime import date
from decimal import Decimal, localcontext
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


STACKS = ('stacked-bar', 'percent-stacked-bar', 'stacked-area')
TOTAL_LABELS = {'总计', '合计', '小计', '汇总', '全部合计', 'total', 'subtotal', 'grand total'}


def period_index(label):
    """Use calendar ordinals so a missing period never becomes an interpolated stack."""
    if re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}', label):
        return 'day', date.fromisoformat(label).toordinal()
    if re.fullmatch(r'[0-9]{4}-[0-9]{2}', label):
        month = date.fromisoformat(label + '-01')
        return 'month', month.year * 12 + month.month
    if re.fullmatch(r'(0?[1-9]|1[0-2])月', label):
        return 'month-only', int(label[:-1])
    q = re.fullmatch(r'(?:((?!0000)[0-9]{4})-)?Q([1-4])', label)
    if q:
        return ('quarter' if q[1] else 'quarter-only'), int(q[1] or 0) * 4 + int(q[2])
    if re.fullmatch(r'(?!0000)[0-9]{4}年?', label):
        return 'year', int(label[:4])
    raise ValueError('无效期间')


def measures(enc):
    if 'x' in enc:
        return [enc[k] for k in ('x', 'y', 'size') if k in enc]
    return enc.get('series', [])


@lru_cache(maxsize=1)
def state_boundaries():
    # Resource paths are fixed by the package, never resolved from a report.
    return load(ROOT / 'charts/choropleth/us-states.geojson')


def check_special(kind, cid, enc, metric, rows, dims, vectors):
    """Validate relationships between columns that JSON Schema cannot express."""
    def col(role):
        index = dims.index(enc[role])
        return [row[index] for row in rows]

    if kind == 'choropleth':
        codes = {feature['properties']['name'] for feature in state_boundaries()['features']}
        seen, issues = set(), []
        for i, code in enumerate(col('category'), 1):
            if code not in codes:
                issues.append(f'第 {i} 行未知区域 {code}')
            if code in seen:
                issues.append(f'第 {i} 行重复区域 {code}')
            seen.add(code)
        require(not issues, f'{cid} ' + '，'.join(issues))
        return
    if kind == 'tree':
        root = dims.index(enc['path'][0])
        roots = {row[root] for row in rows}
        require(len(roots) == 1, f'{cid} 树形图只能有一个根节点')
        return
    if kind == 'calendar-heatmap':
        labels = col('category')
        bounds = enc.get('range', [])
        for day in [*bounds, *labels]:
            try:
                require(date.fromisoformat(day).isoformat() == day, '日期格式不正确')
            except ValueError as exc:
                raise ValueError(f'{cid} {day} 需为真实的 YYYY-MM-DD 日期') from exc
        first, last = min(labels), max(labels)
        start, end = bounds or (first, last)
        require(start <= end and start[:4] == end[:4], f'{cid} 日历起止日期须在同一年且按先后排列')
        require(start <= first and last <= end, f'{cid} 存在超出日历范围的日期')
        return
    if kind == 'radar':
        lo, hi = enc['min'], enc['max']
        require(is_number(lo) and is_number(hi) and lo < hi, f'{cid} 雷达图量程必须递增')
        require(all(lo <= v <= hi for vector in vectors for v in vector), f'{cid} 评分超出统一量程')
        require('additiveFields' not in metric, f'{cid} 雷达图不同评分项不支持直接相加')
        return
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
    elif kind == 'bubble':
        require(min(vectors[2]) > 0, f'{cid} 气泡规模须为正值，含零或负值时请核实或改用散点图')
    elif kind == 'pareto':
        require(min(values) >= 0 and any(values), f'{cid} 帕累托图要求非负原值且总量为正')
    elif kind in STACKS:
        if kind == 'stacked-area':
            try:
                periods = [period_index(label) for label in col('category')]
            except ValueError as exc:
                raise ValueError(f'{cid} 期间请使用有效的年、季、月或日标签，格式见堆叠面积图规范') from exc
            require(all(a == b and j == i + 1 for (a, i), (b, j) in zip(periods, periods[1:])),
                    f'{cid} 期间必须同粒度且连续递增，缺期请补齐数据或改用断点折线')
        for i, group in enumerate(zip(*vectors), 1):
            require(min(group) >= 0, f'{cid} 第 {i} 行包含负数，构成项应非负')
            if kind == 'percent-stacked-bar':
                require(any(group), f'{cid} 第 {i} 行合计为零，无法计算占比')
    elif kind == 'sankey':
        require(min(values) > 0, f'{cid} 流量必须为正值')
    elif kind in ('treemap', 'wordcloud', 'sunburst'):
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


def require_additive_unit(cid, field, unit):
    require(unit.strip() not in ('%', '％', '‰'),
            f"{cid}.{field} 比率不能直接累加，请提供原始数量或分别核对分子和分母")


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
    keys = measures(enc)
    labels = enc.get('path') or [enc[k] for k in ('category', 'group', 'label', 'source', 'target') if k in enc]
    fields = [s['field'] for s in keys] + labels
    fields.extend(enc[k] for k in ('start', 'end', 'lower', 'upper') if k in enc)
    require(len(fields) == len(set(fields)) and set(fields) == set(dims),
            f"{cid} 映射字段 {fields} 与列 {dims} 不一一对应")
    require(len({s['name'].strip() for s in keys}) == len(keys), f"{cid} 系列重名")
    if 'additiveAcross' in metric:
        require(kind in ('bar', 'line', 'grouped-bar', 'area', *STACKS), f"{cid} 该图表不支持声明跨维度汇总")
    if 'additiveFields' in metric:
        require(set(metric['additiveFields']) <= {s['field'] for s in keys},
                f"{cid} additiveFields 只能引用已映射的数值字段")
    # These charts calculate totals even without a separate KPI.
    requires_addition = 'additiveAcross' in metric or kind in STACKS or kind in ('pareto', 'sunburst', 'sankey')
    if requires_addition or 'additiveFields' in metric:
        require(metric['aggregation'].strip() not in {'平均', '平均值', '均值', '加权平均', '加权平均值'},
                f"{cid} 不能直接累加平均值，请核对原始分子和权重")
    units = [s.get('unit', metric['unit']) for s in keys]
    for key, unit in zip(keys, units):
        if requires_addition or key['field'] in metric.get('additiveFields', []):
            require_additive_unit(cid, key['field'], unit)
    if keys:
        require(units[1 if 'x' in enc else 0] == metric['unit'], f"{cid} 主指标单位不符")
        if kind != 'combo' and 'x' not in enc:
            require(len(set(units)) == 1, f"{cid} 同轴不能混用单位")
    if kind == 'combo':
        require(units[0] != units[1], f"{cid} 双轴单位相同，请考虑同轴对比")
    label_indices = [dims.index(field) for field in labels]
    seen = set()
    for i, row in enumerate(rows, 1):
        require(len(row) == len(dims), f"{cid} 第 {i} 行列数错误")
        if label_indices:
            parts = tuple(row[index] for index in label_indices)
            require(all(isinstance(v, str) and v.strip() for v in parts),
                    f"{cid} 第 {i} 行标签必须为非空字符串")
            # The map reports all duplicate and unknown codes together, with row numbers.
            if kind in ('scatter', 'choropleth'):
                continue
            key = tuple(v.strip() for v in parts)
            if len(key) > 1:
                require(key == parts, f"{cid} 第 {i} 行分组或分类含首尾空白，会产生额外分组，请核实")
            if kind == 'sunburst':
                require(not any(v.lower() in TOTAL_LABELS for v in key), f'{cid} 第 {i} 行请移除汇总行，只输入叶节点明细')
            require(key not in seen, f"{cid} 出现重复分类 {' / '.join(key)}，请核实统计口径")
            seen.add(key)
    columns = {}
    for key, unit in zip(keys, units):
        f = key['field']
        index = dims.index(f)
        values = [r[index] for r in rows]
        real = [x for x in values if x is not None]
        require(real and all(is_number(x) for x in real),
                f"{cid}.{f} 没有有效数字、含非数值或超出安全范围")
        if kind not in ('bar', 'line', 'grouped-bar', 'area', 'combo', 'horizontal-bar', 'heatmap', 'calendar-heatmap', 'choropleth'):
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
    if 'focusChart' in doc['page']:
        require(doc['page']['type'] == 'canvas' and doc['page']['focusChart'] in {c['id'] for c in charts},
                "page.focusChart 必须引用当前看板中的画板 id")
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


def decimal_text(number):
    # Sums of input decimals always have a terminating decimal expansion.
    with localcontext() as ctx:
        ctx.prec = len(str(abs(number.numerator))) + len(str(number.denominator)) * 4
        return format(Decimal(number.numerator) / Decimal(number.denominator), 'f')


def field_label(charts, key):
    cid, field = key
    enc = charts[cid]['encoding']
    series = measures(enc)
    name = next(s['name'] for s in series if s['field'] == field)
    return f"{name}（{cid}.{field}）"


def check_totals(doc, cols):
    charts = {c['id']: c for c in doc['charts']}

    def resolve(item, *, complete=True):
        key = item['chart'], item['field']
        require(key in cols, f"找不到指标 {'.'.join(key)}")
        values, unit = cols[key]
        if complete:
            require(None not in values, f"{'.'.join(key)} 含缺失值，无法核对完整范围")
        return key, unit

    @lru_cache(maxsize=None)
    def column_total(key):
        values, unit = cols[key]
        require(charts[key[0]]['type'] != 'radar', '雷达图不同评分项不支持直接相加')
        require_additive_unit(*key, unit)
        # Compare the original decimal inputs exactly, without a floating point reduction.
        return sum(Fraction(str(n)) for n in values)

    def require_additive(key):
        cid, field = key
        m = charts[cid]['metric']
        require(field in m.get('additiveFields', []) or 'categories' in m.get('additiveAcross', []),
                f"{field_label(charts, key)} 未确认跨行可加。核实后声明 metric.additiveFields，整体率请用分子与分母合计计算")

    for c in doc['charts']:
        for metric in c.get('metrics', []):
            key, unit = resolve(metric)
            op = metric['op']
            require(('denominator' in metric) == (op == 'ratio'), 'ratio 要求 denominator，其他操作不接受该字段')
            if op in ('sum', 'mean', 'ratio'):
                require_additive(key)
            if op == 'ratio':
                den, den_unit = resolve(dict(chart=key[0], field=metric['denominator']))
                require_additive(den)
                require(key != den and unit == den_unit, 'ratio 必须引用同图、同单位的两个不同字段')
                require(min(cols[den][0]) >= 0 and column_total(den) > 0, 'ratio 分母须非负且合计为正')

    check_groups(doc.get('checks', []), charts, resolve, column_total)
    check_controls(doc.get('controls', []), charts, cols, resolve, column_total)


def check_groups(checks, charts, resolve, column_total):
    for check in checks:
        seen = set()
        for group in check['totals']:
            refs = frozenset((ref['chart'], ref['field']) for ref in group)
            require(refs not in seen, f"{check['label']} 核对组重复，请使用独立的指标组")
            seen.add(refs)
            require(len(refs) == len(group), f"{check['label']} 同组重复引用指标")
        groups = [[resolve(ref) for ref in group] for group in check['totals']]
        require(len({u for group in groups for _, u in group}) == 1, f"{check['label']} 核对单位不一致")
        totals = [sum(column_total(key) for key, _ in group) for group in groups]
        unit = groups[0][0][1]

        def describe(j):
            fields = ' + '.join(field_label(charts, key) for key, _ in groups[j])
            return f"{fields} 合计 {decimal_text(totals[j])}{unit}"

        for i, total in enumerate(totals[1:], 1):
            if total != totals[0]:
                raise ValueError(f"{check['label']} 跨图合计不一致，{describe(0)}，{describe(i)}，"
                                 f"相差 {decimal_text(abs(total - totals[0]))}{unit}")


def check_controls(controls, charts, cols, resolve, column_total):
    for rule in controls:
        op = rule['op']
        key, unit = resolve(rule, complete=op == 'sum')
        cid, field = key
        values = cols[key][0]
        expected = rule['expected']
        require(is_number(expected), f"{cid}.{field} 核对值超出安全范围")
        require(('category' in rule) == (op == 'value'), 'value 核对要求 category，其他操作不接受该字段')
        label = field_label(charts, key)
        if op == 'missing':
            actual, unit = values.count(None), '项'
            require(int(expected) == expected and expected >= 0, '缺失项数应为非负整数')
            label += ' 缺失数'
        elif op == 'sum':
            actual = column_total(key)
            label += ' 合计'
        else:
            chart = charts[cid]
            data, category = chart['dataset'], chart['encoding'].get('category')
            if chart['type'] == 'bubble':
                category = chart['encoding']['label']
            require(category, f"{cid} 没有分类字段")
            idx = data['dimensions'].index(category)
            hits = [i for i, row in enumerate(data['source']) if row[idx] == rule['category']]
            label += ' ' + rule['category']
            require(len(hits) == 1, f"{label} 无法定位唯一分类")
            value = values[hits[0]]
            require(value is not None, f"{label} 缺失，不能与原表核对")
            actual = Fraction(str(value))
        require(unit == rule['unit'], f"{label} 核对单位应为{unit}")
        delta = abs(actual - Fraction(str(expected)))
        if delta:
            raise ValueError(f"{label}为 {decimal_text(actual)}{unit}，{rule['source']}为 "
                             f"{expected}{unit}，相差 {decimal_text(delta)}{unit}")


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit("用法：python3 scripts/validate.py report.json")
    try:
        validate(load(sys.argv[1]))
        print("结构和已声明的数值检查通过")
    except (ValueError, OSError, OverflowError) as exc:
        sys.exit(str(exc))
