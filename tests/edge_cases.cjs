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

  await openCase('bar',[['一',1,9999,0],['二',3,1997,0]]);
  const tiny=await read(0);
  assert(tiny.includes('<0.1%') && tiny.includes('>99.9%') && tiny.includes('0.0%'));
  assert((await read(1)).includes('0.2%'),'0.15% rounds up once');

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
  // Both endpoints round to 0.000001 in compact mode. Check the actual SVG on a phone.
  const low=0.0000012,high=0.0000013;
  for(const [kind,rows] of [
    ['heatmap',[['一','东',low],['二','西',high]]],
    ['calendar-heatmap',[['2024-01-01',low],['2024-01-02',high]]],
    ['choropleth',[['US-CA',low],['US-NY',high]]]
  ]){
    await openCase(kind,rows,c=>{c.metric.unit='克';});
    const labels=await stage.locator('svg text').allTextContents();
    assert(labels.includes('0.0000012克') && labels.includes('0.0000013克'),kind);
    if(kind==='heatmap')assert(labels.includes('0.0000012') && labels.includes('0.0000013'));
  }
  await openCase('choropleth',[['US-CA',0],['US-NY',null]]);
  const regions=await stage.evaluate(el=>{
    const data=echarts.getInstanceByDom(el).getOption().series[0].data;
    return [data.length,data.filter(d=>d.value===null).length,data.find(d=>d.name==='US-CA').value];
  });
  assert.deepEqual(regions,[51,50,0]);
  assert.equal(await stage.locator('svg path[fill="#dedbd3" i]').count(),50);
  await stage.evaluate(el=>echarts.getInstanceByDom(el).dispatchAction({type:'showTip',seriesIndex:0,dataIndex:4}));
  await page.waitForFunction(()=>document.querySelector('#chartStage').innerText.includes('加利福尼亚州 · US-CA'));
  assert((await stage.innerText()).trim().endsWith('0%'));
  await openCase('sankey',[['甲','甲',1],['乙','甲',2],['甲','乙',3]]);
  const flow=await stage.evaluate(el=>{
    const {data,links}=echarts.getInstanceByDom(el).getOption().series[0];
    return [data.length,new Set(data.map(n=>n.name)).size,links.every(edge=>edge.source!==edge.target)];
  });
  assert.deepEqual(flow,[4,4,true]);
  await openCase('sankey',[[10000,'自取','搜索'],[1e-14,'快递','广告']],c=>{
    c.dataset.dimensions=['orders','delivery','channel'];
  });
  await stage.evaluate(el=>echarts.getInstanceByDom(el).dispatchAction({type:'showTip',seriesIndex:0,dataIndex:0}));
  await page.waitForFunction(()=>document.querySelector('#chartStage').innerText.includes('占整体 >99.9%'));
  assert((await stage.innerText()).includes('获客渠道 · 搜索'));
  await openCase('sunburst',[[.1,'同名','桌','家具'],[.2,'同名','椅','家具']],c=>{
    c.dataset.dimensions=['sales','product','group','category'];
  });
  const rootNode=await stage.evaluate(el=>echarts.getInstanceByDom(el).getOption().series[0].data[0]);
  assert.equal(rootNode.value,.3);
  assert.equal(rootNode.children.length,2);
  await openCase('sunburst',[['家具','桌','餐桌',10000],['家具','桌','书桌',1e-14]]);
  await stage.evaluate(el=>echarts.getInstanceByDom(el).dispatchAction({type:'showTip',seriesIndex:0,dataIndex:3}));
  await page.waitForFunction(()=>document.querySelector('#chartStage').innerText.includes('占上级 >99.9%'));
  assert((await stage.innerText()).includes('占整体 >99.9%'));
  await openCase('calendar-heatmap',[['2024-02-29',0],['2024-01-31',0]],c=>{
    c.encoding.range=['2024-01-31','2024-03-01'];
  });
  const calendarData=await stage.evaluate(el=>{
    const {calendar,series}=echarts.getInstanceByDom(el).getOption();
    return {months:calendar.length,days:series.flatMap(s=>s.data).sort()};
  });
  assert.equal(calendarData.months,3);
  assert.equal(calendarData.days.length,31);
  assert.deepEqual(calendarData.days[0],['2024-01-31',0]);
  assert.deepEqual(calendarData.days.at(-1),['2024-03-01']);
  assert((await stage.innerText()).includes('实测值均为 0人次'));
  await openCase('tree',[['一组','总部','甲部'],['一组','总部','乙部']],c=>{
    c.dataset.dimensions=['team','org','department'];
  });
  const paths=await stage.evaluate(el=>echarts.getInstanceByDom(el).getOption().series[0].data[0]
    .children.map(d=>d.children[0].path));
  assert.deepEqual(paths,[['总部','甲部','一组'],['总部','乙部','一组']]);
  await page.click('#btnDetails');
  assert.deepEqual(await page.locator('#dataDialog th').allTextContents(),['小组','机构','部门']);
  await page.click('#closeDetails');
  await openCase('radar',[['服务',0,100],['接待',100,0],['售后',45,70]]);
  await stage.evaluate(el=>echarts.getInstanceByDom(el).dispatchAction({type:'showTip',seriesIndex:0,dataIndex:0}));
  await page.waitForFunction(()=>document.querySelector('#chartStage').innerText.includes('服务　0分'));
  assert((await stage.innerText()).includes('接待　100分'));
  await openCase('pareto',[['乙',.1],['丙',.3],['甲',.1],['丁',0]]);
  const pareto=await stage.evaluate(el=>{
    const {xAxis,series}=echarts.getInstanceByDom(el).getOption();
    return [xAxis[0].data,series[1].data];
  });
  assert.deepEqual(pareto,[['丙','乙','甲','丁'],[60,80,100,100]]);
  await readBand('x',3,'累计 0.5件');
  await page.click('#btnDetails');
  assert.equal(await page.locator('#dataDialog tbody td').first().innerText(),'乙');
  await page.click('#closeDetails');
  await openCase('pareto',[['主要',10000],['余项',.00000000000001]]);
  await readBand('x',0,'>99.9%');
  await readBand('x',1,'100.0%');
  await openCase('stacked-area',[['1月',0,0,0],['2月',.1,.2,0]]);
  assert(!(await read(0)).includes('%'));
  assert((await read(1)).includes('合计 0.3 万件'));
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
  console.log('PASS decimals, shares, missing values, ties, keyboard, isolated points, paths, flows and maps');
};
