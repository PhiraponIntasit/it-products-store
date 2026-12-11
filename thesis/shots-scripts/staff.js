const {chromium}=require('playwright');const B='http://localhost:3000';
const CSV='/tmp/claude-0/-home-claude-repo/a6fa7df1-1c81-5dc2-88a8-c10d2ac82df0/scratchpad/cpu/corepick-cpu-import.csv';
(async()=>{const b=await chromium.launch();
const c=await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1.25});const p=await c.newPage();
const shot=async(n,o={})=>{await p.waitForTimeout(1000);await p.screenshot({path:n+'.png',...o});console.log('ok',n)};
try{
await p.goto(B+'/login');await shot('f23_login');
await p.fill('#u','wiphada');await p.fill('#p','1234');await p.getByRole('button',{name:'เข้าสู่ระบบ',exact:true}).click();await p.waitForURL(u=>!u.pathname.startsWith('/login'));
await p.goto(B+'/products');await shot('f27_products');
await p.goto(B+'/products/import');await shot('n_import_empty');
await p.setInputFiles('input[type=file]',CSV);await p.waitForTimeout(1500);await shot('n_import_preview');
await p.goto(B+'/warranty');await shot('n_warranty_demo');
await p.fill('input[name=serial], input[placeholder*="Serial"]','CPU-R5-7600-SN9001').catch(()=>{});
}catch(e){console.log('ERR',e.message.split('\n')[0]);await p.screenshot({path:'err.png'})}
await c.storageState({path:'staff.json'});await b.close()})()
