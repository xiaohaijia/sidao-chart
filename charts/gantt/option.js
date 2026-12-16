packages.set('gantt',itemChart(({labels,field,w,size,categoryAxis,numberAxis})=>{
  // Whole UTC days keep inclusive durations independent of daylight-saving rules.
  const starts=field('start'), ends=field('end'), day=86400000;
  const data=labels.map((_,i)=>[Date.parse(starts[i])/day,Date.parse(ends[i])/day+1,i]);
  const min=data.reduce((a,v)=>Math.min(a,v[0]),Infinity),max=data.reduce((a,v)=>Math.max(a,v[1]),-Infinity);
  const showYear=new Date(min*day).getUTCFullYear()!==new Date(max*day).getUTCFullYear();
  const measure=document.createElement('canvas').getContext('2d');
  measure.font=size+'px '+font;
  const widthOf=s=>measure.measureText(s).width;
  const labelWidth=labels.reduce((m,s)=>Math.max(m,widthOf(s)),0);
  const left=Math.ceil(Math.min(w*.40,Math.max(68,labelWidth+18)));
  const right=Math.ceil(widthOf(showYear?'0000-00-00':'00-00')/2)+10;
  const ticks=Math.max(1,Math.min(7,Math.floor((w-left-right)/(2*right+4))));
  return {grid:{left,right,top:8,bottom:34,outerBoundsMode:'none'},
    xAxis:{type:'value',min,max,minInterval:1,splitNumber:ticks,
      splitLine:numberAxis.splitLine,axisLabel:{hideOverlap:true,color:muted,fontSize:size,
        formatter:n=>new Date(n*day).toISOString().slice(showYear?0:5,10)}},
    yAxis:{...categoryAxis,data:labels,inverse:true,axisLabel:{...categoryAxis.axisLabel,width:left-12}},
    series:[{type:'custom',data,encode:{x:[0,1],y:2},
      renderItem(params,api){
        const [x,y]=api.coord([api.value(0),api.value(2)]);
        const width=api.coord([api.value(1),api.value(2)])[0]-x,height=Math.min(32,api.size([0,1])[1]*.53);
        return {type:'rect',shape:{x,y:y-height/2,width,height,r:Math.min(5,width/2)},style:{fill:palette[params.dataIndex%3]}};
      }}],
    detail:i=>[labels[i],starts[i]+' 至 '+ends[i],(data[i][1]-data[i][0])+' 天']};
}));
