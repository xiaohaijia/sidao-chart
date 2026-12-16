# 思岛图表 · Sidao Chart

**把一份表格或几行数字，做成一个能离线打开的交互式 HTML 报表。**

思岛图表是一个基于 Apache ECharts 的可视化技能，适用于支持 Agent Skills 和本地脚本的工具。你告诉 Agent 想看什么，选好页面形式，它会核对数据、选择图表，再用统一的配色和版式生成报表。下次月报换一批数据，就能沿用同一套风格，无需手写图表配置。

| 单图表页面 · 汇报一个重点 | 无限画布看板 · 从多个角度复盘 |
| :---: | :---: |
| ![单图展示三款产品在四个季度的销售额对比](docs/images/single.png) | ![画布并排展示销售指标、季度对比、产品占比、趋势与增速](docs/images/canvas.png) |
| 哪款产品在哪个季度卖得最好？ | 全年卖了多少？各产品占多少？增长集中在哪个季度？ |

**先看效果，无需安装。** [下载仓库 ZIP](https://github.com/xiaohaijia/sidao-chart/archive/refs/heads/main.zip) 并解压，双击 `gallery/index.html` 浏览 21 种图表，或打开 `gallery/canvas.html` 体验看板。上面两张截图来自同一组销售演示数据。

## 它能帮你做什么

- **从问题选图。** 例如，按地区做销售排名用横向条形图，比较各季度渠道份额用百分比堆叠柱状图，安排项目周期用甘特图。每种图都有独立的数据要求，详见[选型表](references/chart-selection.md)。
- **在出图前发现数据缺口。** 缺报会和零值分开处理。例如只给了今年的销售额，却要求计算同比，Agent 会指出还缺去年同期数据。只有明确要求演示时才使用模拟数据，并在报表中标注。
- **把报表直接发给同事。** 图表、样式和展示数据都在一个 HTML 文件里。收件人用浏览器就能查看、交互、导出 SVG 或打印 A4，无需安装 Agent、Python 或部署服务器。

## V1.3 重点改进

- **先核实口径。** 整体率按原始分子、分母分别汇总。直接累加百分比或千分比时会提示改用原始数量。提供独立合计、关键分类值或缺失数时，可在生成前比对并指出差额。数据范围、来源和结论仍需逐项核实。
- **先看重点。** 看板可以指定打开时聚焦的主图，窄屏聚焦时可滚动查看密集内容。A4 流式打印尽量保留同排双图。
- **试用提示词**　“做一张无限画布看板。甲组报名 100 人、到课 40 人，乙组报名 20 人、到课 18 人。两组互斥且口径相同，签到总表有 58 人。打开先看两组对比，另列整体到课率。”

维护已有 JSON 时请注意，汇总 KPI 的 sum、mean 和 ratio 现在要求显式确认来源字段的可加性，见[数据协议](references/data-contract.md)。其他字段及 21 个图表包仍按各自规范使用。

## 图表库

21 种图表均可独立生成，也可放到无限画布。下表链接指向包内规范和示例，在本地打开 `gallery/index.html` 可以按类别筛选和预览。

| 分析目的 | 图表 |
| --- | --- |
| 比较与排名 | [柱状图](charts/bar/SPEC.md)、[横向条形图](charts/horizontal-bar/SPEC.md)、[分组柱状图](charts/grouped-bar/SPEC.md) |
| 构成与层次 | [堆叠柱状图](charts/stacked-bar/SPEC.md)、[百分比堆叠柱状图](charts/percent-stacked-bar/SPEC.md)、[环形图](charts/donut/SPEC.md)、[矩形树图](charts/treemap/SPEC.md) |
| 走势与变化 | [折线图](charts/line/SPEC.md)、[面积图](charts/area/SPEC.md)、[柱线组合图](charts/combo/SPEC.md)、[瀑布图](charts/waterfall/SPEC.md) |
| 关系与分布 | [散点图](charts/scatter/SPEC.md)、[热力图](charts/heatmap/SPEC.md)、[直方图](charts/histogram/SPEC.md)、[箱线图](charts/boxplot/SPEC.md) |
| 转化与目标 | [漏斗图](charts/funnel/SPEC.md)、[关键指标卡](charts/kpi-card/SPEC.md)、[仪表盘图](charts/gauge/SPEC.md)、[子弹图](charts/bullet/SPEC.md) |
| 排期与文本 | [甘特图](charts/gantt/SPEC.md)、[词云](charts/wordcloud/SPEC.md) |

- 关键指标卡可以单独展示最新值与走势。看板也能从其他图表汇总多个指标。
- 甘特图按日历天展示，矩形树图支持一层或两层。词云需要可核实的词权重。
- 直方图和箱线图可以从原始明细计算，只有均值或总数时无法还原分布。

## 选择你的 Agent

先确认当前会话能加载本地技能、读取项目文件、运行 Python 3.9 或更高版本，并将 HTML 写入工作区。只看成品不需要安装。查询公开数据还需要联网或可核实的来源文件。

**日常使用可以直接说「请用思岛图表（sidao-chart）把这份表做成报表」。** 如果工具没有自动匹配，再用下表的方式指定技能。表中列出的是本地工具的安装父目录，个人和项目范围选一个即可。点击工具名称可查看官方说明。

| 工具 | 个人目录 | 项目目录 | 调用或检查 |
| --- | --- | --- | --- |
| [Claude Code](https://code.claude.com/docs/en/skills) | `~/.claude/skills/` | `.claude/skills/` | 输入 `/sidao-chart` 后写需求 |
| [Codex](https://developers.openai.com/codex/skills/) | `~/.agents/skills/` | `.agents/skills/` | 在 CLI 或 IDE 中用 `$sidao-chart` 指定 |
| [Cursor](https://cursor.com/docs/context/skills) | `~/.cursor/skills/` | `.cursor/skills/` | 在 Agent 对话里输入 `/`，搜索并选择技能 |
| [Gemini CLI](https://geminicli.com/docs/cli/skills/) | `~/.gemini/skills/` | `.gemini/skills/` | 用自然语言点名，按提示确认启用。用 `/skills list` 检查 |
| [GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/create-skills) | `~/.copilot/skills/` | `.github/skills/` | 输入 `/sidao-chart`，或用 `/skills get sidao-chart` 检查 |
| [Kimi Code CLI](https://moonshotai.github.io/kimi-cli/en/customization/skills.html) | `~/.kimi/skills/` | `.kimi/skills/` | 输入 `/skill:sidao-chart` 后写需求 |
| [OpenCode](https://opencode.ai/docs/skills/) | `~/.config/opencode/skills/` | `.opencode/skills/` | 在对话中请 Agent 加载 `sidao-chart` |

**验证范围**　已在上述七种个人目录结构下测试 Excel 读取和两种页面的生成、回读。Claude Code、Codex 和 Gemini CLI 还通过了客户端本地技能发现测试。其余四款的安装和调用方式依据官方文档整理，详见[验收记录](PRD.md#6-验收与回归)。

**同时用多个工具时，先检查有没有现成的安装。** 上表中的 Codex、Cursor、Gemini CLI、GitHub Copilot CLI 和 OpenCode 均可读取 `~/.agents/skills/`。Kimi Code CLI 也可读取该目录，但会优先选择已存在的 `~/.config/agents/skills/`。同名技能的优先级因工具而异，优先复用一份，避免更新后仍加载其他副本。

其他支持 [Agent Skills](https://agentskills.io/specification) 的工具可按各自文档选择目录。各端共用 [SKILL.md](SKILL.md)、图表规范、模板和脚本。[agents/openai.yaml](agents/openai.yaml) 只提供可选的客户端界面配置，生成报表不依赖它。网页版聊天、远程工作区和本地工具能访问的目录可能不同，安装应在实际运行脚本的环境中完成。

## 安装与验证

### 让 Agent 安装

复制下面的请求给当前 Agent。如果拿到了 ZIP，先解压并打开该目录，把第一行改成「请从当前文件夹安装思岛图表」。

```text
请从 https://github.com/xiaohaijia/sidao-chart 安装思岛图表。
请先检查当前工具是否已识别 sidao-chart，已有安装就报告位置，不重复安装或覆盖。
如果尚未安装，请按当前工具支持的个人技能目录安装完整的 sidao-chart。
仓库根目录就是技能根目录。用独立的 Python 环境安装 scripts/requirements.txt。
用该环境运行 scripts/build_html.py，将 charts/bar/example.json
生成到临时目录下的 sidao-demo.html，告诉我技能和示例文件的实际位置。
```

### 手动安装

1. 从上表选择一个父目录。在其下放入名为 `sidao-chart` 的完整技能文件夹。使用 ZIP 时将解压后的顶层文件夹重命名即可。要随项目一起提交给团队时，建议用 ZIP 解压，避免嵌套 Git 仓库。不要复制其他机器的 `.venv`。
2. 确认目录结构为 `…/skills/sidao-chart/SKILL.md`，同级应有 `charts/`、`assets/`、`references/` 和 `scripts/`。仅复制 `SKILL.md` 无法出图。
3. 按下面的方法配置依赖并生成示例。用浏览器打开 `sidao-demo.html`，应看到季度销售柱状图。同名文件已存在时，请换一个输出文件名。回到 Agent 会话，按上表检查技能是否可用。

<details>
<summary>macOS / Linux 终端命令</summary>

在可写的工作目录中，按上表将第一行换成选定的父目录。例如 Claude Code 个人安装用 `parent="$HOME/.claude/skills"`，GitHub Copilot CLI 项目安装在项目根目录用 `parent="$PWD/.github/skills"`。已用 ZIP 放好文件时跳过 `git clone`。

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

按上表将第一行换成选定的父目录。例如 Gemini CLI 个人安装用 `$parent = Join-Path $HOME ".gemini/skills"`，项目安装在项目根目录用 `$parent = Join-Path $PWD ".gemini/skills"`。已用 ZIP 放好文件时跳过 `git clone`。下面使用 Python 启动器 `py`。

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

**找不到技能？** 检查是否多套了一层文件夹，再重开会话或用工具的刷新命令。若当前客户端没有自动发现功能，但能访问文件并运行脚本，可以直接请它读取指定位置的 `sidao-chart/SKILL.md`，按其中的规范执行。

**提示缺少依赖？** 构建报表需要 `jsonschema`，读取 Excel 还需要 `openpyxl`。请用安装[所需依赖](scripts/requirements.txt)时的同一 Python 解释器运行脚本。示例命令使用整理好的报表 JSON，日常使用时把原始表格或文字交给 Agent 即可。

**更新已安装的技能**　先确认 Agent 实际加载的目录。使用 Git 独立克隆且没有本地修改时，在该目录运行 `git pull --ff-only`。通过 ZIP 安装时，备份自定义内容，再用新解压的完整文件夹替换旧目录，避免残留文件。按安装步骤重新核对依赖并生成示例，刷新技能或重开会话。

## 第一次使用

下面的示例使用自然语言，可以直接发给 Agent，也可以按上表指定技能。每次生成时，**由你选择单图表页面或无限画布看板**。消息里已经写明就直接沿用，否则 Agent 会先询问。

### 试一试 · 不用准备文件

复制这段话就能复现上方单图的销售对比。

```text
请用思岛图表（sidao-chart）生成单图表页面，按季度对比三款产品的销售额。
以下是 2024 年演示数据，单位为万元，每行按 Q1、Q2、Q3、Q4 排列。
产品 A：750、630、860、1020
产品 B：520、680、720、760
产品 C：260、380、430、480
请标出最高的一项和全年合计，保存为「季度销售对比.html」。
```

可以核对两个数值。最高的一项是 **Q4 的产品 A，1,020 万元**，三款产品全年合计 **7,490 万元**。打开 HTML 后，点击图例可锁定某款产品，点击右下角可查看来源和统计口径。

### 换成自己的数据

支持 Excel（`.xlsx`、`.xlsm`）、CSV、TSV、JSON、粘贴的表格和文字。将文件附在消息里，或告诉 Agent 它在工作目录中的位置。

**做一份经营看板**

```text
请用思岛图表（sidao-chart）处理「销售明细.xlsx」，做一份无限画布看板。
读取「订单明细」表，每行是一笔订单，按下单日期、产品和实收金额（元）分析。
我想看全年实收总额、每月走势和各产品占比。请核对三处的合计是否一致。
```

**汇报时锁定排版。** 调整好画板后，点击底部「排版」左侧的锁形按钮。显示「已锁定」时，从图表或指标卡上拖动都只会平移整张画布。画板位置和尺寸保持不变，排版预设暂时停用。再点一次即可继续编辑。窄屏只显示锁形图标，刷新或重新打开后默认解锁。

锁定后仍可缩放画布、双击画板或点击下载旁的聚焦按钮放大查看。按 `Esc` 返回，按 `0` 显示全部画板。

**查公开数据做一张图**

```text
请用思岛图表（sidao-chart）整理国家统计局发布的 1976—2025 年中国年末人口数据，
用单图表页面展示 50 年的变化，注明统计范围、单位和原始出处。
遇到无法核实的年份，先告诉我。
```

**更新本版生成的报表**

把前面生成的 HTML 附在消息里即可。思岛图表会读取文件中保留的数据，重新生成一份报表，原文件保持不变。如果这次分析需要更细的明细，请一并提供原始表格。

```text
请用思岛图表（sidao-chart）读取「季度销售对比.html」中的演示数据，
将 Q4 产品 A 的销售额更正为 1050 万元，重新核算合计和结论。
继续使用单图表页面，另存为「季度销售对比-修订版.html」。
```

> **分享前请检查数据。** 离线指生成后的 HTML 可以断网查看。安装依赖、查询公开来源可能需要联网。HTML 内嵌的展示数据可以被读取，含敏感信息的报表请先脱敏再分享。

## 进一步了解

[产品需求与版本范围](PRD.md) · [Skill 工作规范](SKILL.md) · [图表选型](references/chart-selection.md) · [报表数据结构](references/data-contract.md) · [新增图表指南](references/chart-authoring.md)
