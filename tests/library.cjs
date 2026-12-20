// Exercise each new package both as a single page and in a combined offline canvas.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');

module.exports=async function library(page,dir,open,checkSvg,checkSinglePrint){
  const items={
    'horizontal-bar':[0,'986万元'],boxplot:[0,'中位数　12分钟'],heatmap:[0,'24人次'],
    waterfall:[6,'660万元'],funnel:[4,'20.0%'],treemap:[2,'家居 / 桌椅'],
    gauge:[0,'87.5%'],bullet:[0,'目标 900万元'],gantt:[0,'5 天'],
    'calendar-heatmap':[0,'2024-01-01'],tree:[3,'总部 / 零售部 / 门店组'],radar:[0,'96分'],
    sunburst:[3,'占上级 57.1%'],sankey:[0,'合计 40笔'],choropleth:[4,'加利福尼亚州 · US-CA'],
    pareto:[2,'累计 82件　82.0%'],
    histogram:[3,'64笔'],'kpi-card':[11,'38万人'],wordcloud:[0,'186次']
  };
  const axes={'grouped-bar':'260 笔','stacked-bar':'合计 600 万元','percent-stacked-bar':'53.3%',area:'32 万次','stacked-area':'合计 26 万件'};
  const stage=page.locator('#chartStage');
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const name of [...Object.keys(items),...Object.keys(axes),'bubble']){
    await page.setViewportSize({width:1200,height:820});
    await open(name);
    const svg=stage.locator('svg');
    assert.equal(await svg.count(),1,name);
    assert(!/NaN|Infinity/.test(await svg.innerHTML()),name);
    if(name==='bubble'){
      const {x,y,ratio}=await stage.evaluate(el=>{
        const chart=echarts.getInstanceByDom(el);
        const [x,y]=chart.convertToPixel({seriesIndex:0},[2200,400]);
        const data=chart.getModel().getSeriesByIndex(0).getData();
        const diameter=i=>data.getItemVisual(i,'symbolSize');
        return {x,y,ratio:diameter(6)/diameter(0)};
      });
      assert(Math.abs(ratio-2)<1e-8,'four times the value should double the diameter');
      await stage.hover({position:{x,y}});
      const tip=await page.locator('#chartTooltip.is-visible').innerText();
      for(const value of ['门店 01','2,200 人次','400 笔','10 万元'])assert(tip.includes(value),tip);
      await page.click('#btnDetails');
      assert.deepEqual(await page.locator('#dataDialog th').allTextContents(),
        ['门店','客流（人次）','订单量（笔）','销售额（万元）']);
      await page.click('#closeDetails');
    }else if(items[name]){
      const [dataIndex,expected]=items[name];
      await stage.evaluate((el,dataIndex)=>{
        echarts.getInstanceByDom(el).dispatchAction({type:'showTip',seriesIndex:0,dataIndex});
      },dataIndex);
      await page.waitForFunction(expected=>document.getElementById('chartStage').innerText.includes(expected),expected);
    }else{
      const x=await stage.evaluate(el=>echarts.getInstanceByDom(el).convertToPixel({xAxisIndex:0},0));
      await stage.hover({position:{x,y:90}});
      const tip=await page.locator('#chartTooltip.is-visible').innerText();
      assert(tip.includes(axes[name]),name+' '+tip);
      if(name==='percent-stacked-bar'){
        const sums=await stage.evaluate(el=>{
          const ss=echarts.getInstanceByDom(el).getOption().series;
          return ss[0].data.map((_,j)=>ss.reduce((v,s)=>v+s.data[j],0));
        });
        assert(sums.every(v=>Math.abs(v-100)<1e-9));
      }
      if(name!=='area'){
        const first=page.locator('.legend-btn').first();
        await first.click();
        assert.equal(await first.getAttribute('aria-pressed'),'true');
        if(name==='percent-stacked-bar'){
          const caption=await page.locator('#elInsight').innerText();
          assert(caption.includes('Q2')&&caption.includes('54.3%'),caption);
        }
        if(name==='stacked-area'){
          await stage.hover({position:{x,y:90}});
          assert((await page.locator('#chartTooltip.is-visible').innerText()).includes('合计 26 万件'));
          assert((await page.locator('#elInsight').innerText()).includes('32 万件'));
        }
        await first.click();
      }
    }
    if(name==='sunburst'){
      const text=await stage.innerText();
      assert(text.includes('家具 / 桌类 / 餐桌')&&text.includes('占整体 12.0%'));
      await stage.evaluate(el=>echarts.getInstanceByDom(el).dispatchAction({type:'showTip',seriesIndex:0,dataIndex:2}));
      await page.waitForFunction(()=>document.getElementById('chartStage').innerText.includes('21万元'));
      await page.click('#btnDetails');
      assert.deepEqual(await page.locator('#dataDialog th').allTextContents(),['品类','子类','单品','销售额']);
      await page.click('#closeDetails');
    }
    if(name==='sankey'){
      const {width,height}=await stage.boundingBox();
      await stage.hover({position:{x:width/2,y:height*.2}});
      await page.waitForFunction(()=>document.getElementById('chartStage').innerText.includes('搜索 → 到店自取'));
      const text=await stage.innerText();
      for(const part of ['28笔','占来源 70.0%','占去向 80.0%'])assert(text.includes(part),text);
      await page.click('#btnDetails');
      assert.deepEqual(await page.locator('#dataDialog th').allTextContents(),['获客渠道','履约方式','订单数']);
      await page.click('#closeDetails');
    }
    if(name==='choropleth'){
      assert.equal(await svg.locator('path[fill="#dedbd3" i]').count(),1);
      await stage.evaluate(el=>echarts.getInstanceByDom(el).dispatchAction({type:'showTip',seriesIndex:0,dataIndex:50}));
      await page.waitForFunction(()=>document.getElementById('chartStage').innerText.includes('怀俄明州 · US-WY'));
      assert((await stage.innerText()).trim().endsWith('未报'));
    }
    if(name==='calendar-heatmap'){
      for(const [seriesIndex,dataIndex,day,reading] of [
        [1,27,'2024-02-29','328人次'],[2,0,'2024-02-13','未报'],[1,12,'2024-02-14','0人次']
      ]){
        await stage.evaluate((el,p)=>echarts.getInstanceByDom(el).dispatchAction(p),
          {type:'showTip',seriesIndex,dataIndex});
        await page.waitForFunction(([date,value])=>{
          const text=document.getElementById('chartStage').innerText;
          return text.includes(date)&&text.includes(value);
        },[day,reading]);
      }
    }
    if(name==='tree'){
      assert(!(await page.locator('#elMeta').innerText()).includes('无量纲'));
      await page.click('#btnDetails');
      assert.deepEqual(await page.locator('#dataDialog th').allTextContents(),['机构','部门','小组']);
      await page.click('#closeDetails');
    }
    if(name==='radar'){
      const first=page.locator('.legend-btn').first();
      await first.click();
      assert((await page.locator('#elInsight').innerText()).includes('96 分'));
      const axes=await stage.evaluate(el=>echarts.getInstanceByDom(el).getOption().radar[0].indicator);
      assert(axes.length===5 && axes.every(a=>a.min===0 && a.max===100));
      await first.click();
    }
    await page.mouse.move(4,4);
    const xml=await checkSvg(page.locator('#btnExportSvg'),name);
    if(name==='choropleth')assert(xml.includes('DC')&&xml.includes('灰色 未报')&&xml.includes('#dedbd3'));
    if(name==='sankey')assert(xml.includes('快递')&&xml.includes('搜索'));
    if(name==='sunburst')assert(xml.includes('桌类')&&xml.includes('餐桌'));
    if(name==='tree')for(const label of ['总部','零售部','运营部','门店组','电商组','会员组','采购组','仓储组'])assert(xml.includes(label));
    if(name==='radar')assert(xml.includes('专业')&&xml.includes('100 分'));
    if(name==='calendar-heatmap')assert(xml.includes('灰格 未报')&&xml.includes('3 月'));
    if(name==='wordcloud')assert(xml.includes('体验'));
    if(name==='kpi-card')assert(xml.includes('38万人'));
    await page.setViewportSize({width:390,height:820});
    await page.waitForFunction(()=>Math.abs(document.querySelector('#chartStage svg').getBoundingClientRect().width-
      document.getElementById('chartStage').clientWidth)<2);
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+1),name);
    await checkSinglePrint(name);
    console.log(name,'readings, SVG, narrow layout, A4');
  }
  const charts=fs.readdirSync(path.join(root,'charts'),{withFileTypes:true})
    .filter(entry=>entry.isDirectory()&&!entry.name.startsWith('.')).map(entry=>entry.name).sort().map(n=>
    JSON.parse(fs.readFileSync(path.join(root,'charts',n,'example.json'),'utf8')).charts[0]);
  const src=path.join(dir,'library.json'),out=path.join(dir,'library.html');
  fs.writeFileSync(src,JSON.stringify({schemaVersion:'1.0',page:{type:'canvas',title:'全部图表 · 演示数据'},charts}));
  const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3');
  execFileSync(python,['-B',path.join(root,'scripts/build_html.py'),src,out]);
  await page.setViewportSize({width:1280,height:860});
  await page.goto(pathToFileURL(out).href);
  assert.equal(await page.locator('.board-stage svg').count(),charts.length);
  assert(await page.locator('.board-stage svg').evaluateAll(svgs=>svgs.every(svg=>!svg.innerHTML.includes('NaN'))));
  for(const [kind,expected,index=0] of [
    ['sunburst','占上级 57.1%',3],['sankey','合计 40笔'],['choropleth','加利福尼亚州 · US-CA',4],
    ['tree','总部 / 零售部 / 门店组',3],['calendar-heatmap','2024-01-01'],['radar','96分'],
    ['bubble','10万元'],['pareto','42.0%'],['stacked-area','合计 26万件']
  ]){
    const card=page.locator('.board-stage').nth(charts.findIndex(c=>c.type===kind));
    await card.evaluate((el,dataIndex)=>echarts.getInstanceByDom(el).dispatchAction({type:'showTip',seriesIndex:0,dataIndex}),index);
    await page.waitForFunction(([i,text])=>document.querySelectorAll('.board-stage')[i].innerText.includes(text),
      [charts.findIndex(c=>c.type===kind),expected]);
  }
  await page.click('#btnLayoutLock');
  await page.click('#btnDockNav');
  await page.locator('#navList button').last().click();
  assert.equal(await page.locator('.board-focus-btn[aria-pressed=true]').count(),1);
  await page.keyboard.press('Escape');
  await page.click('#btnDockLayout');
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#btnSaveBoard')]);
  const copy=path.join(dir,'library-copy.html');
  await file.saveAs(copy);
  await page.goto(pathToFileURL(copy).href);
  assert.equal(await page.locator('.board-stage svg').count(),charts.length);
  const map=page.locator('.board-stage').nth(charts.findIndex(c=>c.type==='choropleth'));
  assert.equal(await map.locator('path[fill="#dedbd3" i]').count(),1);
  await map.evaluate(el=>echarts.getInstanceByDom(el).dispatchAction({type:'showTip',seriesIndex:0,dataIndex:4}));
  await page.waitForFunction(()=>document.body.innerText.includes('加利福尼亚州 · US-CA'));
  console.log('Mixed canvas',charts.length,'boards verified');
  await checkBoardReading(page,dir,charts,python);
};

async function checkBoardReading(page,dir,charts,python){
  const src=path.join(dir,'focus.json'),out=path.join(dir,'focus.html');
  const find=kind=>charts.find(c=>c.type===kind);
  const gantt=find('gantt'), groups=find('grouped-bar'), donut=find('donut');
  gantt.dataset.source=[['跨部门终验及上线前准备','2025-12-15','2026-01-16'],['复核','2026-01-16','2026-01-16']];
  const fields=['target','actual','tiny','below','above'];
  groups.dataset.dimensions=['label',...fields];
  groups.encoding.series=fields.map(field=>({field,name:field}));
  groups.dataset.source=[['甲',100000,40000,1,99999,100001],['乙',20000,18000,0,20000,20000]];
  groups.metric.additiveFields=fields;
  groups.span=donut.span=1;
  const kpi={id:'total',type:'kpi',title:'整体',metrics:fields.slice(1).map(field=>({
    label:field,chart:groups.id,field,op:'ratio',denominator:'target'}))};
  const board={schemaVersion:'1.0',page:{type:'canvas',title:'验收',focusChart:gantt.id},charts:[kpi,gantt,groups,donut]};
  fs.writeFileSync(src,JSON.stringify(board));
  execFileSync(python,['-B',path.join(root,'scripts/build_html.py'),src,out]);
  await page.setViewportSize({width:390,height:844});
  await page.goto(pathToFileURL(out).href);
  await page.waitForSelector('.reading-card .board-stage svg');
  assert.deepEqual(await page.locator('.kpi-value').allTextContents(),['48.33','<0.01','<100','>100']);
  assert.equal(await page.locator('.kpi-unit').first().textContent(),'%');
  const focused=page.locator('.reading-card');
  assert(await focused.evaluate(el=>{el.scrollLeft=100;return el.scrollLeft>0}));
  await page.evaluate(()=>{window.print=()=>window.didPrint=true});
  await page.click('#btnDockExport');
  await page.click('[data-export-mode="flow"]');
  await page.click('#btnRunPrint');
  await page.waitForFunction(()=>window.didPrint);
  assert.equal(await page.locator('.print-page').count(),1);
  const cards=page.locator('.print-page .board-card');
  assert.equal(await cards.count(),4);
  const tops=await cards.evaluateAll(nodes=>nodes.map(n=>n.style.top));
  assert.equal(tops[2],tops[3]);
  assert.equal(await page.locator('.print-page .reading-card').count(),0);
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:1440,height:900});
  const chart=page.locator('#cardsLayer .board-stage').first();
  await page.waitForFunction(()=>document.querySelector('#cardsLayer .board-stage svg')?.width.baseVal.value>800);
  assert(await chart.locator('svg').evaluate(svg=>{
    const bounds=svg.getBoundingClientRect();
    const labels=[...svg.querySelectorAll('text')];
    return labels.some(t=>t.textContent==='2026-01-17') && labels.every(t=>{
      const r=t.getBoundingClientRect();
      return r.left>=bounds.left-1 && r.right<=bounds.right+1;
    });
  }),'cross-year date or task label clipped');
  console.log('Overall ratio, initial focus, mobile scrolling, flow pairing and date bounds verified');
}
