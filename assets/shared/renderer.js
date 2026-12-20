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

function decimalParts(value) {
  const [mantissa,exponent='0']=String(value).split('e');
  const [whole,fraction='']=mantissa.split('.');
  return [BigInt(whole+fraction),fraction.length-Number(exponent)];
}

// Keep the sum as a decimal string so large opposite amounts cannot erase a small item.
function decimalSum(values,onSubtotal) {
  let total=0n, places=0;
  for(const n of values){
    if(n==null) throw new Error('缺失值不能用于合计');
    const [coefficient,scale]=decimalParts(n);
    if(scale>places){
      total*=10n**BigInt(scale-places);
      places=scale;
    }
    total+=coefficient*10n**BigInt(places-scale);
    if(onSubtotal) onSubtotal(total+'e-'+places);
  }
  return total+'e-'+places;
}

// Align decimal scales before comparing or rounding a ratio, including subtotals.
function decimalRatio(value,total) {
  const [n,ns]=decimalParts(value),[d,ds]=decimalParts(total);
  return [n*10n**BigInt(Math.max(0,ds-ns)),d*10n**BigInt(Math.max(0,ns-ds))];
}

function shareText(value,total) {
  if(!(total>0) || value==null || value<0) return '—';
  const [n,d]=decimalRatio(value,total);
  const tenths=(n*1000n+d/2n)/d;
  if(n>0n && tenths===0n) return '<0.1%';
  if(n<d && tenths===1000n) return '>99.9%';
  return (tenths/10n)+'.'+(tenths%10n)+'%';
}

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
}
function column(c, field) {
  const pos=c.dataset.dimensions.indexOf(field);
  return c.dataset.source.map(row=>row[pos]);
}
function measuresFor(e) {
  return e.series || [e.x,e.y,e.size].filter(Boolean);
}
function seriesFor(c) {
  if(packages.get(c.type).item) return [];
  const e=c.encoding;
  if (c.type==='donut') return column(c,e.category).map(name=>({name}));
  return e.series || [e.y];
}
// Reserve contrasting colors for names that occur together anywhere on this page.
function assignColors(){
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
}
function legendFor(c) {
  return seriesFor(c).map((s,i)=>({...s,color:names.get(s.name),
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
