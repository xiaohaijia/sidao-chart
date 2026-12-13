# 思岛图表 · Sidao Chart

**把一份表格或几行数字，做成一个能离线打开的交互式 HTML 报表。**

思岛图表是一个基于 Apache ECharts 的 Codex Skill。你告诉 Codex 想看什么，选好页面形式，它会核对数据、选择图表，再用统一的配色和版式生成报表。下次月报换一批数据，就能沿用同一套风格，无需手写图表配置。

| 单图表页面 · 汇报一个重点 | 无限画布看板 · 从多个角度复盘 |
| :---: | :---: |
| ![单图展示三款产品在四个季度的销售额对比](docs/images/single.png) | ![画布并排展示销售指标、季度对比、产品占比、趋势与增速](docs/images/canvas.png) |
| 哪款产品在哪个季度卖得最好？ | 全年卖了多少？各产品占多少？增长集中在哪个季度？ |

**先看效果，无需安装。** [下载仓库 ZIP](https://github.com/xiaohaijia/sidao-chart/archive/refs/heads/main.zip) 并解压，双击 `gallery/index.html` 浏览五种图表，或打开 `gallery/canvas.html` 体验看板。上面两张截图来自同一组销售演示数据。仓库为私有时，下载或克隆需要 GitHub 访问权限。

## 它能帮你做什么

- **从问题选图。** 比较高低用柱状图，看趋势用折线图，看构成用环形图，研究两个数值的关系用散点图，同时看规模和增速用柱线组合图。看板还可以加入关键指标卡。
- **在出图前发现数据缺口。** 缺报会和零值分开处理。例如只给了今年的销售额，却要求计算同比，Codex 会指出还缺去年同期数据。只有明确要求演示时才使用模拟数据，并在报表中标注。
- **把报表直接发给同事。** 图表、样式和展示数据都在一个 HTML 文件里。收件人用浏览器就能查看、交互、导出 SVG 或打印 A4，无需安装 Codex、Python 或部署服务器。

## 安装到 Codex

生成报表需要能读写本地文件、运行 Python 3.9 或更高版本的 Codex 环境。只看成品可以跳过安装。

### 方式一 · 让 Codex 帮你安装

把下面这段话发给 Codex。如果已拿到 ZIP，先解压，在 Codex 中打开解压后的文件夹，把第一行改成「请从当前文件夹安装思岛图表」。

```text
请从 https://github.com/xiaohaijia/sidao-chart 安装思岛图表。
仓库根目录就是 Skill。请把完整目录安装到 ~/.agents/skills/sidao-chart，
如果已安装，先检查现有版本，不要覆盖我的修改。
在 Skill 目录创建 .venv，按 scripts/requirements.txt 安装依赖。
用该环境运行 scripts/build_html.py，把 charts/bar/example.json
生成到临时目录下的 sidao-demo.html，并把文件路径发给我。
```

<details>
<summary>方式二 · 手动安装（macOS / Linux）</summary>

在一个可写的工作目录中打开终端。使用 Git 时，先运行下面两行。

```sh
mkdir -p "$HOME/.agents/skills"
git clone https://github.com/xiaohaijia/sidao-chart.git "$HOME/.agents/skills/sidao-chart"
```

使用 ZIP 时，跳过上面的命令，把解压后包含 `SKILL.md` 的整个目录改名为 `sidao-chart`，放到 `~/.agents/skills/` 下。确认文件路径为 `~/.agents/skills/sidao-chart/SKILL.md`。

接着安装依赖并生成一份示例。用浏览器打开当前目录下的 `sidao-demo.html`，看到季度销售柱状图就说明生成环境已就绪。

```sh
skill="$HOME/.agents/skills/sidao-chart"
python3 -m venv "$skill/.venv"
"$skill/.venv/bin/python" -m pip install -r "$skill/scripts/requirements.txt"
"$skill/.venv/bin/python" -B "$skill/scripts/build_html.py" \
  "$skill/charts/bar/example.json" ./sidao-demo.html
```

这里用的是已经整理好的报表 JSON。日常使用时，直接把原始 Excel 或 CSV 交给 Codex 即可。

</details>

安装后在 Codex 中输入 `$sidao-chart` 查找技能。如果没有出现，重启 Codex 并检查[官方 Skill 目录说明](https://developers.openai.com/codex/skills/)。如果提示缺少 `jsonschema` 或 `openpyxl`，请让 Codex 使用该 Skill 目录下 `.venv` 中的 Python 运行脚本。

## 第一次使用

在 Codex 中直接描述绘图需求即可，也可以在消息开头写 `$sidao-chart` 明确调用。每次生成时，**由你选择单图表页面或无限画布看板**。消息里已经写明就直接沿用，否则 Codex 会先询问。

### 试一试 · 不用准备文件

复制这段话就能复现上方单图的销售对比。

```text
$sidao-chart 请用单图表页面，按季度对比三款产品的销售额。
以下是 2024 年演示数据，单位为万元，每行按 Q1、Q2、Q3、Q4 排列。
产品 A：750、630、860、1020
产品 B：520、680、720、760
产品 C：260、380、430、480
请标出最高的一项和全年合计，保存为「季度销售对比.html」。
```

可以核对两个数值。最高的一项是 **Q4 的产品 A，1,020 万元**，三款产品全年合计 **7,490 万元**。打开 HTML 后，点击图例可锁定某款产品，点击右下角可查看来源和统计口径。

### 换成自己的数据

支持 Excel（`.xlsx`、`.xlsm`）、CSV、TSV、JSON、粘贴的表格和文字。将文件附在消息里，或告诉 Codex 它在工作目录中的位置。

**做一份经营看板**

```text
$sidao-chart 请用附件「销售明细.xlsx」做无限画布看板。
读取「订单明细」表，每行是一笔订单，按下单日期、产品和实收金额（元）分析。
我想看全年实收总额、每月走势和各产品占比。请核对三处的合计是否一致。
```

**汇报时锁定排版。** 调整好画板后，点击底部「排版」左侧的锁形按钮。显示「已锁定」时，从图表或指标卡上拖动都只会平移整张画布。画板位置和尺寸保持不变，排版预设暂时停用。再点一次即可继续编辑。窄屏只显示锁形图标，刷新或重新打开后默认解锁。

锁定后仍可缩放画布、双击画板或点击下载旁的聚焦按钮放大查看。按 `Esc` 返回，按 `0` 显示全部画板。

**查公开数据做一张图**

```text
$sidao-chart 请查国家统计局发布的 1976—2025 年中国年末人口数据，
用单图表页面展示 50 年的变化，注明统计范围、单位和原始出处。
遇到无法核实的年份，先告诉我。
```

**更新本版生成的报表**

把前面生成的 HTML 附在消息里即可。思岛图表会读取文件中保留的数据，重新生成一份报表，原文件保持不变。如果这次分析需要更细的明细，请一并提供原始表格。

```text
$sidao-chart 请读取附件「季度销售对比.html」中的演示数据，
将 Q4 产品 A 的销售额更正为 1050 万元，重新核算合计和结论。
继续使用单图表页面，另存为「季度销售对比-修订版.html」。
```

> **分享前请检查数据。** 离线指生成后的 HTML 可以断网查看。安装依赖、查询公开来源可能需要联网。HTML 内嵌的展示数据可以被读取，含敏感信息的报表请先脱敏再分享。

## 进一步了解

[产品需求与版本范围](PRD.md) · [Skill 工作规范](SKILL.md) · [图表选型](references/chart-selection.md) · [报表数据结构](references/data-contract.md) · [新增图表指南](references/chart-authoring.md)
