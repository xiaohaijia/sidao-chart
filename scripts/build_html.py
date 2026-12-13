"""Embed the selected runtime, templates and validated JSON in one offline HTML."""
import argparse
import html
import json
import re
import sys
from pathlib import Path

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8', errors='backslashreplace')

from validate import ROOT, load, validate


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def serialize(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, indent=2).replace('<', r'\u003c').replace('>', r'\u003e').replace('&', r'\u0026')


def render(doc, gallery=False):
    validate(doc)
    mode = 'gallery' if gallery else doc['page']['type']
    kinds = sorted({c['type'] for c in doc['charts']} - {'kpi'})
    theme = load(ROOT / 'assets/design/theme.json')
    css = read(f'assets/design/{mode}.css')
    if mode != 'single':
        css = read('assets/design/tokens.css') + css
    colors = ''.join(f'--s{i}:{v};' for i, v in enumerate(theme['color'], 1))
    styles = f'<style>:root{{{colors}}}\n{css}</style>'
    runtime = [f'const theme = {serialize(theme)};', read('assets/shared/renderer.js')]
    runtime.append(read('assets/shared/single-options.js' if mode == 'single' else 'assets/shared/cards.js'))
    runtime.extend(read(f'charts/{kind}/option.js') for kind in kinds)
    if mode != 'gallery':
        runtime.append(read('assets/shared/svg.js'))
    if mode == 'canvas':
        runtime.append(read('assets/shared/export.js'))
    runtime.append(read(f'assets/shared/{mode}.js'))
    license_text = read('assets/vendor/NOTICE') + '\n' + read('assets/vendor/LICENSE')
    scripts = [
        '<script id="sidao-data" type="application/json">' + serialize(doc) + '</script>',
        '<template id="echarts-license">' + html.escape(license_text) + '</template>',
        '<script>' + read('assets/vendor/echarts.min.js') + '</script>',
        "<script>(()=>{\n'use strict';\n" + '\n'.join(runtime) + '\n})();</script>'
    ]
    slots = dict(title=html.escape(doc['page']['title']), styles=styles, scripts='\n'.join(scripts))
    return re.sub(r'@@(title|styles|scripts)@@', lambda m: slots[m[1]], read(f'assets/templates/{mode}.html'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--extract', action='store_true', help='从已有作品中提取 JSON')
    args = parser.parse_args()
    try:
        if args.output.exists() and args.input.samefile(args.output):
            parser.error("请保留原始文件，使用不同的输出路径")
        doc = load(args.input)
        result = serialize(validate(doc)) if args.extract else render(doc)
        args.output.write_bytes(result.encode('utf-8'))
        print(args.output.resolve())
    except (ValueError, OSError, OverflowError) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
