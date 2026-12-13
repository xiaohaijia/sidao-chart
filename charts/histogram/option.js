packages.set('histogram',itemChart(({field,values,e,unit,amount,categoryAxis,numberAxis,grid,w})=>{
  const lo=field('lower'),hi=field('upper');
  const bins=lo.map((v,i)=>'['+reading(v)+', '+reading(hi[i])+(i===lo.length-1?']':')'));
  return {readAxis:'x',grid:{...grid,bottom:52,outerBoundsMode:'none',left:Math.max(39,grid.left),right:18},
    xAxis:{...categoryAxis,data:bins,name:e.binUnit,nameLocation:'middle',nameGap:33,
      axisLabel:{...categoryAxis.axisLabel,width:Math.max(65,w/bins.length-6),fontSize:11,showMaxLabel:true}},
    yAxis:{...numberAxis,name:unit,minInterval:1},
    series:[{type:'bar',data:values,barCategoryGap:0,barGap:0,itemStyle:{color:palette[0],borderColor:paper,borderWidth:1}}],
    detail:i=>[bins[i]+' '+e.binUnit,amount(values[i])]};
}));
