packages.set('radar',({c,e,colors,w,h,size,mini,unit})=>{
  const labels=column(c,e.category);
  const radius=Math.max(18,Math.min(w*.35,(h-75)/2));
  const textWidth=Math.max(32,w/2-radius-14);
  const scale='量程 '+reading(e.min)+' – '+reading(e.max)+' '+unit;
  return {
    animation:false,color:colors,
    graphic:{type:'text',bottom:1,left:'center',silent:true,
      style:{text:scale,fill:muted,font:size+'px '+font}},
    radar:{
      center:[w/2,(h-18)/2],radius,splitNumber:5,axisNameGap:10,
      indicator:labels.map(name=>({name,min:e.min,max:e.max})),
      axisName:{color:ink,fontSize:size+1,width:textWidth,overflow:'truncate'},
      axisLine:{lineStyle:{color:'#d7d8d0'}},splitLine:{lineStyle:{color:'#d7d8d0'}},
      splitArea:{areaStyle:{color:[palette[1]+'07',palette[1]+'10']}}
    },
    tooltip:{...paperTooltip(),trigger:'item',triggerOn:'mousemove|click',formatter:p=>
      [esc(p.seriesName),...labels.map((label,j)=>esc(label)+'　'+reading(p.value[j])+esc(unit))].join('<br>')},
    series:e.series.map(({name,field},i)=>({
      type:'radar',name,data:[{name,value:column(c,field)}],
      symbol:'circle',symbolSize:mini?5:7,
      lineStyle:{width:2.3,color:colors[i]},
      itemStyle:{color:colors[i],borderColor:paper,borderWidth:1},
      areaStyle:{color:colors[i],opacity:.13},emphasis:{focus:'series'}
    }))
  };
});
