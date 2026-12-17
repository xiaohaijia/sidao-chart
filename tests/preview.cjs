// node tests/preview.cjs bar:1280:800 canvas:390:844:1
// node tests/preview.cjs --readme
const {chromium}=require('playwright');
const {tmpdir}=require('node:os');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');

async function captureChart(page,name){
  await page.keyboard.press('m');
  await page.waitForFunction(()=>{
    const stage=document.getElementById('chartStage');
    const svg=stage.querySelector('svg');
    return document.body.classList.contains('is-minimal') && svg?.childElementCount &&
      +svg.getAttribute('width')===stage.clientWidth && +svg.getAttribute('height')===stage.clientHeight;
  });
  await page.evaluate(()=>document.fonts.ready);
  // Keep the legend and the entire plot. Omit the floating controls from the thumbnail.
  const clip={x:0,y:16,width:560,height:344};
  const box=await page.locator('#chartStage').boundingBox();
  if(box.y+box.height>clip.y+clip.height)throw new Error(name+' exceeds the preview height');
  await page.screenshot({path:path.join(root,'docs/images/charts',name+'.jpg'),
    quality:95,clip,style:'#floatingDock {visibility:hidden}'});
}

(async()=>{
  const args=process.argv.slice(2);
  const readme=args.length===1 && args[0]==='--readme';
  const targets=readme ? fs.readdirSync(path.join(root,'charts'),{withFileTypes:true})
    .filter(entry=>entry.isDirectory()&&!entry.name.startsWith('.')).map(entry=>entry.name) : args;
  if(!targets.length)throw new Error('Specify a sample or --readme');
  const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
  try {
    const page=await browser.newPage({offline:true,reducedMotion:'reduce',deviceScaleFactor:readme?2:1});
    page.on('pageerror',e=>{console.error(e);process.exitCode=1;});
    for(const arg of targets){
      const [name,x='1280',y='800',focus]=arg.split(':');
      await page.setViewportSize(readme?{width:560,height:360}:{width:+x,height:+y});
      await page.goto(pathToFileURL(path.join(root,'gallery',name+'.html')).href);
      if(readme){
        await captureChart(page,name);
      }else{
        if(focus!==undefined){
          await page.click('#btnDockNav');
          await page.locator('#navList button').nth(+focus).click();
          await page.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished)));
        }
        const output=path.join(tmpdir(),'sidao-'+arg.replaceAll(':','-')+'.png');
        await page.screenshot({path:output,fullPage:true});
        console.log(output);
      }
    }
    if(readme)console.log(targets.length,'chart previews saved in docs/images/charts');
  }finally{await browser.close();}
})();
