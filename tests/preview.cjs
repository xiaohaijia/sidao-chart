const {chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage({offline:true});
  page.on('pageerror',e=>{console.error(e);process.exitCode=1;});
  page.on('console',msg=>{if(msg.type()==='warning'||msg.type()==='error')console.log(msg.text())});
  for(const arg of process.argv.slice(2)) {
   const [name,x='1280',y='800',focus]=arg.split(':');
   await page.setViewportSize({width:+x,height:+y});
   await page.goto(pathToFileURL(path.resolve('gallery',name+'.html')).href);
   if(focus) {await page.click('#btnDockNav');await page.locator('#navList button').nth(+focus).click();}
   await page.waitForTimeout(name==='bar'?1150:550);
   console.log(name,x,y,await page.evaluate(()=>[document.querySelectorAll('svg').length,document.body.scrollHeight]));
   await page.screenshot({path:'/tmp/sidao-'+arg.replaceAll(':','-')+'.png',fullPage:true});
  }
 }finally{await browser.close();}
})()
