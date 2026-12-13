packages.set('treemap',itemChart(({e,labels,field,values,amount,size,mini})=>{
  const groups=new Map(), parents=e.group?field('group'):null;
  const leaves=labels.map((name,i)=>({name,value:values[i],parentName:parents?.[i]}));
  if(parents) leaves.forEach((leaf,i)=>{
    const key=parents[i];
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(leaf);
  });
  // Mix each hue with the same paper color so small labels can stay in dark ink.
  const tint=(leaf,index,shade)=>({...leaf,itemStyle:{
    color:echarts.color.lerp(shade,[palette[index%palette.length],paper])
  }});
  const data=parents?[...groups].map(([name,children],i)=>({
    name,children:children.map((leaf,j)=>tint(leaf,i,.53+.24*(j%4)/3))
  })):leaves.map((leaf,i)=>tint(leaf,i,.55));
  const total=decimalSum(values);
  return {series:[{type:'treemap',animation:false,data,roam:false,nodeClick:false,breadcrumb:{show:false},
    left:2,right:2,top:2,bottom:2,visibleMin:0,sort:'desc',
    itemStyle:{gapWidth:3,borderWidth:1,borderColor:paper},
    upperLabel:{show:false},
    label:{show:true,color:ink,fontSize:size,overflow:'truncate',formatter:p=>p.name+(mini?'':'\n'+fmt(p.value))},
    levels:[{color:palette,itemStyle:{gapWidth:5}},
      {upperLabel:{show:!!parents,height:mini?19:26,color:ink,fontSize:size,backgroundColor:paper,
        formatter:p=>p.name+'  '+fmt(p.value)},itemStyle:{gapWidth:2}}]}],
    detail:(_,p)=>[[p.data.parentName,p.name].filter(Boolean).join(' / '),amount(p.value),'占整体 '+shareText(p.value,total)]};
}));
