packages.set('bar', ({base,c,e,grid,numberAxis,categoryAxis,unit,size,labelFor,colors,w,rows,single,step,minimal}) => {
  const negative=e.series.some(s=>column(c,s.field).some(v=>v<0));
  const count=e.series.length;
  let radius=Math.max(2,Math.min(size*.48,w/rows.length/count*.12));
  let geometry={barMaxWidth:size*3.6,barGap:'10%',barCategoryGap:'33%'};
  if(single){
    // Match the master at presentation width. Reserve space between groups on phones.
    const gap=Math.min(minimal?10:9,step*.22/count);
    const width=Math.max(.1,Math.min(minimal?64:44,
      Math.max(20,(step*.54-gap*(count-1))/count),(step*.84-gap*(count-1))/count));
    geometry={barWidth:width,barGap:gap/width*100+'%'};
    radius=Math.min(4,width/2);
  }
  return {...base,grid,xAxis:categoryAxis,yAxis:{...numberAxis,name:unit},
    series:e.series.map((s,i)=>({
      name:s.name,type:'bar',encode:{x:e.category,y:s.field},...geometry,
      itemStyle:{color:colors[i],borderRadius:negative?0:[radius,radius,0,0]},
      label:{...labelFor(s),position:'outside'},labelLayout:{hideOverlap:true},
      emphasis:{focus:'series'}
    }))};
});
