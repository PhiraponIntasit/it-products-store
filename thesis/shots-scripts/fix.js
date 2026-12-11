const {chromium}=require('playwright');const B='http://localhost:3000';
(async()=>{const b=await chromium.launch();
const c=await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1.25});const p=await c.newPage();
await p.goto(B+'/shop?cat=vga');await p.waitForTimeout(1200);await p.screenshot({path:'f13_shop.png'});
await p.locator('header button').last().click();await p.waitForTimeout(1200);await p.screenshot({path:'n_dark_shop.png'});
await b.close()})()
