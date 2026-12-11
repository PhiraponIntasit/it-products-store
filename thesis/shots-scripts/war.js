const {chromium}=require('playwright');const B='http://localhost:3000';
(async()=>{const b=await chromium.launch();
const c=await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1.25,storageState:'staff.json'});const p=await c.newPage();
try{
await p.goto(B+'/warranty');await p.waitForTimeout(800);
await p.getByText('CPU-R5-7600-SN9001',{exact:false}).first().click();await p.waitForTimeout(800);
const btn=p.getByRole('button',{name:'ตรวจสอบ'});if(await btn.isVisible())await btn.click();
await p.waitForTimeout(1500);await p.screenshot({path:'f32_warranty.png'});
await p.getByRole('button',{name:/ป้าย QR สำหรับสแกน/}).click();await p.waitForTimeout(1500);await p.screenshot({path:'n_qr_labels.png'});
}catch(e){console.log('ERR',e.message.split('\n')[0]);await p.screenshot({path:'err.png'})}
await b.close()})()
