packages.set('area',({base,c,e,grid,categoryAxis,numberAxis,colors,unit,size,w})=>{
  const s=e.series[0];
  return {...base,grid,xAxis:{...categoryAxis,boundaryGap:true},yAxis:{...numberAxis,name:unit},
    series:[{type:'line',name:s.name,encode:{x:e.category,y:s.field},smooth:false,connectNulls:false,
      ...lineMarkers(c,s.field,w,size*.65),lineStyle:{width:size*.21,color:colors[0]},
      itemStyle:{color:colors[0],borderColor:paper,borderWidth:1.5},
      areaStyle:{origin:0,color:colors[0],opacity:.16}}]};
});
