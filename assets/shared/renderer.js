// Shared SVG rendering. Packages supply only the geometry and value mapping.
const report = JSON.parse(document.getElementById('sidao-data').textContent);
const css = getComputedStyle(document.documentElement);
const token = key => css.getPropertyValue('--'+key).trim();
const ink = token('ink-primary'), muted = token('ink-secondary'), paper = token('bg-card');
const font = token('font-sans');
theme.textStyle.fontFamily = font;
echarts.registerTheme('sidao', theme);
const packages = new Map();
const palette = theme.color;
const names = new Map();
const instances = new Map();
const compactNumbers = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:6});
const detailNumbers = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:20});
function numberText(v, precise) {
  if (v == null || v === '' || !Number.isFinite(+v)) return '—';
  if (+v === 0) return '0';
  if (Math.abs(+v)<0.000001) return (+v).toExponential(precise?undefined:2);
  return (precise?detailNumbers:compactNumbers).format(v);
}
const fmt = value=>numberText(value,false);
const reading = value=>numberText(value,true);

// Add decimal coefficients before formatting. Keep the result as a decimal string
// so that a large positive and negative amount cannot erase a smaller item.
function decimalSum(values) {
  let total=0n, places=0;
  for(const n of values){
    if(n==null) throw new Error('缺失值不能用于合计');
    const [mantissa,exponent='0']=String(n).split('e');
    const [whole,fraction='']=mantissa.split('.');
    const scale=fraction.length-Number(exponent);
    if(scale>places){
      total*=10n**BigInt(scale-places);
      places=scale;
    }
    total+=BigInt(whole+fraction)*10n**BigInt(places-scale);
  }
  return total+'e-'+places;
}

function shareText(value,total) {
  if(!(total>0) || value==null || value<0) return '—';
  const rounded=(value/total*100).toFixed(1);
  if(value>0 && rounded==='0.0') return '<0.1%';
  if(value<total && rounded==='100.0') return '>99.9%';
  return rounded+'%';
}

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
}
function sourceLinks(el, p) {
  (p.urls||[]).forEach((url,i)=>{
    const a=document.createElement('a');
    a.href=url; a.target='_blank'; a.rel='noopener noreferrer'; a.textContent=' ['+(i+1)+']';
    a.setAttribute('aria-label','查看来源 '+(i+1)+' · '+a.hostname);
    el.append(a);
  });
}
function column(c, field) {
  const pos=c.dataset.dimensions.indexOf(field);
  return c.dataset.source.map(row=>row[pos]);
}
// Retain isolated observations when dense markers would otherwise be hidden.
function lineMarkers(c,field,width,diameter){
  const data=column(c,field);
  const dense=width/data.length<=16;
  const isolated=j=>data[j]!=null && data[j-1]==null && data[j+1]==null;
  const keepPoints=dense && data.some((_,j)=>isolated(j));
  return {
    symbol:'circle',showSymbol:!dense||keepPoints,showAllSymbol:true,
    symbolSize:keepPoints ? (_,p)=>(isolated(p.dataIndex)?diameter:0) : diameter
  };
}
function seriesFor(c) {
  const e=c.encoding;
  if (c.type==='donut') return column(c,e.category).map(name=>({name}));
  return e.series || [e.y];
}
// Reserve contrasting colors for names that occur together anywhere on this page.
const groups=report.charts.filter(c=>c.encoding).map(c=>({type:c.type,series:seriesFor(c)}));
const neighbors=new Map();
for(const {series} of groups){
  for(const {name} of series){
    if(!neighbors.has(name))neighbors.set(name,new Set());
    for(const other of series)if(name!==other.name)neighbors.get(name).add(other.name);
  }
}
for(const {series,type} of groups.sort((a,b)=>b.series.length-a.series.length)){
  for(const [i,{name}] of series.entries()){
    if(names.has(name))continue;
    const preferred=palette[type==='combo'&&i===1?2:i];
    const used=new Set([...neighbors.get(name)].map(n=>names.get(n)));
    names.set(name,[preferred,...palette].find(color=>!used.has(color))||preferred);
  }
}
function legendFor(c) {
  return seriesFor(c).map((s,i)=>({...s,key:s.name,color:names.get(s.name),
    shape:c.type==='combo'&&i===1?'line':'dot'}));
}

function chartContext(c,w,h,mode,size) {
  const legend=legendFor(c), colors=legend.map(s=>s.color);
  return {
    c,w,h,size,legend,colors,e:c.encoding,unit:c.metric.unit,rows:c.dataset.source,
    single:mode==='single',mini:mode==='gallery',narrow:w<480,
    base:{animation:false,color:colors,dataset:{...c.dataset,sourceHeader:false}}
  };
}
