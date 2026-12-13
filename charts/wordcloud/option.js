// Layout in measured text boxes, then draw as ECharts SVG text. No raster plugin.
packages.set('wordcloud',itemChart(({labels,values,w,h,amount})=>{
  const measure=document.createElement('canvas').getContext('2d');
  const order=values.map((v,i)=>i).sort((a,b)=>values[b]-values[a]);
  const boxes=[], peak=values[order[0]];
  for(let scale=Math.min(w*.16,h*.19);boxes.length<labels.length && scale>=5;scale*=.88){
    boxes.length=0;
    for(const i of order){
      const size=scale*(.22+.78*Math.sqrt(values[i]/peak));
      measure.font='600 '+size+'px '+font;
      const dx=measure.measureText(labels[i]).width*.53+size*.09,dy=size*.6;
      let found=false;
      for(let k=0;k<2200;k++){
        const theta=k*2.39996323, r=Math.sqrt(k/2200)*.69;
        const x=w*(.5+r*Math.cos(theta)),y=h*(.5+r*Math.sin(theta));
        if(x<dx||y<dy||x+dx>w||y+dy>h)continue;
        if(boxes.some(b=>Math.abs(x-b.x)<dx+b.dx&&Math.abs(y-b.y)<dy+b.dy))continue;
        boxes.push({i,x,y,dx,dy,size});found=true;break;
      }
      if(!found)break;
    }
  }
  // A compact grid is preferable to dropping long terms or looping without a fit.
  if(boxes.length!==labels.length){
    const cols=Math.ceil(Math.sqrt(order.length*w/(h*3))),rows=Math.ceil(order.length/cols);
    boxes.length=0;
    order.forEach((i,j)=>{
      measure.font='600 16px '+font;
      const size=Math.min(h/rows*.8,w/cols*.9*16/Math.max(1,measure.measureText(labels[i]).width));
      boxes.push({i,x:(j%cols+.5)*w/cols,y:(Math.floor(j/cols)+.5)*h/rows,size:size*(.55+.45*Math.sqrt(values[i]/peak))});
    });
  }
  return {series:[{type:'custom',coordinateSystem:'none',data:boxes.map(b=>values[b.i]),
    renderItem(params){
      const {x,y,i,size}=boxes[params.dataIndex];
      return {type:'text',style:{x,y,text:labels[i],align:'center',verticalAlign:'middle',
        font:'600 '+size+'px '+font,fill:palette[params.dataIndex%palette.length]}};
    }}],detail:j=>[labels[boxes[j].i],amount(values[boxes[j].i])]};
}));
