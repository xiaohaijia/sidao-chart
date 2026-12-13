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
    histogram:[3,'64笔'],'kpi-card':[11,'38万人'],wordcloud:[0,'186次']
  };
  const axes={'grouped-bar':'260 笔','stacked-bar':'合计 600 万元','percent-stacked-bar':'53.3%',area:'32 万次'};
  const stage=page.locator('#chartStage');
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const name of [...Object.keys(items),...Object.keys(axes)]){
    await page.setViewportSize({width:1200,height:820});
    await open(name);
    const svg=stage.locator('svg');
    assert.equal(await svg.count(),1,name);
    assert(!/NaN|Infinity/.test(await svg.innerHTML()),name);
    if(items[name]){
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
        await first.click();
      }
    }
    await page.mouse.move(4,4);
    const xml=await checkSvg(page.locator('#btnExportSvg'),name);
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
  await page.click('#btnLayoutLock');
  await page.click('#btnDockNav');
  await page.locator('#navList button').last().click();
  assert.equal(await page.locator('.board-focus-btn[aria-pressed=true]').count(),1);
  await page.keyboard.press('Escape');
  console.log('Mixed canvas',charts.length,'boards verified');
};
