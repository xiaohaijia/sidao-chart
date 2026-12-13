packages.set('bullet',itemChart(({labels,vectors,amount,numberAxis,categoryAxis,unit,w,h,size,mini,e})=>{
  const [actual,target]=vectors;
  const height=Math.min(24,(h-45)/labels.length*.38);
  return {grid:{left:Math.min(110,w*.22),right:mini?34:58,top:12,bottom:33,outerBoundsMode:'none'},
    xAxis:{...numberAxis,min:0,name:unit,nameGap:12,splitNumber:w<500?3:5,nameTextStyle:{color:muted,fontSize:size}},
    yAxis:{...categoryAxis,inverse:true,data:labels,axisLabel:{...categoryAxis.axisLabel,width:Math.min(92,w*.22-12)}},
    series:[{type:'custom',data:actual.map((v,i)=>[v,i,target[i]]),encode:{x:[0,2],y:1},
      renderItem(params,api){
        const [x,y]=api.coord([api.value(0),api.value(1)]);
        const goal=api.coord([api.value(2),api.value(1)])[0],start=params.coordSys.x;
        return {type:'group',children:[
          {type:'rect',shape:{x:start,y:y-height*.8,width:params.coordSys.width,height:height*1.6,r:3},style:{fill:'#EAE8E1'}},
          {type:'rect',shape:{x:start,y:y-height/2,width:x-start,height,r:2},style:{fill:palette[0]}},
          {type:'line',shape:{x1:goal,x2:goal,y1:y-height,y2:y+height},style:{stroke:palette[2],lineWidth:4}}
        ]};
      }}],
    detail:i=>[labels[i],e.series[0].name+' '+amount(actual[i]),e.series[1].name+' '+amount(target[i]),
      '实际值 / 目标值 '+fmt(actual[i]/target[i]*100)+'%']};
}));
