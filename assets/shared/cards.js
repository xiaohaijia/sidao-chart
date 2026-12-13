// Compact chart areas used by the canvas and the sample library.
function buildOptions(c,w,h,mode) {
  const ctx=chartContext(c,w,h,mode,11);
  const {size,e,unit,rows}=ctx;
  const gap=Math.round(size*1.45);
  const label={color:muted,fontSize:size,hideOverlap:true,margin:size*.75};
  const numberAxis={
    type:'value',splitNumber:Math.max(2,Math.min(6,Math.floor(h/size/6))),
    axisLine:{show:false},axisTick:{show:false},
    axisLabel:{...label,formatter:fmt},
    splitLine:{lineStyle:{color:'rgba(103,84,52,0.115)',type:'dashed'}},
    nameTextStyle:{fontSize:size,color:ink,align:'center'},nameGap:gap
  };
  const categoryAxis={type:'category',axisTick:{show:false},axisLabel:{
    ...label,width:Math.min(w/3,Math.max(42,w/Math.min(rows.length,7)-8)),overflow:'truncate'
  },axisLine:{onZero:false,lineStyle:{color:'#d8d5ce'}}};
  const grid={top:26,bottom:size*1.3,left:6,right:8,
    outerBoundsMode:'same',outerBoundsContain:'axisLabel'};
  const base={...ctx.base,legend:{show:false,data:ctx.legend.map(s=>s.name)},
    tooltip:{trigger:'axis',confine:true,transitionDuration:0,backgroundColor:'rgba(252,251,248,.97)',
      borderColor:'rgba(31,53,69,.12)',padding:[9,13],textStyle:{fontSize:Math.max(12,size),color:ink,fontFamily:font},
      axisPointer:{type:'line',lineStyle:{color:'#b7bab5',type:'dashed'}},
      extraCssText:'border-radius:10px;box-shadow:0 6px 22px #1f354513;pointer-events:none;',
      formatter(params) {
        const group=Array.isArray(params)?params:[params];
        if(!group.length)return "";
        return [esc(group[0].name), ...group.map(p=>{
          const s=e.series[p.seriesIndex], value=rows[p.dataIndex][c.dataset.dimensions.indexOf(s.field)];
          return p.marker+esc(s.name)+'　<b>'+reading(value)+(value==null?'':esc(s.unit||unit))+'</b>';
        })].join('<br>');
      }}
  };
  return packages.get(c.type)({...ctx,base,grid,numberAxis,categoryAxis,labelFor:()=>({show:false})});
}

function mount(el,c,mode) {
  el.setAttribute('aria-label',c.title+'。'+c.insight.summary);
  const chart=echarts.init(el,'sidao',{renderer:'svg'});
  instances.set(c.id,chart);
  let last='';
  function render() {
    const w=el.clientWidth,h=el.clientHeight;
    if(!w||!h||last===w+'x'+h) return;
    last=w+'x'+h;
    chart.resize({width:w,height:h,silent:true});
    chart.setOption(buildOptions(c,w,h,mode),{notMerge:true});
  }
  render();
  new ResizeObserver(render).observe(el);
  return chart;
}
