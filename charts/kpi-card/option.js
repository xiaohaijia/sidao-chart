packages.set('kpi-card',itemChart(({c,labels,values,unit,amount,w,h,size})=>{
  const last=values.length-1, value=fmt(values[last])+unit;
  const text=(str,y,px,fill,weight=400)=>({type:'text',silent:true,left:'center',top:y,
    style:{text:str,fill,font:weight+' '+px+'px '+font}});
  return {graphic:[text(labels[last]+' · '+c.metric.name,h*.09,size+2,muted),
      text(value,h*.23,Math.min(w*.72/(value.length*.75),h*.2),ink,600)],
    grid:{left:'10%',right:'10%',top:'57%',bottom:'14%'},
    xAxis:{type:'category',boundaryGap:false,data:labels,axisTick:{show:false},axisLine:{show:false},
      axisLabel:{color:muted,fontSize:size,interval:i=>i===0||i===last}},
    yAxis:{type:'value',scale:true,show:false},
    series:[{type:'line',data:values,symbol:'circle',symbolSize:7,showAllSymbol:true,
      itemStyle:{color:palette[0]},lineStyle:{width:2.5,color:palette[0]},areaStyle:{color:palette[1],opacity:.19}}],
    detail:i=>[labels[i],amount(values[i])]};
}));
