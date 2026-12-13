# 报表数据协议 1.0

先读 [公共 JSON Schema](report.schema.json) 与已选图表的 schema.json。二者同时生效。各包 example.json 是可直接构建的单图，[看板示例](../gallery/canvas.json) 展示多图与核对关系，示例数值不能用于真实任务。

- 文档含 schemaVersion 字符串 1.0、page、charts，另可带 checks。page.type 取 single 或 canvas，page.title 为页面标题，仅看板可选填 page.date，显示在标题条中。单图的 `page.title` 和 `charts[0].title` 必须一致，避免浏览器标签与图内标题冲突。
- 图表 id 在文档内唯一，用小写字母开头，后接小写字母、数字、下划线或连字符。type 对应图表包目录。title、subtitle、insight.summary 用纯文本。dimensionLabel 用于单图的业务维度说明。span 仅看板使用。
- dataset.dimensions 给出唯一英文列键，dataset.source 为等宽行数组，不含表头。不得添加未使用的列。分类键取非空字符串。指标用有限数字，绝对值不超过 9,007,199,254,740,991。小数按原值读入，不能可靠表示时先核实精度或换算单位。缺失为 null，实测零填 0，百分比用显示值。encoding 只引用列键，名称供图例和跨图着色，详见选中包。
- metric 包含主指标 name、unit、aggregation（实际汇总方法）。无单位时写“无量纲”。provenance 包含 source（来源及表/范围）、period、validRecords、totalRecords，按输入观测条数而非透视后的行数计算。剔除记录必须填 note，注明原因和输入与显示单位的换算。联网数据带 urls 字符串数组、检索日期和口径。链接使用完整的公开 HTTP 或 HTTPS 地址，去除账号、密码及临时访问参数。
- 同轴 bar、grouped-bar、line、area、stacked-bar、percent-stacked-bar 可在核实后声明 metric.additiveAcross。用 ["categories"] 允许同系列跨分类累加，用 ["series"] 允许同分类跨系列相加，两者都成立可写 ["categories", "series"]。默认两者均关闭。两种堆叠图本身要求同一分类的组成项可加，按行合计和占比始终可读，跨分类相加仍需明确声明。先确认分组互斥、范围完整、统计口径一致。存在缺失时不汇总对应行或列，只有非负、合计大于零才展示占比。时点存量不能跨时间累加，平均数、增长率和有重叠的分组禁止直接相加。
- 独立关键指标卡用 [kpi-card](../charts/kpi-card/SPEC.md)，输入按时间排序的单指标。跨图引用的 KPI 组件只用于看板。type 为 kpi，提供 id、title、metrics，不含 dataset。每项包含 label、chart（数据图 id）、field（指标键）、op（sum/max/min/mean/count），meta 为可选说明。值取自对应列，不手填。count 是该列观测数，不能当成透视前的订单笔数。含空值的列不可用于全量 KPI。
- 同范围同单位的合计用 checks 显式核对。每项含 label 与 totals，后者为至少两组引用。每组内的列相加，再对组间总量做十进制精确比较。组内不可重复引用同一列，组间不能仅调换引用顺序。例如以下声明要求分组的两列合计等于构成图金额列合计。不同指标、不同范围或经过舍入的百分比不能硬套。

```json
{"checks":[{"label":"全年金额","totals":[[{"chart":"quarters","field":"a"},{"chart":"quarters","field":"b"}],[{"chart":"mix","field":"amount"}]]}]}
```

最后核实统计粒度、时间轴顺序、同比基期和结论。验证器不自动推断可加性或业务含义。嵌入的是用于重绘的数据，不包含源文件或完整明细，不能恢复未保留的字段。

## V1.2 的特殊字段

沿用 `schemaVersion: "1.0"`。各类型独立约束 `encoding`，列键按名称引用，不能依赖物理列顺序。未列出的规则以[对应图表包](chart-selection.md)为准。

| 类型 | 输入约定 |
| --- | --- |
| 堆叠与百分比堆叠 | 传同一单位的完整原值。百分比堆叠的显示轴为 %，还原、联动和核对保留原值。 |
| 矩形树图、热力图 | `category` 和 `group` 组成唯一键。树图的 group 可省略。使用 group 时两个维度的标签均不得带首尾空白，避免同一分组被拆开。热力图中 null 或未提供的格子为空白，实测零保留。 |
| 直方图 | `lower`、`upper` 指向分箱边界，`binUnit` 是横轴单位，唯一数值系列是频数。 |
| 箱线图、子弹图 | 按 series 的业务顺序声明五数或实际与目标。子弹图的实际值非负，目标值须为正。不要将这些列当作可加系列。 |
| 瀑布图、仪表盘图 | `totalLabel` 是推算末项的名称。仪表盘在 encoding 中给出实际量程 `min` 和 `max`。 |
| 甘特图 | `category`、`start`、`end` 分别引用任务与两个日期列，单位为天。没有数值列可供 KPI 或 checks 引用。 |
| 词云、漏斗图 | 先提供可核实的词权重或有序的阶段量。不要自行猜测分词、权重或转化路径。 |
