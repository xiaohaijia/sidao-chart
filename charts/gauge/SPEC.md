# 仪表盘图 · gauge

遵循[公共协议](../../references/data-contract.md)及[统一设计](../../references/design/design-system.md)。详见[字段约束](schema.json)、[完整示例](example.json)、[渲染模板](option.js)。

## 01 图表定义

把一个实测值放到明确的数值范围内。

## 02 核心表达能力

查看完成水平及剩余空间。

## 03 适用场景

达成率、设备负载率。

## 04 不适用场景

没有可信量程时选关键指标卡。

## 05 数据要求

一个标签、一个数值，encoding.min 和 max 为有业务依据的上下限。

## 06 校验

上下限严格递增且包含实测值，不裁切超额。

## 07 转换

统一单位；比率按显示值输入，明确量程不等于目标。

## 08 JSON

以下为字段映射和第一行示意。可直接构建的完整输入见 [example.json](example.json)。

```json
{"dataset":{"dimensions":["label","rate"],"source":[["零售业务",87.5]]},"encoding":{"category":"label","min":0,"max":120,"series":[{"field":"rate","name":"达成率"}]}}
```

## 09 ECharts映射

gauge 设置 min、max，data 为单个 name 和 value，显示进度与指针。

## 10 视觉规则

低饱和绿弧、深色指针和读数。

## 11 交互

查看实测量及量程。

## 12 页面适配

单位和指标名简短，避免遮挡刻度。

## 13 结论

只对已提供的目标判断是否达成。

## 14 反例

把达成率 120% 强制截为 100%。

## 15 验收

检查上下边界、零、读数和量程。
