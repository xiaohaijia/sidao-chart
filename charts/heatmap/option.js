packages.set('heatmap',itemChart(({labels,field,values,amount,categoryAxis,w,h,unit,mini,size})=>{
  const groups=field('group'),xs=[...new Set(labels)],ys=[...new Set(groups)];
  const indexByName=names=>new Map(names.map((name,i)=>[name,i]));
  const xIndex=indexByName(xs),yIndex=indexByName(ys);
  const {visualMap,min,constant,format}=valueScale(values,unit,w);
  const axis=data=>({...categoryAxis,data,axisLine:{show:false},splitArea:{show:false},
    axisLabel:{color:muted,fontSize:size,hideOverlap:true,overflow:'truncate',width:66}});
  return {grid:{left:72,right:6,top:8,bottom:75,outerBoundsMode:'none'},
    xAxis:axis(xs),yAxis:{...axis(ys),inverse:true},
    graphic:constant?[{type:'text',left:'center',bottom:8,silent:true,
      style:{text:'全部实测值均为 '+amount(min),fill:muted,font:size+'px '+font}}]:[],
    visualMap:{...visualMap,dimension:2},
    series:[{type:'heatmap',data:values.map((v,i)=>[xIndex.get(labels[i]),yIndex.get(groups[i]),v]),
      itemStyle:{borderColor:paper,borderWidth:3,borderRadius:5},
      label:{show:!mini&&(w-78)/xs.length>35&&(h-83)/ys.length>18,fontSize:size,formatter:p=>format(p.value[2])}}],
    detail:i=>[labels[i]+' · '+groups[i],amount(values[i])]};
}));
