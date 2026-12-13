# 箱线图 · boxplot

遵循[公共协议](../../references/data-contract.md)及[统一设计](../../references/design/design-system.md)。详见[字段约束](schema.json)、[完整示例](example.json)、[渲染模板](option.js)。

## 01 图表定义

用五数概括表达分组分布。

## 02 核心表达能力

比较中位数、四分位距和须长。

## 03 适用场景

门店服务时长、实验组响应时间。

## 04 不适用场景

只有均值或总量时不能还原箱体。

## 05 数据要求

唯一组名，五列同单位数值，series 顺序为下须、Q1、中位数、Q3、上须。

## 06 校验

五数必须非递减，说明分位算法和须定义。

## 07 转换

按组从原始样本计算，注明最小最大或 1.5 IQR 规则。本版不另画离群点。

## 08 JSON

以下为字段映射和第一行示意。可直接构建的完整输入见 [example.json](example.json)。

```json
{"dataset":{"dimensions":["label","low","q1","median","q3","high"],"source":[["东店",4,8,12,17,23]]},"encoding":{"category":"label","series":[{"field":"low","name":"下须"},{"field":"q1","name":"下四分位"},{"field":"median","name":"中位数"},{"field":"q3","name":"上四分位"},{"field":"high","name":"上须"}]}}
```

## 09 ECharts映射

boxplot 的 data 每行按五数顺序构造，分类轴按组名。

## 10 视觉规则

淡绿箱体、墨蓝边线，数值轴允许非零起点。

## 11 交互

按组显示五数，系列名须注明所代表的位置。

## 12 页面适配

组数多时用通栏。

## 13 结论

比较中位数及四分位距，不能直接推断显著性。

## 14 反例

把上下须固定解释为样本极值。

## 15 验收

核对五数顺序、组名、相等分位与单位。
