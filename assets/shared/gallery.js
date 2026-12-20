const details={
 bar:['柱状图','Bar','比较','比较三个产品各季度的销售额'],
 'horizontal-bar':['横向条形图','Horizontal Bar','比较','按实收销售额查看区域排名'],
 'grouped-bar':['分组柱状图','Grouped Bar','比较','按季度比较新老客户的订单量'],
 'stacked-bar':['堆叠柱状图','Stacked Bar','构成','查看各渠道对季度销售额的贡献'],
 'percent-stacked-bar':['百分比堆叠柱状图','100% Stacked','构成','将每个季度归一到 100%，比较渠道结构'],
 line:['折线图','Line','趋势','观察三条产品线的季度走势'],
 area:['面积图','Area','趋势','查看每月访问量的规模与起伏'],
 'stacked-area':['堆叠面积图','Stacked Area','趋势','查看各渠道对月度销量走势的贡献'],
 combo:['柱线组合图','Combo','趋势','对照季度销售额与环比增速'],
 donut:['环形图','Donut','构成','查看各产品在全年销售额中的占比'],
 sunburst:['旭日图','Sunburst','层级','比较单品在子类和全部销售额中的占比'],
 sankey:['桑基图','Sankey','关系','追踪不同获客渠道的订单流向'],
 choropleth:['分区设色地图','Choropleth','地理','按区域比较美国各州的配送准时率'],
 treemap:['矩形树图','Treemap','构成','查看品类及商品两层销售构成'],
 pareto:['帕累托图','Pareto','比较','找出累计占投诉量八成的主要原因'],
 bubble:['气泡图','Bubble','关系','用圆面积对比客流与订单背后的销售额'],
 scatter:['散点图','Scatter','关系','观察门店客流与订单量的关系'],
 radar:['雷达图','Radar','比较','比较两家门店在五项服务评分上的差异'],
 tree:['树形图','Tree','层级','沿组织层级查看小组归属'],
 'calendar-heatmap':['日历热力图','Calendar Heatmap','趋势','按日历定位到店客流高峰与未报日期'],
 heatmap:['热力图','Heatmap','关系','定位一周内各时段的到店高峰'],
 histogram:['直方图','Histogram','分布','查看配送时长在连续区间内的频数'],
 boxplot:['箱线图','Boxplot','分布','比较各门店服务时长的中位数与离散程度'],
 waterfall:['瀑布图','Waterfall','变化','从上年利润逐项推算本年利润'],
 funnel:['漏斗图','Funnel','变化','比较访问、下单到支付各阶段的留存'],
 'kpi-card':['关键指标卡','KPI','目标','突出最新一期活跃用户数与历史走势'],
 gauge:['仪表盘图','Gauge','目标','在给定量程内查看目标达成率'],
 bullet:['子弹图','Bullet','目标','对照各区域销售实绩与目标标线'],
 gantt:['甘特图','Gantt','排期','核对任务起止日期与并行时段'],
 wordcloud:['词云','Word Cloud','文本','按出现频次查看反馈关键词'],
 canvas:['无限画布','Canvas','看板','锁定排版后拖动浏览，支持缩放和导出 A4']
};
const swatches=['深墨蓝','鼠尾草绿','暖砂金','陶土棕','雾蓝','灰紫'];
palette.forEach((color,i)=>{
  const button=document.createElement('button');
  button.title=swatches[i]+'　'+color;
  button.setAttribute('aria-label',button.title);
  if(i===0)document.querySelector('output').value=button.title;
  button.style.background=color;
  button.onfocus=button.onclick=button.onmouseenter=()=>document.querySelector('output').value=button.title;
  document.querySelector('#palette').append(button);
});
const library=document.querySelector('#library');
const samples=new Map(report.charts.map(c=>[c.type,c]));
document.getElementById('sampleCount').textContent=samples.size;
for(const [key,[title,en,group,caption]] of Object.entries(details)){
  const a=document.createElement('article');
  a.dataset.group=group;
  a.innerHTML='<div class="row"><a href="'+key+'.html"><h2>'+title+'<small>'+en+'</small></h2><span>↗</span></a></div><div class="graph"></div><p class="caption">'+caption+'</p>';
  library.append(a);
  const graph=a.querySelector('.graph');
  if(key!=='canvas') mount(graph,samples.get(key),'gallery');
  else {
    const link=document.createElement('a');
    link.className='canvas-tile';
    link.href='canvas.html';
    link.setAttribute('aria-label','打开无限画布');
    link.innerHTML='<svg viewBox="0 0 300 180" fill="#fffdf9" stroke="#ded9d0"><rect x="33" y="4" width="234" height="40" rx="7"/><rect x="33" y="52" width="113" height="114" rx="7"/><rect x="154" y="52" width="113" height="114" rx="7"/><path d="M52 24h33m35 0h30m35 0h30" stroke="var(--s1)" stroke-width="6"/><path d="M57 144v-32m31 32V79m31 65V94" stroke="var(--s2)" stroke-width="18"/><circle cx="210" cy="110" r="30" fill="none" stroke="var(--s1)" stroke-width="15"/><circle cx="210" cy="110" r="30" fill="none" stroke="var(--s3)" stroke-width="15" stroke-dasharray="80 200"/></svg>';
    graph.replaceWith(link);
  }
}
const filters=document.getElementById('tabs');
for(const group of ['全部',...new Set(Object.values(details).map(info=>info[2]))]){
  const b=document.createElement('button');
  b.textContent=group;
  b.setAttribute('aria-pressed',String(group==='全部'));
  b.onclick=()=>{
    for(const tab of filters.children)tab.setAttribute('aria-pressed',String(tab===b));
    for(const a of library.children)a.hidden=group!=='全部' && a.dataset.group!==group;
  };
  filters.append(b);
}
