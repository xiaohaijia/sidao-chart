packages.set('sunburst',itemChart(({c,w,h,values,amount,size,mini,unit})=>{
  const roots=hierarchy(c),total=decimalSum(values);
  const radius=Math.floor(Math.min(w,h)*.48);
  // Sum original leaf values at every level. Only drawing angles need a Number.
  function decorate(node,color,depth){
    const leaves=node.children?node.children.flatMap(child=>decorate(child,color,depth+1)):[values[node.rowIndex]];
    node.sum=decimalSum(leaves);
    node.value=Number(node.sum);
    const tint=[0,.32,.65][depth];
    const fill=echarts.color.lerp(tint,[color,paper]);
    const [r,g,b]=echarts.color.parse(fill);
    node.itemStyle={color:fill};
    const arc=2*Math.PI*radius*(.32+.27*depth)*node.value/total;
    node.label={color:r*.3+g*.59+b*.11<130?paper:ink,
      show:arc>size*(node.name.length+.6),rotate:'tangential',fontSize:size};
    if(node.children)node.children.forEach(child=>child.parentSum=node.sum);
    return leaves;
  }
  roots.forEach((node,i)=>decorate(node,palette[i%palette.length],0));
  const centerText=fmt(total)+unit;
  return {
    graphic:!mini&&centerText.length*size<radius*.73?[{type:'text',silent:true,left:'center',top:'center',
      style:{text:centerText,fill:ink,font:'600 '+size+'px '+font}}]:[],
    series:[{type:'sunburst',data:roots,sort:null,nodeClick:false,emphasis:{focus:'ancestor'},
      radius:[radius*.19,radius],itemStyle:{borderColor:paper,borderWidth:mini?1:2}}],
    detail:(_,p)=>{
      const d=p.data;
      return [d.path.join(' / '),amount(d.sum),
        ...(d.parentSum?['占上级 '+shareText(d.sum,d.parentSum)]:[]),
        '占整体 '+shareText(d.sum,total)];
    }
  };
}));
