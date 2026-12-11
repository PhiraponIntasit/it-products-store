const {chromium}=require('playwright');const fs=require('fs');
const B='http://localhost:3001';
const cases=[
 ['AI-01','ช่วยจัดสเปคเล่นเกมงบ 30000 หน่อยครับ'],
 ['AI-02','ออเดอร์ล่าสุดของผมถึงไหนแล้ว'],
 ['AI-03','ขอคุยกับพนักงานครับ'],
 ['AI-04','ทดสอบ พัง500 ครับ'],
 ['AI-05','ทดสอบ วนลูป ครับ'],
 ['AI-06','ทดสอบ ยาวมาก ครับ'],
];
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:1280,height:800}});const p=await c.newPage();
p.on('dialog',d=>d.accept());
await p.goto(B+'/account/login');await p.fill('input[name=email]','customer@example.com');await p.fill('input[name=password]','1234');
await p.getByRole('button',{name:'เข้าสู่ระบบ',exact:true}).click();await p.waitForURL(u=>!u.pathname.includes('login'));
const out={};
for(const [id,q] of cases){
  await p.goto(B+'/');await p.getByRole('button',{name:'แชทกับร้าน'}).click();await p.waitForTimeout(600);
  const panel=p.locator('[role=dialog], aside').filter({has:p.getByLabel('ข้อความ',{exact:true})}).first();
  const nBot=await p.locator('[data-role="bot"]').count();
  await p.getByLabel('ข้อความ',{exact:true}).fill(q);await p.getByLabel('ส่งข้อความ').click();
  await p.waitForFunction(n=>document.querySelectorAll('[data-role="bot"]').length>n,nBot,{timeout:40000}).catch(()=>{});
  await p.waitForTimeout(1500);
  const bots=await p.locator('[data-role="bot"]').allInnerTexts();
  const sys=await p.locator('[data-role="system"]').allInnerTexts().catch(()=>[]);
  out[id]={q,reply:bots.at(-1)||'',system:sys};
  await p.screenshot({path:id+'.png'});
  const end=p.getByRole('button',{name:'จบการสนทนา'}); if(await end.count()) {await end.click();await p.waitForTimeout(1200);}
  console.log(id,(bots.at(-1)||'').slice(0,120).replace(/\n/g,' | '));
}
fs.writeFileSync('results.json',JSON.stringify(out,null,1));await b.close()})()
