const details={
 bar:['柱状图','Bar','比较','比较三个产品各季度的销售额'],
 line:['折线图','Line','趋势','观察三条产品线的季度走势'],
 donut:['环形图','Donut','构成','查看各产品在全年销售额中的占比'],
 scatter:['散点图','Scatter','关系','观察门店客流与订单量的关系'],
 combo:['柱线组合图','Combo','趋势','对照季度销售额与环比增速'],
 canvas:['无限画布','Canvas','看板','锁定排版后拖动浏览，支持缩放和导出 A4']
};
const swatches=['深墨蓝','鼠尾草绿','暖砂金','陶土棕','雾蓝','灰紫'];
palette.forEach((color,i)=>{
  const button=document.createElement('button');
  button.title=swatches[i]+'　'+color;
  button.style.background=color;
  button.onfocus=button.onclick=button.onmouseenter=()=>document.querySelector('output').value=button.title;
  document.querySelector('#palette').append(button);
});
const library=document.querySelector('#library');
for(const [key,[title,en,group,caption]] of Object.entries(details)){
  const a=document.createElement('article');
  a.dataset.group=group;
  a.innerHTML='<div class="row"><a href="'+key+'.html"><h2>'+title+'<small>'+en+'</small></h2><span>↗</span></a></div><div class="graph"></div><p class="caption">'+caption+'</p>';
  library.append(a);
  const graph=a.querySelector('.graph');
  const c=report.charts.find(c=>c.type===key);
  if(c) mount(graph,c,'gallery');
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
