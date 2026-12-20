packages.set('stacked-area',ctx=>stacks(ctx,false,color=>({
  type:'line',smooth:false,connectNulls:false,showSymbol:false,
  lineStyle:{width:1.6,color},itemStyle:{color},areaStyle:{color,opacity:.8}
})));
