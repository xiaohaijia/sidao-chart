"""Read-only source preview. Preserve values, sheet info and formula locations."""
import argparse
import csv
import json
import sys
from pathlib import Path
from zipfile import BadZipFile
from xml.etree.ElementTree import ParseError

from json_input import parse_json


def excel(path, limit, sheet):
    try:
        from openpyxl import load_workbook
    except ImportError as exc:
        raise ValueError(
            "当前 Python 无法导入 openpyxl，无法读取 Excel。请使用已安装依赖的 Python，"
            "或在 Skill 根目录用同一解释器执行 python -m pip install -r scripts/requirements.txt"
        ) from exc
    book = load_workbook(path, read_only=True, data_only=False, keep_links=False)
    cached = None
    try:
        cached = load_workbook(path, read_only=True, data_only=True, keep_links=False)
        if sheet and sheet not in book.sheetnames:
            raise ValueError('可用工作表 ' + ', '.join(book.sheetnames))
        output = []
        for ws in book:
            if sheet and ws.title != sheet:
                continue
            # Some exporters leave a stale <dimension> (often A1:A1). Keep it as
            # metadata, but stream the actual rows for both formulas and values.
            values = cached[ws.title]
            declared_rows, declared_cols = ws.max_row, ws.max_column
            ws.reset_dimensions()
            values.reset_dimensions()
            rows, formulas, formats = [], [], {}
            for line, raw in zip(ws.iter_rows(max_row=limit), values.iter_rows(max_row=limit)):
                rows.append([c.value for c in raw])
                for c, v in zip(line, raw):
                    if c.data_type == 'f':
                        formulas.append({'cell': c.coordinate, 'cached': v.value, 'formula': str(c.value)})
                    if c.value is not None and c.number_format != 'General':
                        formats[c.coordinate] = c.number_format
            width = max(map(len, rows), default=0)
            for row in rows:
                row.extend([None] * (width - len(row)))
            result = dict(sheet=ws.title, visibility=ws.sheet_state, declaredRows=declared_rows,
                          declaredColumns=declared_cols, rows=rows, formulas=formulas, formats=formats)
            if ((declared_rows is not None and len(rows) > declared_rows)
                    or (declared_cols is not None and width > declared_cols)):
                result['warning'] = '存在超出工作表声明范围的单元格，已按实际内容读取，请核对数据范围'
            output.append(result)
        return output
    finally:
        book.close()
        if cached is not None:
            cached.close()


def preview(args):
    path = args.file
    suffix = path.suffix.lower()
    limit = args.rows or None
    if suffix in ('.xlsx', '.xlsm'):
        return excel(path, limit, args.sheet)
    if suffix == '.json':
        data = parse_json(path.read_text(encoding=args.encoding))
        if isinstance(data, list):
            return dict(total=len(data), rows=data[:limit])
        return data
    if suffix in ('.csv', '.tsv'):
        with path.open(encoding=args.encoding, newline='') as f:
            delim = args.delimiter or ('\t' if suffix == '.tsv' else ',')
            if len(delim) != 1 or delim in ('\n', '\r'):
                raise ValueError('CSV 分隔符需为单个非换行字符')
            rows, sizes, count = [], set(), 0
            for count, row in enumerate(csv.reader(f, delimiter=delim, strict=True), 1):
                sizes.add(len(row))
                if not limit or count <= limit:
                    rows.append(row)
        return dict(totalIncludingHeader=count, columnCounts=sorted(sizes), rows=rows)
    raise ValueError("支持 .xlsx/.xlsm/.csv/.tsv/.json。旧版 .xls 请用兼容表格工具读取")


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8', errors='backslashreplace')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file', type=Path)
    parser.add_argument('--rows', type=int, default=12, help='每表预览行数，0 表示全部')
    parser.add_argument('--sheet')
    parser.add_argument('--encoding', default='utf-8-sig')
    parser.add_argument('--delimiter')
    args = parser.parse_args()
    if args.rows < 0:
        parser.error('预览行数必须非负')
    try:
        print(json.dumps(preview(args), ensure_ascii=False, default=str, allow_nan=False, indent=2))
    except (BadZipFile, ParseError, KeyError) as exc:
        parser.error(f"无法读取工作簿，请核对格式或文件是否损坏。{exc}")
    except (ValueError, OSError, csv.Error, LookupError) as exc:
        parser.error(str(exc))
