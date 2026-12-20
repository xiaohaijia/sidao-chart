# 报表数据协议 1.0

先读 [公共 JSON Schema](report.schema.json) 与已选图表的 schema.json。二者同时生效。各包 example.json 是可直接构建的单图，[看板示例](../gallery/canvas.json) 展示多图与核对关系，示例数值不能用于真实任务。

- 文档含 schemaVersion 字符串 1.0、page、charts，另可带 checks 和 controls。page.type 取 single 或 canvas，page.title 为页面标题，仅看板可选填 page.date，显示在标题条中。单图的 `page.title` 和 `charts[0].title` 必须一致，避免浏览器标签与图内标题冲突。
- 图表 id 在文档内唯一，用小写字母开头，后接小写字母、数字、下划线或连字符。type 对应图表包目录。title、subtitle、insight.summary 用纯文本。dimensionLabel 用于单图的业务维度说明。span 仅看板使用。
- dataset.dimensions 给出唯一英文列键，dataset.source 为等宽行数组，不含表头。不得添加未使用的列。分类键取非空字符串。指标用有限数字，绝对值不超过 9,007,199,254,740,991。小数按原值读入，不能可靠表示时先核实精度或换算单位。缺失为 null，实测零填 0，百分比用显示值。encoding 中的数据字段按列键引用。量程、日期范围和地图标识等参数按所选图表包填写，系列名供图例和跨图着色使用。
- metric 包含主指标 name、unit、aggregation（实际汇总方法）。无单位时写“无量纲”。provenance 包含 source（来源及表/范围）、period、validRecords、totalRecords，按输入观测条数而非透视后的行数计算。剔除记录必须填 note，注明原因和输入与显示单位的换算。联网数据带 urls 字符串数组、检索日期和口径。链接使用完整的公开 HTTP 或 HTTPS 地址，去除账号、密码及临时访问参数。
- 同轴 bar、grouped-bar、line、area、stacked-area、stacked-bar、percent-stacked-bar 可在核实后声明 metric.additiveAcross。用 ["categories"] 允许同系列跨分类累加，用 ["series"] 允许同分类跨系列相加，两者都成立可写 ["categories", "series"]。默认两者均关闭。三种堆叠图本身要求同一分类的组成项可加，按行合计和占比始终可读，跨分类相加仍需明确声明。先确认分组互斥、范围完整、统计口径一致。存在缺失时不汇总对应行或列，只有非负、合计大于零才展示占比。时点存量不能跨时间累加，平均数、增长率和有重叠的分组禁止直接相加。
- 独立关键指标卡用 [kpi-card](../charts/kpi-card/SPEC.md)，输入按时间排序的单指标。跨图引用的 KPI 组件只用于看板。type 为 kpi，提供 id、title、metrics，不含 dataset。每项包含 label、chart（数据图 id）、field（指标键）、op（sum/max/min/mean/count/ratio），meta 为可选说明。值取自对应列，不手填。count 是该列观测数，不能当成透视前的订单笔数。含空值的列不可用于全量 KPI。
- 同范围同单位的合计用 checks 显式核对。每项含 label 与 totals，后者为至少两组引用。每组内的列相加，再对组间总量做十进制精确比较。组内不可重复引用同一列，组间不能仅调换引用顺序。例如以下声明要求分组的两列合计等于构成图金额列合计。不同指标、不同范围或经过舍入的百分比不能硬套。

```json
{"checks":[{"label":"全年金额","totals":[[{"chart":"quarters","field":"a"},{"chart":"quarters","field":"b"}],[{"chart":"mix","field":"amount"}]]}]}
```

最后核实统计粒度、时间轴顺序、同比基期和结论。验证器不自动推断可加性或业务含义。嵌入的是用于重绘的数据，不包含源文件或完整明细，不能恢复未保留的字段。

## 看板与数值核对

- 看板默认展示全览。`page.focusChart` 可填本页某张画板的 id，打开时聚焦。单图不接受该项。
- KPI 的 `sum`、`mean` 和 `ratio` 要求来源图声明哪些字段跨行可加。用 `metric.additiveFields` 列出已确认的字段键，如 `["attended","registered"]`。仅用于核准汇总，不改变图例交互。已有 `metric.additiveAcross: ["categories"]` 的图已对其所有系列声明跨分类可加。不要为通过校验给均值、率、重叠人群或跨期存量加声明。mean 为可加原值的等权算术平均。
- 整体率使用同一图两个不同、完整、同单位的可加字段。仅 ratio 需要 denominator，分母各行非负且合计为正。以合计相除后乘 100，页面自动显示 %，最多两位小数，靠近零或 100% 时用不等号避免误读。例如两组分别到课 40/100 和 18/20，整体为 58/120，不能平均两组到课率。

```json
{"label":"整体到课率","chart":"groups","op":"ratio","field":"attended","denominator":"registered"}
```

单图和看板均可提供顶层 `controls`。每项写明原始依据 source，不能从待核对的图表反填。sum 核对完整列的合计（包括瀑布图的期初加变动），value 按唯一分类精确定位一个非空值，二者与字段单位一致。missing 仅计显式 null，单位固定为项，不能判断哪一行缺失或识别省略的行。核对值在展示舍入前比较。示例中的字段和分类须替换为实际数据。

```json
{"controls":[
  {"chart":"groups","field":"attended","op":"sum","expected":58,"unit":"人","source":"签到总表合计"},
  {"chart":"groups","field":"registered","op":"value","category":"乙组","expected":20,"unit":"人","source":"乙组报名册"},
  {"chart":"retention","field":"d7","op":"missing","expected":2,"unit":"项","source":"按统计截止日复算的未满七天批次"}
]}
```

单位为 `%`、`％` 或 `‰` 的列可直接展示，可用 `value` 核对单个分类，用 `missing` 核对空值数。禁止将这些列用于 `controls` 的 `sum`、`checks` 的合计或堆叠图或帕累托图的原值。组合图按各系列的单位分别判断。整体率请从原始分子、分母计算，构成占比请提供各组成项原始数量。

## 各图表的特殊字段

沿用 `schemaVersion: "1.0"`。各类型独立约束 `encoding`，列键按名称引用，不能依赖物理列顺序。未列出的规则以[对应图表包](chart-selection.md)为准。

| 类型 | 输入约定 |
| --- | --- |
| 堆叠面积图 | 与堆叠柱相同的完整原值。category 使用连续的 YYYY-MM-DD、YYYY-MM、YYYY-Q1、YYYY，或同年内的 1月、Q1 等标签。 |
| 帕累托图 | category 至少两个唯一类别，提供一列完整、非负、可加且合计为正的原值。图中稳定降序并推算累计占比，明细保留输入顺序。不得附加累计列。 |
| 气泡图 | 至少两个对象，label 引用唯一对象列，x、y、size 各含 field、name、unit，主指标单位跟随 y。size 严格为正，可按字段键供看板 KPI 引用。controls 的 value 按唯一对象标签定位。 |
| 堆叠与百分比堆叠 | 传同一单位的完整原值。百分比堆叠的显示轴为 %，还原、联动和核对保留原值。 |
| 矩形树图、热力图 | `category` 和 `group` 组成唯一键。矩形树图的 group 可省略。使用 group 时两个维度的标签均不得带首尾空白，避免同一分组被拆开。热力图中 null 或未提供的格子为空白，实测零保留。 |
| 日历热力图 | category 指向唯一的 YYYY-MM-DD 日期，series 仅含一个指标，至少一天有实测值。可选 range 为同年起止日期数组，含首尾。省略时取观测日期的最小、最大值。区间内缺行和 null 均显示未报，missing 只核对显式 null。 |
| 雷达图 | category 为 3–8 个评分项，series 为 1–3 个对象，min 和 max 指定所有轴共用的上下限。不得声明评分项可加，禁止跨项求和。 |
| 树形图 | path 依次引用单根到叶节点的 2–5 个层级列，提供 1–16 条唯一的完整路径。metric.unit 填“无量纲”，aggregation 填“无汇总”。不提供 series、数值或权重，不能用作 KPI 或合计来源。 |
| 旭日图 | path 按顺序引用三级层级列，series 仅含一个正值叶指标。至少两条唯一的完整路径。父级和整体从叶值计算，不附加合计行。 |
| 桑基图 | source、target 分别引用来源和去向列，series 仅含一个正值流量列。至少两条边，每对唯一，两端同名按角色区分。禁止从两端各自的数量推算流量。 |
| 分区设色地图 | map 固定为 us-states，category 引用[美国 50 州和华盛顿特区的 US-XX 编码](../charts/choropleth/SPEC.md#边界来源与编码)，每个编码最多一行。series 为一个指标，至少一个地区有实测值。省略区域和 null 均为未报，实测零着色。missing 只核对显式 null。 |
| 直方图 | `lower`、`upper` 指向分箱边界，`binUnit` 是横轴单位，唯一数值系列是频数。 |
| 箱线图、子弹图 | 按 series 的业务顺序声明五数或实际与目标。子弹图的实际值非负，目标值须为正。不要将这些列当作可加系列。 |
| 瀑布图、仪表盘图 | `totalLabel` 是推算末项的名称。仪表盘在 encoding 中给出实际量程 `min` 和 `max`。 |
| 甘特图 | `category`、`start`、`end` 分别引用任务与两个日期列，单位为天。没有数值列可供 KPI 或 checks 引用。 |
| 词云、漏斗图 | 先提供可核实的词权重或有序的阶段量。不要自行猜测分词、权重或转化路径。 |

## 布局和明细

`sidao-data` 保存业务 JSON。下载带布局的 HTML 另用 `sidao-layout` 保存显示状态，禁止在业务 JSON 中手写坐标。提取数据不返回浏览器偏好或手动布局。

明细表复用 dataset，无需新增字段。dimensionLabel 也用于分类表头。复合维度用空格和斜杠隔开，普通图按分类 / 系列，热力图按横轴分类 / 分组，矩形树图按父类 / 子项，树形图和旭日图按 path 层级逐一给出标签，桑基图按来源 / 去向。数值表头取 series 或 x、y、size 的 name。各列单位相同时在标题下统一标注，不同时在各列表头分别标注。直方图上下界沿用 binUnit。
