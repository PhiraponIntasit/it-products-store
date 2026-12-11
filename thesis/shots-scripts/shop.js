const {chromium}=require('playwright');
const B='http://localhost:3000';
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1.25});
const p=await ctx.newPage();
const shot=async(n)=>{await p.waitForTimeout(900);await p.screenshot({path:n+'.png'});console.log('ok',n)};
try{
// login
await p.goto(B+'/account/login');await p.fill('input[name=email]','customer@example.com');await p.fill('input[name=password]','1234');
await p.getByRole('button',{name:'เข้าสู่ระบบ',exact:true}).click();await p.waitForURL(u=>!u.pathname.includes('login'));
// cart: add two items
await p.goto(B+'/build?cpu=CPU-R5-7600&mainboard=MB-MSI-B650M');await p.getByRole('button',{name:'ใส่ตะกร้าทั้งชุด'}).click();await p.waitForTimeout(1500);
await p.goto(B+'/cart');await shot('f16_cart');
await p.getByRole('link',{name:/สั่งซื้อและชำระเงิน/}).or(p.getByRole('button',{name:/สั่งซื้อและชำระเงิน/})).first().click();await p.waitForURL(/checkout/);await shot('f17_checkout');
await p.getByRole('button',{name:/สั่งซื้อและชำระด้วย PromptPay/}).click();await p.waitForURL(/\/pay\//);await shot('f18_pay');
await p.getByRole('button',{name:/จำลองการโอนเงิน/}).click();await p.getByText('ชำระเงินสำเร็จ').first().waitFor();await p.waitForTimeout(1500);await shot('f19_paid');
await p.goto(B+'/account/orders');await shot('f20_orders');
await p.goto(B+'/account/claims/new');await shot('f21_claim');
}catch(e){console.log('ERR',e.message.split('\n')[0]);await p.screenshot({path:'err.png'})}
await ctx.storageState({path:'cust.json'});await b.close()})()
