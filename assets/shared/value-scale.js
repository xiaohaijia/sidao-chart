// Only observed values define the range. An observed zero belongs on the scale.
function valueScale(values,unit,width){
  let min=Infinity,max=-Infinity;
  for(const value of values){
    if(value==null)continue;
    min=Math.min(min,value);
    max=Math.max(max,value);
  }
  const constant=min===max;
  // Compact rounding must not give two distinct ends of a gradient the same label.
  const format=fmt(min)===fmt(max)?reading:fmt;
  const text=[format(max)+unit,format(min)+unit];
  const labelWidth=text.reduce((w,t)=>w+echarts.format.getTextRect(t,'11px '+font).width,0);
  // Keep space for the end labels, padding and the missing-data key on narrow cards.
  const barWidth=Math.max(24,Math.min(144,width*.3,width-labelWidth-100));
  const colors=constant?[palette[1]]:['#c1ddcf',palette[1],palette[0]];
  const visualMap={
    show:!constant,min,max,orient:'horizontal',left:'center',bottom:0,
    itemWidth:10,itemHeight:barWidth,calculable:false,
    text,textStyle:{fontSize:11,color:muted},
    inRange:{color:colors}
  };
  return {visualMap,min,constant,format,missingColor:'#dedbd3',
    dark:value=>value!=null && value>min+.61*(max-min)};
}
