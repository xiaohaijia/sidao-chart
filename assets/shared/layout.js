// Preferences are independent of the business JSON. Share only the original
// template and runtime, never a serialization of the interactive document.
const layoutTag=document.getElementById('sidao-layout');
const layoutStatus=document.getElementById('layoutStatus');
const layoutWarning=document.getElementById('layoutWarning');
const canvasRuntime=document.currentScript;
const unavailable='无法在此浏览器保存，请在「排版」中下载带布局的看板';

function layoutKey(){
  // Namespace the cache by file, data and embedded layout without storing any source rows.
  const text=location.pathname+'\n'+document.getElementById('sidao-data').textContent+'\n'+layoutTag.textContent;
  let hash=2166136261;
  for(let i=0;i<text.length;i++) hash=Math.imul(hash^text.charCodeAt(i),16777619);
  return 'sidao:layout:1:'+text.length+':'+(hash>>>0).toString(16);
}

function parseLayout(text){
  if(!text) return null;
  let saved;
  try { saved=JSON.parse(text); } catch { return null; }
  const boards=new Map(canvasBoards.map(b=>[b.id,b]));
  if(!saved || !Array.isArray(saved.cards) || saved.cards.length!==boards.size ||
     typeof saved.locked!=='boolean' || !['drafting','dots','paper'].includes(saved.background)) return null;
  const positions=new Map();
  for(const card of saved.cards){
    const board=boards.get(card?.id);
    if(!board || positions.has(card.id)) return null;
    const {x,y,w,h}=card;
    if(![x,y,w,h].every(Number.isFinite) || w<board.minW || h<board.minH ||
       w>100000 || h>100000 || Math.abs(x)>1000000 || Math.abs(y)>1000000) return null;
    positions.set(card.id,{x,y,w,h});
  }
  return {positions,locked:saved.locked,background:saved.background};
}

const storageKey=layoutKey();
function currentLayout(){
  const cards=Array.from(state.layout,([id,rect])=>({id,...rect}));
  return JSON.stringify({cards,locked:state.layoutLocked,background:state.bgMode});
}

// Map order is the saved stacking order. Focus and gestures only raise the live card.
function syncLayers(activeId=state.focus?.id){
  let layer=10;
  for(const id of state.layout.keys()){
    const el=state.dom.get(id).el;
    el.style.zIndex=String(id===activeId ? 11+state.layout.size : ++layer);
  }
}

function finishEdit(id,original){
  const rect=state.layout.get(id);
  if(rect.x!==original.x || rect.y!==original.y || rect.w!==original.w || rect.h!==original.h){
    state.layout.delete(id);
    state.layout.set(id,rect);
    saveLayout();
  }
  syncLayers();
}

let warningTimer;
function warnLayoutUnavailable(){
  layoutStatus.textContent=unavailable;
  layoutWarning.textContent=unavailable;
  layoutWarning.hidden=false;
  clearTimeout(warningTimer);
  warningTimer=setTimeout(()=>{ layoutWarning.hidden=true; },5000);
}

function saveLayout(){
  try {
    localStorage.setItem(storageKey,currentLayout());
    layoutStatus.textContent='布局已自动保存至此浏览器';
    layoutWarning.hidden=true;
  } catch { warnLayoutUnavailable(); }
}

function restoreLayout(saved){
  state.layout=saved?.positions ?? AutoLayoutEngine.editorialGrid(canvasBoards);
  state.bgMode=saved?.background ?? 'drafting';
  syncBackground();
  setLayoutLocked(saved?.locked ?? false);
}

function initLayout(){
  let local=null;
  try {
    const text=localStorage.getItem(storageKey);
    local=parseLayout(text);
    if(text) layoutStatus.textContent=local?'已恢复此浏览器保存的布局':'本地布局无效，已使用文件默认布局';
  } catch { layoutStatus.textContent=unavailable; }
  restoreLayout(local ?? parseLayout(layoutTag.textContent));
}

function openInitialView(){
  fitAll(false);
  if(report.page.focusChart) focusBoard(report.page.focusChart);
}

document.getElementById('btnResetLayout').addEventListener('click',()=>{
  if(state.layoutLocked || !confirm('恢复此文件打开时的默认布局？当前浏览器保存的排版将被清除。')) return;
  closeAllPopovers();
  clearBoardFocus(false);
  restoreLayout(parseLayout(layoutTag.textContent));
  updateBoardRects();
  openInitialView();
  try {
    localStorage.removeItem(storageKey);
    layoutStatus.textContent='已恢复文件默认布局';
  } catch { warnLayoutUnavailable(); }
});

document.getElementById('btnSaveBoard').addEventListener('click',()=>{
  const [head,body,end]=canvasFrame;
  const snapshot=layoutTag.cloneNode(false);
  snapshot.textContent=currentLayout().replace(/</g,'\\u003c');
  const parts=[head,document.getElementById('sidao-style').outerHTML,body,
    document.getElementById('sidao-data').outerHTML,snapshot.outerHTML,
    document.getElementById('echarts-license').outerHTML,
    document.getElementById('sidao-echarts').outerHTML,canvasRuntime.outerHTML,end];
  downloadFile(report.page.title+'-已排版','html',new Blob(parts,{type:'text/html;charset=utf-8'}));
  closeAllPopovers();
});
