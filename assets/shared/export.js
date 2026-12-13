// Keep the SVG's original aspect ratio. Remove tooltips before cloning for print.
function printCard(board,left,top,scale) {
  const card=state.dom.get(board.id).el.cloneNode(true);
  const stage=card.querySelector('.board-stage');
  if(stage) stage.replaceChildren(stage.querySelector('svg'));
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
    const boards=[...CANVAS_SPEC.boards].sort((a,b)=> Math.abs(rect(a).y-rect(b).y)>40
      ? rect(a).y-rect(b).y : rect(a).x-rect(b).x);
    for(const b of boards){
      const {w,h}=rect(b), scale=Math.min(width/w,height/h);
      if(y && y+h*scale>height){page=newPage();y=0;}
      page.append(printCard(b,0,y,scale));
      y+=h*scale+16;
    }
  }else{
    const box=AutoLayoutEngine.getBoundingBox(state.layout);
    const scale=Math.min(1,width/box.width);
    // Repeat partially visible cards on the next sheet so no content is lost.
    for(let offset=0;offset<box.height*scale;offset+=height){
      const page=newPage();
      for(const b of CANVAS_SPEC.boards){
        const r=state.layout.get(b.id);
        const y=(r.y-box.minY)*scale-offset;
        if(y<height && y+r.h*scale>0)page.append(printCard(b,(r.x-box.minX)*scale,y,scale));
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
