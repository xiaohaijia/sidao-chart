// Portable layouts must work without a previous visit or access to Web Storage.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3');
const build=(...args)=>execFileSync(python,['-B',path.join(root,'scripts/build_html.py'),...args]);
const url=file=>pathToFileURL(file).href;

module.exports=async function checkLayoutAndDetails(page,dir) {
  const go=file=>page.goto(url(file));
  const click=sel=>page.locator(sel).click();
  const cards=page.locator('#cardsLayer .board-card');
  const geometry=()=>cards.evaluateAll(nodes=>nodes.map(el=>{
    const s=el.style;
    return [s.left,s.top,s.width,s.height];
  }));
  async function download(sel,name){
    const [file]=await Promise.all([page.waitForEvent('download'),click(sel)]);
    const target=path.join(dir,name);
    assert.equal(path.extname(file.suggestedFilename()),path.extname(name));
    await file.saveAs(target);
    return target;
  }
  const tableRows=()=>page.locator('#dataDialog tbody tr').evaluateAll(rows=>
    rows.map(row=>[...row.cells].map(cell=>cell.textContent)));
  const input=path.join(dir,'original.html');
  fs.copyFileSync(path.join(root,'gallery/canvas.html'),input);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:1366,height:850});
  await go(input);
  const initial=await geometry();
  await click('#btnDockLayout');
  await click('#btnPresetGallery');
  const edited=await geometry();
  assert.notDeepEqual(edited,initial);
  const layers=()=>cards.evaluateAll(nodes=>nodes.map((el,i)=>[i,Number(getComputedStyle(el).zIndex)])
    .sort((a,b)=>a[1]-b[1]).map(([i])=>i));
  const editedLayers=await layers();
  await click('#btnLayoutLock');
  await click('#btnDockLayout');
  await click('button[data-bg-mode="dots"]');
  assert.equal(await page.locator('#popoverLayout select').count(),0);
  await page.reload();
  async function checkRestored(){
    assert.deepEqual(await geometry(),edited);
    assert.deepEqual(await layers(),editedLayers,'temporary focus must not reorder a saved layout');
    assert.equal(await page.getAttribute('#gridLayer','data-bg-mode'),'dots');
    assert.equal(await page.getAttribute('#btnLayoutLock','aria-pressed'),'true');
    assert.equal(await cards.locator('.board-focus-btn[aria-pressed="true"]').count(),0);
    assert.equal(await page.locator('#cardsLayer .board-stage svg').count(),4);
  }
  await checkRestored();
  await page.setViewportSize({width:390,height:844});
  await click('#btnDockNav');
  await page.locator('#navList button').nth(1).click();
  await click('.reading-card .board-details-btn');
  assert.equal(await page.locator('#dataDialog tbody tr').count(),4);
  assert.equal(await page.locator('#dataDialog .data-footer button:visible').count(),0);
  assert.deepEqual((await tableRows())[0],['Q1','750','520','260']);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.reading-card').count(),1,'dialog must not exit focus');
  await click('.reading-card .source-name');
  assert.equal(await page.locator('#dataDialog th.series').count(),3);
  assert.equal((await tableRows())[3][1],'1,020');
  await click('#closeDetails');
  assert(await page.locator('.reading-card .source-name').evaluate(el=>document.activeElement===el));
  await page.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));
  const printCards=page.locator('.print-page .board-card');
  assert.deepEqual(await printCards.locator('.board-details-btn').evaluateAll(els=>els.map(el=>el.ariaLabel)),
    await cards.locator('.board-details-btn').evaluateAll(els=>els.map(el=>el.ariaLabel)));
  assert(await printCards.evaluateAll(els=>els.every(el=>!el.style.zIndex)));
  await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  await click('#btnDockLayout');
  const shared=await download('#btnSaveBoard','shared.html');
  const extracted=path.join(dir,'shared.json');
  build('--extract',shared,extracted);
  assert.deepEqual(JSON.parse(fs.readFileSync(extracted)),JSON.parse(fs.readFileSync(path.join(root,'gallery/canvas.json'))));
  await page.keyboard.press('Escape');
  assert.deepEqual(await layers(),editedLayers,'leaving focus must restore the stacking order');
  await click('#btnLayoutLock');
  await click('#btnDockLayout');
  page.once('dialog',dlg=>dlg.accept());
  await click('#btnResetLayout');
  assert.deepEqual(await geometry(),initial);
  await page.reload();
  assert.deepEqual(await geometry(),initial);
  await page.setViewportSize({width:1366,height:850});
  await click('.kpi-board .board-details-btn');
  const kpis=await tableRows();
  assert.equal(kpis.length,4);
  assert.deepEqual(kpis[0],['全年总金额覆盖 Q1–Q4','季度销售额与增速销售额 · 合计','7,490万元']);
  assert.equal(await page.locator('#detailNotes dd').first().textContent(),'季度销售示例（演示数据）');
  await page.setViewportSize({width:390,height:844});
  assert(await page.locator('.is-summary .data-scroll').evaluate(el=>el.scrollWidth===el.clientWidth));
  await page.setViewportSize({width:1366,height:850});
  await click('#closeDetails');
  const known=await page.evaluate(()=>Object.keys(localStorage));
  await click('#btnDockLayout');
  await click('button[data-bg-mode="paper"]');
  await page.keyboard.press('Escape');
  await click('#btnLayoutLock');
  const stored=await page.evaluate(known=>{
    const k=Object.keys(localStorage).find(key=>!known.includes(key));
    const before=JSON.parse(localStorage[k]);
    localStorage[k]='{"cards":[{"id":"unknown"}]}';
    return before;
  },known);
  assert.deepEqual(Object.keys(stored).sort(),['background','cards','locked']);
  assert.deepEqual(Object.keys(stored.cards[0]).sort(),['h','id','w','x','y']);
  await page.reload();
  assert.equal(await page.getAttribute('#btnLayoutLock','aria-pressed'),'false');
  assert.deepEqual(await geometry(),initial);
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
  await go(shared);
  await checkRestored();
  assert.match(await page.textContent('#layoutStatus'),/无法/);
  await click('#btnDockLayout');
  const second=await download('#btnSaveBoard','shared-again.html');
  assert(Math.abs(fs.statSync(shared).size-fs.statSync(second).size)<1000);
  await go(second);
  await checkRestored();
  await click('#btnLayoutLock');
  assert(await page.isVisible('#layoutWarning'));
  await go(path.join(root,'gallery/combo.html'));
  await click('#btnDetails');
  assert.deepEqual(await page.locator('#dataDialog th').allTextContents(),['季度','销售额（万元）','环比增速（%）']);
  assert((await page.textContent('#detailNotes')).includes('Q1 缺少上季基数'));
  await click('#closeDetails');
  await go(path.join(root,'gallery/percent-stacked-bar.html'));
  await click('#btnDetails');
  assert.deepEqual((await tableRows())[0],['Q1','320','150','130']);
  await click('#closeDetails');

  // A shared footer must not attribute one source or period to unrelated metrics.
  const mixed=JSON.parse(fs.readFileSync(path.join(root,'gallery/canvas.json')));
  Object.assign(mixed.charts.find(c=>c.id==='donut').provenance,{
    period:'2024 财年',source:'产品分类统计',urls:['https://example.org/categories']
  });
  const mixedJson=path.join(dir,'mixed.json'),mixedHtml=path.join(dir,'mixed.html');
  fs.writeFileSync(mixedJson,JSON.stringify(mixed));
  build(mixedJson,mixedHtml);
  await go(mixedHtml);
  await click('.kpi-board .board-details-btn');
  const metrics=await tableRows();
  assert.match(metrics[0][0],/2024 年/);
  assert.match(metrics[1][0],/2024 财年/);
  assert.match(metrics[1][1],/产品分类统计/);
  assert.equal(await page.getAttribute('#dataDialog tbody tr:nth-child(2) a','href'),'https://example.org/categories');
  assert.equal(await page.textContent('#detailNotes'),'');
  await click('#closeDetails');

  // Special characters and reordered columns across more than one table page.
  const doc=JSON.parse(fs.readFileSync(path.join(root,'charts/horizontal-bar/example.json')));
  const chart=doc.charts[0];
  chart.dataset.dimensions=['sales','label'];
  chart.dataset.source=Array.from({length:53},(_,i)=>[i,'分类 '+i]);
  chart.dataset.source[0]=[-3,'  =2+2'];
  chart.dataset.source[1]=[null,'汉字,"引号"\n换行'];
  chart.dataset.source[2]=[0,'<em>纯文本</em>'];
  const json=path.join(dir,'details-test.json'),html=path.join(dir,'details-test.html');
  fs.writeFileSync(json,JSON.stringify(doc));
  build(json,html);
  await page.setViewportSize({width:320,height:720});
  await go(html);
  assert(await page.locator('#floatingDock').evaluate(el=>el.getBoundingClientRect().left>=0));
  await click('#btnDetails');
  assert.equal(await page.locator('#dataDialog tbody tr').count(),50);
  assert.equal(await page.locator('#dataDialog em').count(),0);
  assert.equal(await page.locator('#dataDialog tbody td').nth(2).textContent(),'—');
  await click('#detailNext');
  assert.equal(await page.locator('#dataDialog tbody tr').count(),3);
  assert.deepEqual((await tableRows()).at(-1),['52','分类 52']);
  await click('#detailPrev');
  const rows=await tableRows();
  assert.deepEqual(await page.locator('#dataDialog th').allTextContents(),['实收销售额','区域']);
  assert((await page.textContent('#detailMeta')).includes('单位 万元'));
  assert.deepEqual(rows[0],['-3','  =2+2']);
  assert.deepEqual(rows[1],['—','汉字,"引号"\n换行']);
  assert.deepEqual(rows[2],['0','<em>纯文本</em>']);
  const scroll=page.locator('#dataDialog .data-scroll');
  assert(await scroll.evaluate(el=>{el.scrollTop=el.scrollHeight;return el.scrollTop>0}));
  await page.keyboard.press('Escape');
  await click('#btnDetails');
  assert.equal(await scroll.evaluate(el=>el.scrollTop),0,'reopen at the first row');
  await page.keyboard.press('Escape');
  console.log('PASS layout reload/reset, offline copies, blocked storage, KPI and read-only detail pagination');
};
