const detailsDialog=document.getElementById('dataDialog');

function sourceLinks(el, p) {
  (p.urls||[]).forEach((url,i)=>{
    const a=document.createElement('a');
    a.href=url; a.target='_blank'; a.rel='noopener noreferrer';
    a.textContent=p.urls.length===1?' ↗':' '+(i+1)+'↗';
    a.title=a.hostname;
    a.setAttribute('aria-label','查看来源 '+(i+1)+' · '+a.hostname);
    el.append(a);
  });
}

// Keep provenance separate from the displayed row count (e.g. 200 orders in 8 bins).
function sourceFacts(list,provenance,fields=[]){
  list.replaceChildren();
  function add(label,value){
    const term=document.createElement('dt'), description=document.createElement('dd');
    term.textContent=label;
    description.textContent=value;
    list.append(term,description);
    return description;
  }
  for(const [label,value] of fields) add(label,value);
  if(provenance){
    sourceLinks(add('来源',provenance.source),provenance);
    if(provenance.note) add('说明',provenance.note);
  }
}

function chartTable(chart){
  const {encoding:e,metric,dimensionLabel,dataset,provenance}=chart;
  const labels=new Map(), units=new Map();
  const dims=dimensionLabel?.split(/\s*\/\s*/);
  const tree=chart.type==='treemap' && e.group;
  if(e.category) labels.set(e.category,(tree?dims?.[1]:dims?.[0]) || (tree?'子项':'分类'));
  if(e.group) labels.set(e.group,(tree?dims?.[0]:dims?.[1]) || (tree?'上级分类':'分组'));
  if(e.label) labels.set(e.label,dimensionLabel || '对象');
  if(e.path) e.path.forEach((field,i)=>labels.set(field,dims?.[i] || '第 '+(i+1)+' 层'));
  if(e.source){
    labels.set(e.source,dims?.[0] || '来源');
    labels.set(e.target,dims?.[1] || '去向');
  }
  if(e.start){
    labels.set(e.start,'开始日期');
    labels.set(e.end,'结束日期');
  }
  if(e.lower){
    labels.set(e.lower,'下界');
    labels.set(e.upper,'上界');
    units.set(e.lower,e.binUnit);
    units.set(e.upper,e.binUnit);
  }
  const measures=measuresFor(e);
  for(const s of measures){
    labels.set(s.field,s.name);
    units.set(s.field,s.unit||metric.unit);
  }
  // Use the same colors as the chart, including when columns have been reordered.
  const colors=new Map();
  if(e.series?.length>1){
    for(const s of legendFor(chart)) colors.set(s.field,s.color);
  }
  const slices=chart.type==='donut'?legendFor(chart):null;
  const distinctUnits=[...new Set(units.values())];
  const commonUnit=distinctUnits.length===1?distinctUnits[0]:null;
  const columns=dataset.dimensions.map(field=>({
    name:labels.get(field) || field, field, numeric:units.has(field), color:colors.get(field),
    date:(chart.type==='calendar-heatmap' && field===e.category) || field===e.start || field===e.end, slices:field===e.category?slices:null,
    unit:commonUnit?null:units.get(field)
  }));
  const meta=[provenance.period,metric.name+' · '+metric.aggregation];
  if(commonUnit) meta.push('单位 '+commonUnit);
  return {columns,rows:dataset.source,meta,provenance};
}

function showDetails(chart,model=chartTable(chart)){
  const get=selector=>detailsDialog.querySelector(selector);
  const {columns,rows,meta,provenance}=model;
  const summary=chart.type==='kpi';
  detailsDialog.classList.toggle('is-summary',summary);
  get('#detailTitle').textContent=chart.title;
  get('#detailMeta').replaceChildren(...meta.map(text=>{
    const span=document.createElement('span');
    span.textContent=text;
    return span;
  }));
  sourceFacts(get('#detailNotes'),provenance);
  const header=get('thead');
  header.replaceChildren();
  const tr=header.insertRow();
  for(const c of columns){
    const th=document.createElement('th');
    th.scope='col';
    th.textContent=c.name;
    if(c.unit){
      const unit=document.createElement('span');
      unit.textContent='（'+c.unit+'）';
      th.append(unit);
    }
    if(c.numeric) th.className='numeric';
    if(c.color){
      th.classList.add('series');
      th.style.setProperty('--series-color',c.color);
    }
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
        const col=columns[j];
        if(col.numeric) cell.className='numeric';
        if(col.date) cell.className='date';
        if(col.slices){
          cell.classList.add('series');
          cell.style.setProperty('--series-color',col.slices[i].color);
        }
        if(summary) cell.append(value);
        else if(value==null){
          cell.textContent='—';
          cell.title='缺失值';
          cell.classList.add('missing');
        }else{
          // Only group thousands. Never round a small observation to fit the column.
          cell.textContent=typeof value==='number' && Math.abs(value)>=1000?reading(value):value;
        }
      });
    }
    get('.data-scroll').scrollTo(0,0);
    get('#detailRange').textContent=summary?rows.length+' 项指标':
      rows.length<=size?'共 '+end+' 行':(start+1)+'–'+end+' / '+rows.length+' 行';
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
