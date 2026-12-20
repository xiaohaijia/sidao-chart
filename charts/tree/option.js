packages.set('tree',itemChart(({c,e,w,h,size,mini,rows})=>{
  const data=hierarchy(c);
  const width=Math.floor(Math.min(145,w/e.path.length*.76));
  const fontSize=Math.max(9,Math.min(size+1,Math.floor((h-8)/(rows.length+1))));
  const pad=Math.min(width+15,w/(e.path.length+1));
  const edgeWidth=Math.max(16,pad-15);
  data[0].label={position:'left',width:edgeWidth};
  return {
    series:[{
      type:'tree',data,orient:'LR',top:18,bottom:6,left:pad,right:pad,
      layout:'orthogonal',roam:false,initialTreeDepth:-1,expandAndCollapse:false,
      symbol:'circle',symbolSize:mini?7:10,
      itemStyle:{color:ink,borderColor:paper,borderWidth:1.5},
      lineStyle:{color:palette[1],width:1.7,curveness:.48},
      label:{position:'top',distance:5,color:ink,fontSize,width,overflow:'truncate'},
      leaves:{itemStyle:{color:palette[1]},label:{position:'right',width:edgeWidth}},
      emphasis:{focus:'ancestor'}
    }],
    detail:(_,p)=>[p.data.path.join(' / ')]
  };
}));
