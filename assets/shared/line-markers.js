// Retain isolated observations when dense markers would otherwise be hidden.
function lineMarkers(c,field,width,diameter){
  const data=column(c,field);
  const dense=width/data.length<=16;
  const isolated=j=>data[j]!=null && data[j-1]==null && data[j+1]==null;
  const keepPoints=dense && data.some((_,j)=>isolated(j));
  return {
    symbol:'circle',showSymbol:!dense||keepPoints,showAllSymbol:true,
    symbolSize:keepPoints ? (_,p)=>(isolated(p.dataIndex)?diameter:0) : diameter
  };
}
