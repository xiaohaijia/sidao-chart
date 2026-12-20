// The HTML header owns the legend. The full SVG viewport belongs to the plot.
function singleOptions(c,w,h,minimal,active) {
  const ctx=chartContext(c,w,h,'single',minimal?13:12);
  const {size,e,rows,legend}=ctx;
  const axisSize=minimal?12.5:11.5;
  const measures=e.series || (e.y?[e.y]:[]);
  const rightAxis=measures[1]?.unit && measures[1].unit!==ctx.unit;
  const values=measures.map(s=>column(c,s.field));
  const grid={
    top:minimal?34:30, bottom:minimal?36:30,
    left:minimal?54:48, right:rightAxis?48:12, outerBoundsMode:'none'
  };
  // Account for rounded outer ticks, which can be longer than the largest data value.
  // Keep longer amounts and their units inside the exported SVG as well.
  const measure=document.createElement('canvas').getContext('2d');
  measure.font=axisSize+'px '+font;
  const tickText=(v,suffix='')=>{
    const label=fmt(v)+suffix;
    return measure.measureText(label).width>w*.24-14 ? Number(v).toExponential(2)+suffix : label;
  };
  values.forEach((list,i)=>{
    const side=rightAxis && i===1?'right':'left';
    const longest=list.reduce((n,v)=>Math.max(n,Math.abs(v)),0);
    const unit=measures[i].unit||ctx.unit;
    const suffix=side==='right' && unit==='%'?'%':'';
    const signed=list.some(v=>v<0)?-longest:longest;
    const width=Math.max(...[unit,tickText(signed,suffix),tickText(signed*1.5,suffix)]
      .map(text=>measure.measureText(text).width));
    grid[side]=Math.max(grid[side],Math.min(w*.24,Math.ceil(width)+14));
  });
  // Keep the lowest negative bar label clear of the category text.
  const below=['bar','grouped-bar'].includes(c.type) && values.some(list=>list.some(v=>v<0)) ? size+7 : 0;
  grid.bottom+=below;
  const axisText={fontFamily:font,fontSize:axisSize,color:'#8E8B83',hideOverlap:true};
  const numberAxis={
    type:'value',splitNumber:Math.min(6,Math.max(3,Math.floor(h/55))),
    axisLine:{show:false},axisTick:{show:false},
    axisLabel:{...axisText,margin:12,formatter:v=>tickText(v)},
    splitLine:{lineStyle:{color:token('grid-line'),type:[3,4]}},
    nameTextStyle:{color:token('ink-muted'),fontSize:11.5,align:'right',padding:[0,12,0,0]},
    nameGap:11
  };
  if(e.category && (w-grid.left-grid.right)/rows.length<48) grid.right=Math.max(grid.right,24);
  const step=(w-grid.left-grid.right)/rows.length;
  const categoryAxis={
    type:'category',axisTick:{show:false},
    axisLabel:{...axisText,color:muted,fontSize:size+1,fontWeight:500,margin:(minimal?14:10)+below,
      showMinLabel:true,showMaxLabel:true,
      width:Math.max(44,Math.min(w/3,step-6)),overflow:'truncate'},
    axisLine:{show:true,lineStyle:{color:token('baseline'),width:1.1}}
  };
  const peak=values.reduce((best,list)=>list.reduce((m,v)=>v===null?m:Math.max(m,v),best),-Infinity);
  const labelFor=s=>({
    show:legend.length>0 && step/legend.length>size*3.2,position:'top',distance:6,
    fontSize:size,fontWeight:500,color:token('ink-val'),
    rich:{peak:{fontSize:size,fontWeight:600,color:ink}},
    formatter:({value})=>{
      const n=value[c.dataset.dimensions.indexOf(s.field)];
      return n===peak && !rightAxis?'{peak|'+fmt(n)+'}':fmt(n);
    }
  });
  const option=packages.get(c.type)({...ctx,grid,numberAxis,categoryAxis,labelFor,minimal,step,tickText});
  if(packages.get(c.type).item) return option;
  // Focus is visual only. Dataset, scale, missing values and denominators stay intact.
  if(!nativeTip) option.tooltip={show:false,trigger:'none'};
  option.series.forEach((s,i)=>{
    if(s.type==='pie'){
      if(active!==null) s.color=ctx.colors.map((color,j)=>j===active?color:color+'38');
      return;
    }
    if(e.category) s.emphasis={disabled:true};
    if(active===null || active===i) return;
    s.itemStyle={...s.itemStyle,opacity:.22};
    s.lineStyle={...s.lineStyle,opacity:.22};
    if(s.areaStyle) s.areaStyle={...s.areaStyle,opacity:s.areaStyle.opacity*.22};
    s.label={...s.label,opacity:.22};
  });
  return option;
}
