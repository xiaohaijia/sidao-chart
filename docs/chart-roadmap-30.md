# 思岛图表扩展与验收记录 · 21 → 30

**进度 · 30 / 30**　[堆叠面积图](../gallery/stacked-area.html)、[帕累托图](../gallery/pareto.html)、[气泡图](../gallery/bubble.html)、[日历热力图](../gallery/calendar-heatmap.html)、[雷达图](../gallery/radar.html)、[树形图](../gallery/tree.html)、[旭日图](../gallery/sunburst.html)、[桑基图](../gallery/sankey.html)、[分区设色地图](../gallery/choropleth.html) 已接入单图、看板及样例库。

**实施范围**　基于 V1.4.0 分三批交付，每批 3 个独立图表包。先用堆叠面积图跑通从校验到离线导出的全流程，同时核实地图边界来源。现有单图、无限画布和看板汇总组件保持原有职责，汇总组件不计入 30 种。

![九种候选图的离线试绘，每行对应一个开发批次](images/chart-roadmap-30.jpg)

上图使用模拟数据与虚构服务区，按项目配色在断网 Chromium 中用仓库自带的 ECharts 6.1.0 试绘。九张图均生成了 SVG，未发现 NaN 或 Infinity。试绘验证了基础图形能力，实际接入进度见页首。

## 选择依据

- **使用频率**　[Tableau Research 论文第 8 页](https://www.tableau.com/sites/default/files/2024-12/Analyzing_Dashboard_Design_in_the_Wild.pdf#page=8)统计了 25,620 个看板。柱图出现在约 60% 的看板中，折线和地图各约 25%，表格约 24%。桑基、瀑布等特殊图形合计出现于不足 0.5% 的看板。一个看板可含多种图。这份样本支持优先解决基础比较和地理分布问题，无法推算 ECharts 或思岛用户的使用率。
- **产品覆盖**　对照 [ECharts 图形能力](https://echarts.apache.org/zh/feature.html)、[Quick BI 图表清单](https://help.aliyun.com/zh/quick-bi/user-guide/combined-calculation/)、[Power BI 气泡图](https://learn.microsoft.com/zh-cn/power-bi/visuals/power-bi-visualization-scatter)及 [Tableau 帕累托图](https://help.tableau.com/current/pro/desktop/zh-cn/pareto.htm)，从多款工具提供的能力中筛候选。官方文档证明支持情况，未找到可核验的 ECharts 全量使用排名。
- **项目缺口**　[现有选型表](../references/chart-selection.md)已覆盖基础比较、趋势、构成、分布、转化和目标。新增类型要有自己的业务问题、输入约束和读数方式。优先考虑能直接读常见业务表的图，其次考虑需要新数据结构或外部资源的图。阶段顺序综合了收益、开发依赖和离线成本。

## 第一批 · 24 种，先补经营分析

| 编号与类型 | 适用问题与输入表头 | 实现与选型边界 | 核心验收 |
| --- | --- | --- | --- |
| 22 堆叠面积图 `stacked-area` | 总销量走势由哪些渠道推动？月份、门店销量、电商销量、团购销量 | [line + stack + areaStyle](https://echarts.apache.org/handbook/zh/how-to/chart-types/line/stacked-line/)。连续有序期间，2–6 个互斥、完整、同单位非负系列。离散分组用堆叠柱 | 当月 13、9、4 万件合计 26 万件，锁定任一渠道仍保留总量。缺期、缺项、平均数或比率不能直接堆叠 |
| 23 帕累托图 `pareto` | 优先处理哪几类投诉能覆盖八成问题？原因、投诉件数 | `bar + line` 双轴。单列可加原值稳定降序，派生累计占比。已有组合图用于两列独立指标 | 42、25、15、10、5、3 的前三项累计 82%，末项 100%。并列保留输入顺序，拒绝负数、缺报及零分母。80% 仅作读数示例 |
| 24 气泡图 `bubble` | 客流和订单相近时，哪家门店销售额更大？门店、客流、订单、销售额 | [scatter + symbolSize](https://echarts.apache.org/handbook/zh/how-to/chart-types/scatter/basic-scatter/)。同一对象同一期间的三项完整观测，按 size 字段映射面积。只看两个数用散点 | 门店 01 和 07 的销售额为 10 和 40 万元，气泡直径比为 1∶2，三列单位独立。首版要求规模为正，遇零明确提示并保留原始记录供重新选图 |

**第一批实现**　[堆叠面积图](../charts/stacked-area/option.js)与两种堆叠柱图共用[逐行合计和占比计算](../assets/shared/stacks.js)，保留零基线和直线连接。[帕累托图](../charts/pareto/option.js)仅调整绘图顺序，明细保留原序。气泡图与散点图共用[坐标和读数模块](../assets/shared/points.js)。[构建器](../scripts/build_html.py)按需嵌入共享模块。

## 第二批 · 27 种，增加日历、多维比较与层级

| 编号与类型 | 适用问题与输入表头 | 实现与选型边界 | 核心验收 |
| --- | --- | --- | --- |
| 25 日历热力图 `calendar-heatmap` | 哪些具体日期出现客流高峰？日期、到店人次 | [calendar + heatmap](https://github.com/apache/echarts-doc/blob/master/zh/option/component/calendar.md)。首版支持同一自然年内的起止日，周一起排。星期与时段交叉汇总仍用普通热力图 | 2024-02-29 可读，2025-02-29 和重复日期被拒绝。未报、实测零、范围外三种状态可分辨，窄屏按月分段并共用色阶 |
| 26 雷达图 `radar` | 哪些服务维度表现不均衡？评分项、一店得分、二店得分 | [radar](https://github.com/apache/echarts-doc/blob/master/zh/option/series/radar.md)。3–8 个评分项、1–3 个对象，统一量程与优劣方向。需要精确排名用分组柱 | 百分制的 0 和 100 均可读，101 拒绝。锁定门店不改刻度，不自动将金额、时长、比率混合归一，也不按多边形面积排名 |
| 27 树形图 `tree` | 哪个小组归属哪个部门？总部、部门、小组 | [tree](https://github.com/apache/echarts-doc/blob/master/zh/option/series/tree.md)。每行一条从根到叶的路径，首版单根、固定深度，无须数值。需要比较规模时选矩形树图 | 不同部门的同名小组各自保留。重复路径、多根、空层拒绝。打印完整展示路径，明细可核对，不虚构权重 |

**第二批实现**　已在[层级模块](../assets/shared/hierarchy.js)按 `encoding.path` 的列键顺序生成节点，用完整路径标识节点。树形图首版支持 2–5 层、最多 16 条完整路径，第三批的旭日图复用该模块。树形图按无数值列处理，沿用公共 `metric` 元数据，明确“无量纲、无汇总”，隐藏多余的单位提示。首版关闭折叠和下钻，避免屏幕与打印范围不一致。

## 第三批 · 30 种，处理多层构成、流向和空间分布

| 编号与类型 | 适用问题与输入表头 | 实现与选型边界 | 核心验收 |
| --- | --- | --- | --- |
| 28 旭日图 `sunburst` | 某单品占直属子类和全部销售额的份额各是多少？品类、子类、单品、销售额 | [sunburst](https://echarts.apache.org/zh/option.html#series-sunburst)。复用路径构树，首版三层、正值叶节点，父值由叶汇总。两层规模比较沿用矩形树图 | 叶值 12、9 的父级为 21。若总体 100，首项占父级 57.1%、总体 12%。拒绝合计行与叶明细混算，提示框显示完整路径 |
| 29 桑基图 `sankey` | 渠道订单分别流向哪些履约方式？来源、去向、订单数 | [sankey](https://github.com/apache/echarts-doc/blob/master/zh/option/series/sankey.md)。首版只做两列节点、单向正流量。必须有真实配对流量，只有阶段总量时考虑漏斗 | 搜索到自取 28、到快递 12，搜索合计 40。按两端分别汇总都等于总订单量，拒绝重复边、空端点及负值。两端同名按所属列区分 |
| 30 分区设色地图 `choropleth` | 相邻州的配送准时率是否接近？区域编码、准时率 | [map + visualMap](https://github.com/apache/echarts-doc/blob/master/zh/option/series/map.md)。首版内嵌美国州级边界，用稳定编码连接。优先展示率或密度，精确排名用横条 | 未匹配编码、重复编码逐条报错。边界有而数据缺失的区域显示未报，0% 有独立读数。首次打开、导出、下载副本再打开均无网络请求 |

**边界资源核查**　首批调研时仓库尚无内置边界。[阿里云 GeoAtlas 文档](https://help.aliyun.com/zh/datav/datav-7-0/user-guide/datav-geoatlas-widgets/)说明相关数据仅供学习和交流。第三批采用允许电子分发的 [Natural Earth 数据](https://www.naturalearthdata.com/about/terms-of-use/)，通过 [registerMap](https://echarts.apache.org/zh/api.html#echarts.registerMap) 注册本地资源。报表 JSON 只接受预定义标识 `us-states`。

**第三批实现**　地图采用 [Natural Earth 5.1.1](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-1-states-provinces/) 的美国州级边界，使用 US-XX 编码匹配 50 州与华盛顿特区，具体范围和来源见[地图规范](../charts/choropleth/SPEC.md)。边界文件约 60 KiB，仅在使用地图时嵌入。阿拉斯加、夏威夷移位显示，较小地区补充文本读数。原候补哑铃图未纳入本批。

## 接入和验收

1. **协议与明细**　保留 `schemaVersion: "1.0"` 的公共外层与既有 21 种输入。扩展各包的 `encoding` 和 [校验器](../scripts/validate.py)。气泡图新增 `size` 后仍用 y 作为主指标，不能把原逻辑的“最后一列”当成 y。补齐路径、流向、区域键的校验及[明细表头](../assets/shared/details.js)。派生累计百分比、父项、节点合计不重复写入源表，也不供 KPI 再次求和。
2. **逐包交付**　遵循[扩展指南](../references/chart-authoring.md)，每包提供 SPEC、schema、example 和 option。先确定真实输入表头与业务口径，用标注清楚的模拟样例做回归。更新 [样例入口](../assets/shared/gallery.js)、[选型表](../references/chart-selection.md)、[数据协议](../references/data-contract.md)、README、SKILL 和 PRD 的当期数量与截图，保留历次验收记录。
3. **逐批验收**　对齐 [PRD](../PRD.md) 的 R05–R12 及 A07–A09、A12、A16、A20–A26。每包覆盖一个可复核读数、一个错误输入、列重排和适用的锁定交互。测试单图和看板、明细、断网副本、SVG、横竖 A4。单图覆盖 1440、792 和 390 像素三档宽度。三批完成后的样例 HTML 数分别为 26、29、32，含索引和示例看板。另用全部样例临时组装 30 图压力测试看板，日常看板继续按业务问题选图。
4. **发布前核对**　按扩展指南执行样例重建、构建一致性检查、协议和离线浏览器测试，重截 README 缩略图。记录同一设备下从 21 到 30 图的首屏耗时、导出耗时和 HTML 大小，定位明显退化。复测入口见 [test_contract.py](../tests/test_contract.py)、[library.cjs](../tests/library.cjs)、[edge_cases.cjs](../tests/edge_cases.cjs) 和 [layout-details.cjs](../tests/layout-details.cjs)。

### 最终复核

- **占比读数**　旭日图、桑基图、帕累托图和堆叠图等共用十进制计算。保留精确分子、分母到显示时再舍入。3 / 2,000 显示 0.2%，仍有极小余量时显示大于 99.9%，只有相等才显示 100.0%。见[边界回归](../tests/edge_cases.cjs)。
- **代码与资源**　[构建器](../scripts/build_html.py)按需嵌入共享模块。移除帕累托图的舍入补丁和桑基图节点的原始流量副本，合并标签校验。增加[模块与地图编码检查](../tests/test_contract.py)，同时核对边界文件、示例和编码表。
- **显示一致性**　新增 9 个示例分别反转列键和每行数据，在 1280、390、320 像素宽度下比对绘图区 SVG。27 组均一致。全量验收结果见 [PRD](../PRD.md#6-验收与回归)。
- **设计复查**　30 种图表全部纳入[统一布局回归](../tests/offline.cjs)。普通热力图、日历热力图与分区设色地图共用[连续色阶](../references/design/colors.md#连续色阶)，并核对导出 SVG 中的两端单位。合并重复的比率、均值及布局测试，保留实测零、缺报、精度、布局保存和打印等边界用例。

### 看板实测

将各包的首个示例各放一次，比较 21 图基线（`43a7e1a`）与 30 图开发版（`5f55e45`）。使用同一台电脑上的断网 Chromium，视口为 1280 × 860，开启减少动态效果。交替打开两个本地 HTML，预热一轮后取三轮中位数。首屏从导航开始计时，等字体就绪后再等两帧，并核对全部图表已生成 SVG。PDF 计时包含整份看板的打印渲染。

| 看板 | HTML 字节数 | 首屏 | 导出 PDF |
| --- | ---: | ---: | ---: |
| 21 图 | 1,306,695 | 152 ms | 210 ms |
| 30 图 | 1,410,341 | 229 ms | 271 ms |

增加 9 张图后，HTML 增大 7.9%，首屏增加 77 ms，导出增加 61 ms。两组图表数量和内容不同，结果只反映本机加载这两份样例的开销。

## 暂缓项与调整条件

- **普通饼图、玫瑰图、象形柱图**与环形图或柱图的业务问题重合，作为后续样式评估。表格已有原值明细入口，透视表需另行定义行列聚合。
- **K 线图**等收到开、高、低、收数据需求再排。**关系图、平行坐标、主题河流图**等先收集多对多网络、高维筛选或主题演变的实际案例。
- 每批结束回看用户主动提出却无法作图的问题、缺少的输入字段及现有替代图损失了什么信息。后续按真实数据和使用反馈评估新增图表。
