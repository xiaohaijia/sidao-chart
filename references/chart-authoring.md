# 扩展图表包

规划迭代时查阅[产品需求文档](../PRD.md)，对照现有范围、需求编号和验收场景。用户确认首版五种图表后，再规划新增类型。

`docs/template/` 保存两份原始设计母版，供视觉对照。实际生成页面使用 `assets/templates/`、`assets/design/`、`assets/shared/` 和所选图表包。更新母版后需将变更同步到相应实现，再重建样例库。

1. 明确新问题、图形编码、不能回答的问题。选择独立 type，创建 charts/<type>/，沿用现有 SPEC.md 的 15 个章节、schema.json、example.json 和 option.js。
2. 公共协议在 report.schema.json，包内 schema 叠加字段约束。优先复用 category + series 或 x/y。新的数据形态增加对应的数值、单位和缺失校验，并在共享渲染层提供系列名称映射。
3. 用 packages.set(type, factory) 注册，工厂接收共享上下文并返回 ECharts option，沿用主题、Tooltip、数据溯源和单图/看板适配。构建器根据 type 自动内嵌所用包。单图坐标与交互由 assets/shared/single-options.js 和 single.js 维护，看板与样例库使用 cards.js。新增数据形态要同时检查图例锁定、提示框、摘要和导出。禁止执行输入里的代码。
4. 在 chart-selection.md 补充路由、assets/shared/gallery.js 的 details 补充样例信息。执行 python3 -B scripts/build_gallery.py。验证独立单图、看板、窄屏、离线交互、无效数据和导出。维护测试见 tests/，不要将演示数据带入业务作品。

## 维护验收

从 Skill 根目录运行。协议测试使用 Python、jsonschema 和 openpyxl。离线浏览器测试用可解析 `playwright` 的 Node.js 环境和已安装的 Chromium。测试产物存放在系统临时目录，不需要修改业务文件。

```sh
python3 -B scripts/build_gallery.py
python3 -B scripts/build_gallery.py --check
python3 -B tests/test_contract.py
node tests/offline.cjs
```

只读检查使用 `--check`，跳过第一行。图表包的示例必须能生成同类型单图。除正常样例外，验证未报、实测零、数字精度、窄屏交互和打印。新增类型要给浏览器测试补充可复核的读数和适用交互，不能只检查有无 SVG。
