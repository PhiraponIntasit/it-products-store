const {chromium}=require('playwright');const fs=require('fs');
const B='http://localhost:3000';
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1.25,storageState:'cust.json'});
const p=await ctx.newPage();
const shot=async(n)=>{await p.waitForTimeout(900);await p.screenshot({path:n+'.png'});console.log('ok',n)};
try{
await p.goto(B+'/');
await p.getByRole('button',{name:'แชทกับร้าน'}).click();await p.waitForTimeout(800);
const box=p.getByLabel('ข้อความ',{exact:true});
for (const m of ['การ์ดจอ RTX 4060 มีของไหมครับ','ค่าจัดส่งต่างจังหวัดเท่าไร']){await box.fill(m);await p.getByLabel('ส่งข้อความ').click();await p.waitForTimeout(2500);}
await shot('f22_chat');p.on('dialog',d=>d.accept());
await p.getByRole('button',{name:'จบการสนทนา'}).click();await p.waitForTimeout(1500);
await shot('n_chat_new');
await p.getByRole('button',{name:/^ประวัติ \(/}).click();await p.waitForTimeout(1200);await shot('n_chat_history');
}catch(e){console.log('ERR',e.message.split('\n')[0]);await p.screenshot({path:'err.png'})}
// dark storefront (logged out ctx)
const c2=await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1.25});const q=await c2.newPage();
await q.goto(B+'/');await q.locator('header button').last().click();await q.waitForTimeout(1200);await q.screenshot({path:'n_dark_home.png'});
await q.goto(B+'/shop?cat=gpu');await q.waitForTimeout(1000);await q.screenshot({path:'n_dark_shop.png'});
// receipt email
const dir='/home/claude/erp/storage/outbox';const files=fs.readdirSync(dir).map(f=>JSON.parse(fs.readFileSync(dir+'/'+f))).filter(m=>/ชำระเงินสำเร็จ/.test(m.subject));
if(files.length){const m=files.pop();fs.writeFileSync('receipt.html',m.html);const r=await (await b.newContext({viewport:{width:720,height:900},deviceScaleFactor:2})).newPage();await r.goto('file://'+process.cwd()+'/receipt.html');await r.screenshot({path:'n_receipt_mail.png',fullPage:true});console.log('mail',m.subject)}
await b.close()})()
