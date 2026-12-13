"""Read data without silently replacing duplicate keys or rounding JSON numbers."""
import json
import math
from decimal import Decimal


def unique_pairs(items):
    result = {}
    for key, value in items:
        if key in result:
            raise ValueError(f"JSON 出现重复字段 {key}")
        result[key] = value
    return result


def finite_number(token):
    value = float(token)
    if not math.isfinite(value):
        raise ValueError(f"JSON 数字必须有限，收到 {token}")
    if Decimal(str(value)) != Decimal(token):
        raise ValueError(f"数字 {token} 无法按原精度读取，请先核实精度或换算单位")
    return value


def parse_json(raw):
    return json.loads(raw, object_pairs_hook=unique_pairs,
                      parse_float=finite_number, parse_constant=finite_number)
