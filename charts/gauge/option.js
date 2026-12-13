packages.set('gauge',itemChart(({labels,values,amount,e,unit,size,w,h})=>({
  series:[{type:'gauge',center:['50%','59%'],radius:'88%',startAngle:210,endAngle:-30,
    min:e.min,max:e.max,splitNumber:6,axisLine:{lineStyle:{width:13,color:[[1,'#E6E4DC']]}},
    progress:{show:true,width:13,roundCap:true,itemStyle:{color:palette[1]}},
    axisTick:{show:false},splitLine:{distance:4,length:6,lineStyle:{width:1,color:muted}},
    axisLabel:{distance:15,fontSize:size,color:muted,formatter:fmt},pointer:{width:4,length:'54%',itemStyle:{color:palette[0]}},
    anchor:{show:true,size:9,itemStyle:{color:palette[0]}},
    title:{offsetCenter:[0,'76%'],fontSize:size,color:muted},
    detail:{offsetCenter:[0,'47%'],fontSize:Math.min(38,w*.076,h*.097),color:ink,formatter:v=>fmt(v)+unit},
    data:[{value:values[0],name:labels[0]}]}],
  detail:()=>[labels[0],amount(values[0]),'量程 '+reading(e.min)+' – '+amount(e.max)]
})));
