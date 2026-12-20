packages.set('calendar-heatmap',itemChart(({labels,values,e,amount,w,h,unit,size})=>{
  const byDay=new Map(labels.map((day,i)=>[day,values[i]]));
  const sorted=[...labels].sort();
  const [first,last]=e.range||[sorted[0],sorted[sorted.length-1]];
  const year=first.slice(0,4),start=+first.slice(5,7),months=+last.slice(5,7)-start+1;
  const valid=values.filter(v=>v!=null),min=Math.min(...valid),max=Math.max(...valid);
  const calendar=[],series=[],graphic=[],measured=[];
  const colors=['#cfe2d5',palette[1],palette[0]];
  // Fit complete months into equal boxes. The legend and the scale are shared.
  const available=h-38;
  let cols=1,cell=0;
  for(let n=1;n<=months;n++){
    const height=available/Math.ceil(months/n);
    const side=Math.min((w/n-12)/7,Math.max((height-40)/6,Math.min(11,(height-21)/6)));
    if(side>cell){cols=n;cell=side;}
  }
  cell=Math.max(3,Math.floor(cell));
  const rows=Math.ceil(months/cols),slot=available/rows;
  const compact=cell<12;
  const pad=n=>String(n).padStart(2,'0');
  for(let m=0;m<months;m++){
    const month=start+m,prefix=year+'-'+pad(month);
    const from=first>prefix+'-01'?first:prefix+'-01';
    const end=prefix+'-'+new Date(Date.UTC(+year,month,0)).getUTCDate();
    const to=last<end?last:end;
    const count=Math.min(cols,months-Math.floor(m/cols)*cols);
    const left=Math.round((m%cols+.5+(cols-count)/2)*w/cols-cell*3.5);
    const top=Math.round((Math.floor(m/cols)+.5)*slot-cell*3+(compact?10:18));
    graphic.push({type:'text',silent:true,left,top:top-(compact?16:35),
      style:{text:month+' 月',fill:ink,font:'600 '+size+'px '+font}});
    calendar.push({
      range:[from,to],orient:'vertical',cellSize:cell,left,top,
      dayLabel:{show:!compact,firstDay:1,nameMap:[...'日一二三四五六'],position:'start',
        color:muted,fontSize:Math.min(11,cell-1),margin:5},
      monthLabel:{show:false},yearLabel:{show:false},splitLine:{show:false},
      itemStyle:{color:'transparent',borderWidth:0}
    });
    const days=[],missing=[];
    for(let d=+from.slice(8);d<=+to.slice(8);d++){
      const key=prefix+'-'+pad(d),value=byDay.get(key);
      if(value==null) missing.push([key]);
      else days.push([key,value]);
    }
    const position={coordinateSystem:'calendar',calendarIndex:m};
    measured.push(series.length);
    series.push({...position,type:'heatmap',data:days,
      itemStyle:{borderColor:paper,borderWidth:cell>=15?3:1,borderRadius:Math.min(5,cell/5)},
      label:{show:cell>=21,fontSize:size-1,color:ink,
        rich:{light:{color:paper,fontSize:size-1}},
        formatter:p=>{
          const day=+p.value[0].slice(8);
          return p.value[1]>min+.61*(max-min)?'{light|'+day+'}':String(day);
        }}});
    if(missing.length) series.push({...position,type:'scatter',data:missing,
      symbol:'roundRect',symbolSize:cell-2,itemStyle:{color:'#ddd9d0',opacity:1},
      label:{show:cell>=21,color:muted,fontSize:size-1,formatter:p=>String(+p.value[0].slice(8))}});
  }
  const constant=min===max;
  if(constant) graphic.push({type:'text',left:8,bottom:8,silent:true,
    style:{text:'实测值均为 '+amount(min),fill:muted,font:size+'px '+font}});
  if(series.length>months) graphic.push({type:'text',right:5,bottom:13,silent:true,
    style:{text:'灰格 未报',fill:muted,font:size+'px '+font}});
  return {calendar,graphic,series,
    visualMap:{show:!constant,seriesIndex:measured,dimension:1,min,max,
      orient:'horizontal',left:series.length>months?0:'center',bottom:0,itemWidth:9,itemHeight:Math.min(144,w*.3),
      text:[fmt(max)+unit,fmt(min)],textStyle:{fontSize:11,color:muted},
      inRange:{color:constant?[palette[1]]:colors}},
    detail:(_,p)=>{
      const day=p.data[0],value=byDay.get(day);
      return [day,value==null?'未报':amount(value)];
    }};
}));
