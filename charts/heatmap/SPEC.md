# 热力图 · heatmap

遵循[公共协议](../../references/data-contract.md)及[统一设计](../../references/design/design-system.md)。详见[字段约束](schema.json)、[完整示例](example.json)、[渲染模板](option.js)。

## 01 图表定义

二维分类交叉处以深浅编码一个指标。

## 02 核心表达能力

定位高低密度区及周期模式。

## 03 适用场景

星期与时段客流、门店与月份销量。

## 04 不适用场景

两个连续变量的成对观测选散点。

## 05 数据要求

category 和 group 各至少两个分类，一个同单位数值列。

## 06 校验

每个坐标至多一个值，未观测留空，零是实测值。

## 07 转换

先按交叉键分组，按目标轴顺序提供首次出现的标签。

## 08 JSON

以下为字段映射和第一行示意。可直接构建的完整输入见 [example.json](example.json)。

```json
{"dataset":{"dimensions":["label","slot","visits"],"source":[["周一","08–10 时",24]]},"encoding":{"category":"label","group":"slot","series":[{"field":"visits","name":"到店客流"}]}}
```

## 09 ECharts映射

heatmap 接收横序号、纵序号、值，visualMap 按实际范围映射。

## 10 视觉规则

采用[共享色阶](../../references/design/colors.md#连续色阶)，两端标明单位，空间充足时标值。所有实测值相同时用单色并标注共同数值，未观测的格子仍留空。

## 11 交互

指向单元读取双维标签及数值。

## 12 页面适配

优先通栏，窄屏保留色阶。

## 13 结论

按真实坐标报告高峰，不从颜色猜读数。

## 14 反例

把未营业时段统一填零。

## 15 验收

抽查坐标方向、最大值、缺格与实测零。
