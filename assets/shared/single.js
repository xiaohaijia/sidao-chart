const current=report.charts[0];
const {title,subtitle,metric,encoding:axes,provenance,insight,dataset}=current;
const byId=id=>document.getElementById(id);
const stage=byId('chartStage'), legendBar=byId('legendBar'), tooltip=byId('chartTooltip');
const meta=byId('elMeta'), detail=byId('sourceDetail'), caption=byId('elInsight');
const legend=legendFor(current);
const itemMode=packages.get(current.type).item;
const donut=current.type==='donut';
const categories=axes.category?column(current,axes.category):[];
const measures=axes.series || (axes.x?[axes.x,axes.y]:[]);
const values=measures.map(s=>column(current,s.field));
const amount=(n,unit)=>n==null?'—':reading(n)+(unit==='%'?'':' ')+unit;
const donutTotal=donut?decimalSum(values[0]):null;
const year=/^(\d{4})\s*年?$/.exec(provenance.period)?.[1];
const quarters=year && categories.length===4 && categories.every((s,i)=>s==='Q'+(i+1));
const mayAdd=axis=>metric.additiveAcross?.includes(axis);
const state={pinned:null,hover:null,minimal:false};
const active=()=>state.hover??state.pinned;

byId('elTitle').textContent=title;
byId('elSubtitle').textContent=subtitle;
stage.setAttribute('aria-label',title+'。'+insight.summary);
const dimensions=axes.x?[axes.x.name,axes.y.name].join(' / '):current.dimensionLabel;
const units=[...new Set(measures.length?measures.map(s=>s.unit||metric.unit):[metric.unit])];
meta.textContent=['单位：'+units.join(' / '),dimensions && '维度：'+dimensions,
  '有效记录 '+provenance.validRecords+'/'+provenance.totalRecords].filter(Boolean).join(' · ');
detail.textContent=['指标：'+metric.name,'汇总：'+metric.aggregation,'时间范围：'+provenance.period,
  '来源：'+provenance.source,provenance.note].filter(Boolean).join('；');
sourceLinks(detail,provenance);
function showSource(open){
  meta.setAttribute('aria-expanded',String(open));
  detail.hidden=!open;
  if(open){
    const right=meta.getBoundingClientRect().right;
    const left=Math.min(innerWidth-detail.offsetWidth-12,Math.max(12,right-detail.offsetWidth));
    detail.style.right=right-left-detail.offsetWidth+'px';
  }
}
meta.addEventListener('click',()=>showSource(detail.hidden));
window.addEventListener('resize',()=>{if(!detail.hidden) showSource(true);});

// Emphasise quantities, keeping all data and editorial text as plain text nodes.
function setCaption(text){
  const pattern=new RegExp('(-?[0-9][0-9,.]*\\s*(?:'+units.map(u=>u.replace(/[.*+?^$()|[\]\\]/g,'\\$&')).join('|')+'|%))','g');
  caption.replaceChildren(...text.split(pattern).map((part,i)=>{
    if(i%2===0) return part;
    const strong=document.createElement('strong');
    strong.textContent=part;
    return strong;
  }));
}
function updateInsight(){
  const i=state.pinned;
  if(i===null) return setCaption(insight.summary);
  const name=legend[i].name;
  if(donut){
    const n=values[0][i];
    return setCaption(name+' · '+amount(n,metric.unit)+'，占总量的 '+shareText(n,donutTotal));
  }
  const list=values[i], unit=measures[i].unit||metric.unit;
  if(current.type==='percent-stacked-bar'){
    const {j,total,count}=peakShare(values,i);
    const period=categories[j]+(count>1?' 等 '+count+' 项并列':' ');
    return setCaption(name+' · '+period+'占比最高，为 '+shareText(list[j],total));
  }
  const peak=list.reduce((best,n)=>n==null?best:Math.max(best,n),-Infinity);
  const best=categories.filter((_,j)=>list[j]===peak);
  let text=name;
  if(mayAdd('categories') && !list.includes(null)){
    text+=(quarters?' 全年累计 ':' 合计 ')+amount(decimalSum(list),unit);
  }
  const period=best.length>2?best[0]+' 等 '+best.length+' 项':best.join('、');
  if(list.includes(null)){
    const status=best.length>1?'并列最高':'最高';
    const scope=list.filter(n=>n!=null).length===1?'唯一有效记录':'已知记录中'+status;
    return setCaption(text+'，'+scope+'为 '+period+' · '+amount(peak,unit));
  }
  setCaption(text+'，'+period+(best.length>1?' 并列最高 ':quarters?' 达到单季峰值 ':' 最高 ')+amount(peak,unit));
}

const plot=echarts.init(stage,'sidao',{renderer:'svg'});
let lastLayout='', layout, printViewport;
function render(){
  const w=printViewport?.width??stage.clientWidth,h=printViewport?.height??stage.clientHeight;
  const key=[w,h,state.minimal,active()].join('/');
  if(!w || !h || key===lastLayout) return;
  hideTooltip();
  const first=!lastLayout;
  lastLayout=key;
  if(plot.getWidth()!==w || plot.getHeight()!==h) plot.resize({width:w,height:h,silent:true});
  const option=singleOptions(current,w,h,state.minimal,active());
  layout=option.grid;
  plot.setOption(option,{notMerge:true});
  stage.querySelector('svg').setAttribute('viewBox','0 0 '+w+' '+h);
  // Animate the screen only, leaving all exported coordinates in their final state.
  if(first && current.type==='bar' && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    legend.forEach(({color},i)=>{
      const bars=stage.querySelectorAll('path[fill="'+color+'" i]');
      bars.forEach((path,j)=>{
        path.style.transformBox='fill-box';
        path.style.transformOrigin=values[i][j]<0?'top':'bottom';
        path.animate([{transform:'scaleY(0)',opacity:.15},{transform:'scaleY(1)',opacity:1}],
          {duration:620,delay:Math.min(480,(j*legend.length+i)*32),easing:token('ease-out'),fill:'backwards'});
      });
    });
  }
}
function syncLegend(){
  Array.from(legendBar.children).forEach((button,i)=>{
    button.classList.toggle('is-dimmed',active()!==null && active()!==i);
    button.classList.toggle('is-pinned',state.pinned===i);
    button.setAttribute('aria-pressed',String(state.pinned===i));
  });
  render();
}
function pin(index){
  state.pinned=index;
  updateInsight();
  syncLegend();
}
if(legend.length>1){
  legend.forEach(({name,color},i)=>{
    const button=document.createElement('button');
    button.className='legend-btn';
    button.type='button';
    const dot=document.createElement('span'), label=document.createElement('span');
    dot.className='legend-dot';
    dot.style.background=color;
    label.textContent=name;
    button.append(dot,label);
    button.onpointerenter=e=>{if(e.pointerType!=='touch'){state.hover=i;syncLegend();}};
    button.onpointerleave=()=>{state.hover=null;syncLegend();};
    button.onclick=()=>pin(state.pinned===i?null:i);
    legendBar.append(button);
  });
}else legendBar.hidden=true;

// One floating tooltip for axis groups, individual slices and paired observations.
function tipRow(name,color,value,share=''){
  return '<div class="tt-row"><span class="tt-left"><span class="tt-dot" style="background:'+color+
    '"></span>'+esc(name)+'</span><span class="tt-right tabular-nums"><span class="tt-val">'+esc(value)+'</span>'+
    (share?'<span class="tt-share">'+esc(share)+'</span>':'')+'</span></div>';
}
function tooltipContent(j){
  let heading=categories[j], totalText='', rows;
  if(donut){
    const n=values[0][j];
    rows=tipRow(metric.name,legend[j].color,amount(n,metric.unit),shareText(n,donutTotal));
  }else if(axes.x){
    heading=axes.label?dataset.source[j][dataset.dimensions.indexOf(axes.label)]:'';
    rows=measures.map((s,i)=>tipRow(s.name,legend[0].color,amount(values[i][j],s.unit))).join('');
  }else{
    if(quarters) heading=year+' '+heading;
    const group=values.map(list=>list[j]);
    const stacked=['stacked-bar','percent-stacked-bar'].includes(current.type);
    const complete=(stacked || mayAdd('series')) && group.length>1 && !group.includes(null);
    const total=complete?decimalSum(group):null;
    const shares=total>0 && group.every(n=>n>=0);
    if(complete) totalText='合计 '+amount(total,metric.unit);
    rows=legend.map((s,i)=>tipRow(s.name,s.color,amount(group[i],s.unit||metric.unit),
      shares?shareText(group[i],total):'')).join('');
  }
  return (heading?'<div class="tt-head"><span class="tt-title">'+esc(heading)+
    '</span><span class="tt-total tabular-nums">'+esc(totalText)+'</span></div>':'')+rows;
}
let tipIndex=null;
function showTooltip(j,x,y){
  if(j!==tipIndex){
    tooltip.innerHTML=tooltipContent(j);
    tipIndex=j;
  }
  tooltip.classList.add('is-visible');
  const {width,height}=tooltip.getBoundingClientRect();
  tooltip.style.left=Math.max(14,x+16+width>innerWidth-14?x-width-16:x+16)+'px';
  tooltip.style.top=Math.max(12,Math.min(innerHeight-height-12,y-height/2))+'px';
}
function hideTooltip(){
  if(itemMode && lastLayout) plot.dispatchAction({type:'hideTip'});
  stage.classList.remove('is-hovered');
  tooltip.classList.remove('is-visible');
}
if(donut || axes.x){
  function itemTip(p){
    const {left,top}=stage.getBoundingClientRect();
    showTooltip(p.dataIndex,left+p.event.offsetX,top+p.event.offsetY);
  }
  plot.on('mousemove','series',itemTip);
  plot.on('click','series',itemTip);
  plot.on('mouseout',hideTooltip);
}else if(!itemMode){
  function categoryTip(e){
    const rect=stage.getBoundingClientRect(), x=e.clientX-rect.left, y=e.clientY-rect.top;
    const width=plot.getWidth()-layout.left-layout.right;
    const step=width/categories.length;
    const j=Math.floor((x-layout.left)/step);
    if(j<0 || j>=categories.length || y<layout.top-8 || y>rect.height-layout.bottom+26) return hideTooltip();
    const gap=Math.min(10,step*.12);
    stage.style.setProperty('--band-left',layout.left+j*step+gap+'px');
    stage.style.setProperty('--band-top',layout.top-8+'px');
    stage.style.setProperty('--band-bottom',layout.bottom+'px');
    stage.style.setProperty('--band-width',step-2*gap+'px');
    stage.classList.add('is-hovered');
    showTooltip(j,e.clientX,e.clientY);
  }
  stage.addEventListener('pointermove',categoryTip);
  stage.addEventListener('click',categoryTip);
}
stage.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch') hideTooltip();});
document.addEventListener('pointerdown',hideTooltip);
window.addEventListener('scroll',hideTooltip,{passive:true});

// The dock remains available while a print option is open or keyboard focus is inside it.
const dock=byId('floatingDock'), minimalButton=byId('btnMinimal');
const popover=byId('exportPopover'), a4=byId('btnExportA4');
let idleTimer;
function wakeDock(){
  dock.classList.remove('is-idle');
  clearTimeout(idleTimer);
  if(state.minimal && popover.inert){
    idleTimer=setTimeout(()=>{
      if(!dock.querySelector(':focus-visible')) dock.classList.add('is-idle');
    },1800);
  }
}
function showMenu(open){
  popover.inert=!open;
  popover.classList.toggle('is-open',open);
  a4.classList.toggle('is-open',open);
  a4.setAttribute('aria-expanded',String(open));
  wakeDock();
}
function minimal(enabled){
  state.minimal=enabled;
  showSource(false);
  showMenu(false);
  document.body.classList.toggle('is-minimal',enabled);
  minimalButton.classList.toggle('is-active',enabled);
  minimalButton.setAttribute('aria-pressed',String(enabled));
  byId('btnMinimalLabel').textContent=enabled?'退出极简':'极简模式';
  requestAnimationFrame(render);
}
minimalButton.onclick=()=>minimal(!state.minimal);
a4.onclick=e=>{
  showMenu(popover.inert);
  if(!popover.inert && e.detail===0) byId('btnPrintLandscape').focus();
};
document.addEventListener('click',e=>{
  if(!e.target.closest('#exportPopover,#btnExportA4')) showMenu(false);
  if(!e.target.closest('.caption-source')) showSource(false);
  if(state.pinned!==null && !e.target.closest('.data-dialog,.legend-btn,.floating-dock,.export-popover,.caption-source')) pin(null);
});
for(const event of ['pointermove','pointerdown','focusin']){
  window.addEventListener(event,()=>{if(state.minimal) wakeDock();});
}
window.addEventListener('keydown',e=>{
  if(detailsDialog.open) return;
  if(e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if(!e.isComposing && e.key.toLowerCase()==='m' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) minimal(!state.minimal);
  if(e.key==='Escape'){
    if(!popover.inert) a4.focus();
    else if(!detail.hidden) meta.focus();
    showMenu(false);
    showSource(false);
    hideTooltip();
    if(state.minimal) minimal(false);
  }
});

byId('btnDetails').onclick=()=>{
  hideTooltip();
  showDetails(current);
};
byId('btnExportSvg').onclick=()=>downloadSvg(stage,title,paper);
const printStyle=document.createElement('style');
printStyle.id='dynamicA4PrintRule';
document.head.append(printStyle);
function setPaper(orientation){
  printStyle.dataset.orientation=orientation;
  const margin=orientation==='landscape'?'12mm':'14mm';
  printStyle.textContent='@page { size: A4 '+orientation+'; margin: '+margin+'; }';
}
setPaper('landscape');
function printA4(orientation){
  showMenu(false);
  setPaper(orientation);
  window.print();
}
byId('btnPrintLandscape').onclick=()=>printA4('landscape');
byId('btnPrintPortrait').onclick=()=>printA4('portrait');
window.addEventListener('beforeprint',()=>{
  hideTooltip();
  stage.getAnimations({subtree:true}).forEach(a=>a.finish());
  // Browsers can dispatch beforeprint before laying out the print stylesheet.
  // Reflow at the printable A4 width, independent of the originating screen.
  const portrait=printStyle.dataset.orientation==='portrait';
  const width=Math.floor((portrait?210-28:297-24)*96/25.4)-32;
  const height=Math.floor((portrait?297-28:210-24)*96/25.4);
  printViewport={width,height:Math.round(height*(state.minimal ? .82 : portrait ? .73 : .66))};
  render();
});
window.addEventListener('afterprint',()=>{
  printViewport=null;
  requestAnimationFrame(render);
});

updateInsight();
syncLegend();
new ResizeObserver(render).observe(stage);
