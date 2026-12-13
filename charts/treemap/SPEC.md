# 矩形树图 · treemap

遵循[公共协议](../../references/data-contract.md)及[统一设计](../../references/design/design-system.md)。详见[字段约束](schema.json)、[完整示例](example.json)、[渲染模板](option.js)。

## 01 图表定义

用矩形面积表达整体内部的层级构成。

## 02 核心表达能力

比较大类与下属明细的相对规模。

## 03 适用场景

品类及其商品的销售贡献。

## 04 不适用场景

需要精确排名用横条图，跨层重叠不可画。

## 05 数据要求

至少两个正值叶节点，category 为叶标签，group 可选为父标签。

## 06 校验

父子组合唯一，不能把父合计当叶子。零值如需展示改用条形图。

## 07 转换

只给叶值，按 group 汇聚为两层，不给 group 时平铺。

## 08 JSON

以下为字段映射和第一行示意。可直接构建的完整输入见 [example.json](example.json)。

```json
{"dataset":{"dimensions":["label","department","sales"],"source":[["桌椅","家居",320]]},"encoding":{"category":"label","group":"department","series":[{"field":"sales","name":"销售额"}]}}
```

## 09 ECharts映射

treemap，叶为 name 与 value，父为 name 与 children。父值从叶节点合计，关闭下钻。

## 10 视觉规则

同组同色系、纸色间隙、分组标题。

## 11 交互

查看分组路径、值和占全部叶节点比例。

## 12 页面适配

层级和标签多时通栏；当前支持一层或两层。

## 13 结论

先说明整体口径，再说明大类或叶子占比。

## 14 反例

用人员兼属多个部门的数据当互斥构成。

## 15 验收

复核总量、同名叶归属、父节点面积与标签。
