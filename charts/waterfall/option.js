packages.set('waterfall',itemChart(({labels,values,e,grid,categoryAxis,numberAxis,amount,unit,mini,size})=>{
  const subtotals=[],names=[...labels,e.totalLabel];
  const total=decimalSum(values,sum=>subtotals.push(sum));
  const data=subtotals.map((sum,i)=>[i,Number(subtotals[i-1]??0),Number(sum)]);
  data.push([values.length,0,Number(total)]);
  return {grid,xAxis:{...categoryAxis,data:names},yAxis:{...numberAxis,name:unit},
    series:[{type:'custom',data,encode:{x:0,y:[1,2]},
      renderItem(params,api){
        const i=params.dataIndex, edge=i===0||i===values.length;
        const [x,a]=api.coord([i,api.value(1)]),b=api.coord([i,api.value(2)])[1];
        const step=api.size([1,0])[0],width=Math.min(68,step*.53);
        const color=edge?palette[0]:values[i]<0?palette[3]:palette[1];
        const children=[{type:'rect',shape:{x:x-width/2,y:Math.min(a,b),width,height:Math.max(1,Math.abs(a-b)),r:2},style:{fill:color}}];
        if(i<values.length)children.push({type:'line',shape:{x1:x+width/2,x2:x+step-width/2,y1:b,y2:b},
          style:{stroke:muted,lineDash:[3,3],lineWidth:1}});
        const text=(!edge&&values[i]>0?'+':'')+fmt(values[i]??total);
        if(!mini&&step>Math.max(58,text.length*size*.65+8))children.push({type:'text',style:{
          x,y:Math.min(a,b)-10,align:'center',verticalAlign:'middle',font:size+'px '+font,fill:ink,text}});
        return {type:'group',children};
      }}],
    detail:i=>[names[i],amount(values[i]??total),...(i&&i<values.length?['累计 '+amount(subtotals[i])]:[])]};
}));
