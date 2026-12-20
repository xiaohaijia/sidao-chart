// Natural Earth 5.1.1, 1:110m Admin 1. AK and HI use separate display insets.
const stateNames=new Map(stateBoundaries.features.map(f=>[f.properties.name,f.properties.label]));
echarts.registerMap('us-states',stateBoundaries,{
  'US-AK':{left:-125,top:24,width:12,height:7},
  'US-HI':{left:-112,top:24,width:6,height:3}
});
packages.set('choropleth',itemChart(({w,h,mini,size,labels,values,unit,amount})=>{
  const observed=new Map(labels.map((code,i)=>[code,values[i]]));
  const real=values.filter(v=>v!=null),min=Math.min(...real),max=Math.max(...real);
  const constant=min===max,missing='#dedbd3',colors=['#c1ddcf','#69978a','#1f3545'];
  const small=['US-VT','US-NH','US-MA','US-CT','US-RI','US-NJ','US-DE','US-MD','US-DC'];
  const data=Array.from(stateNames.keys(),name=>{
    const value=observed.get(name)??null;
    // A flat visualMap domain can also paint missing regions. Color constants explicitly.
    return {name,value,itemStyle:{areaColor:value==null?missing:colors[0]},
      label:{show:!mini&&w>550&&h>270&&!small.includes(name),
        color:value!=null&&value>min+.48*(max-min)?paper:ink}};
  });
  const below=!mini&&w<530&&h>310;
  const graphic=[],right=mini||below?4:Math.min(w*.27,134);
  const hasMissing=data.some(d=>d.value==null);
  const text=(value,position,width=w)=>graphic.push({type:'text',silent:true,...position,
    style:{text:value,font:size+'px '+font,fill:muted,width,overflow:'truncate'}});
  const mapHeight=h-(below?145:52);
  if(!mini){
    const gap=Math.min(31,mapHeight/small.length);
    small.forEach((code,i)=>{
      const value=observed.get(code);
      const position=below?{left:(i%3+.17)*w/3,top:mapHeight+20+Math.floor(i/3)*25}
        :{left:w-right+6,top:(mapHeight-gap*small.length)/2+gap*i+4};
      const label=code.slice(3)+'   '+(value==null?'未报':amount(value));
      text(label,position,below?w/3-10:right-8);
    });
  }
  if(hasMissing)text('灰色 未报',{left:w-60,bottom:12},60);
  if(constant)text('实测值均为 '+amount(min),{left:4,bottom:12},w-70);
  return {graphic,
    visualMap:constant?[]:{min,max,orient:'horizontal',left:hasMissing?0:'center',bottom:0,
      itemHeight:Math.min(w*.29,155),itemWidth:10,calculable:false,text:[fmt(max)+unit,fmt(min)],
      textStyle:{fontSize:11,color:muted},inRange:{color:colors},outOfRange:{color:missing}},
    series:[{type:'map',map:'us-states',data,roam:false,selectedMode:false,aspectScale:.78,
      layoutCenter:[(w-right)/2,mapHeight/2+5],layoutSize:Math.min(w-right-6,mapHeight*1.74),
      label:{formatter:p=>p.name.slice(3),fontSize:10},labelLayout:{hideOverlap:true},
      itemStyle:{areaColor:missing,borderColor:paper,borderWidth:mini?0.6:1},
      emphasis:{label:{show:false},itemStyle:{areaColor:palette[2],borderColor:ink}}}],
    detail:(_,p)=>[stateNames.get(p.name)+' · '+p.name,
      observed.get(p.name)==null?'未报':amount(observed.get(p.name))]};
}));
