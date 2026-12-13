# 横向条形图 · horizontal-bar

遵循[公共协议](../../references/data-contract.md)及[统一设计](../../references/design/design-system.md)。详见[字段约束](schema.json)、[完整示例](example.json)、[渲染模板](option.js)。

## 01 图表定义

用横向长度比较分类。

## 02 核心表达能力

按大小排名，识别差距。

## 03 适用场景

区域销售排名、长名称品类。

## 04 不适用场景

时间趋势选折线，多指标并排选分组柱。

## 05 数据要求

唯一分类和一个数值列，允许负数或 null。

## 06 校验

保留零基线，缺报不能填成零。

## 07 转换

按排名指标稳定排序，保留并列，明确是否为 Top N。

## 08 JSON

以下为字段映射和第一行示意。可直接构建的完整输入见 [example.json](example.json)。

```json
{"dataset":{"dimensions":["label","sales"],"source":[["华东地区",986]]},"encoding":{"category":"label","series":[{"field":"sales","name":"实收销售额"}]}}
```

## 09 ECharts映射

bar，横轴 value，纵轴 category 且 inverse 为 true，按给定行序从上到下排列。

## 10 视觉规则

深墨蓝水平条，长标签留出左侧空间。

## 11 交互

悬停或点按分类所在整行读取完整名称与数值。零值和缺报在轴标签旁分别标 0 和破折号。

## 12 页面适配

名称很长时用通栏，单图在有余量时显示末端值。

## 13 结论

报告名次与差额，注明比较范围。

## 14 反例

截断纵轴分类后误认同名门店。

## 15 验收

检查第一项位置、负值方向、长标签与零线。
