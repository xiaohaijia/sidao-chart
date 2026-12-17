// Keep the SVG's original aspect ratio. Remove tooltips before cloning for print.
function printCard(id,left,top,scale) {
  const {el,canvasSvg}=state.dom.get(id);
  const card=el.cloneNode(true);
  card.classList.remove('reading-card');
  // Use print order, never the temporary elevation of a focused card.
  card.style.removeProperty('z-index');
  card.inert=false;
  const stage=card.querySelector('.board-stage');
  if(stage) stage.replaceChildren(canvasSvg?.cloneNode(true) || stage.querySelector('svg'));
  Object.assign(card.style,{left:left+'px',top:top+'px',position:'absolute',
    transformOrigin:'0 0',transform:'scale('+scale+')'});
  return card;
}

function preparePrintView(){
  closeAllPopovers();
  printSheetRoot.replaceChildren();
  let style=document.getElementById('dynamicPrintPageStyle');
  if(!style){
    style=document.createElement('style');
    style.id='dynamicPrintPageStyle';
    document.head.append(style);
  }
  style.textContent='@media print { @page { size:A4 '+state.exportOrient+'; margin:10mm; } }';
  const wide=state.exportOrient==='landscape';
  const width=wide?1046:718,height=wide?718:1046;
  function newPage(){
    const p=document.createElement('div');
    p.className='print-page';
    Object.assign(p.style,{width:width+'px',height:height+'px'});
    printSheetRoot.append(p);
    return p;
  }
  if(state.exportMode==='flow'){
    let y=0,page=newPage();
    const rect=b=>state.layout.get(b.id);
    // Group top-aligned neighbours before paginating. Never split a row.
    const boards=[...canvasBoards].sort((a,b)=>rect(a).y-rect(b).y || rect(a).x-rect(b).x);
    const rows=[];
    for(const board of boards){
      const prev=rows[rows.length-1];
      if(prev && Math.abs(rect(prev[0]).y-rect(board).y)<=40) prev.push(board);
      else rows.push([board]);
    }
    for(const row of rows){
      row.sort((a,b)=>rect(a).x-rect(b).x);
      for(let i=0;i<row.length;i++){
        const a=row[i],b=row[i+1],r=rect(a);
        const pair=b && r.w+rect(b).w+boardGap<=fullWidth;
        const rowW=pair?r.w+boardGap+rect(b).w:r.w;
        const rowH=pair?Math.max(r.h,rect(b).h):r.h;
        const scale=Math.min(width/rowW,height/rowH);
        if(y && y+rowH*scale>height){page=newPage();y=0;}
        page.append(printCard(a.id,0,y,scale));
        if(pair){
          page.append(printCard(b.id,(r.w+boardGap)*scale,y,scale));
          i++;
        }
        y+=rowH*scale+16;
      }
    }
  }else{
    const box=AutoLayoutEngine.getBoundingBox(state.layout);
    const scale=Math.min(1,width/box.width);
    // Repeat partially visible cards on the next sheet so no content is lost.
    for(let offset=0;offset<box.height*scale;offset+=height){
      const page=newPage();
      for(const [id,r] of state.layout){
        const y=(r.y-box.minY)*scale-offset;
        if(y<height && y+r.h*scale>0)page.append(printCard(id,(r.x-box.minX)*scale,y,scale));
      }
    }
  }
}

// Native print and keyboard shortcuts must include the latest camera-independent layout.
window.addEventListener('beforeprint',preparePrintView);
window.addEventListener('afterprint',()=>printSheetRoot.replaceChildren());
function buildPrintViewAndPrint(){
  preparePrintView();
  window.print();
}
