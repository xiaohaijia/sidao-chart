packages.set('pareto',itemChart(({labels,values,amount,unit,grid,numberAxis,categoryAxis,size,single,mini})=>{
  // Sort only the plotted observations. Ties keep their original source order.
  const ranked=values.map((value,i)=>({value,label:labels[i]})).sort((a,b)=>b.value-a.value);
  const counts=ranked.map(r=>r.value), cumulative=[];
  const total=decimalSum(counts,sum=>cumulative.push(sum));
  const line=palette[3];
  return {
    readAxis:'x',grid:{...grid,right:single?56:grid.right,top:Math.max(35,grid.top)},
    xAxis:{...categoryAxis,data:ranked.map(r=>r.label)},
    yAxis:[
      {...numberAxis,name:unit,min:0},
      {...numberAxis,name:'累计占比',min:0,max:100,interval:25,position:'right',
        nameTextStyle:{...numberAxis.nameTextStyle,align:'center',padding:0,color:line},
        axisLabel:{...numberAxis.axisLabel,color:line,formatter:'{value}%'},
        splitLine:{show:false}}
    ],
    series:[
      {type:'bar',data:counts,barMaxWidth:size*5,barCategoryGap:'45%',
        itemStyle:{color:palette[0],borderRadius:[4,4,0,0]}},
      {type:'line',yAxisIndex:1,data:cumulative.map(sum=>sum/total*100),
        symbol:'circle',symbolSize:mini?5:8,lineStyle:{width:2.5,color:line},
        itemStyle:{color:line,borderWidth:1.5,borderColor:paper}}
    ],
    detail:i=>[ranked[i].label+'　'+amount(counts[i]),'占比 '+shareText(counts[i],total),
      '累计 '+amount(cumulative[i])+'　'+shareText(cumulative[i],total)]
  };
}));
