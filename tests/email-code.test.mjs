import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import nodemailer from 'nodemailer';
import {issueCode,verifyCode,ownerMailbox} from '../merchant/cloud/lib/email-code.mjs';
import {office} from '../merchant/cloud/functions/office.mjs';
import {flush} from '../netlify/functions/notifications.mjs';

function memory(){
 const rows=new Map();
 return {
  get:async k=>structuredClone(rows.get(k)?.data),
  getWithMetadata:async k=>structuredClone(rows.get(k)),
  setJSON:async(k,data,options={})=>{
   const old=rows.get(k);
   if((options.onlyIfNew&&old)||(options.onlyIfMatch&&old?.etag!==options.onlyIfMatch))return {modified:false};
   rows.set(k,{data:structuredClone(data),etag:randomUUID()});
   return {modified:true};
  }
 };
}

test('customer and merchant email reset require separate single-use codes',async t=>{
 process.env.KIKI_CLOUD='1';
 process.env.KIKI_MERCHANT_HASH=createHash('sha256').update(randomUUID()).digest('hex');
 process.env.KIKI_BRIDGE_KEY=randomUUID()+randomUUID();
 process.env.SMTP_PASS=randomUUID();
 const messages=[];
 t.mock.method(nodemailer,'createTransport',()=>({sendMail:async mail=>messages.push(mail)}));
 const {handle}=await import('../netlify/functions/store.mjs');
 const shop=memory(),staff=memory();
 const call=(merchant,action,data)=>{
  const origin=merchant?'https://office.example':'https://shop.example';
  const request=new Request(origin+'/api/'+action,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(data)});
  return (merchant?office:handle)(request,{ip:'test'},merchant?staff:shop);
 };
 const email='member@example.com',pass=randomUUID();
 assert.equal((await call(false,'register',{email,password:pass})).status,200);
 assert.equal((await call(false,'email-code',{email})).status,200);
 assert.equal((await call(false,'email-code',{email})).status,429);
 assert.equal((await call(true,'email-code',{email:'admin',recipient:email})).status,200);
 assert.equal(messages.length,2);
 assert.equal(messages[0].to.address,email);
 assert.equal(messages[1].to.address,ownerMailbox);
 for(const merchant of [false,true]){
  const key=messages[Number(merchant)].text.match(/\d{8}/)[0];
  const data={email:merchant?'admin':email,method:'email',key,password:randomUUID()};
  assert.equal((await call(merchant,'recover',data)).status,200);
  assert.equal((await call(merchant,'recover',data)).status,403);
  assert.equal((await call(merchant,'login',{email:data.email,password:data.password})).status,200);
 }
 for(const login of ['member123','13800001111']){
  const password=randomUUID(),recipient=login+'@example.org';
  const signup=await call(false,'register',{email:login,password});
  const cookie=signup.headers.get('set-cookie').split(';')[0];
  const bind=(action,data)=>handle(new Request('https://shop.example/api/'+action,{method:'POST',headers:{origin:'https://shop.example',cookie,'content-type':'application/json'},body:JSON.stringify({email:recipient,old:password,...data})}),{ip:'bind'},shop);
  assert.equal((await bind('bind-code',{old:'wrong'})).status,403);
  assert.equal((await bind('bind-code',{})).status,200);
  assert.equal(messages.at(-1).to.address,recipient);
  const code=messages.at(-1).text.match(/\d{8}/)[0];
  assert.equal((await bind('bind-email',{code})).status,200);
  assert.equal((await bind('bind-email',{code})).status,409);
  assert.equal((await call(false,'email-code',{email:login,recipient:ownerMailbox})).status,200);
  assert.equal(messages.at(-1).to.address,recipient);
  const key=messages.at(-1).text.match(/\d{8}/)[0];
  const data={email:login,method:'email',key,password:randomUUID()};
  assert.equal((await call(false,'recover',data)).status,200);
  assert.equal((await call(false,'login',{email:login,password:data.password})).status,200);
 }

});

test('expired, over-budget and wrong-scope challenges fail closed',async t=>{
 const store=memory();
 let code;
 const settings={store,scope:'customer',id:'demo@example.com',ip:'1',version:randomUUID(),recipient:'demo@example.com',mail:{transport:{sendMail:async m=>{code=m.text.match(/\d{8}/)[0]}}}};
 await issueCode(settings);
 assert.equal(await verifyCode({...settings,scope:'merchant',code}),false);
 for(let i=0;i<5;i++)assert.equal(await verifyCode({...settings,code:code==='00000000'?'11111111':'00000000'}),false);
 assert.equal(await verifyCode({...settings,code}),false);
 settings.id='other@example.com';
 await issueCode(settings);
 const later=Date.now()+601000;
 t.mock.method(Date,'now',()=>later);
 assert.equal(await verifyCode({...settings,code}),false);
 await assert.rejects(issueCode({...settings,mail:null}),{status:503});
});

test('only one worker claims queued notices and successful sends redact content',async()=>{
 const store=memory();
 await store.setJSON('shop-v1',{outbox:[{id:1,subject:'order',body:'test',status:'queued',attempts:0,retry:0}]});
 const sent=[],mail={user:ownerMailbox,transport:{sendMail:async msg=>{sent.push(msg);return {accepted:[ownerMailbox]}}}};
 await Promise.all([flush(store,mail),flush(store,mail)]);
 assert.equal(sent.length,1);
 assert.equal(sent[0].to,ownerMailbox);
 const item=(await store.get('shop-v1')).outbox[0];
 assert.equal(item.status,'sent');assert.equal(item.body,'');
});

test('SMTP rejection provides a safe error and permits retry after repair',async()=>{
 const settings={scope:'customer',id:'uid:test',recipient:'customer@example.org',version:randomUUID(),ip:'auth-test',store:memory()};
 const sendMail=async()=>{throw Object.assign(Error('private diagnostics'),{code:'EAUTH',responseCode:535})};
 await assert.rejects(issueCode({...settings,mail:{transport:{sendMail}}}),e=>e.status===503&&e.message.includes('授权')&&!e.message.includes('private'));
 const messages=[];
 await issueCode({...settings,mail:{transport:{sendMail:async m=>messages.push(m)}}});
 assert.equal(messages.length,1);
 await assert.rejects(issueCode({...settings,mail:{transport:{sendMail}}}),{status:429});
});
