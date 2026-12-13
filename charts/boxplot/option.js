packages.set('boxplot',itemChart(({labels,vectors,e,amount,unit,grid,categoryAxis,numberAxis})=>({
  grid,xAxis:{...categoryAxis,data:labels},yAxis:{...numberAxis,name:unit,scale:true},
  series:[{type:'boxplot',data:labels.map((_,i)=>vectors.map(v=>v[i])),boxWidth:[8,60],
    itemStyle:{color:palette[1]+'60',borderColor:palette[0],borderWidth:1.7}}],
  detail:i=>[labels[i],...vectors.map((v,j)=>e.series[j].name+'　'+amount(v[i]))]
})));
