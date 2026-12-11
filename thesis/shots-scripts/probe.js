const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1});const p=await c.newPage();
for (const u of process.argv.slice(2)){await p.goto('http://localhost:3000'+u);await p.waitForTimeout(800);await p.screenshot({path:'probe'+u.replace(/[^a-z]/gi,'_')+'.png'});}
await b.close()})()
