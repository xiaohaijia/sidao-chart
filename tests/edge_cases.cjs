// Exercise the public builder and the generated page together with synthetic inputs.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');

module.exports=async function edgeCases(page,dir){
  const stage=page.locator('#chartStage');
  const tip=page.locator('#chartTooltip.is-visible');
  const caption=page.locator('#elInsight');
  const legends=page.locator('.legend-btn');
  async function openCase(kind,rows,edit=()=>{}){
    const data=JSON.parse(fs.readFileSync(path.join(root,'charts',kind,'example.json'),'utf8'));
    const c=data.charts[0];
    c.title=data.page.title='边界测试 · '+kind;
    c.subtitle='演示数据';
    c.insight.summary='测试读数、空值和图例';
    c.dataset.source=rows;
    c.provenance.totalRecords=rows.length*(rows[0].length-1);
    c.provenance.validRecords=rows.reduce((n,row)=>n+row.slice(1).filter(v=>v!==null).length,0);
    c.provenance.note='模拟数据，未报值保留空缺';
    edit(c);
    const src=path.join(dir,'case.json'), out=path.join(dir,'case.html');
    fs.writeFileSync(src,JSON.stringify(data));
    const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3');
    execFileSync(python,['-B',path.join(root,'scripts/build_html.py'),src,out,'--overwrite']);
    await page.goto(pathToFileURL(out).href);
    await stage.locator('svg').waitFor();
  }
  async function read(index){
    const x=await stage.evaluate((el,i)=>echarts.getInstanceByDom(el).convertToPixel({xAxisIndex:0},i),index);
    await stage.hover({position:{x,y:90}});
    return tip.innerText();
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:1100,height:720});
  await openCase('bar',[
    ['一',Number.MAX_SAFE_INTEGER,.15,-Number.MAX_SAFE_INTEGER],['二',.123456789,0,1],
    ['三',0,0,0],['四',null,1,2]
  ]);
  assert((await read(0)).includes('合计 0.15 万元'));
  assert((await read(1)).includes('0.123456789 万元'));
  assert(!(await read(2)).includes('%'));
  const missing=await read(3);
  assert(missing.includes('—') && !missing.includes('合计') && !missing.includes('%'));
  await legends.first().click();
  const summary=await caption.innerText();
  assert(summary.includes('已知记录') && !summary.includes('合计'));

  await openCase('bar',[['一',1,9999,0],['二',1,1,1]]);
  const tiny=await read(0);
  assert(tiny.includes('<0.1%') && tiny.includes('>99.9%') && tiny.includes('0.0%'));

  await openCase('bar',[['甲',-100,-100,0],['乙',-100,0,0]],c=>{
    delete c.metric.additiveAcross;
    c.encoding.series[1].name='</script><em>原始文本</em>';
    c.provenance.urls=['https://example.org/source'];
  });
  const plain=await read(0);
  assert(!plain.includes('合计') && plain.includes('<em>原始文本</em>'));
  assert.equal(await tip.locator('em').count(),0);
  await legends.first().click();
  assert((await caption.innerText()).includes('并列最高'));
  await page.click('#elMeta');
  assert.equal(await page.locator('#sourceDetail a').getAttribute('href'),'https://example.org/source');
  await page.keyboard.press('Escape');
  assert(await page.locator('#sourceDetail').isHidden());
  await page.locator('#btnExportA4').focus();
  await page.keyboard.press('Enter');
  assert(await page.locator('#btnPrintLandscape').evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Escape');
  assert(await page.locator('#btnExportA4').evaluate(el=>el===document.activeElement));

  const rows=Array.from({length:90},(_,i)=>[String(i+1),i<2?i:i===59?60:null,i/2,i]);
  await openCase('line',rows);
  const marker=await stage.evaluate(el=>{
    const chart=echarts.getInstanceByDom(el);
    const [x,y]=chart.convertToPixel({seriesIndex:0},[59,60]);
    const box=el.getBoundingClientRect();
    return [...el.querySelectorAll('svg path')].some(path=>{
      const r=path.getBoundingClientRect();
      return r.width>2 && r.width<15 && Math.abs(r.x+r.width/2-box.x-x)<1 &&
        Math.abs(r.y+r.height/2-box.y-y)<1;
    });
  });
  assert(marker,'isolated observation lost in dense line');
  assert((await read(0)).includes('0 万元'));
  assert((await read(2)).includes('—'));
  assert((await read(59)).includes('60 万元'));
  await page.setViewportSize({width:390,height:820});
  await openCase('percent-stacked-bar',[['甲',.1,.2,0],['乙',1,2,0],['丙',1,2,.00001]]);
  await legends.first().click();
  assert((await caption.innerText()).includes('2 项并列占比最高'));
  async function readBand(axis,index,expected){
    const pos=await stage.evaluate((el,{axis,index})=>{
      const chart=echarts.getInstanceByDom(el);
      const pixel=chart.convertToPixel({[axis+'AxisIndex']:0},index);
      return axis==='y'?{x:165,y:pixel}:{x:pixel,y:64};
    },{axis,index});
    await stage.hover({position:pos});
    await page.waitForFunction(text=>document.querySelector('#chartStage').innerText.includes(text),expected);
  }
  await openCase('horizontal-bar',[['东区',0],['西区',null],['南区',-5],['北区',8]]);
  const labels=await stage.locator('svg text').allTextContents();
  assert(labels.includes('东区 · 0') && labels.includes('西区 · —'));
  await readBand('y',0,'0万元');
  await readBand('y',1,'西区\n—');
  await readBand('y',2,'-5万元');
  await openCase('histogram',[[0,5,10],[5,10,0],[10,15,20]]);
  assert((await stage.locator('svg text').allTextContents()).includes('[10, 15]'));
  await readBand('x',1,'0笔');
  await readBand('x',2,'[10, 15] 分钟');
  await openCase('heatmap',[['一','东',0],['二','东',null],['一','西',0],['二','西',0]]);
  const cells=await stage.locator('svg text').allTextContents();
  assert.equal(cells.filter(s=>s==='0').length,3);
  assert(cells.includes('全部实测值均为 0人次'));
  await openCase('waterfall',[['期初',8e15],['增加',.01],['扣减',-8e15]]);
  const amounts=await stage.locator('svg text').allTextContents();
  assert(amounts.includes('0.01') && !amounts.some(v=>v.length>20));
  await openCase('bullet',[['东区',60,75]],c=>{c.metric.unit='%';});
  await stage.evaluate(el=>echarts.getInstanceByDom(el).dispatchAction({type:'showTip',seriesIndex:0,dataIndex:0}));
  await page.waitForFunction(()=>document.getElementById('chartStage').innerText.includes('实际值 / 目标值 80%'));
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.getElementById('chartStage').innerText.includes('实际值 / 目标值'));
  await page.emulateMedia({reducedMotion:'no-preference'});
  console.log('PASS decimal amounts, nulls, ties, text, keyboard and isolated line points');
};
