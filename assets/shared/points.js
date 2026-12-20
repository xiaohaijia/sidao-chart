function points({base,c,e,grid,numberAxis,colors,size,rows,single},symbolSize=size*1.03){
  const text=(r,f)=>r[c.dataset.dimensions.indexOf(f)];
  const axisLabel=a=>a.name+'（'+a.unit+'）';
  return {...base,
    grid:{...grid,...(single?{right:30}:{}),bottom:size*3.9,top:size*3},
    xAxis:{...numberAxis,name:axisLabel(e.x),nameLocation:'middle',nameTextStyle:{...numberAxis.nameTextStyle,align:'center',padding:0},nameGap:size*2.4,
      splitLine:{show:false},axisLine:{show:true,lineStyle:{color:'#d8d5ce'}}},
    yAxis:{...numberAxis,name:axisLabel(e.y),nameTextStyle:{...numberAxis.nameTextStyle,align:'left'}},
    series:[{name:e.y.name,type:'scatter',symbolSize,encode:{x:e.x.field,y:e.y.field},
      itemStyle:{color:colors[0],opacity:.77,borderColor:paper,borderWidth:1},
      emphasis:{scale:1.5,itemStyle:{opacity:1}}}],
    tooltip:{...base.tooltip,trigger:'item',formatter:p=> {
      const row=rows[p.dataIndex];
      return [e.label?esc(text(row,e.label)):'',...measuresFor(e).map(a=>
        esc(a.name)+'　<b>'+reading(text(row,a.field))+esc(a.unit)+'</b>')].filter(Boolean).join('<br>');
    }}
  };
}
