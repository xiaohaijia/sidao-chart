# 堆叠柱状图 · stacked-bar

遵循[公共协议](../../references/data-contract.md)及[统一设计](../../references/design/design-system.md)。详见[字段约束](schema.json)、[完整示例](example.json)、[渲染模板](option.js)。

## 01 图表定义

将可相加的绝对量堆成一根柱。

## 02 核心表达能力

同时阅读总量和各部分贡献。

## 03 适用场景

门店、官网与渠道季度销售贡献。

## 04 不适用场景

只看占比选百分比堆叠，含负贡献时考虑瀑布图。

## 05 数据要求

一个分类，2–6 个同单位、非负且完整的系列。

## 06 校验

每行各项互斥且穷尽，不能包含合计列。

## 07 转换

按分类和组成项汇总后透视，核实每行合计。

## 08 JSON

以下为字段映射和第一行示意。可直接构建的完整输入见 [example.json](example.json)。

```json
{"dataset":{"dimensions":["label","shop","web","partner"],"source":[["Q1",320,150,130]]},"encoding":{"category":"label","series":[{"field":"shop","name":"门店"},{"field":"web","name":"官网"},{"field":"partner","name":"渠道"}]}}
```

## 09 ECharts映射

每列一个 bar，共用 stack，横轴按分类，纵轴展示原值。

## 10 视觉规则

同色系列保持相同堆叠顺序，顶部轻圆角。

## 11 交互

按列读原值及合计，非零总量显示占比，高亮不重算。

## 12 页面适配

优先通栏，避免堆叠项过细。

## 13 结论

说明合计和某项贡献，明确期间。

## 14 反例

把渠道总计与渠道明细叠加。

## 15 验收

手工核一根柱的合计、零值和图例高亮。
