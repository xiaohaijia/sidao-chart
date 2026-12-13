packages.set('combo',({base,c,w,e,grid,numberAxis,categoryAxis,size,colors,labelFor,narrow,single,tickText})=>{
  const [a,b]=e.series;
  const suffix=b.unit==='%'?'%':'';
  return {...base,grid,xAxis:categoryAxis,yAxis:[
    {...numberAxis,name:a.unit},
    {...numberAxis,name:b.unit,position:'right',
      ...(single?{nameTextStyle:{...numberAxis.nameTextStyle,align:'left',padding:[0,0,0,12]}}:{}),
      splitLine:{show:false},
      axisLabel:{...numberAxis.axisLabel,color:muted,formatter:v=>single?tickText(v,suffix):fmt(v)+suffix}}
  ],series:[
    {name:a.name,type:'bar',encode:{x:e.category,y:a.field},barMaxWidth:size*5.4,barCategoryGap:'55%',
      itemStyle:{color:colors[0]+'54',borderRadius:[5,5,0,0]},label:narrow?{show:false}:{...labelFor(a),position:"insideTop",distance:9},labelLayout:{hideOverlap:true}},
    {name:b.name,type:'line',encode:{x:e.category,y:b.field},yAxisIndex:1,connectNulls:false,smooth:false,
      ...lineMarkers(c,b.field,w,size*.78),lineStyle:{width:size*.22,color:colors[1]},
      itemStyle:{color:colors[1],borderColor:paper,borderWidth:1.5}}
  ]};
});
