// Run with Node and Playwright. The browser has no network access.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const assert=require('node:assert/strict');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sidao-test-'));
const errors=[];
(async()=>{
 const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 console.log('Artifacts',dir);
 try {
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:860},acceptDownloads:true});
  page.setDefaultTimeout(3500);
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  const click=sel=>page.locator(sel).first().click();
  const open=async name=>{
   await page.goto(pathToFileURL(path.resolve(__dirname,'../gallery',name+'.html')).href);
   await page.evaluate(()=>document.fonts.ready);
   if(name!=='canvas' && name!=='index'){
     const stage=page.locator('#chartStage');
     assert.equal(await stage.locator('svg').count(),1,name);
     assert.equal(await page.locator('.emboss-watermark circle').count(),2,name);
     assert.equal(await page.locator('.paper-grain').count(),1,name);
     assert.equal(await page.locator('body').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(249, 247, 242)',name);
     assert.equal(await page.locator('h1').evaluate(el=>getComputedStyle(el).textAlign),'center',name);
     await click('#btnDetails');
     const {dataset,title,provenance}=JSON.parse(await page.locator('#sidao-data').textContent()).charts[0];
     assert.equal(await page.textContent('#detailTitle'),title);
     assert((await page.textContent('#detailNotes')).includes(provenance.source));
     assert((await page.textContent('#detailMeta')).includes(provenance.period));
     assert.equal(await page.locator('#dataDialog th').count(),dataset.dimensions.length);
     const cells=await page.locator('#dataDialog tbody tr').evaluateAll(trs=>
       trs.map(tr=>[...tr.cells].map(td=>td.textContent)));
     assert.deepEqual(cells,dataset.source.slice(0,50).map(row=>row.map(x=>
       typeof x==='number'?x.toLocaleString('zh-CN',{maximumSignificantDigits:17}):x??'—')),name);
     await click('#closeDetails');
   }
  };
  async function checkAuthor(exportButton){
    const author=page.locator('#btnAuthor');
    const panel=page.locator('#authorPanel');
    const links=panel.locator('a');
    assert(await panel.evaluate(el=>el.inert));
    await click(exportButton);
    await author.press('Enter');
    assert.equal(await page.getAttribute(exportButton,'aria-expanded'),'false');
    assert.equal(await author.getAttribute('aria-expanded'),'true');
    assert.equal(await panel.locator('.author-profile strong').innerText(),'陈思岛');
    assert(await links.evaluateAll(items=>items.every(a=>a.scrollWidth<=a.clientWidth)),
      'author links must fit on narrow screens');
    assert(await links.first().evaluate(el=>el===document.activeElement));
    assert.deepEqual(await links.evaluateAll(items=>items.map(a=>a.href)),
      ['https://github.com/xiaohaijia/sidao-chart','https://chenip.cn/']);
    assert(await links.evaluateAll(items=>items.every(a=>a.target==='_blank' &&
      a.relList.contains('noopener') && a.relList.contains('noreferrer'))));
    await page.keyboard.press('Escape');
    assert(await author.evaluate(el=>el===document.activeElement));
    assert(await panel.evaluate(el=>el.inert));
    await author.click();
    const dock=await page.locator('.floating-dock').boundingBox();
    const card=await panel.boundingBox();
    const {width}=page.viewportSize();
    assert(dock.x>=0 && dock.x+dock.width<=width,'toolbar must fit narrow screens');
    assert(card.x>=0 && card.x+card.width<=width && card.y+card.height<=dock.y,'author card must fit above dock');
    await page.mouse.click(6,6);
    assert.equal(await author.getAttribute('aria-expanded'),'false');
  }
  async function checkSvg(button,name){
    const file=path.join(dir,name+'.svg');
    const download=page.waitForEvent('download');
    await button.click();
    await (await download).saveAs(file);
    const xml=fs.readFileSync(file,'utf8');
    assert(await page.evaluate(async xml=>{
      const doc=new DOMParser().parseFromString(xml,'image/svg+xml');
      if(doc.querySelector('parsererror,script') || !doc.querySelector('svg[viewBox] :is(path,text,rect)')) return false;
      const img=new Image();
      const url=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml'}));
      try{
        img.src=url;
        await img.decode();
        return img.naturalWidth>0 && img.naturalHeight>0;
      }finally{URL.revokeObjectURL(url)}
    },xml),name+' exported SVG is not independently readable');
    return xml;
  }
  const checked=[];
  async function checkSingleLayoutAndPrint(name){
    // Use the same layout checks for every chart, regardless of its tooltip implementation.
    for(const [width,height] of [[1440,800],[792,859],[390,844]]){
      await page.setViewportSize({width,height});
      await page.waitForFunction(()=>{
        const el=document.getElementById('chartStage'),svg=el.querySelector('svg');
        const expected=Math.min(1020,innerWidth*(innerWidth<=720 ? .92 : .86));
        return Math.abs(el.clientWidth-expected)<=1 && +svg.getAttribute('width')===el.clientWidth
          && +svg.getAttribute('height')===el.clientHeight;
      });
      const view=await page.locator('#chartStage').evaluate(el=>({
        height:el.clientHeight,overflow:document.body.scrollWidth>innerWidth+1,
        invalid:/NaN|Infinity/.test(el.querySelector('svg').innerHTML)
      }));
      assert(!view.overflow && !view.invalid && view.height>=230 && view.height<=440,name+' at '+width);
    }
    checked.push(name+'.html');
    await page.evaluate(()=>{window.print=()=>window.didPrint=true});
    for(const orientation of ['Landscape','Portrait']){
      await click('#btnExportA4');
      await click('#btnPrint'+orientation);
      await page.waitForFunction(()=>window.didPrint);
      await page.evaluate(()=>window.didPrint=false);
      const pdf=await page.pdf({path:path.join(dir,'single-'+name+'-'+orientation+'.pdf'),preferCSSPageSize:true,printBackground:true});
      const text=pdf.toString('latin1');
      assert.equal((text.match(/\/Type\s*\/Page\b/g)||[]).length,1);
      const dims=text.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)/);
      assert.equal(+dims[1]>+dims[2],orientation==='Landscape');
      assert(pdf.length>12000);
    }
  }
  const zoom=()=>page.locator('#btnZoomFit').textContent();
  const board=page.locator('.board-card').nth(1);
  const drag=async (locator,dx,dy)=>{
    const {x,y,width,height}=await locator.boundingBox();
    await page.mouse.move(x+width*.35,y+height*.5);
    await page.mouse.down();
    await page.mouse.move(x+width*.35+dx,y+height*.5+dy,{steps:6});
    await page.mouse.up();
  };
  await open('index');
  const samples=fs.readdirSync(path.join(__dirname,'../gallery')).filter(name=>name.endsWith('.html') && name!=='index.html');
  const links=await page.locator('#library article h2').evaluateAll(nodes=>nodes.map(n=>n.closest('a').getAttribute('href')));
  assert.deepEqual(links.sort(),samples.sort(),'Gallery links must match the generated examples');
  const previews=page.locator('#library .graph svg');
  assert.equal(await previews.count(),samples.length-1);
  assert.equal(Number(await page.locator('#sampleCount').textContent()),await previews.count());
  const tabs=page.locator('#tabs button');
  const filtered=[];
  for(let i=1;i<await tabs.count();i++){
    await tabs.nth(i).click();
    const group=await tabs.nth(i).textContent();
    const visible=await page.locator('article:visible').evaluateAll(nodes=>
      nodes.map(n=>[n.dataset.group,n.querySelector('a').getAttribute('href')]));
    assert(visible.length && visible.every(([name])=>name===group));
    filtered.push(...visible.map(([,link])=>link));
  }
  assert.deepEqual(filtered.sort(),samples.sort());
  await tabs.first().click();
  // A full-page screenshot can include content that wheel users cannot reach.
  for(const width of [1280,390]){
    await page.setViewportSize({width,height:800});
    await page.locator('.graph').first().hover();
    const footer=page.locator('footer');
    assert((await footer.boundingBox()).y>800);
    await page.mouse.wheel(0,16000);
    await page.waitForFunction(()=>document.querySelector('footer').getBoundingClientRect().bottom<=innerHeight,
      undefined,{timeout:1500});
    await page.mouse.wheel(0,-16000);
    await page.waitForFunction(()=>window.scrollY===0);
    console.log('Gallery wheel scroll to footer and back',width);
  }
  await page.setViewportSize({width:1280,height:860});
  await page.getByRole('button',{name:'趋势',exact:true}).click();
  assert(await page.locator('a[href="line.html"]').isVisible());
  await click('a[href="line.html"]');
  await page.waitForURL('**/line.html');
  for(const name of ['bar','line','combo','scatter','donut']){
    await page.setViewportSize({width:1280,height:860});
    await open(name);
    const stage=page.locator('#chartStage');
    const svg=stage.locator('svg');
    const caption=page.locator('#elInsight');
    const summary=await caption.innerText();
    if(name==='bar'){
      assert.equal(await caption.locator('strong').count(),2);
      assert.equal(await stage.evaluate(el=>el.clientWidth),1020);
      assert.equal(await stage.evaluate(el=>el.clientHeight),440);
    }
    const legends=page.locator('.legend-btn');
    assert(await svg.locator('path').count()>=3,name+' has no plot');
    assert.equal(await legends.count(),name==='scatter'?0:name==='combo'?2:3);
    await click('#elMeta');
    assert((await page.locator('#sourceDetail').innerText()).includes('来源'));
    await page.keyboard.press('Escape');
    assert(await page.locator('#sourceDetail').isHidden());

    const position=await stage.evaluate((el,name)=>{
      const chart=echarts.getInstanceByDom(el);
      if(name==='scatter'){
        const [x,y]=chart.convertToPixel({seriesIndex:0},[2200,400]);
        return {x,y};
      }
      if(name==='donut'){
        const {center,radius}=chart.getOption().series[0];
        return {x:center[0]+(radius[0]+radius[1])/2,y:center[1]};
      }
      return {x:chart.convertToPixel({xAxisIndex:0},0),y:100};
    },name);
    await stage.hover({position});
    const tooltip=page.locator('#chartTooltip.is-visible');
    const tip=await tooltip.innerText();
    const expected={bar:['2024 Q1','750 万元','合计 1,530 万元','49.0%'],line:['产品 B','520 万元'],
      combo:['1,530 万元','—'],scatter:['门店 01','2,200 人次','400 笔'],donut:['产品 A','3,260 万元','43.5%']};
    for(const value of expected[name])assert(tip.includes(value),name+' '+tip);
    if(name==='combo')assert(!tip.includes('0%')&&!tip.includes('合计'),tip);
    if(await legends.count()){
      await legends.first().hover();
      assert.equal(await page.locator('.legend-btn.is-dimmed').count(),await legends.count()-1);
      assert.equal(await caption.innerText(),summary);
      await legends.first().click();
      await page.mouse.move(20,20);
      assert.equal(await legends.first().getAttribute('aria-pressed'),'true');
      const pinned=await caption.innerText();
      assert.notEqual(pinned,summary);
      assert(pinned.includes(name==='combo'?'2,260':'3,260'),pinned);
      if(name==='donut'){
        const text=await svg.textContent();
        assert(text.includes('7,490') && text.includes('43.5%'),text);
      }
      await legends.first().click();
      assert.equal(await caption.innerText(),summary);
      await legends.last().click();
      await page.mouse.click(25,25);
      assert.equal(await page.locator('.legend-btn.is-pinned').count(),0);
      assert.equal(await caption.innerText(),summary);
    }
    await page.keyboard.press('m');
    await page.waitForTimeout(430);
    assert(await caption.isHidden());
    assert(await page.locator('h1').isHidden());
    assert((await stage.boundingBox()).height>500);
    if(name==='bar'){
      await page.waitForSelector('#floatingDock.is-idle',{state:'attached'});
      await page.mouse.move(100,80);
      assert.equal(await page.locator('#floatingDock.is-idle').count(),0);
      await page.setViewportSize({width:320,height:790});
      await checkAuthor('#btnExportA4');
      assert(await page.locator('body.is-minimal').count());
      await page.setViewportSize({width:1280,height:860});
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(430);
    assert(await caption.isVisible());
    assert(await page.locator('h1').isVisible());
    const xml=await checkSvg(page.locator('#btnExportSvg'),'single-'+name);
    assert(xml.includes('#F9F7F2'));
    await checkSingleLayoutAndPrint(name);
    console.log(name,'responsive, tooltip, legend, minimal mode, offline SVG and single-sheet A4');
  }
  await page.setViewportSize({width:1440,height:800});
  await open('canvas');
  assert.equal(await page.locator('.board-card').count(),5);
  assert.equal(await page.locator('.board-stage svg').count(),4);
  assert((await page.locator('.kpi-board').textContent()).includes('7,490'));
  const nativePrint=await page.pdf({path:path.join(dir,'native.pdf'),preferCSSPageSize:true,printBackground:true});
  assert(nativePrint.length>12000,'browser print must not be blank');
  assert.equal(await page.locator('.print-page').count(),0);
  assert.equal(await page.locator('.dock-popover[inert]').count(),3);
  const lock=page.getByRole('button',{name:'锁定排版',exact:true});
  const camera=()=>page.locator('#canvasWorld').evaluate(el=>el.style.transform);
  const layout=()=>page.locator('#cardsLayer .board-card').evaluateAll(cards=>
    cards.map(({style:s})=>[s.left,s.top,s.width,s.height]));
  const initialLayout=await layout();
  assert.equal(await lock.getAttribute('aria-pressed'),'false');
  await lock.click();
  assert.equal(await lock.getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('.resize-handle:visible').count(),0);
  for(const target of [board.locator('h2'),page.locator('.kpi-board'),board.locator('.board-stage')]){
    const before=await camera();
    await drag(target,24,15);
    assert.notEqual(await camera(),before,'locked drag should pan the viewport');
    assert.deepEqual(await layout(),initialLayout,'locked drag changed layout');
  }
  await page.locator('#btnDockLayout').press('Enter');
  assert.equal(await page.locator('#popoverLayout button:disabled').count(),2);
  assert(await page.locator('#btnToggleA4Guides').evaluate(el=>el===document.activeElement));
  await click('#btnToggleA4Guides');
  await click('#btnToggleA4Guides');
  await page.keyboard.press('Escape');
  await click('#btnZoomFit');
  await page.waitForTimeout(520);
  await board.locator('.board-focus-btn').click();
  await page.setViewportSize({width:320,height:790});
  await checkAuthor('#btnDockExport');
  await page.setViewportSize({width:390,height:790});
  await page.waitForFunction(()=>document.querySelectorAll('.board-card')[1].getBoundingClientRect().right<=innerWidth);
  await page.waitForSelector('.reading-card');
  assert(await board.evaluate(el=>Math.abs(el.getBoundingClientRect().width-el.offsetWidth)<1));
  assert.equal(await page.locator('.board-card[inert]').count(),4);
  const mobileFocus=await board.boundingBox();
  assert(mobileFocus.x>=0 && mobileFocus.y>=0 && mobileFocus.y+mobileFocus.height<=790);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.reading-card,.board-card[inert]').count(),0);
  await page.setViewportSize({width:1440,height:800});
  await page.waitForTimeout(550);
  const fit=await zoom();
  await click('#btnZoomIn'); assert.notEqual(await zoom(),fit);
  const original=await camera();
  const focus=board.locator('.board-focus-btn');
  assert.equal(await page.locator('.board-focus-btn').count(),5);
  assert.equal(await page.locator('.board-focus-btn + .board-export-btn').count(),4);
  await focus.click();
  assert.equal(await focus.getAttribute('aria-pressed'),'true');
  assert.notEqual(await camera(),original);
  await focus.click();
  assert.equal(await camera(),original);
  await board.locator('h2').dblclick();
  assert.equal(await focus.getAttribute('aria-pressed'),'true');
  await click('#btnDockNav');
  await page.locator('#navList button').nth(2).click();
  assert.equal(await focus.getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('.board-focus-btn[aria-pressed="true"]').count(),1);
  await page.keyboard.press('Escape');
  assert.equal(await camera(),original);
  assert.equal(await page.locator('.board-focus-btn[aria-pressed="true"]').count(),0);
  await page.locator('.kpi-board .board-focus-btn').click();
  await page.keyboard.press('0');assert.equal(await zoom(),fit);
  assert.equal(await page.locator('.board-focus-btn[aria-pressed="true"]').count(),0);
  await click('#btnCollapseMinimap');await click('#btnExpandMinimap');
  await click('#btnDockLayout'); await click('[data-bg-mode="dots"]');
  assert.equal(await page.locator('#gridLayer').getAttribute('data-bg-mode'),'dots');
  await click('#btnToggleA4Guides');
  assert((await page.locator('#a4OverlayLayer>div').count())>0);
  assert.equal(await lock.getAttribute('aria-pressed'),'true');
  assert.deepEqual(await layout(),initialLayout);
  await lock.press('Enter');
  assert.equal(await lock.getAttribute('aria-pressed'),'false');
  await click('#btnDockLayout');
  await click('#btnPresetGallery');await page.waitForTimeout(550);
  assert.equal((await board.boundingBox()).y,(await page.locator('.kpi-board').boundingBox()).y);
  await click('#btnDockLayout');await click('#btnPresetEditorial');
  await page.waitForTimeout(540);
  await click('#btnDockNav'); await page.locator('#navList button').nth(1).click();
  await page.waitForTimeout(550);
  const a=await board.boundingBox();
  await drag(board.locator('h2'),42,39);
  const b=await board.boundingBox();
  assert(b.x>a.x+20 && b.y>a.y+20,'drag failed');
  await drag(board.locator('.resize-handle'),36,30);
  await page.waitForTimeout(120);
  assert((await board.boundingBox()).width>b.width+20,'resize failed');
  const edited=await layout();
  await page.reload();
  assert.deepEqual(await layout(),edited,'manual move and resize must survive reload');
  const layers=await page.locator('#cardsLayer .board-card').evaluateAll(els=>els.map(el=>Number(el.style.zIndex)));
  assert.equal(Number(await board.evaluate(el=>el.style.zIndex)),Math.max(...layers),'edited card must stay on top');
  await board.locator('.board-focus-btn').click();
  await page.waitForTimeout(540);
  await lock.click();
  await drag(board.locator('h2'),-42,-39);
  assert.deepEqual(await layout(),edited,'locking must preserve custom positions and sizes');
  await board.locator('.legend-item').first().click();
  await page.mouse.move(200,130);
  assert.equal(await page.locator('.legend-item.is-dimmed').count(),4);
  await board.locator('.legend-item').first().click();
  const barXml=await checkSvg(board.locator('.board-export-btn'),'canvas-bar');
  assert(barXml.includes('Q4'));
  await page.keyboard.press('Escape');
  await click('#btnZoomFit');
  await page.waitForTimeout(550);
  const boardExports=page.locator('#cardsLayer .board-export-btn');
  for(let i=1;i<await boardExports.count();i++) await checkSvg(boardExports.nth(i),'canvas-'+i);
  await lock.click();
  assert.deepEqual(await layout(),edited);
  await click('#btnDockLayout');await click('#btnPresetEditorial');await page.waitForTimeout(540);
  await lock.click();
  console.log('Layout lock, pan, focus, keyboard, unlock, editing and SVG verified');
  await page.evaluate(()=>{window.print=()=>window.didPrint=true});
  for(const mode of ['exact','flow'])for(const orient of ['portrait','landscape']){
    await click('#btnDockExport');await click('[data-export-mode="'+mode+'"]');
    await click('[data-export-orient="'+orient+'"]');await click('#btnRunPrint');
    await page.waitForTimeout(160);
    assert(await page.evaluate(()=>window.didPrint));
    await page.evaluate(()=>window.didPrint=false);
    assert(await page.locator('.print-page .board-stage svg').count()>=4);
    const expected=await page.locator('.print-page').count();
    const pdf=await page.pdf({path:path.join(dir,mode+'-'+orient+'.pdf'),preferCSSPageSize:true,printBackground:true});
    const pages=(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;
    console.log(mode,orient,pages,'sheets',expected,'expected');
    assert.equal(pages,expected);
    assert(pdf.length>12000);
  }
  await require('./edge_cases.cjs')(page,dir);
  await require('./library.cjs')(page,dir,open,checkSvg,checkSingleLayoutAndPrint);
  assert.deepEqual(checked.sort(),samples.filter(f=>f!=='canvas.html'),'Missing or repeated single chart checks');
  await require('./layout-details.cjs')(page,dir);
  assert.deepEqual(errors,[]);
  console.log('PASS');
 }finally{console.log('errors',errors);await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
