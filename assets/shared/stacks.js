function stacks({base,c,e,grid,categoryAxis,numberAxis,colors,unit,rows,single},percent,makeSeries){
  const categories=column(c,e.category);
  const data=e.series.map(s=>column(c,s.field));
  const totals=rows.map((_,i)=>decimalSum(data.map(v=>v[i])));
  const axis={...numberAxis,name:percent?'%':unit};
  if(percent) Object.assign(axis,{min:0,max:100,interval:25});
  return {
    ...base,grid,xAxis:{...categoryAxis,data:categories},yAxis:axis,
    tooltip:{...base.tooltip,formatter:params=>{
      const i=params[0].dataIndex;
      return [esc(categories[i])+' · 合计 '+reading(totals[i])+esc(unit),
        ...params.map(p=>{
          const n=data[p.seriesIndex][i];
          return p.marker+esc(p.seriesName)+'　'+reading(n)+esc(unit)+(totals[i]>0?' · '+esc(shareText(n,totals[i])):'');
        })].join('<br>');
    }},
    series:e.series.map((s,i)=>({
      name:s.name,stack:'total',emphasis:{focus:'series'},
      data:percent?data[i].map((v,j)=>v/totals[j]*100):data[i],
      ...(makeSeries?makeSeries(colors[i]):{
        type:'bar',barMaxWidth:single?72:42,barCategoryGap:'36%',
        itemStyle:{color:colors[i],borderRadius:i===data.length-1?[4,4,0,0]:0}
      })
    }))
  };
}
