import assert from 'node:assert/strict';
import test from 'node:test';
import {randomBytes,createHash} from 'node:crypto';
import {office} from '../merchant/cloud/functions/office.mjs';

test('merchant sessions are separate, signed changes reach the customer catalog',async()=>{
 process.env.KIKI_CLOUD='1';
 process.env.KIKI_BRIDGE_KEY=randomBytes(32).toString('hex');
 const password=randomBytes(24).toString('base64url');
 process.env.KIKI_MERCHANT_HASH=createHash('sha256').update(password).digest('hex');
 const {handle}=await import('../netlify/functions/store.mjs');
 const context={ip:'127.0.0.1'};
 function memory(){
  const rows=new Map();
  return {
   get:async k=>rows.get(k)?.data,
   getWithMetadata:async k=>rows.get(k),
   delete:async k=>rows.delete(k),
   set:async(k,data,options)=>rows.set(k,{data,metadata:options.metadata}),
   setJSON:async(k,data,options={})=>{
    const old=rows.get(k);
    if((options.onlyIfNew&&old)||(options.onlyIfMatch&&options.onlyIfMatch!==old?.etag))return {modified:false};
    rows.set(k,{data:structuredClone(data),etag:crypto.randomUUID()});
    return {modified:true};
   }
  };
 }
 const merchants=memory(),customers=memory();
 const bridge=(url,init)=>handle(new Request(url,init),context,customers);
 let cookie='';
 const origin='https://merchant.example';
 const admin=(path,data)=>office(new Request(origin+path,{method:data?'POST':'GET',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(data)}),context,merchants,bridge);
 assert.equal((await admin('/')).status,302);
 assert.equal((await admin('/api/admin/list')).status,401);
 assert.equal((await bridge('https://shop.example/api/merchant-bridge',{method:'POST',body:'{}'})).status,404);
 const user=await bridge('https://shop.example/api/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'testuser',password:crypto.randomUUID()})});
 assert.equal(user.status,200);
 const clientKey=(await user.json()).key;
 const customerCookie=user.headers.get('set-cookie').split(';')[0];
 cookie=customerCookie;
 assert.equal((await admin('/api/admin/list')).status,401);
 const login=await admin('/api/login',{email:'admin',password});
 assert.equal(login.status,200);
 cookie=login.headers.get('set-cookie').split(';')[0];
 const before=await (await admin('/api/admin/list')).json();
 assert.equal(before.users.length,1);
 assert.equal(before.users[0].hash,undefined);
 const photo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
 const saved=await admin('/api/admin/save',{title:'Demo',description:'Sample',cents:1200,stock:4,active:true,photos:[photo]});
 assert.equal(saved.status,200);
 const goods=await (await admin('/api/admin/list')).json();
 const item=goods.goods.find(i=>i.name_zh==='Demo');
 assert.ok(item);
 const customer=path=>bridge('https://shop.example'+path,{headers:{cookie:customerCookie}});
 assert.equal((await customer(item.image)).headers.get('content-type'),'image/png');
 for(const path of ['products','demo-prices']){
  const result=await customer('/data/'+path+'.js');
  const module=await import('data:text/javascript;base64,'+Buffer.from(await result.text()).toString('base64'));
  if(path==='products')assert.ok(module.products.some(p=>p.slug===item.slug));
  else assert.equal(module.money(module.demoPrices[item.slug]),'¥12.00');
 }
 const rotate=await admin('/api/recovery-key',{old:password});
 const first=(await rotate.json()).key;
 assert.ok(first);
 const second=crypto.randomUUID();
 const changed=await admin('/api/password',{old:password,password:second});
 assert.equal(changed.status,200);
 const backup=(await changed.json()).key;
 const reset=key=>admin('/api/recover',{email:'admin',key,password:crypto.randomUUID()});
 assert.equal((await reset(first)).status,403);
 assert.equal((await reset(clientKey)).status,403);
 assert.equal((await admin('/api/admin/list')).status,200);
 const next=crypto.randomUUID();
 const recovered=await admin('/api/recover',{email:'admin',key:backup,password:next});
 assert.equal(recovered.status,200);
 assert.equal((await reset(backup)).status,403);
 assert.equal((await admin('/api/admin/list')).status,401);
 assert.equal((await admin('/api/login',{email:'admin',password:second})).status,401);
 const again=await admin('/api/login',{email:'admin',password:next});
 assert.equal(again.status,200);
 cookie=again.headers.get('set-cookie').split(';')[0];
 const customerReset=key=>bridge('https://shop.example/api/recover',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'testuser',key,password:crypto.randomUUID()})});
 assert.equal((await customerReset(backup)).status,403);
 assert.equal((await customerReset(clientKey)).status,200);
 assert.equal((await customerReset(clientKey)).status,403);
 assert.equal((await customer('/api/state')).status,401);
 assert.equal((await admin('/api/logout',{})).status,200);
 assert.equal((await admin('/api/admin/list')).status,401);
});
