const {chromium}=require('playwright');
const {tmpdir}=require('node:os');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
 try {
  const page=await browser.newPage({offline:true});
  page.on('pageerror',e=>{console.error(e);process.exitCode=1;});
  page.on('console',msg=>{if(msg.type()==='warning'||msg.type()==='error')console.log(msg.text())});
  for(const arg of process.argv.slice(2)) {
   const [name,x='1280',y='800',focus]=arg.split(':');
   await page.setViewportSize({width:+x,height:+y});
   await page.goto(pathToFileURL(path.resolve(__dirname,'../gallery',name+'.html')).href);
   if(focus) {await page.click('#btnDockNav');await page.locator('#navList button').nth(+focus).click();}
   await page.waitForTimeout(name==='bar'?1150:550);
   console.log(name,x,y,await page.evaluate(()=>[document.querySelectorAll('svg').length,document.body.scrollHeight]));
   const output=path.join(tmpdir(),'sidao-'+arg.replaceAll(':','-')+'.png');
   await page.screenshot({path:output,fullPage:true});
   console.log(output);
  }
 }finally{await browser.close();}
})()
