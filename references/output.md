# 输出与验收

在 Skill 根目录执行以下命令，将占位路径换成绝对路径。使用当前任务的工作区或临时目录存放中间 JSON。默认只交付一个 HTML，不覆盖原始资料。

```sh
python3 -B scripts/validate.py /path/report.json
python3 -B scripts/build_html.py /path/report.json /path/report.html
python3 -B scripts/build_html.py /path/report.html /path/restored.json --extract
```

生成使用 Python 3.9+ 和 jsonschema 4.18+，Excel 预览另用 openpyxl，依赖见 scripts/requirements.txt，缺少时可用带该依赖的 Python 或 `uv run --with jsonschema python -B scripts/build_html.py ...`。HTML 已内嵌 ECharts 6.1.0、许可、主题和图表包，无须服务器。不要手改成品、引入 CDN 或把用户数据当代码。

## 更新本版生成的报表

使用 `--extract` 从 `script#sidao-data` 提取 UTF-8 JSON，按[当前数据协议](data-contract.md)校验。提取时不执行页面脚本。缺少数据块、校验失败或必要明细缺失时，说明原因并请用户补充原始数据。

修改提取出的数据后，重新核算受影响的指标和结论，核对来源、统计期和有效记录数，再构建到新的 HTML 路径。若只需用相同数据重新渲染，可直接用本版生成的 HTML 作为构建输入。

## 交付检查

- 在浏览器断网打开 HTML，确认没有外部资源请求和脚本错误。对照数据抽查至少一组数值、缺失值、单位、文字、图例和 Tooltip。
- 检查桌面与窄屏，标签不能压线、重叠、截断关键信息。必要时缩短业务标题、调整统计粒度（须有依据）或选择更合适的图表。不能随意改主题。
- 看板先调整画板位置和尺寸，再锁定排版。拖动图表或指标卡时应只平移画布，解锁后恢复编辑。另检查缩放、聚焦、跨图高亮、SVG 下载和打印预览。
- 单图检查图例预览和锁定、结论恢复、来源展开、极简模式、SVG 下载，以及 A4 横竖版各一页。用独立查看器或 XML 解析器核实 SVG 能打开，并检查原始文件和输出路径。
- 验证失败先修正；受环境限制的项目要如实说明。交付用户可点击的 HTML 路径，注明可复核的结论、来源和限制。
