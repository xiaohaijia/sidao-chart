# 分区设色地图 · choropleth

遵循[公共协议](../../references/data-contract.md)及[统一设计](../../references/design/design-system.md)。详见[字段约束](schema.json)、[完整示例](example.json)、[渲染模板](option.js)。

## 01 图表定义

按区域编码关联本地边界，以连续色阶表达同口径指标。

## 02 核心表达能力

识别相邻地区的高低分布，结合明细核对区域差异。

## 03 适用场景

美国州级的配送准时率、覆盖率、密度等。

## 04 不适用场景

不支持任意地区、经纬度点或在线底图。需要精确排名或未覆盖区域，说明限制后可建议横条图。

## 05 数据要求

map 固定为 us-states，category 引用区域编码，series 只含一个指标。每行一个唯一的 US-XX 编码，例如 US-CA、US-NY、US-DC。编码清单见下表。

## 06 校验

只接受已收录编码，大小写敏感。至少一个实测值。缺行或 null 表示未报，实测零独立着色。业务输入不能指定边界路径、URL 或脚本。

## 07 转换

先核对期间、行政层级和分母。把地区名称映射至稳定编码，映射不清时先询问。明细保留原始输入顺序。不要用缺行替代需要执行 missing 检查的 null。

## 08 JSON

以下为前三行与字段映射。完整输入见 [example.json](example.json)。

```json
{"dataset":{"dimensions":["region","rate"],"source":[["US-AK",84],["US-AL",94],["US-AR",86]]},"encoding":{"category":"region","map":"us-states","series":[{"field":"rate","name":"准时率"}]}}
```

## 09 ECharts映射

构建器按需嵌入[本地边界](us-states.geojson)。ECharts registerMap 配合 map 与 visualMap，州代码用于连接，提示框显示中文名和编码。

## 10 视觉规则

采用[共享色阶](../../references/design/colors.md#连续色阶)，两端标明单位。颜色由浅到深表示数值由低到高，灰色标记未报。只有一种实测值时直接说明。阿拉斯加和夏威夷采用移位缩放插图。

## 11 交互

悬停或轻触区域显示中文名、编码、数值与单位。关闭漫游和选择。较小地区另列代码和数值。

## 12 页面适配

看板默认通栏。窄屏将小区域读数移至下方，极小空间用明细核对。断网使用不依赖在线瓦片。

## 13 结论

区分已报地区与全部地区，百分比差异以百分点说明，避免根据面积判断人口或业务总量。

## 14 反例

将未匹配的代码静默丢弃，或将未报区域显示为零。

## 15 验收

示例中加利福尼亚州 98%，怀俄明州未报。输入仅有一个州实测为零时，其他 50 个区域保持灰色。

### 边界来源与编码

采用 [Natural Earth 1:110m Admin 1](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-1-states-provinces/) 的 [v5.1.1 GeoJSON](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.1/geojson/ne_110m_admin_1_states_provinces.geojson)，使用条件见[公共领域声明](https://www.naturalearthdata.com/about/terms-of-use/)。保留原始几何，属性仅保留区域编码、中文名和标签定位点，统一部分中文译名。此比例尺用于概览。示例的配送指标为模拟数据。

| 区域 | 区域 | 区域 |
| --- | --- | --- |
| US-AK 阿拉斯加州 | US-KY 肯塔基州 | US-NY 纽约州 |
| US-AL 亚拉巴马州 | US-LA 路易斯安那州 | US-OH 俄亥俄州 |
| US-AR 阿肯色州 | US-MA 马萨诸塞州 | US-OK 俄克拉荷马州 |
| US-AZ 亚利桑那州 | US-MD 马里兰州 | US-OR 俄勒冈州 |
| US-CA 加利福尼亚州 | US-ME 缅因州 | US-PA 宾夕法尼亚州 |
| US-CO 科罗拉多州 | US-MI 密歇根州 | US-RI 罗得岛州 |
| US-CT 康涅狄格州 | US-MN 明尼苏达州 | US-SC 南卡罗来纳州 |
| US-DC 华盛顿哥伦比亚特区 | US-MO 密苏里州 | US-SD 南达科他州 |
| US-DE 特拉华州 | US-MS 密西西比州 | US-TN 田纳西州 |
| US-FL 佛罗里达州 | US-MT 蒙大拿州 | US-TX 得克萨斯州 |
| US-GA 佐治亚州 | US-NC 北卡罗来纳州 | US-UT 犹他州 |
| US-HI 夏威夷州 | US-ND 北达科他州 | US-VA 弗吉尼亚州 |
| US-IA 艾奥瓦州 | US-NE 内布拉斯加州 | US-VT 佛蒙特州 |
| US-ID 爱达荷州 | US-NH 新罕布什尔州 | US-WA 华盛顿州 |
| US-IL 伊利诺伊州 | US-NJ 新泽西州 | US-WI 威斯康星州 |
| US-IN 印第安纳州 | US-NM 新墨西哥州 | US-WV 西弗吉尼亚州 |
| US-KS 堪萨斯州 | US-NV 内华达州 | US-WY 怀俄明州 |
