packages.set('funnel',itemChart(({labels,values,amount,size,w,mini})=>({
  series:[{type:'funnel',sort:'none',min:0,max:values[0],minSize:'0%',maxSize:'98%',
    left:'2%',right:w<460?'43%':'35%',top:8,bottom:8,gap:3,
    label:{position:'right',color:ink,fontSize:size,width:w*.34,overflow:'truncate',
      formatter:p=>p.name+(mini?'':'   '+fmt(p.value))},labelLine:{length:10,lineStyle:{color:muted}},
    data:labels.map((name,i)=>({name,value:values[i],itemStyle:{color:palette[i%palette.length],borderWidth:0}}))}],
  detail:i=>[labels[i],amount(values[i]),'占首阶段 '+shareText(values[i],values[0]),
    ...(i?['上一步转化率 '+shareText(values[i],values[i-1])]:[])]
})));
