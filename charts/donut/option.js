packages.set('donut',({base,c,e,unit,w,h,single,mini,size,colors,legend})=>{
  const field=e.series[0].field, data=column(c,field);
  const total=decimalSum(data);
  const percent=v=>shareText(v,total);
  const list=!single&&!mini && w>=338 && h>=legend.length*28;
  const cx=list ? w*.213 : w*.5, cy=h*.5;
  const outside=(single && w>=580) || (!list && !single && !mini);
  const r=Math.min(h*.415,w*(list ? .198 : outside ? .29 : .37));
  const text=(x,y,t,sz,fill,align='left',weight=400)=>({
    type:'text',silent:true,x,y,style:{text:t,fill,font:weight+' '+sz+'px '+font,align,verticalAlign:'middle'}
  });
  const big=Math.min(r*.31,1.7*r/(fmt(total).length+1));
  const graphic=[
    text(cx,cy-big*.27,fmt(total),big,ink,'center',600),
    text(cx,cy+big*.68,unit,Math.min(size,r*.16),muted,'center')
  ];
  if(list){
    const pitch=Math.min(56,h/legend.length), x=w*.48, width=w-x-4;
    legend.forEach((s,i)=>{
      const y=cy+pitch*(i-(legend.length-1)/2);
      const itemName=text(x+15,y-6,s.name,12,ink);
      itemName.style.width=Math.max(32,width-86-fmt(data[i]).length*7);
      itemName.style.overflow='truncate';
      graphic.push(
        {type:'circle',silent:true,shape:{cx:x+4,cy:y-6,r:4},style:{fill:colors[i]}},
        itemName,
        text(x+width,y-6,fmt(data[i])+'   '+percent(data[i]),11.5,muted,'right'),
        ...[1,data[i]/total].map((v,j)=>({type:'rect',silent:true,
          shape:{x,y:y+9,width:width*v,height:4,r:2},style:{fill:j?colors[i]:'#eae7e1'}}))
      );
    });
  }
  return {...base,graphic,series:[{
    type:'pie',color:colors,name:c.metric.name,encode:{itemName:e.category,value:field},
    center:[cx,cy],radius:[r*(single && !outside ? .60 : .68),r],avoidLabelOverlap:true,stillShowZeroSum:false,
    itemStyle:{borderColor:paper,borderWidth:2},emphasis:{scaleSize:3},
    label:{show:!list&&!mini,fontSize:size,color:outside?ink:'#fff',
      position:outside?'outside':'inside',formatter:p=>{
        const s=percent(data[p.dataIndex]);
        return outside?p.name+'  '+s:(data[p.dataIndex]/total>.13?s:'');
      }},
    labelLine:{show:outside,length:size,length2:size},
    labelLayout:{hideOverlap:true}
  }],tooltip:{...base.tooltip,trigger:'item',formatter:p=>{
    const v=data[p.dataIndex];
    return esc(p.name)+'　<b>'+reading(v)+esc(unit)+'</b><br>完整范围占比　'+esc(percent(v));
  }}};
});
