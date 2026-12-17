// Show dataset rows in their original order, before chart transforms.
const detailsDialog = document.getElementById('dataDialog');

function chartTable(chart) {
  const {encoding:e,metric,dimensionLabel,dataset}=chart;
  const labels=new Map(), units=new Map();
  const dims=dimensionLabel?.split(/\s*\/\s*/);
  const tree=chart.type==='treemap' && e.group;
  labels.set(e.category,(tree?dims?.[1]:dims?.[0]) || (tree?'子项':'分类'));
  labels.set(e.group,(tree?dims?.[0]:dims?.[1]) || (tree?'上级分类':'分组'));
  labels.set(e.label,dimensionLabel || '对象');
  labels.set(e.start,'开始日期');
  labels.set(e.end,'结束日期');
  if(e.lower){
    labels.set(e.lower,'下界');
    labels.set(e.upper,'上界');
    units.set(e.lower,e.binUnit);
    units.set(e.upper,e.binUnit);
  }
  const measures=e.series || (e.x?[e.x,e.y]:[]);
  for (const s of measures){
    labels.set(s.field,s.name);
    units.set(s.field,s.unit||metric.unit);
  }
  const columns=dataset.dimensions.map(field=>({
    name:labels.get(field) || field, field, numeric:units.has(field),
    suffix:units.has(field)?'（'+units.get(field)+'）':''
  }));
  return {columns,rows:dataset.source};
}

function showDetails(chart,model=chartTable(chart)) {
  const get=selector=>detailsDialog.querySelector(selector);
  const {columns,rows}=model;
  const meta=get('#detailMeta');
  get('#detailTitle').textContent=chart.title;
  if(chart.provenance){
    const {metric,provenance:p}=chart;
    meta.textContent=[metric.name,metric.aggregation,p.period,p.source,p.note].filter(Boolean).join(' · ');
    sourceLinks(meta,p);
  }else{
    meta.textContent='汇总指标 · 数值按卡片显示精度列出，计算依据见来源图表。';
  }
  const header=get('thead');
  header.replaceChildren();
  const tr=header.insertRow();
  for(const c of columns){
    const th=document.createElement('th');
    th.scope='col';
    th.textContent=c.name;
    if(c.suffix){
      const unit=document.createElement('span');
      unit.textContent=c.suffix;
      th.append(unit);
    }
    if(c.numeric) th.className='numeric';
    if(c.field) th.title=c.field;
    tr.append(th);
  }
  const prev=get('#detailPrev'),next=get('#detailNext'),body=get('tbody');
  const size=50;
  let start=0;
  function paint(offset){
    start=offset;
    body.replaceChildren();
    const end=Math.min(start+size,rows.length);
    for(let i=start;i<end;i++){
      const row=body.insertRow();
      rows[i].forEach((value,j)=>{
        const cell=row.insertCell();
        if(columns[j].numeric) cell.className='numeric';
        cell.textContent=value??'—';
        if(value==null) cell.title='缺失值';
      });
    }
    get('.data-scroll').scrollTo(0,0);
    get('#detailRange').textContent=rows.length<=size?'共 '+end+' 行':(start+1)+'–'+end+' / '+rows.length+' 行';
    prev.hidden=next.hidden=rows.length<=size;
    prev.disabled=!start;
    next.disabled=end===rows.length;
  }
  prev.onclick=()=>paint(start-size);
  next.onclick=()=>paint(start+size);
  detailsDialog.showModal();
  paint(0);
  detailsDialog.scrollTop=0;
}
detailsDialog.querySelector('#closeDetails').onclick=()=>detailsDialog.close();
detailsDialog.addEventListener('click',e=>{
  if(e.target!==detailsDialog) return;
  const r=detailsDialog.getBoundingClientRect();
  if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) detailsDialog.close();
});
