packages.set('bubble',ctx=>{
  const {c,e,w,h,size}=ctx;
  const weights=column(c,e.size.field);
  const largest=Math.sqrt(weights.reduce((a,b)=>Math.max(a,b)));
  const diameter=Math.min(w*.115,h*.16,66);
  // A single area scale survives resizing. Leave room for points on either axis.
  const symbolSize=(_,p)=>diameter*(Math.sqrt(weights[p.dataIndex])/largest);
  const option=points(ctx,symbolSize);
  for(const axis of [option.xAxis,option.yAxis]){
    axis.scale=true;
    axis.boundaryGap=['12%','12%'];
  }
  option.series[0].itemStyle.opacity=.68;
  option.series[0].emphasis.scale=false;
  option.graphic={type:'text',right:3,top:0,silent:true,style:{
    text:'圆面积 · '+e.size.name+'（'+e.size.unit+'）',fill:muted,
    font:size+'px '+font,width:w*.5,overflow:'truncate'
  }};
  return option;
});
