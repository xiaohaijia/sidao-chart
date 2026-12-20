const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

// Round the exact decimal totals once, in hundredths of a percentage point.
function ratioText(values, denominators) {
  const [n, denominator] = decimalRatio(decimalSum(values), decimalSum(denominators));
  const numerator = n < 0n ? -n : n;
  const rounded = (numerator * 10000n + denominator / 2n) / denominator;
  if (rounded === 0n && n !== 0n) return n < 0n ? '>-0.01' : '<0.01';
  if (rounded === 10000n && n > 0n && numerator !== denominator) {
    return numerator < denominator ? '<100' : '>100';
  }
  const fraction = String(rounded % 100n).padStart(2,'0').replace(/0+$/, '');
  return (n < 0n ? '-' : '') + (rounded / 100n).toLocaleString('zh-CN') + (fraction ? '.'+fraction : '');
}

function kpi(metric) {
  const c=report.charts.find(x=>x.id===metric.chart);
  const values=column(c,metric.field);
  if (metric.op === 'ratio') {
    return {...metric, unit:'%', value:ratioText(values,column(c,metric.denominator))};
  }
  const value=({
    sum:()=>decimalSum(values), mean:()=>decimalSum(values)/values.length,
    count:()=>values.length, max:()=>values.reduce((a,b)=>Math.max(a,b)),
    min:()=>values.reduce((a,b)=>Math.min(a,b))
  })[metric.op]();
  const axis=measuresFor(c.encoding).find(s=>s.field===metric.field);
  const unit=metric.op==='count'?'项':axis.unit||c.metric.unit;
  return {...metric,unit,value:fmt(value)};
}

const boardGap = 32;
const fullWidth = 1080;
const halfWidth = (fullWidth - boardGap) / 2;
const canvasBoards = report.charts.map(c => {
  if (c.type === 'kpi') {
    return {...c, span:2, defaultW:fullWidth, defaultH:190, minW:Math.max(420,c.metrics.length*206),
      minH:170, metrics:c.metrics.map(kpi)};
  }
  const span = c.span || (['bar','combo','pareto','stacked-area','grouped-bar','stacked-bar','percent-stacked-bar','gantt','heatmap','calendar-heatmap','tree','choropleth','sankey','waterfall'].includes(c.type) ? 2 : 1);
  const legend = c.type === 'donut' || seriesFor(c).length < 2 ? [] : legendFor(c);
  const rows=c.dataset.source.length;
  const rowHeight={tree:28,'horizontal-bar':26,bullet:32,gantt:24}[c.type];
  const minH=rowHeight?Math.max(340,210+rows*rowHeight):340;
  return {...c, legend, span, defaultW:span === 2 ? fullWidth : halfWidth,
    defaultH:Math.max(minH,span === 2 ? 440 : 380), minW:420, minH};
});

function syncAllSeriesHighlight(){
  const active=interactiveCtx.activeSeries;
  for (const {board,el,chart} of state.dom.values()) {
    if(!chart || packages.get(board.type).item) continue;
    const index=seriesFor(board).findIndex(s=>s.name===active);
    for(const li of el.querySelectorAll('.legend-item')){
      li.classList.toggle('is-dimmed',index>=0 && li.dataset.series!==active);
      li.setAttribute('aria-pressed',String(state.pinnedSeries===li.dataset.series));
    }
    chart.dispatchAction({type:'downplay'});
    if(index>=0) chart.dispatchAction({type:'highlight',...(board.type==='donut'
      ? {seriesIndex:0,dataIndex:index} : {seriesIndex:index})});
  }
}

function bindChart(entry) {
  const {board,stage}=entry;
  if(!stage) return;
  const chart=mount(stage,board,'canvas');
  entry.chart=chart;
  if(packages.get(board.type).item) return;
  chart.on('mouseover',p=>{
    if(p.componentType==='series') interactiveCtx.setHoverSeries(board.type==='donut'?p.name:p.seriesName);
  });
  chart.on('mouseout',()=>interactiveCtx.setHoverSeries(null));
}

const AutoLayoutEngine = {
  snapThreshold: 8,

  editorialGrid(boards) {
    const map = new Map();
    let cursorY = 0;
    let halfCol = 0;
    let rowMaxH = 0;

    boards.forEach((b) => {
      if (b.span === 2) {
        if (halfCol > 0) {
          cursorY += rowMaxH + boardGap;
          halfCol = 0;
          rowMaxH = 0;
        }
        map.set(b.id, { x: 0, y: cursorY, w: b.defaultW, h: b.defaultH });
        cursorY += b.defaultH + boardGap;
      } else {
        const x = halfCol === 0 ? 0 : halfWidth + boardGap;
        map.set(b.id, { x, y: cursorY, w: b.defaultW, h: b.defaultH });
        rowMaxH = Math.max(rowMaxH, b.defaultH);
        halfCol += 1;
        if (halfCol === 2) {
          cursorY += rowMaxH + boardGap;
          halfCol = 0;
          rowMaxH = 0;
        }
      }
    });
    return map;
  },

  horizontalGallery(boards) {
    const map = new Map();
    let cursorX = 0;
    boards.forEach((b) => {
      map.set(b.id, { x: cursorX, y: 0, w: b.defaultW, h: b.defaultH });
      cursorX += b.defaultW + boardGap;
    });
    return map;
  },

  getBoundingBox(layoutMap) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    layoutMap.forEach((r) => {
      if (r.x < minX) minX = r.x;
      if (r.y < minY) minY = r.y;
      if (r.x + r.w > maxX) maxX = r.x + r.w;
      if (r.y + r.h > maxY) maxY = r.y + r.h;
    });
    if (!isFinite(minX)) {
      return { minX: 0, minY: 0, maxX: 1080, maxY: 800, width: 1080, height: 800 };
    }
    return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
  },

  solveSnapMove(activeId, rawX, rawY, w, h, layoutMap) {
    let bestDx = this.snapThreshold + 1;
    let bestDy = this.snapThreshold + 1;
    let snapX = rawX;
    let snapY = rawY;
    const guides = [];

    const myXs = [rawX, rawX + w / 2, rawX + w];
    const myYs = [rawY, rawY + h / 2, rawY + h];
    let vGuide = null;
    let hGuide = null;

    layoutMap.forEach((o, id) => {
      if (id === activeId) return;
      const oXs = [o.x, o.x + o.w / 2, o.x + o.w];
      const oYs = [o.y, o.y + o.h / 2, o.y + o.h];

      myXs.forEach((mx) => {
        oXs.forEach((ox) => {
          const diff = ox - mx;
          if (Math.abs(diff) < Math.abs(bestDx)) {
            bestDx = diff;
            snapX = rawX + diff;
            vGuide = {
              type: 'v',
              pos: ox,
              from: Math.min(rawY, o.y) - 20,
              to: Math.max(rawY + h, o.y + o.h) + 20
            };
          }
        });
      });

      myYs.forEach((my) => {
        oYs.forEach((oy) => {
          const diff = oy - my;
          if (Math.abs(diff) < Math.abs(bestDy)) {
            bestDy = diff;
            snapY = rawY + diff;
            hGuide = {
              type: 'h',
              pos: oy,
              from: Math.min(rawX, o.x) - 20,
              to: Math.max(rawX + w, o.x + o.w) + 20
            };
          }
        });
      });
    });

    if (Math.abs(bestDx) <= this.snapThreshold && vGuide) guides.push(vGuide);
    if (Math.abs(bestDy) <= this.snapThreshold && hGuide) guides.push(hGuide);
    return { x: Math.round(snapX), y: Math.round(snapY), guides };
  }
};

// Viewport and camera
const viewport = document.getElementById('canvasViewport');
const gridLayer = document.getElementById('gridLayer');
const world = document.getElementById('canvasWorld');
const stageMotifLayer = document.getElementById('stageMotifLayer');
const compositionFrameLayer = document.getElementById('compositionFrameLayer');
const a4OverlayLayer = document.getElementById('a4OverlayLayer');
const cardsLayer = document.getElementById('cardsLayer');
const guidesLayer = document.getElementById('guidesLayer');
const btnZoomFit = document.getElementById('btnZoomFit');
const minimapBox = document.getElementById('minimapBox');
const minimapSvg = document.getElementById('minimapSvg');
const minimapCoords = document.getElementById('minimapCoords');
const minimapZoom = document.getElementById('minimapZoom');
const printSheetRoot = document.getElementById('printSheetRoot');

const state = {
  cam: { x: 0, y: 0, scale: 1, minScale: 0.04, maxScale: 2.2 },
  focus: null,
  fitted: true,
  spacePressed: false,
  layoutLocked: false,
  showA4Guides: false,
  bgMode: 'drafting',
  exportMode: 'exact',
  exportOrient: 'portrait',
  hoverSeries: null,
  pinnedSeries: null,
  layout: new Map(),
  dom: new Map(),
  minimapTransform: { minX: 0, minY: 0, scale: 1, offX: 0, offY: 0 }
};

const interactiveCtx = {
  get activeSeries() {
    return state.hoverSeries || state.pinnedSeries;
  },
  setHoverSeries(key) {
    state.hoverSeries = key;
    syncAllSeriesHighlight();
  },
  togglePinSeries(key) {
    state.pinnedSeries = state.pinnedSeries === key ? null : key;
    syncAllSeriesHighlight();
  }
};

function applyCamera(animate) {
  world.classList.toggle('is-animating', Boolean(animate));
  world.style.transform = `translate(${state.cam.x}px, ${state.cam.y}px) scale(${state.cam.scale})`;

  const minor28 = 28 * state.cam.scale;
  const major140 = 140 * state.cam.scale;
  const minor24 = 24 * state.cam.scale;

  if (state.bgMode === 'drafting') {
    gridLayer.style.backgroundSize = `${major140}px ${major140}px, ${minor28}px ${minor28}px`;
    gridLayer.style.backgroundPosition = `${state.cam.x}px ${state.cam.y}px, ${state.cam.x}px ${state.cam.y}px`;
  } else if (state.bgMode === 'dots') {
    gridLayer.style.backgroundSize = `${minor24}px ${minor24}px`;
    gridLayer.style.backgroundPosition = `${state.cam.x}px ${state.cam.y}px`;
  }

  const zoomPct = `${Math.round(state.cam.scale * 100)}%`;
  btnZoomFit.textContent = viewport.classList.contains('is-reading') ? '全览' : zoomPct;
  minimapZoom.textContent = zoomPct;
  renderMinimap();
}

function fitAll(animate) {
  state.fitted = true;
  clearBoardFocus(false);
  const bbox = AutoLayoutEngine.getBoundingBox(state.layout);
  const padX = Math.min(110,window.innerWidth*.07);
  const padTop = 120;
  const padBottom = 104;
  const availW = Math.max(240, window.innerWidth - padX * 2);
  const availH = Math.max(200, window.innerHeight - padTop - padBottom);

  const scale = Math.max(state.cam.minScale, Math.min(1.0, availW / (bbox.width + 96), availH / (bbox.height + 96)));
  state.cam.scale = scale;
  state.cam.x = (window.innerWidth - bbox.width * scale) / 2 - bbox.minX * scale;
  state.cam.y = padTop + (availH - bbox.height * scale) / 2 - bbox.minY * scale;
  applyCamera(animate);
}

function setFocusButton(button, active) {
  button.title = active ? '退出聚焦，恢复原视角 (Esc)' : '聚焦画板';
  button.setAttribute('aria-label', button.title);
  button.setAttribute('aria-pressed', String(active));
}

function clearBoardFocus(restore) {
  if (!state.focus) return;
  const { id, previous } = state.focus;
  setReading(false);
  setFocusButton(state.dom.get(id).focusBtn, false);
  state.focus = null;
  syncLayers();
  if (restore) {
    if (state.fitted) return fitAll(true);
    Object.assign(state.cam, previous);
    applyCamera(true);
  }
}

// Read a board at native CSS size without changing its saved canvas rectangle.
function setReading(enabled) {
  const entry=state.dom.get(state.focus.id);
  if(enabled===viewport.classList.contains('is-reading')) return;
  if(enabled && entry.stage){
    // A4 always follows the canvas, even when the screen has reflowed.
    entry.canvasSvg=entry.stage.querySelector('svg').cloneNode(true);
  }else entry.canvasSvg=null;
  viewport.classList.toggle('is-reading',enabled);
  entry.el.classList.toggle('reading-card',enabled);
  entry.el.scrollTop=entry.el.scrollLeft=0;
  for(const other of state.dom.values()) other.el.inert=enabled && other!==entry;
  btnZoomFit.textContent=enabled?'全览':Math.round(state.cam.scale*100)+'%';
}

function focusBoard(boardId) {
  const r = state.layout.get(boardId);
  if (!r) return;
  // Switching boards keeps the view saved before the first focus.
  const previous = state.focus?.previous ?? { ...state.cam };
  clearBoardFocus(false);
  state.focus = { id: boardId, previous };
  setFocusButton(state.dom.get(boardId).focusBtn, true);
  syncLayers();
  placeFocusedBoard(r, true);
}

function placeFocusedBoard(r, animate) {
  const reading=innerWidth<=760 || (innerWidth<r.w && innerWidth<1024);
  setReading(reading);
  if(reading) return;
  const availW = window.innerWidth - Math.min(160, window.innerWidth * 0.12);
  // Keep the header buttons accessible below the floating map on short screens.
  const map = minimapWidget.getBoundingClientRect();
  const right = (window.innerWidth + Math.min(availW, r.w * 1.25)) / 2;
  const top = right > map.left ? Math.max(84, map.bottom + 10) : 84;
  const availH = Math.max(100, window.innerHeight - top - 84);
  const scale = Math.max(state.cam.minScale, Math.min(1.25, availW / r.w, availH / r.h));
  state.cam.scale = scale;
  state.cam.x = (window.innerWidth - r.w * scale) / 2 - r.x * scale;
  state.cam.y = top + (availH - r.h * scale) / 2 - r.y * scale;
  applyCamera(animate);
}

function renderWorldStage() {
  const bbox = AutoLayoutEngine.getBoundingBox(state.layout);
  const pad = 48;
  const fx = bbox.minX - pad;
  const fy = bbox.minY - pad;
  const fw = bbox.width + pad * 2;
  const fh = bbox.height + pad * 2;

  // Concentric geometric arc watermarks
  stageMotifLayer.innerHTML = '';
  [180, 260, 340].forEach((r) => {
    stageMotifLayer.appendChild(createSvgEl('circle', {
      cx: bbox.maxX + 80, cy: bbox.minY - 60, r,
      fill: 'none', stroke: 'rgba(207, 169, 116, 0.2)', 'stroke-width': 1
    }));
  });
  [150, 230, 310].forEach((r) => {
    stageMotifLayer.appendChild(createSvgEl('circle', {
      cx: bbox.minX - 90, cy: bbox.maxY + 70, r,
      fill: 'none', stroke: 'rgba(125, 155, 132, 0.17)', 'stroke-width': 1
    }));
  });

  // Dynamic corner-bracket bounding frame (⌜ ⌝ ⌞ ⌟)
  const c = 18;
  compositionFrameLayer.innerHTML = `
    <svg style="position:absolute;left:${fx}px;top:${fy}px;width:${fw}px;height:${fh}px;overflow:visible;" viewBox="0 0 ${fw} ${fh}">
      <path d="M 0 ${c} V 0 H ${c} M ${fw - c} 0 H ${fw} V ${c} M 0 ${fh - c} V ${fh} H ${c} M ${fw - c} ${fh} H ${fw} V ${fh - c}"
        fill="none" stroke="rgba(31, 53, 69, 0.24)" stroke-width="1.25" stroke-linecap="square" />
    </svg>
    <span class="comp-frame-tag" style="left:${fx}px;top:${fy - 22}px;">EXHIBITION CANVAS</span>
    <span class="comp-frame-tag tabular-nums" style="left:${fx + fw}px;top:${fy + fh + 10}px;transform:translateX(-100%);">${Math.round(bbox.width)} × ${Math.round(bbox.height)} PX</span>
  `;
}

function renderA4Overlay() {
  a4OverlayLayer.innerHTML = '';
  if (!state.showA4Guides) return;

  const bbox = AutoLayoutEngine.getBoundingBox(state.layout);
  const pageW = state.exportOrient === 'landscape' ? 1046 : 718;
  const pageH = state.exportOrient === 'landscape' ? 718 : 1046;
  const scale = bbox.width > pageW ? bbox.width / pageW : 1;
  const worldPageW = pageW * scale;
  const worldPageH = pageH * scale;
  const pages = Math.max(1, Math.ceil(bbox.height / worldPageH));

  for (let i = 0; i < pages; i++) {
    const box = document.createElement('div');
    box.className = 'a4-page-guide';
    box.style.left = `${bbox.minX - 16}px`;
    box.style.top = `${bbox.minY + i * worldPageH - 16}px`;
    box.style.width = `${worldPageW + 32}px`;
    box.style.height = `${worldPageH - 8}px`;
    box.innerHTML = `<span class="a4-page-badge">A4 · 第 ${i + 1} 页</span>`;
    a4OverlayLayer.appendChild(box);
  }
}

function renderSmartGuides(guides) {
  guidesLayer.innerHTML = '';
  guides.forEach((g) => {
    if (g.type === 'v') {
      guidesLayer.appendChild(createSvgEl('line', {
        x1: g.pos, y1: g.from, x2: g.pos, y2: g.to,
        stroke: '#CFA974', 'stroke-width': 1.25, 'stroke-dasharray': '4 3'
      }));
    } else {
      guidesLayer.appendChild(createSvgEl('line', {
        x1: g.from, y1: g.pos, x2: g.to, y2: g.pos,
        stroke: '#CFA974', 'stroke-width': 1.25, 'stroke-dasharray': '4 3'
      }));
    }
  });
}

function renderMinimap() {
  const mw = 152;
  const mh = 96;
  const pad = 10;
  const bbox = AutoLayoutEngine.getBoundingBox(state.layout);

  const vpLeft = -state.cam.x / state.cam.scale;
  const vpTop = -state.cam.y / state.cam.scale;
  const vpW = window.innerWidth / state.cam.scale;
  const vpH = window.innerHeight / state.cam.scale;

  const uMinX = Math.min(bbox.minX - 80, vpLeft);
  const uMinY = Math.min(bbox.minY - 80, vpTop);
  const uMaxX = Math.max(bbox.maxX + 80, vpLeft + vpW);
  const uMaxY = Math.max(bbox.maxY + 80, vpTop + vpH);

  const uW = Math.max(1, uMaxX - uMinX);
  const uH = Math.max(1, uMaxY - uMinY);
  const scale = Math.min((mw - pad * 2) / uW, (mh - pad * 2) / uH);
  const offX = (mw - uW * scale) / 2;
  const offY = (mh - uH * scale) / 2;

  state.minimapTransform = { minX: uMinX, minY: uMinY, scale, offX, offY };

  let html = '';
  state.layout.forEach((r) => {
    const rx = offX + (r.x - uMinX) * scale;
    const ry = offY + (r.y - uMinY) * scale;
    const rw = Math.max(3, r.w * scale);
    const rh = Math.max(2, r.h * scale);
    html += `<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" rx="1.5" fill="#FAF9F6" stroke="rgba(31,53,69,0.28)" stroke-width="0.75"/>`;
  });

  const vx = offX + (vpLeft - uMinX) * scale;
  const vy = offY + (vpTop - uMinY) * scale;
  const vw = Math.max(6, vpW * scale);
  const vh = Math.max(6, vpH * scale);
  html += `<rect x="${vx.toFixed(1)}" y="${vy.toFixed(1)}" width="${vw.toFixed(1)}" height="${vh.toFixed(1)}" rx="2" fill="rgba(31,53,69,0.08)" stroke="#1F3545" stroke-width="1.15"/>`;

  minimapSvg.innerHTML = html;
  const cx = Math.round(vpLeft + vpW / 2 - (bbox.minX + bbox.width / 2));
  const cy = Math.round(vpTop + vpH / 2 - (bbox.minY + bbox.height / 2));
  minimapCoords.textContent = `X:${cx} Y:${cy}`;
}

// End the gesture on cancellation or lost window focus as well as pointerup.
function trackPointer(start, move, finish=()=>{}) {
  const controller=new AbortController();
  const opt={signal:controller.signal};
  const end=e=>{
    if(e.type!=='blur' && e.pointerId!==start.pointerId) return;
    controller.abort();
    finish();
  };
  window.addEventListener('pointermove',e=>{
    if(e.pointerId===start.pointerId) move(e);
  },opt);
  for(const event of ['pointerup','pointercancel','blur']) window.addEventListener(event,end,opt);
}

function kpiTable(board){
  const operations={sum:'合计',max:'最大值',min:'最小值',mean:'平均值',count:'观测数'};
  const columns=[{name:'指标'},{name:'来源图表与计算方式'},{name:'数值',numeric:true}];
  const sources=board.metrics.map(m=>report.charts.find(c=>c.id===m.chart));
  const first=sources[0].provenance;
  const samePeriod=sources.every(c=>c.provenance.period===first.period);
  const sameSource=sources.every(({provenance:p})=>p.source===first.source &&
    JSON.stringify(p.urls)===JSON.stringify(first.urls));
  function cell(text,secondary){
    const part=document.createDocumentFragment();
    part.append(text);
    if(secondary){
      const small=document.createElement('small');
      small.textContent=secondary;
      part.append(small);
    }
    return part;
  }
  const rows=board.metrics.map((m,i)=>{
    const {title,encoding:e,provenance:p}=sources[i];
    const label=field=>measuresFor(e).find(x=>x.field===field).name;
    const calc=m.op==='ratio'
      ? label(m.field)+'合计 ÷ '+label(m.denominator)+'合计 × 100'
      : label(m.field)+' · '+operations[m.op];
    const basis=cell(title,calc);
    if(!sameSource){
      const source=document.createElement('small');
      source.textContent=p.source;
      sourceLinks(source,p);
      basis.append(source);
    }
    const note=[!samePeriod && p.period,m.meta].filter(Boolean).join(' · ');
    return [cell(m.label,note),basis,cell(m.value,m.unit)];
  });
  return {columns,rows,meta:samePeriod?[first.period]:[],
    provenance:sameSource?{source:first.source,urls:first.urls}:null};
}

function createBoardElement(board) {
  const el = document.createElement('section');
  el.className = board.type === 'kpi' ? 'board-card kpi-board' : 'board-card';

  let stageEl = null;
  const focusBtn = document.createElement('button');
  focusBtn.type = 'button';
  focusBtn.className = 'board-action-btn board-focus-btn';
  focusBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path class="expand" d="M9 3H3v6M15 3h6v6M21 15v6h-6M9 21H3v-6"/>
    <path class="collapse" d="M3 9h6V3M15 3v6h6M21 15h-6v6M9 21v-6H3"/>
  </svg>`;
  setFocusButton(focusBtn, false);
  focusBtn.addEventListener('click', () => {
    closeAllPopovers();
    if (state.focus?.id === board.id) clearBoardFocus(true);
    else focusBoard(board.id);
  });

  const detailsBtn=document.createElement('button');
  detailsBtn.type='button';
  detailsBtn.className='board-action-btn board-details-btn';
  detailsBtn.title='查看数据明细';
  detailsBtn.setAttribute('aria-label',board.title+' · 数据明细');
  detailsBtn.setAttribute('aria-haspopup','dialog');
  detailsBtn.innerHTML='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 10v10"/></svg>';
  function openDetails(){
    closeAllPopovers();
    showDetails(board,board.type==='kpi'?kpiTable(board):undefined);
  }
  detailsBtn.onclick=openDetails;
  const actions=document.createElement('div');
  actions.className='board-actions';
  actions.append(detailsBtn,focusBtn);
  if (board.type === 'kpi') {
    el.appendChild(actions);
    const grid = document.createElement('div');
    grid.className = 'kpi-grid';
    grid.style.gridTemplateColumns = 'repeat(' + board.metrics.length + ', 1fr)';
    board.metrics.forEach((m) => {
      const item = document.createElement('div');
      item.className = 'kpi-item';
      item.innerHTML = `
        <div class="kpi-label">${esc(m.label)}</div>
        <div class="kpi-value-row tabular-nums">
          <span class="kpi-value">${esc(m.value)}</span>
          <span class="kpi-unit">${esc(m.unit)}</span>
        </div>
        <div class="kpi-meta">${esc(m.meta)}</div>
      `;
      grid.appendChild(item);
    });
    el.appendChild(grid);
  } else {
    const header = document.createElement('div');
    header.className = 'board-header';

    const titleGroup = document.createElement('div');
    titleGroup.className = 'board-title-group';
    titleGroup.innerHTML = `
      <h2 class="board-title">${esc(board.title)}</h2>
      <p class="board-subtitle">${esc(board.subtitle)}</p>
    `;
    header.appendChild(titleGroup);

    const right = document.createElement('div');
    right.className = 'board-header-right';

    if (board.legend.length) {
      const leg = document.createElement('div');
      leg.className = 'board-legend';
      board.legend.forEach((item) => {
        const li = document.createElement('button');
        li.setAttribute('aria-pressed','false');
        li.className = 'legend-item';
        li.dataset.series = item.name;
        const marker = item.shape === 'line'
          ? `<span class="legend-line" style="background:${item.color};"></span>`
          : `<span class="legend-dot" style="background:${item.color};"></span>`;
        li.innerHTML = `${marker}<span>${esc(item.name)}</span>`;
        li.addEventListener('mouseenter', () => interactiveCtx.setHoverSeries(item.name));
        li.addEventListener('mouseleave', () => interactiveCtx.setHoverSeries(null));
        li.addEventListener('click', e => {
          e.stopPropagation();
          interactiveCtx.togglePinSeries(item.name);
        });
        leg.appendChild(li);
      });
      right.appendChild(leg);
    }

    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'board-action-btn board-export-btn';
    exportBtn.title = '导出当前图表 SVG';
    exportBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
    exportBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      downloadSvg(stageEl,board.title);
    });
    actions.append(exportBtn);
    right.appendChild(actions);

    header.appendChild(right);
    el.appendChild(header);

    stageEl = document.createElement('div');
    stageEl.className = 'board-stage';
    const n=board.dataset.source.length;
    if(board.type==='gantt')stageEl.style.setProperty('--reading-width','560px');
    if(board.type==='tree'){
      stageEl.style.setProperty('--reading-width',board.encoding.path.length*120+'px');
      stageEl.style.setProperty('--reading-height',Math.max(210,n*28)+'px');
    }
    if(board.type==='heatmap'){
      const cols=new Set(column(board,board.encoding.category)).size;
      const rows=new Set(column(board,board.encoding.group)).size;
      stageEl.style.setProperty('--reading-width',80+cols*50+'px');
      stageEl.style.setProperty('--reading-height',90+rows*32+'px');
    }
    if(['gantt','horizontal-bar','bullet'].includes(board.type)){
      stageEl.style.setProperty('--reading-height',50+n*29+'px');
    }
    el.appendChild(stageEl);

    const footer = document.createElement('div');
    footer.className = 'board-footer';
    footer.innerHTML = `
      <span class="board-insight">${esc(board.insight.summary)}</span>
      <span class="board-source"><button type="button" class="source-name" aria-haspopup="dialog">${esc(board.provenance.source)}</button></span>
    `;
    const src=footer.querySelector('.board-source');
    const sourceButton=src.querySelector('.source-name');
    sourceButton.title='查看来源与数据明细';
    sourceButton.setAttribute('aria-label',sourceButton.title+' · '+board.provenance.source);
    sourceButton.onclick=openDetails;
    sourceLinks(src,board.provenance);
    el.appendChild(footer);
  }

  // Resize handle
  const resizeHandle = document.createElement('div');
  resizeHandle.className = 'resize-handle';
  resizeHandle.title = '拖拽调整尺寸';
  resizeHandle.innerHTML = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="rgba(31,53,69,0.45)" stroke-width="1.3" stroke-linecap="round"><line x1="9" y1="1" x2="1" y2="9"/><line x1="9" y1="5" x2="5" y2="9"/></svg>';
  el.appendChild(resizeHandle);

  // Dragging board
  el.addEventListener('pointerdown', (e) => {
    if(el.classList.contains('reading-card')) return;
    if (!e.isPrimary || e.button !== 0) return;
    if (state.layoutLocked || state.spacePressed) return;
    if (e.target.closest('button, a, .resize-handle')) return;
    e.stopPropagation();
    closeAllPopovers();
    syncLayers(board.id);
    el.classList.add('is-dragging');

    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...state.layout.get(board.id) };

    const onMove = (ev) => {
      if (state.layoutLocked) return;
      if(!state.focus) state.fitted=false;
      const rawX = orig.x + (ev.clientX - startX) / state.cam.scale;
      const rawY = orig.y + (ev.clientY - startY) / state.cam.scale;
      const solved = AutoLayoutEngine.solveSnapMove(board.id, rawX, rawY, orig.w, orig.h, state.layout);
      state.layout.set(board.id, { x: solved.x, y: solved.y, w: orig.w, h: orig.h });
      el.style.left = `${solved.x}px`;
      el.style.top = `${solved.y}px`;
      renderSmartGuides(solved.guides);
      renderWorldStage();
      renderMinimap();
      if (state.showA4Guides) renderA4Overlay();
    };

    trackPointer(e,onMove,()=>{
      el.classList.remove('is-dragging');
      renderSmartGuides([]);
      finishEdit(board.id,orig);
    });
  });

  // Double-click board to focus
  el.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    if (e.target.closest('button, a, .resize-handle')) return;
    focusBoard(board.id);
  });

  // Resizing board
  resizeHandle.addEventListener('pointerdown', (e) => {
    if (state.layoutLocked || !e.isPrimary || e.button !== 0) return;
    e.stopPropagation();
    closeAllPopovers();
    syncLayers(board.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...state.layout.get(board.id) };

    const onMove = (ev) => {
      if (state.layoutLocked) return;
      if(!state.focus) state.fitted=false;
      const newW = Math.max(board.minW, Math.round(orig.w + (ev.clientX - startX) / state.cam.scale));
      const newH = Math.max(board.minH, Math.round(orig.h + (ev.clientY - startY) / state.cam.scale));
      state.layout.set(board.id, { x: orig.x, y: orig.y, w: newW, h: newH });
      el.style.width = `${newW}px`;
      el.style.height = `${newH}px`;
      renderWorldStage();
      renderMinimap();
      if (state.showA4Guides) renderA4Overlay();
    };

    trackPointer(e,onMove,()=>finishEdit(board.id,orig));
  });

  return { el, stageEl, focusBtn };
}

function mountCanvas() {
  document.getElementById('btnDockNav').textContent=canvasBoards.length+' 画板 ▾';
  document.getElementById('hudTitleText').textContent = report.page.title;
  document.getElementById('hudTitleDate').textContent = report.page.date || '';

  cardsLayer.innerHTML = '';
  const navList = document.getElementById('navList');
  navList.innerHTML = '';

  canvasBoards.forEach((board, idx) => {
    const { el, stageEl, focusBtn } = createBoardElement(board);
    cardsLayer.appendChild(el);
    state.dom.set(board.id, { board, el, stage: stageEl, focusBtn });

    const navBtn = document.createElement('button');
    navBtn.type = 'button';
    navBtn.className = 'popover-item';
    navBtn.innerHTML = `<span>${esc(board.title)}</span><span class="popover-item-meta">${String(idx + 1).padStart(2,'0')}</span>`;
    navBtn.addEventListener('click', () => {
      closeAllPopovers();
      focusBoard(board.id);
    });
    navList.appendChild(navBtn);
  });
}

function applyPreset(mode) {
  if (state.layoutLocked) return;
  state.layout = mode === 'gallery'
    ? AutoLayoutEngine.horizontalGallery(canvasBoards)
    : AutoLayoutEngine.editorialGrid(canvasBoards);

  updateBoardRects();
  fitAll(true);
  saveLayout();
}

function updateBoardRects(){
  for (const [id,r] of state.layout) {
    const {el}=state.dom.get(id);
    Object.assign(el.style,{
      left:r.x+'px', top:r.y+'px',
      width:r.w+'px', height:r.h+'px'
    });
  }
  syncLayers();
  renderWorldStage();
  renderA4Overlay();
}

/* ========================================================================
   Viewport Panning, Cursor-Centered Zoom & Popover Controls
   ======================================================================== */
viewport.addEventListener('pointerdown', (e) => {
  if(viewport.classList.contains('is-reading')) return;
  if (!e.isPrimary || e.button !== 0) return;
  if (e.target.closest('button, a, .resize-handle')) return;
  if (e.target.closest('.board-card') && !state.layoutLocked && !state.spacePressed) return;
  closeAllPopovers();
  viewport.classList.add('is-panning');
  const startX = e.clientX;
  const startY = e.clientY;
  const origX = state.cam.x;
  const origY = state.cam.y;

  const onMove = (ev) => {
    if(!state.focus) state.fitted=false;
    state.cam.x = origX + (ev.clientX - startX);
    state.cam.y = origY + (ev.clientY - startY);
    applyCamera(false);
  };
  trackPointer(e,onMove,()=>viewport.classList.remove('is-panning'));
});

viewport.addEventListener('dblclick', (e) => {
  if (!e.target.closest('.board-card')) fitAll(true);
});

// Zoom around the pointer for wheel gestures and the viewport center for buttons.
function zoomAt(factor, x, y, animate) {
  if (!state.focus) state.fitted = false;
  const {cam} = state;
  const next = Math.max(cam.minScale, Math.min(cam.maxScale, cam.scale * factor));
  const ratio = next / cam.scale;
  cam.x = x - (x - cam.x) * ratio;
  cam.y = y - (y - cam.y) * ratio;
  cam.scale = next;
  applyCamera(animate);
}

viewport.addEventListener('wheel', (e) => {
  if (viewport.classList.contains('is-reading')) return;
  e.preventDefault();
  zoomAt(e.deltaY < 0 ? 1.09 : 1 / 1.09, e.clientX, e.clientY, false);
}, { passive: false });

window.addEventListener('keydown', (e) => {
  if(detailsDialog.open) return;
  if (e.code === 'Space' && !e.repeat) {
    state.spacePressed = true;
    viewport.classList.add('is-panning');
  }
  if (e.key === '0' && !e.metaKey && !e.ctrlKey) {
    fitAll(true);
  }
  if (e.key === 'Escape') {
    popovers.find(p=>!p.el.inert)?.btn.focus();
    closeAllPopovers();
    clearBoardFocus(true);
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') {
    state.spacePressed = false;
    viewport.classList.remove('is-panning');
  }
});

let viewportSize = {w:innerWidth,h:innerHeight};
window.addEventListener('resize', () => {
  const camera=state.focus?.previous ?? state.cam;
  camera.x+=(innerWidth-viewportSize.w)/2;
  camera.y+=(innerHeight-viewportSize.h)/2;
  viewportSize={w:innerWidth,h:innerHeight};
  if(state.focus) placeFocusedBoard(state.layout.get(state.focus.id),false);
  else if(state.fitted) fitAll(false);
  else applyCamera(false);
});
window.addEventListener('blur',()=>{
  state.spacePressed=false;
  viewport.classList.remove('is-panning');
});

// Popovers
const popovers = [
  { btn: document.getElementById('btnDockNav'), el: document.getElementById('popoverNav') },
  { btn: document.getElementById('btnDockLayout'), el: document.getElementById('popoverLayout') },
  { btn: document.getElementById('btnDockExport'), el: document.getElementById('popoverExport') }
];

function closeAllPopovers() {
  popovers.forEach((p) => {
    p.btn.classList.remove('is-open');
    p.el.classList.remove('is-open');
    p.el.inert=true;
    p.btn.setAttribute('aria-expanded','false');
  });
}

popovers.forEach((p) => {
  p.btn.setAttribute('aria-controls',p.el.id);
  p.btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const wasOpen = p.el.classList.contains('is-open');
    closeAllPopovers();
    if (!wasOpen) {
      p.btn.classList.add('is-open');
      p.el.classList.add('is-open');
      p.el.inert=false;
      p.btn.setAttribute('aria-expanded','true');
      if(e.detail===0) p.el.querySelector('button:enabled')?.focus();
    }
  });
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.dock-popover, .floating-dock')) closeAllPopovers();
});

// Dock & Title Pill Buttons
const layoutLock = document.getElementById('btnLayoutLock');
layoutLock.addEventListener('click', () => {
  closeAllPopovers();
  setLayoutLocked(!state.layoutLocked);
  saveLayout();
});
function setLayoutLocked(locked){
  document.getElementById('btnResetLayout').hidden=locked;
  state.layoutLocked = locked;
  viewport.classList.toggle('is-layout-locked', locked);
  layoutLock.setAttribute('aria-pressed', String(locked));
  layoutLock.querySelector('span').textContent = locked ? '已锁定' : '锁定';
  layoutLock.title = locked ? '解锁排版，恢复移动画板和调整尺寸' : '锁定排版，拖动画板时只平移画布';
  document.getElementById('btnPresetEditorial').disabled = locked;
  document.getElementById('btnPresetGallery').disabled = locked;
  document.getElementById('layoutPresetHeading').textContent = locked
    ? '排版已锁定，请先在底部解锁' : '智能排版预设';
}

document.getElementById('hudTitlePill').addEventListener('click', () => fitAll(true));
btnZoomFit.addEventListener('click', () => fitAll(true));

for (const [id, factor] of [['btnZoomIn', 1.18], ['btnZoomOut', 1 / 1.18]]) {
  document.getElementById(id).addEventListener('click', () => zoomAt(factor, innerWidth / 2, innerHeight / 2, true));
}

document.getElementById('btnPresetEditorial').addEventListener('click', () => {
  closeAllPopovers();
  applyPreset('editorial');
});

document.getElementById('btnPresetGallery').addEventListener('click', () => {
  closeAllPopovers();
  applyPreset('gallery');
});

document.getElementById('btnToggleA4Guides').addEventListener('click', (e) => {
  e.stopPropagation();
  state.showA4Guides = !state.showA4Guides;
  document.getElementById('switchA4Guides').classList.toggle('is-on', state.showA4Guides);
  e.currentTarget.setAttribute('aria-checked', String(state.showA4Guides));
  renderA4Overlay();
});

function bindChoice(attribute,field,onChange){
  const choices=document.querySelectorAll('button[data-'+attribute+']');
  function sync(){
    if(field==='bgMode') gridLayer.dataset.bgMode=state.bgMode;
    for(const button of choices){
      const selected=button.getAttribute('data-'+attribute)===state[field];
      button.classList.toggle('is-selected',selected);
      button.setAttribute('aria-pressed',String(selected));
    }
  }
  for(const button of choices) button.addEventListener('click',()=>{
    state[field]=button.getAttribute('data-'+attribute);
    sync();
    onChange?.();
  });
  sync();
  return sync;
}
const syncBackground=bindChoice('bg-mode','bgMode',()=>{
  applyCamera(false);
  saveLayout();
});
bindChoice('export-mode','exportMode');
bindChoice('export-orient','exportOrient',renderA4Overlay);

document.getElementById('btnRunPrint').addEventListener('click', buildPrintViewAndPrint);

// Minimap Interaction
function panFromMinimap(e) {
  if(!state.focus) state.fitted=false;
  const rect = minimapBox.getBoundingClientRect();
  const t = state.minimapTransform;
  const wx = t.minX + (e.clientX - rect.left - t.offX) / t.scale;
  const wy = t.minY + (e.clientY - rect.top - t.offY) / t.scale;
  state.cam.x = window.innerWidth / 2 - wx * state.cam.scale;
  state.cam.y = window.innerHeight / 2 - wy * state.cam.scale;
  applyCamera(false);
}

minimapBox.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  e.stopPropagation();
  panFromMinimap(e);
  trackPointer(e,panFromMinimap);
});

const minimapWidget = document.getElementById('minimapWidget');
document.getElementById('btnCollapseMinimap').addEventListener('click', () => {
  minimapWidget.classList.add('is-collapsed');
});
document.getElementById('btnExpandMinimap').addEventListener('click', () => {
  minimapWidget.classList.remove('is-collapsed');
});

// Boot on DOMContentLoaded
document.addEventListener('DOMContentLoaded', () => {
  closeAllPopovers();
  initLayout();
  mountCanvas();
  updateBoardRects();
  state.dom.forEach(bindChart);
  openInitialView();
});
