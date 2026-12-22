# 思岛图表 · Sidao Chart

**把 Excel、CSV、JSON 或一段带数字的文字，做成能离线打开的交互式 HTML 报表。**

思岛图表是基于 Apache ECharts 的 Agent Skill。告诉 Agent 你想回答的问题，选择单图或看板，它会核对数据、选择图表，按统一的配色和版式出图。比如只给今年销售额却要求计算同比，它会先指出缺少去年同期数据。

[浏览 30 种图表](#图表库) · [安装](#安装) · [试用示例](#试用示例) · [查看与分享](#查看与分享)

| 单图表页面 · 讲清一个重点 | 无限画布看板 · 对照多个指标 |
| :---: | :---: |
| ![单图对比三款产品的季度销售额](docs/images/single.png) | ![销售看板展示全年指标、季度对比、产品占比、走势与增速](docs/images/canvas.png) |

**只看效果无需安装。** [下载仓库 ZIP](https://github.com/xiaohaijia/sidao-chart/archive/refs/heads/main.zip) 并解压，用浏览器打开 `gallery/index.html` 试用全部图表，或打开 `gallery/canvas.html` 体验销售看板。

## 图表库

以下是 30 种图表的极简模式截图，使用演示数据。点击图片可放大，点击图表名称可查看适用场景、数据要求和示例。每种图都能单独展示，也能组合成看板。

### 比较与排名

| [柱状图](charts/bar/SPEC.md) | [横向条形图](charts/horizontal-bar/SPEC.md) | [分组柱状图](charts/grouped-bar/SPEC.md) |
| :---: | :---: | :---: |
| [![柱状图示例，三款产品四个季度的销售额对比](docs/images/charts/bar.jpg)](docs/images/charts/bar.jpg) | [![横向条形图示例，各地区实收销售额从高到低排列](docs/images/charts/horizontal-bar.jpg)](docs/images/charts/horizontal-bar.jpg) | [![分组柱状图示例，每个季度新老客户的订单量并排比较](docs/images/charts/grouped-bar.jpg)](docs/images/charts/grouped-bar.jpg) |
| 各季度哪款产品卖得最好？ | 哪个区域的销售额最高？ | 新老客户的订单量相差多少？ |

### 趋势与增速

| [折线图](charts/line/SPEC.md) | [面积图](charts/area/SPEC.md) | [柱线组合图](charts/combo/SPEC.md) |
| :---: | :---: | :---: |
| [![折线图示例，三款产品的季度销售趋势](docs/images/charts/line.jpg)](docs/images/charts/line.jpg) | [![面积图示例，月度访问量的起伏与规模](docs/images/charts/area.jpg)](docs/images/charts/area.jpg) | [![柱线组合图示例，季度销售额和环比增速的双轴对照](docs/images/charts/combo.jpg)](docs/images/charts/combo.jpg) |
| 哪些产品的销售额逐季增长？ | 全年访问量在哪个月达到峰值？ | 销售额上涨时，增速也在加快吗？ |

### 总量与占比

| [堆叠柱状图](charts/stacked-bar/SPEC.md) | [百分比堆叠柱状图](charts/percent-stacked-bar/SPEC.md) | [环形图](charts/donut/SPEC.md) |
| :---: | :---: | :---: |
| [![堆叠柱状图示例，各季度的销售总额按渠道堆叠](docs/images/charts/stacked-bar.jpg)](docs/images/charts/stacked-bar.jpg) | [![百分比堆叠柱状图示例，以每季度销售额为分母比较渠道份额](docs/images/charts/percent-stacked-bar.jpg)](docs/images/charts/percent-stacked-bar.jpg) | [![环形图示例，三款产品的全年销售占比和销售总额](docs/images/charts/donut.jpg)](docs/images/charts/donut.jpg) |
| 各渠道分别贡献了多少销售额？ | 官网销售占比如何变化？ | 各产品占全年销售额的几成？ |

### 层次与变化

| [矩形树图](charts/treemap/SPEC.md) | [瀑布图](charts/waterfall/SPEC.md) | [漏斗图](charts/funnel/SPEC.md) |
| :---: | :---: | :---: |
| [![矩形树图示例，品类和商品两层销售构成](docs/images/charts/treemap.jpg)](docs/images/charts/treemap.jpg) | [![瀑布图示例，上年利润经各项增减得到本年利润](docs/images/charts/waterfall.jpg)](docs/images/charts/waterfall.jpg) | [![漏斗图示例，从新客访问到完成支付的各阶段人数](docs/images/charts/funnel.jpg)](docs/images/charts/funnel.jpg) |
| 各品类中哪些商品贡献最大？ | 哪些增减项影响了本年利润？ | 从访问到支付，哪一步流失最多？ |

### 分布与差异

| [直方图](charts/histogram/SPEC.md) | [箱线图](charts/boxplot/SPEC.md) | [散点图](charts/scatter/SPEC.md) |
| :---: | :---: | :---: |
| [![直方图示例，不同配送时长区间的订单数](docs/images/charts/histogram.jpg)](docs/images/charts/histogram.jpg) | [![箱线图示例，各门店服务时长的中位数与分布范围](docs/images/charts/boxplot.jpg)](docs/images/charts/boxplot.jpg) | [![散点图示例，十二家门店的客流量与订单量配对观测](docs/images/charts/scatter.jpg)](docs/images/charts/scatter.jpg) |
| 配送用时最集中在哪个区间？ | 哪家门店的服务时长波动更大？ | 客流量高的门店订单也多吗？ |

### 经营分析

| [堆叠面积图](charts/stacked-area/SPEC.md) | [帕累托图](charts/pareto/SPEC.md) | [气泡图](charts/bubble/SPEC.md) |
| :---: | :---: | :---: |
| [![堆叠面积图示例，门店、电商与团购的月度销量](docs/images/charts/stacked-area.jpg)](docs/images/charts/stacked-area.jpg) | [![帕累托图示例，各类投诉件数及累计占比](docs/images/charts/pareto.jpg)](docs/images/charts/pareto.jpg) | [![气泡图示例，客流与订单量对应的圆面积表示销售额](docs/images/charts/bubble.jpg)](docs/images/charts/bubble.jpg) |
| 哪些渠道推动了销量增长？ | 哪几类原因合计占到八成投诉？ | 客流和订单量相近时，哪家店销售额更高？ |

### 日历、评分与层级

| [日历热力图](charts/calendar-heatmap/SPEC.md) | [雷达图](charts/radar/SPEC.md) | [树形图](charts/tree/SPEC.md) |
| :---: | :---: | :---: |
| [![日历热力图示例，一季度每日到店人次](docs/images/charts/calendar-heatmap.jpg)](docs/images/charts/calendar-heatmap.jpg) | [![雷达图示例，两家门店的五项服务评分](docs/images/charts/radar.jpg)](docs/images/charts/radar.jpg) | [![树形图示例，总部、部门与业务小组的隶属关系](docs/images/charts/tree.jpg)](docs/images/charts/tree.jpg) |
| 哪些日期客流最高，哪天未报？ | 两家店各自的服务强项是什么？ | 每个小组归哪个部门管理？ |

### 多层构成、流向与地图

| [旭日图](charts/sunburst/SPEC.md) | [桑基图](charts/sankey/SPEC.md) | [分区设色地图](charts/choropleth/SPEC.md) |
| :---: | :---: | :---: |
| [![旭日图示例，品类、子类与单品的三级销售额](docs/images/charts/sunburst.jpg)](docs/images/charts/sunburst.jpg) | [![桑基图示例，获客渠道与订单履约方式](docs/images/charts/sankey.jpg)](docs/images/charts/sankey.jpg) | [![分区设色地图示例，美国各州和华盛顿特区的模拟配送准时率](docs/images/charts/choropleth.jpg)](docs/images/charts/choropleth.jpg) |
| 哪些单品在本类中贡献较大？ | 搜索带来的订单有多少选择了到店自取？ | 哪些地区的准时率较高？ |

地图首版内置美国 50 州和华盛顿特区的 [Natural Earth 边界](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-1-states-provinces/)，使用 [US-XX 编码](charts/choropleth/SPEC.md#边界来源与编码)匹配。只在使用地图时嵌入边界，可断网查看和分享。

### 业绩与目标

| [关键指标卡](charts/kpi-card/SPEC.md) | [仪表盘图](charts/gauge/SPEC.md) | [子弹图](charts/bullet/SPEC.md) |
| :---: | :---: | :---: |
| [![关键指标卡示例，最新月份的活跃用户数与历史走势](docs/images/charts/kpi-card.jpg)](docs/images/charts/kpi-card.jpg) | [![仪表盘图示例，零售业务的年度目标达成率](docs/images/charts/gauge.jpg)](docs/images/charts/gauge.jpg) | [![子弹图示例，各区域实际销售额与目标标线对比](docs/images/charts/bullet.jpg)](docs/images/charts/bullet.jpg) |
| 最近一个月有多少活跃用户？ | 年度目标完成了多少？ | 哪些区域超额完成销售目标？ |

### 时段、排期与关键词

| [热力图](charts/heatmap/SPEC.md) | [甘特图](charts/gantt/SPEC.md) | [词云](charts/wordcloud/SPEC.md) |
| :---: | :---: | :---: |
| [![热力图示例，按星期和时段展示到店客流](docs/images/charts/heatmap.jpg)](docs/images/charts/heatmap.jpg) | [![甘特图示例，新品发布任务的起止日期与重叠时段](docs/images/charts/gantt.jpg)](docs/images/charts/gantt.jpg) | [![词云示例，按出现频次显示用户反馈关键词](docs/images/charts/wordcloud.jpg)](docs/images/charts/wordcloud.jpg) |
| 一周中哪些时段客流最密集？ | 哪些发布任务的日期重叠？ | 用户反馈中哪些词最常出现？ |

## 安装

生成报表需要能加载本地技能、读写工作区并运行 Python 3.9 或更高版本的 Agent。请在实际运行脚本的环境中安装。只看生成的 HTML，用浏览器即可。

### 让 Agent 安装

把下面这段话发给 Agent。已下载 ZIP 时，先解压并打开文件夹，把第一行换成「请从当前文件夹安装思岛图表」。

```text
请从 https://github.com/xiaohaijia/sidao-chart 安装思岛图表。
先检查当前工具能否加载 sidao-chart。已安装就告诉我所在目录，避免重复安装或覆盖。
否则将完整仓库放入当前工具的个人技能目录，仓库根目录就是技能根目录。
用独立 Python 环境安装 scripts/requirements.txt 中的依赖。
用同一解释器运行 scripts/build_html.py，把 charts/bar/example.json
生成到临时目录下的 sidao-demo.html，告诉我技能和示例的路径。
```

### 按工具选择目录和调用方式

个人目录和项目目录任选一个。多个工具共用同一份安装时，先检查各自实际加载的路径。日常可以直接说「请用思岛图表把这份表做成报表」。没有自动匹配时，可按下表指定技能。

| 工具 | 个人目录 | 项目目录 | 调用或检查 |
| --- | --- | --- | --- |
| [Claude Code](https://code.claude.com/docs/en/skills) | `~/.claude/skills/` | `.claude/skills/` | 输入 `/sidao-chart` 后写需求 |
| [Codex](https://developers.openai.com/codex/skills/) | `~/.agents/skills/` | `.agents/skills/` | 在 CLI 或 IDE 中用 `$sidao-chart` 指定 |
| [Cursor](https://cursor.com/docs/context/skills) | `~/.cursor/skills/` | `.cursor/skills/` | 在 Agent 对话里输入 `/`，搜索并选择技能 |
| [Gemini CLI](https://geminicli.com/docs/cli/skills/) | `~/.gemini/skills/` | `.gemini/skills/` | 用自然语言点名，按提示确认启用。用 `/skills list` 检查 |
| [GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/create-skills) | `~/.copilot/skills/` | `.github/skills/` | 输入 `/sidao-chart`，或用 `/skills get sidao-chart` 检查 |
| [Kimi Code CLI](https://moonshotai.github.io/kimi-cli/en/customization/skills.html) | `~/.kimi/skills/` | `.kimi/skills/` | 输入 `/skill:sidao-chart` 后写需求 |
| [OpenCode](https://opencode.ai/docs/skills/) | `~/.config/opencode/skills/` | `.opencode/skills/` | 在对话中请 Agent 加载 `sidao-chart` |

Claude Code、Codex 和 Gemini CLI 已通过本地技能发现测试。其余四款已验证目录下的脚本，客户端调用方式见表中官方文档。详见[验收记录](PRD.md#6-验收与回归)。

### 手动安装

把完整仓库放到所选目录下，确认路径为 `…/skills/sidao-chart/SKILL.md`。用 ZIP 安装时，将解压后的顶层文件夹改名为 `sidao-chart`，跳过下面的 `git clone`。按所用工具替换命令中的父目录，再从可写的工作目录运行。

<details>
<summary>macOS / Linux 终端命令</summary>

例如 Claude Code 个人安装用 `parent="$HOME/.claude/skills"`。

```sh
parent="$HOME/.agents/skills"
skill="$parent/sidao-chart"
git clone https://github.com/xiaohaijia/sidao-chart.git "$skill"
python3 -m venv "$skill/.venv"
"$skill/.venv/bin/python" -m pip install -r "$skill/scripts/requirements.txt"
"$skill/.venv/bin/python" -B "$skill/scripts/build_html.py" \
  "$skill/charts/bar/example.json" ./sidao-demo.html
```

</details>

<details>
<summary>Windows PowerShell 命令</summary>

例如 Gemini CLI 个人安装用 `$parent = Join-Path $HOME ".gemini/skills"`。

```powershell
$parent = Join-Path $HOME ".agents/skills"
$skill = Join-Path $parent "sidao-chart"
git clone https://github.com/xiaohaijia/sidao-chart.git "$skill"
py -3 -m venv "$skill/.venv"
$python = Join-Path $skill ".venv/Scripts/python.exe"
& $python -m pip install -r "$skill/scripts/requirements.txt"
& $python -B "$skill/scripts/build_html.py" "$skill/charts/bar/example.json" ./sidao-demo.html
```

</details>

<details>
<summary>验证、排错与更新</summary>

- **验证安装**　用浏览器打开 `sidao-demo.html`，应看到季度销售柱状图。输出文件重名时换一个文件名。
- **找不到技能**　检查解压目录是否多套了一层，刷新技能或重开会话。也可直接请 Agent 读取技能目录里的 [SKILL.md](SKILL.md)。
- **缺少依赖**　构建需要 `jsonschema`，读取 Excel 还需要 `openpyxl`。运行脚本时应使用安装[依赖](scripts/requirements.txt)的同一解释器。
- **更新**　独立克隆且无本地修改时，在技能目录运行 `git pull --ff-only`。ZIP 安装请先备份自定义内容，再用新版完整目录替换。更新后重新核对依赖并生成示例。

</details>

## 试用示例

直接告诉 Agent 你要单图还是看板。没有指定时，它会先询问。只有明确要求演示时才使用模拟数据。

### 用几行数字生成单图

```text
请用思岛图表（sidao-chart）生成单图表页面，按季度对比三款产品的销售额。
以下是 2024 年演示数据，单位为万元，每行按 Q1、Q2、Q3、Q4 排列。
产品 A：750、630、860、1020
产品 B：520、680、720、760
产品 C：260、380、430、480
请标出最高的一项和全年合计，保存为「季度销售对比.html」。
```

可核对的结果是 **Q4 产品 A 最高，销售额为 1,020 万元**，三款产品全年合计 **7,490 万元**。

### 用表格生成经营看板

支持 Excel（`.xlsx`、`.xlsm`）、CSV、TSV、JSON 和粘贴的表格。附上文件，或告诉 Agent 文件在工作区的位置。

```text
请用思岛图表（sidao-chart）处理「销售明细.xlsx」，做一份无限画布看板。
读取「订单明细」表，每行是一笔订单，按下单日期、产品和实收金额（元）分析。
我想看全年实收总额、每月走势和各产品占比。请核对三处的合计是否一致。
```

<details>
<summary>更多示例 · 计算整体到课率、查询公开数据、更新已有报表</summary>

**计算整体到课率**　两个组的分母不同，整体到课率按到课人数之和除以报名人数之和计算。本例为 58 ÷ 120，约 48.33%。

```text
请用思岛图表生成无限画布看板。甲组报名 100 人、到课 40 人，乙组报名 20 人、到课 18 人。
两组互斥，统计口径相同，签到总表有 58 人。首屏展示两组对比，另列整体到课率。
```

**查询公开数据**　需要联网或提供可核实的来源文件。

```text
请用思岛图表（sidao-chart）整理国家统计局发布的 1976—2025 年中国年末人口数据，
用单图表页面展示 50 年的变化，注明统计范围、单位和原始出处。
遇到无法核实的年份，先告诉我。
```

**更新本版生成的报表**　附上已有 HTML。重新生成会另存新文件，按新报表设置布局。需要更细的数据时，请一并提供原始表格。

```text
请用思岛图表（sidao-chart）读取「季度销售对比.html」中的演示数据，
将 Q4 产品 A 的销售额更正为 1050 万元，重新核算合计和结论。
继续使用单图表页面，另存为「季度销售对比-修订版.html」。
```

</details>

## 查看与分享

| 操作 | 使用方法 |
| --- | --- |
| 演示单图 | 按 `M` 切换极简模式。点击图例锁定系列，点击右下角查看统计口径与来源。 |
| 查看数据明细 | 单图点击底栏「数据明细」，点击图下的统计口径可单独展开来源说明。看板点击画板右上角的表格图标或图表下方的来源文字。每页最多 50 行，缺失值用破折号表示，实测零保留为 0。 |
| 浏览看板 | 双击画板或点聚焦按钮放大，按 `Esc` 返回，按 `0` 全览。点击底部排版锁，拖动画板时只平移画布。 |
| 调整与恢复布局 | 解锁后拖动画板，拖动右下角调整尺寸。位置、尺寸、层级、背景和锁定状态会自动保存在当前浏览器。通过「排版 → 恢复默认布局」可回到文件自带的排版。 |
| 关于作者 | 点击底栏最右侧的「作者」（窄屏为人像图标），可前往[思岛图表 GitHub 仓库](https://github.com/xiaohaijia/sidao-chart)或[陈思岛的个人官网](https://chenip.cn/)。 |
| 分享与打印 | 选择「排版 → 下载带布局的看板」保存独立 HTML 副本。图表可导出 SVG，报表可用 A4 打印或另存为 PDF。 |

移动文件、切换浏览器或清除网站数据可能导致本机排版无法恢复。重要布局请下载副本。临时缩放、聚焦、图例高亮和 A4 参考线不会写入副本。

> **分享前请脱敏。** 收件人可以读取 HTML 内嵌的展示数据。请先移除无关明细和敏感信息。

## 进一步了解

[产品需求与版本范围](PRD.md) · [从 21 种扩展到 30 种的验收记录](docs/chart-roadmap-30.md#最终复核) · [Skill 工作规范](SKILL.md) · [图表选型](references/chart-selection.md) · [报表数据结构](references/data-contract.md) · [新增图表指南](references/chart-authoring.md)
