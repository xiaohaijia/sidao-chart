"""Embed the selected runtime, templates and validated JSON in one offline HTML."""
import argparse
import html
import json
import re
import sys
from pathlib import Path
from tempfile import NamedTemporaryFile

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8', errors='backslashreplace')

from validate import DATA_TAG, ROOT, STACKS, load, state_boundaries, validate


SHARED_MODULES = {
    'items': {
        'boxplot', 'bullet', 'calendar-heatmap', 'choropleth', 'funnel', 'gantt', 'gauge',
        'heatmap', 'histogram', 'horizontal-bar', 'kpi-card', 'pareto', 'sankey', 'sunburst',
        'tree', 'treemap', 'waterfall', 'wordcloud',
    },
    'columns': {'bar', 'grouped-bar'},
    'line-markers': {'line', 'area', 'combo'},
    'stacks': STACKS,
    'hierarchy': {'tree', 'sunburst'},
    'points': {'scatter', 'bubble'},
    'value-scale': {'heatmap', 'calendar-heatmap', 'choropleth'},
}


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def serialize(value, *, compact=False):
    layout = {'separators': (',', ':')} if compact else {'indent': 2}
    raw = json.dumps(value, ensure_ascii=False, allow_nan=False, **layout)
    return raw.replace('<', r'\u003c').replace('>', r'\u003e').replace('&', r'\u0026')


def render(doc, gallery=False):
    validate(doc)
    mode = 'gallery' if gallery else doc['page']['type']
    kinds = {c['type'] for c in doc['charts']} - {'kpi'}
    theme = load(ROOT / 'assets/design/theme.json')
    css = read(f'assets/design/{mode}.css')
    if mode != 'single':
        css = read('assets/design/tokens.css') + css
    colors = ''.join(f'--s{i}:{v};' for i, v in enumerate(theme['color'], 1))
    template = read(f'assets/templates/{mode}.html')
    if mode != 'gallery':
        for name in ('details', 'author'):
            css += '\n' + read(f'assets/design/{name}.css')
            template = template.replace(f'@@{name}@@', read(f'assets/templates/{name}.html').strip())
    styles = f'<style id="sidao-style">:root{{{colors}}}\n{css}</style>'
    runtime = [f'const theme = {serialize(theme)};', read('assets/shared/renderer.js')]
    runtime.append(read('assets/shared/single-options.js' if mode == 'single' else 'assets/shared/cards.js'))
    if mode != 'single' or 'radar' in kinds or not kinds.isdisjoint(SHARED_MODULES['items']):
        runtime.append(read('assets/shared/tooltip.js'))
    for name, users in SHARED_MODULES.items():
        if not kinds.isdisjoint(users):
            runtime.append(read(f'assets/shared/{name}.js'))
    if 'choropleth' in kinds:
        runtime.append('const stateBoundaries = ' + serialize(state_boundaries(), compact=True) + ';')
    runtime.extend(read(f'charts/{kind}/option.js') for kind in sorted(kinds))
    runtime.append('assignColors();')
    if mode != 'gallery':
        runtime.extend(read(f'assets/shared/{name}.js') for name in ('download', 'svg', 'details', 'dock'))
    if mode == 'canvas':
        # Keep an inert copy of the template shell. A shared file must never
        # capture a live chart, user selection, browser extension or print DOM.
        before, after = template.split('@@scripts@@')
        head, body = before.split('@@styles@@')
        frame = [head.replace('@@title@@', html.escape(doc['page']['title'])), body, after]
        runtime.append(f'const canvasFrame = {serialize(frame)};')
        runtime.extend(read(f'assets/shared/{name}.js') for name in ('layout', 'export'))
    runtime.append(read(f'assets/shared/{mode}.js'))
    license_text = read('assets/vendor/NOTICE') + '\n' + read('assets/vendor/LICENSE')
    scripts = [
        DATA_TAG + serialize(doc) + '</script>',
        '<template id="echarts-license">' + html.escape(license_text) + '</template>',
        '<script id="sidao-echarts">' + read('assets/vendor/echarts.min.js') + '</script>',
        "<script>(()=>{\n'use strict';\n" + '\n'.join(runtime) + '\n})();</script>'
    ]
    if mode == 'canvas':
        scripts.insert(1, '<script id="sidao-layout" type="application/json">null</script>')
    slots = dict(title=html.escape(doc['page']['title']), styles=styles, scripts='\n'.join(scripts))
    return re.sub(r'@@(title|styles|scripts)@@', lambda m: slots[m[1]], template)


def write_output(path, content, overwrite):
    data = content.encode('utf-8')
    if not overwrite:
        try:
            with path.open('xb') as output:
                output.write(data)
        except FileExistsError as exc:
            raise ValueError(f"输出文件已存在：{path}。请另选文件名，确认替换时可用 --overwrite") from exc
        return

    # Preserve the previous result if writing the replacement fails.
    output = NamedTemporaryFile(dir=path.parent, delete=False)
    temporary = Path(output.name)
    try:
        with output:
            output.write(data)
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--extract', action='store_true', help='从已有作品中提取 JSON')
    parser.add_argument('--overwrite', action='store_true', help='替换已有输出文件，不能覆盖输入文件')
    args = parser.parse_args()
    try:
        if args.output.exists() and args.input.samefile(args.output):
            parser.error("请保留原始文件，使用不同的输出路径")
        doc = load(args.input, require_embedded=args.extract)
        result = serialize(validate(doc)) if args.extract else render(doc)
        write_output(args.output, result, args.overwrite)
        print(args.output.resolve())
    except (ValueError, OSError, OverflowError) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
