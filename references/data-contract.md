# 报表数据协议 1.0

先读 [公共 JSON Schema](report.schema.json) 与已选图表的 schema.json。二者同时生效。各包 example.json 是可直接构建的单图， [看板示例](../gallery/canvas.json) 展示多图与核对关系，示例数值不能用于真实任务。

- 文档含 schemaVersion 字符串 1.0、page、charts，另可带 checks。page.type 取 single 或 canvas，page.title 为页面标题，可选 date 供看板标题条显示。单图的 `page.title` 和 `charts[0].title` 必须一致，避免浏览器标签与图内标题冲突。
- 图表 id 在文档内唯一，用小写字母开头，后接小写字母、数字、下划线或连字符。type 对应图表包目录。title、subtitle、insight.summary 用纯文本。dimensionLabel 用于单图的业务维度说明。span 仅看板使用。
- dataset.dimensions 给出唯一英文列键，dataset.source 为等宽行数组，不含表头。不得添加未使用的列。分类键取非空字符串。指标用有限数字，绝对值不超过 9,007,199,254,740,991。小数按原值读入，不能可靠表示时先核实精度或换算单位。缺失为 null，实测零填 0，百分比用显示值。encoding 只引用列键，名称供图例和跨图着色，详见选中包。
- metric 包含主指标 name、unit、aggregation（实际汇总方法）。无单位时写“无量纲”。provenance 包含 source（来源及表/范围）、period、validRecords、totalRecords，按输入观测条数而非透视后的行数计算。剔除记录必须填 note，注明原因和输入与显示单位的换算。联网数据带 urls 字符串数组、检索日期和口径。链接使用完整的公开 HTTP 或 HTTPS 地址，去除账号、密码及临时访问参数。
- 同轴 bar、line 可在核实后声明 metric.additiveAcross。用 ["categories"] 允许同系列跨分类累加，用 ["series"] 允许同分类跨系列相加，两者都成立可写 ["categories", "series"]。默认两者均关闭。先确认分组互斥、范围完整、统计口径一致。存在缺失时不汇总对应行或列，只有非负、合计大于零才展示占比。时点存量不能跨时间累加，平均数、增长率和有重叠的分组禁止直接相加。
- KPI 只用于看板。type 为 kpi，提供 id、title、metrics，不含 dataset。每项包含 label、chart（数据图 id）、field（指标键）、op（sum/max/min/mean/count），meta 为可选说明。值取自对应列，不手填。count 是该列观测数，不能当成透视前的订单笔数。含空值的列不可用于全量 KPI。
- 同范围同单位的合计用 checks 显式核对。每项含 label 与 totals，后者为至少两组引用。每组内的列相加，再对组间总量做十进制精确比较。组内不可重复引用同一列，组间不能仅调换引用顺序。例如以下声明要求分组的两列合计等于构成图金额列合计。不同指标、不同范围或经过舍入的百分比不能硬套。

```json
{"checks":[{"label":"全年金额","totals":[[{"chart":"quarters","field":"a"},{"chart":"quarters","field":"b"}],[{"chart":"mix","field":"amount"}]]}]}
```

最后核实统计粒度、时间轴顺序、同比基期和结论。验证器不自动推断可加性或业务含义。嵌入的是用于重绘的数据，不包含源文件或完整明细，不能恢复未保留的字段。
