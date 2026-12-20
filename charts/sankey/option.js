packages.set('sankey',itemChart(({c,field,values,w,h,mini,size,amount})=>{
  const from=field('source'),to=field('target'),total=decimalSum(values);
  const headings=c.dimensionLabel?.split(/\s*\/\s*/) || [];
  const columns=[headings[0]||'来源',headings[1]||'去向'];
  const nodes=[];
  // Use independent IDs on the two sides, even when both show the same label.
  function side(labels,depth){
    const flows=new Map();
    labels.forEach((label,i)=>{
      if(!flows.has(label)) flows.set(label,[]);
      flows.get(label).push(values[i]);
    });
    const byLabel=new Map();
    for(const [caption,amounts] of flows){
      const node={name:'n'+nodes.length,depth,caption,sum:decimalSum(amounts),
        label:{position:depth?'right':'left'},itemStyle:{color:palette[byLabel.size%palette.length]}};
      byLabel.set(caption,node);
      nodes.push(node);
    }
    return byLabel;
  }
  const sources=side(from,0),targets=side(to,1);
  const links=values.map((value,i)=>({source:sources.get(from[i]).name,target:targets.get(to[i]).name,value}));
  const pad=Math.min(w*.27,mini?78:136),count=Math.max(sources.size,targets.size);
  const lineHeight=size+5,showValue=!mini && h/count>lineHeight*2.5;
  return {
    graphic:columns.map((text,i)=>({type:'text',top:2,...(i?{right:6}:{left:6}),silent:true,
      style:{text,fill:muted,font:size+'px '+font,width:pad,overflow:'truncate'}})),
    series:[{type:'sankey',data:nodes,links,left:pad,right:pad,top:36,bottom:16,
      nodeWidth:mini?10:15,nodeGap:Math.max(1,Math.min(29,(h-52)/count*.35)),
      draggable:false,layoutIterations:0,emphasis:{focus:'adjacency'},
      lineStyle:{color:'gradient',opacity:.34,curveness:.5},
      label:{color:ink,fontSize:size+1,width:pad-12,overflow:'truncate',lineHeight,
        formatter:p=>p.data.caption+(showValue?'\n'+amount(p.data.sum):'')}}],
    detail:(_,p)=>{
      if(p.dataType==='edge'){
        const i=p.dataIndex;
        return [from[i]+' → '+to[i],amount(values[i]),
          '占来源 '+shareText(values[i],sources.get(from[i]).sum),
          '占去向 '+shareText(values[i],targets.get(to[i]).sum)];
      }
      return [columns[p.data.depth]+' · '+p.data.caption,'合计 '+amount(p.data.sum),
        '占整体 '+shareText(p.data.sum,total)];
    }
  };
}));
