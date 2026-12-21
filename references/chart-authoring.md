# 扩展图表包

规划迭代时查阅[产品需求文档](../PRD.md)，对照现有范围、需求编号和验收场景。扩展时保留既有两种页面及其数据约定。

`docs/template/` 保存两份原始设计母版，供视觉对照。实际生成页面使用 `assets/templates/`、`assets/design/`、`assets/shared/` 和所选图表包。更新母版后需将变更同步到相应实现，再重建样例库。

1. 明确新问题、图形编码、不能回答的问题。选择独立 type，创建 `charts/<type>/`，沿用现有 SPEC.md 的 15 个章节、schema.json、example.json 和 option.js。
2. 公共协议见 [report.schema.json](report.schema.json)，包内 schema 叠加字段约束。优先复用 category + series 或 x/y。新的数据形态增加对应的数值、单位和缺失校验，并在共享渲染层提供系列名称映射。
3. 用 `packages.set(type, factory)` 注册。多系列图沿用共享图例，按观测读取的图使用 `itemChart(factory)` 返回 series 与纯文本 detail 行，由共享层转义。需要沿分类轴读取零值时可返回 readAxis，横向条形图取 y，直方图取 x。在 [构建器](../scripts/build_html.py) 的 `SHARED_MODULES` 中登记用到的模块。使用 `itemChart` 的包登记到 items，折线、面积和柱线组合图复用 line-markers.js，柱图复用 columns.js，三类堆叠图复用 stacks.js，散点和气泡图复用 points.js，均按需嵌入。普通热力图、日历热力图和分区设色地图共用 [value-scale.js](../assets/shared/value-scale.js)，按[色阶规范](design/colors.md#连续色阶)处理零值、恒定值与未报。树形图和旭日图用 hierarchy.js 按 path 的完整前缀组装节点。增加地图时先核查边界来源、版本、分发条件和编码唯一性，扩展校验器和构建器的固定资源映射，不能将输入当作文件路径或 URL 读取。各工厂接收共享上下文并返回 ECharts option，沿用主题、Tooltip、数据溯源和单图/看板适配。构建器根据 type 自动内嵌所用包。单图坐标与交互由 assets/shared/single-options.js 和 single.js 维护，看板与样例库使用 cards.js。新增数据形态要同时检查图例锁定、提示框、摘要和导出。禁止执行输入里的代码。
4. 在 chart-selection.md、README.md、PRD.md 补充图表包链接与选型说明，在 assets/shared/gallery.js 的 details 补充样例信息。将读数和交互断言加入 tests/library.cjs，特殊输入加入 tests/test_contract.py 或 tests/edge_cases.cjs。按下方命令重建样例库，验证单图、看板、窄屏、离线交互、无效数据和导出。

## 维护验收

从 Skill 根目录运行，先激活已安装[依赖清单](../scripts/requirements.txt)的 Python 环境。若解释器名为 `python`，相应替换命令中的 `python3`。缺少 openpyxl 时会跳过两项 Excel 测试，完整验收需确认无跳过项。离线浏览器测试用可解析 `playwright` 的 Node.js 环境和已安装的 Chromium，可通过环境变量 `PYTHON` 指定同一解释器的完整路径。也可设置 `CHROME` 指向本机 Chromium 可执行文件。测试产物存放在系统临时目录，不需要修改业务文件。

```sh
python3 -B scripts/build_gallery.py
python3 -B scripts/build_gallery.py --check
python3 -B tests/test_contract.py
node tests/offline.cjs
```

新增图表或更改图形样式时，先重建样例库，再运行 `node tests/preview.cjs --readme`。该命令会用 Chromium 离线截取全部单图的极简模式，更新 `docs/images/charts/<type>.jpg`。在 [README 图表库](../README.md#图表库) 的表格中为每个图表包保留一张截图、一个业务问题和规范链接。移除或改名时同步清理旧截图。最后运行协议测试和浏览器测试。

只读检查使用 `--check`，跳过第一行。`gallery/` 只保留每个图表包的同名单图、`canvas.html`、`index.html` 和看板数据 `canvas.json`。检查发现多余 HTML 会列出文件名，保留原文件。删除或重命名图表包时，同步核对样例、入口和选型表。

[离线回归](../tests/offline.cjs)逐图检查纸面、居中标题、双圆弧，以及 1440×800、792×859 和 390×844 下的绘图区尺寸与溢出。测试清单须覆盖样例库中的每种单图，不能遗漏或重复。除正常样例外，验证未报、实测零、数字精度、窄屏交互和打印。新增类型要给浏览器测试补充可复核的读数和适用交互，不能只检查有无 SVG。

新增编码角色时，检查[明细字段映射](../assets/shared/details.js)是否能按列键正确生成表头及单位。扩展看板显示设置时，在[布局模块](../assets/shared/layout.js)区分临时状态和持久化设置。用[布局与明细回归](../tests/layout-details.cjs)验证断网副本、禁用存储及明细分页。
