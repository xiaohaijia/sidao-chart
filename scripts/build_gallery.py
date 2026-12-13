"""Publish offline examples from the same renderer as regular reports."""
import argparse
import sys

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8', errors='backslashreplace')

from build_html import ROOT, load, render


def examples():
    """Check all packages and render in memory before changing any gallery file."""
    gallery = ROOT / 'gallery'
    samples, pages = [], {}
    for folder in sorted((ROOT / 'charts').iterdir()):
        if not folder.is_dir() or folder.name.startswith('.'):
            continue
        doc = load(folder / 'example.json')
        page = render(doc)
        if doc['page']['type'] != 'single' or doc['charts'][0]['type'] != folder.name:
            raise ValueError(f"{folder.name} 的 example.json 必须是该类型的单图")
        samples.append(doc['charts'][0])
        pages[gallery / (folder.name + '.html')] = page
    pages[gallery / 'canvas.html'] = render(load(gallery / 'canvas.json'))
    index = dict(schemaVersion='1.0', page=dict(type='canvas', title='思岛图表 · 图表样例库'), charts=samples)
    pages[gallery / 'index.html'] = render(index, gallery=True)
    return pages


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='只检查样例是否与当前模板一致')
    args = parser.parse_args()
    try:
        pages = examples()
        extra = sorted(set((ROOT / 'gallery').glob('*.html')) - pages.keys())
        if args.check and extra:
            parser.error('发现不属于当前样例库的 HTML，请核对后移出或清理：' + '、'.join(p.name for p in extra))
        changed = [p for p, page in pages.items() if not p.exists() or p.read_text(encoding='utf-8') != page]
        if args.check and changed:
            parser.error('需要重新构建 ' + '、'.join(p.name for p in changed))
        for path in changed:
            path.write_bytes(pages[path].encode('utf-8'))
        print(f"共核对 {len(pages)} 个页面，更新 {len(changed)} 个")
    except (OSError, ValueError) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
