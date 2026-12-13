packages.set('horizontal-bar',itemChart(({labels,values,numberAxis,categoryAxis,unit,amount,w,h,size,mini})=>{
  const axisLabels=labels.map((s,i)=>values[i]?s:s+' · '+fmt(values[i]));
  const left=Math.min(w*.35,axisLabels.reduce((n,s)=>Math.max(n,Math.min(12,s.length)),0)*(size+1)+24);
  const signed=values.some(v=>v<0);
  return {readAxis:'y',grid:{left,right:mini?34:56,top:10,bottom:36,outerBoundsMode:'none'},
    xAxis:{...numberAxis,name:unit,nameGap:12,splitNumber:w<500?3:5,nameTextStyle:{color:muted,fontSize:size}},
    yAxis:{...categoryAxis,inverse:true,data:labels,axisLabel:{...categoryAxis.axisLabel,width:left-12,
      formatter:(_,i)=>axisLabels[i]}},
    series:[{type:'bar',barMaxWidth:32,barCategoryGap:'42%',data:values,
      itemStyle:{color:palette[0],borderRadius:signed?0:[0,4,4,0]},
      label:{show:!mini&&h/values.length>22&&!signed,position:'right',distance:8,
        color:ink,fontSize:size,formatter:p=>p.value?fmt(p.value):''},labelLayout:{hideOverlap:true}}],
    detail:i=>[labels[i],amount(values[i])]};
}));
