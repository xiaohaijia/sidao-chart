# 分组柱状图 · grouped-bar

遵循[公共协议](../../references/data-contract.md)及[统一设计](../../references/design/design-system.md)。详见[字段约束](schema.json)、[完整示例](example.json)、[渲染模板](option.js)。

## 01 图表定义

同一分类内并列绘制不同系列。

## 02 核心表达能力

同时比较组内与组间差异。

## 03 适用场景

各季度新老客户订单。

## 04 不适用场景

总量及组成选堆叠；只有一列选普通柱状图。

## 05 数据要求

一个分类，2–6 个同单位数值系列。

## 06 校验

逐列核对口径与缺报，禁止混用比率与金额。

## 07 转换

先确定分组粒度，再将系列透视为列。保留缺失 null。

## 08 JSON

以下为字段映射和第一行示意。可直接构建的完整输入见 [example.json](example.json)。

```json
{"dataset":{"dimensions":["label","new","repeat"],"source":[["Q1",260,380]]},"encoding":{"category":"label","series":[{"field":"new","name":"新客户"},{"field":"repeat","name":"老客户"}]}}
```

## 09 ECharts映射

每列一个 bar，共享 encode.x，encode.y 分别引用指标列，复用柱状图几何模板。

## 10 视觉规则

同组窄间距，跨组宽间距。颜色按系列固定。

## 11 交互

图例悬停与锁定，按分类查看各系列；可加性须另行声明。

## 12 页面适配

优先通栏，系列过多时拆图。

## 13 结论

同一分类比较高低，注意并列。

## 14 反例

把不同币种直接并排。

## 15 验收

核对组内顺序、图例联动和空值。
