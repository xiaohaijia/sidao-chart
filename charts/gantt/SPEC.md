# 甘特图 · gantt

遵循[公共协议](../../references/data-contract.md)及[统一设计](../../references/design/design-system.md)。详见[字段约束](schema.json)、[完整示例](example.json)、[渲染模板](option.js)。

## 01 图表定义

在共享日期轴上铺排任务起止区间。

## 02 核心表达能力

比较任务工期、重叠与并行时段。

## 03 适用场景

项目排期、发布计划。

## 04 不适用场景

缺少起止日期、依赖连线或小时级排程不适用。

## 05 数据要求

唯一任务名，start 和 end 对应 YYYY-MM-DD 字符串，单位为天，无 series。

## 06 校验

日期真实且结束不早于开始；跨年带完整年份。

## 07 转换

按目标顺序排列，首尾均计入，以 UTC 日期序号相减加一。

## 08 JSON

以下为字段映射和第一行示意。可直接构建的完整输入见 [example.json](example.json)。

```json
{"dataset":{"dimensions":["label","startDate","endDate"],"source":[["需求调研","2025-05-01","2025-05-05"]]},"encoding":{"category":"label","start":"startDate","end":"endDate"}}
```

## 09 ECharts映射

custom 将起始日与结束日次日作为矩形边界，纵轴为任务。

## 10 视觉规则

任务按行排列，浅虚线标示时间刻度。

## 11 交互

查看完整日期和包含首尾的天数。

## 12 页面适配

优先通栏，任务多时增高画板。

## 13 结论

描述重叠与持续天数，不推断依赖关系。

## 14 反例

把同日任务算成零天。

## 15 验收

核对同日、跨月、闰日和时区一致性。
