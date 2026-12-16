import {issueCode,verifyCode,mailbox} from '../merchant/cloud/lib/email-code.mjs';
import {member,place,operate} from './operations.mjs';
import { randomBytes, createHash, timingSafeEqual, scrypt as derive } from 'node:crypto';
import { promisify } from 'node:util';
import { db, atomic, queueMail, deliverMail, hosted, mailConfig } from './shop-db.mjs';
import { money } from '../src/data/demo-prices.js';

import { inventory, goods } from './catalog.mjs';
const scrypt = promisify(derive);
const digest = s => createHash('sha256').update(s).digest('hex');
const validEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 254;
const fail = (status,message) => { throw Object.assign(new Error(message),{status}); };
const limits = new Map();
function rate(key,max) {
  const now = Date.now();
  const counter = limits.get(key);
  if (!counter || counter.until < now) limits.set(key,{n:1,until:now+600000});
  else if (++counter.n > max) fail(429,'操作太频繁，请稍后再试 / Try again later');
}
setInterval(()=>{for(const [key,v] of limits) if(v.until<Date.now()) limits.delete(key);},600000).unref();
async function payload(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) fail(415,'Expected JSON');
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if(size>12000) fail(413,'表单过长 / Form too long');
    chunks.push(chunk);
  }
  try { const data=JSON.parse(Buffer.concat(chunks)); if(data && typeof data==='object' && !Array.isArray(data)) return data; } catch {}
  fail(400,'表单无效 / Invalid form');
}
function field(data,key,max) {
  const v=typeof data[key]==='string' ? data[key].trim() : '';
  if (!v || v.length>max) fail(400,'请检查输入 / Check your entry');
  return v;
}
function lines(uid) {
  const catalog=inventory();
  return db.prepare('SELECT sku,qty FROM cart WHERE uid=? ORDER BY rowid').all(uid).map(({sku,qty})=>({sku,qty,unit:catalog.get(sku).cents,title:catalog.get(sku).name_zh,image:catalog.get(sku).image}));
}
function current(uid) {
  const account=uid && db.prepare('SELECT email,nickname FROM accounts WHERE id=?').get(uid);
  if(!account) return {email:null,cart:[],orders:[]};
  const orders=db.prepare('SELECT * FROM orders WHERE uid=? ORDER BY rowid DESC').all(uid);
  return {...member(uid),nickname:account.nickname,email:account.email, cart:lines(uid),orders:orders.map(o=>({...o,lines:JSON.parse(o.lines)}))};
}
export async function shopApi(req,res,path) {
  const send = (status,data) => {
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(JSON.stringify(data));
  };
  try {
    const ip=req.socket.remoteAddress;
    const catalog=inventory();
    if(path.startsWith('/api/admin/'))return send(404,{error:'Not found'});
    const token = /(?:^|; *)kiki_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];
    const sid = digest(token||'');
    let uid = token && db.prepare('SELECT uid FROM sessions WHERE token=? AND expires>?').get(sid,Date.now())?.uid;
    if(req.method==='GET' && path==='/api/state') return send(200,current(uid));
    if(req.method!=='POST') fail(405,'Method not allowed');
    if(req.headers.origin && new URL(req.headers.origin).host!==req.headers.host) fail(403,'Origin mismatch');
    rate(ip+':all',240);
    const data=await payload(req);
    let backup;
    const cookie=(value,age)=>res.setHeader('Set-Cookie','kiki_session='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(hosted||process.env.KIKI_HTTPS==='1'?'; Secure':''));
    if(path==='/api/email-code'){
      const email=field(data,'email',254).toLowerCase();
      if(!mailbox(email))fail(400,'请输入注册时使用的邮箱。用户名或手机号注册请使用恢复码。');
      const account=db.prepare('SELECT hash FROM accounts WHERE email=? AND disabled=0').get(email);
      return send(200,await issueCode({scope:'customer',id:email,recipient:email,version:account?.hash,ip,store:req.codeStore,mail:mailConfig()}));
    }
    if(path==='/api/recover'||path==='/api/recovery-key'){
      rate(ip+':auth',40);
      if(path==='/api/recovery-key'){
        const user=db.prepare('SELECT * FROM accounts WHERE id=?').get(uid);
        const old=await scrypt(String(data.old),user.salt,64);
        if(!timingSafeEqual(old,Buffer.from(user.hash,'hex')))fail(403,'原密码不正确');
        const key=randomBytes(20).toString('hex');
        if(!db.prepare('UPDATE accounts SET recovery=? WHERE id=? AND hash=?').run(digest(key),uid,user.hash).changes)fail(409,'请重新登录');
        return send(200,{key});
      }
      const email=field(data,'email',254).toLowerCase(),raw=field(data,'key',80);
      const target=db.prepare('SELECT id,hash,recovery FROM accounts WHERE email=? AND disabled=0').get(email);
      const verified=data.method==='email'
        ?await verifyCode({scope:'customer',id:email,version:target?.hash,code:raw,store:req.codeStore})
        :target?.recovery===digest(raw);
      if(!verified)fail(403,'账号或验证码、恢复码无效，请核对后重试');
      if(typeof data.password!=='string'||data.password.length<8||data.password.length>128)fail(400,'密码长度应为 8 至 128 位');
      const salt=randomBytes(16).toString('hex'),hash=await scrypt(data.password,salt,64);
      atomic(()=>{
        const account=db.prepare('SELECT id FROM accounts WHERE id=? AND hash=? AND recovery IS ? AND disabled=0').get(target.id,target.hash,target.recovery);
        if(!account)fail(403,'账号或恢复码错误');
        backup=randomBytes(20).toString('hex');
        db.prepare('UPDATE accounts SET recovery=?,salt=?,hash=? WHERE id=?').run(digest(backup),salt,hash.toString('hex'),account.id);
        db.prepare('DELETE FROM sessions WHERE uid=?').run(account.id);
      });
      return send(200,{reset:true,key:backup});
    } else if(['/api/register','/api/login'].includes(path)) {
      rate(ip+':auth',40);
      const email=field(data,'email',254).toLowerCase();
      const password=data.password;
      const validId=validEmail(email)||/^\+?\d{7,15}$/.test(email)||/^[\p{L}][\p{L}\d_.-]{2,31}$/u.test(email);
      if(!validId || typeof password!=='string' || password.length<8 || password.length>128) fail(400,'请输入有效账号和 8–128 位密码 / Check email and password');
      const existing=db.prepare('SELECT * FROM accounts WHERE email=?').get(email);
      const salt=existing?.salt || randomBytes(16).toString('hex');
      const hash=await scrypt(password,salt,64);
      atomic(()=>{
        if(path==='/api/register') {
          backup=randomBytes(20).toString('hex');
          const r=db.prepare('INSERT OR IGNORE INTO accounts(email,hash,salt,recovery) VALUES(?,?,?,?)').run(email,hash.toString('hex'),salt,digest(backup));
          if(!r.changes) fail(409,'账号已注册，请登录 / Please sign in');
          uid=Number(r.lastInsertRowid);
        } else {
          if(!existing || !db.prepare('SELECT id FROM accounts WHERE id=? AND hash=?').get(existing.id,existing.hash) || !timingSafeEqual(hash,Buffer.from(existing.hash,'hex'))) fail(401,'账号或密码错误 / Invalid credentials');
          if(db.prepare('SELECT disabled FROM accounts WHERE id=?').get(existing.id).disabled)fail(403,'账号已停用');

          uid=existing.id;
        }
        const value=randomBytes(32).toString('hex');
        db.prepare('DELETE FROM sessions WHERE token=? OR expires<=?').run(sid,Date.now());
        db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(value),uid,Date.now()+(data.remember?604800000:43200000));
        cookie(value,data.remember?604800:43200);
      });
    } else if(path==='/api/logout') {
      db.prepare('DELETE FROM sessions WHERE token=?').run(sid); cookie('',0); uid=null;
    } else if(path==='/api/newsletter' || path==='/api/inquiry') {
      rate(ip+':forms',24);
      if(data['bot-field']) fail(400,'Invalid form');
      atomic(()=>{
        if(path==='/api/newsletter') {
          const email=field(data,'email',254).toLowerCase();
          if(!validEmail(email)) fail(400,'Invalid email');
          if(db.prepare('INSERT OR IGNORE INTO subscriptions(email) VALUES(?)').run(email).changes) queueMail('KikiBuddy · 新订阅',email);
        } else {
          const name=field(data,'name',80),contact=field(data,'contact',254),sku=field(data,'product',80),msg=field(data,'message',2000);
          if(!catalog.has(sku)||!(validEmail(contact)||/^[+()\d .-]{7,24}$/.test(contact)&&/^\d{7,15}$/.test(contact.replace(/\D/g,'')))) fail(400,'Invalid inquiry');
          db.prepare('INSERT INTO inquiries(name,contact,sku,message,uid) VALUES(?,?,?,?,?)').run(name,contact,sku,msg,uid);
          queueMail('KikiBuddy · 商品咨询',[name,contact,catalog.get(sku).name_zh,msg].join('\n'));
        }
      });
    } else {
      if(!uid) fail(401,'请先登录 / Sign in first');
      if(path==='/api/cart') {
        const {sku,delta}=data;
        const old=db.prepare('SELECT qty FROM cart WHERE uid=? AND sku=?').get(uid,field(data,'sku',100))?.qty||0;
        const qty=delta===1||delta===-1 ? old+delta : data.qty;
        if(!catalog.has(sku)||!Number.isInteger(qty)||qty<0||qty>99) fail(400,'商品或数量无效 / Invalid item or quantity');
        if(qty && (catalog.get(sku).active===0||qty>catalog.get(sku).stock))fail(409,'库存不足或已下架');
        if(qty===0) db.prepare('DELETE FROM cart WHERE uid=? AND sku=?').run(uid,sku);
        else db.prepare('INSERT INTO cart VALUES(?,?,?) ON CONFLICT(uid,sku) DO UPDATE SET qty=excluded.qty').run(uid,sku,qty);
      } else if(path==='/api/checkout') {
        atomic(()=>{
          const items=lines(uid); if(!items.length) fail(409,'购物车为空 / Cart empty');
          if(JSON.stringify(data.lines)!==JSON.stringify(items))fail(409,'购物袋或价格已变化，请刷新确认');

          const total=items.reduce((s,i)=>s+i.qty*i.unit,0);
          const id='KB-'+randomBytes(6).toString('hex').toUpperCase();
          place(uid,items,id,total,data.addressId);
          db.prepare('DELETE FROM cart WHERE uid=?').run(uid);
          queueMail('KikiBuddy · 新订单 '+id,'待模拟付款 '+money(total));
        });
      } else if(path==='/api/review') {
        rate(ip+':reviews',20);
        const {sku,rating}=data, msg=field(data,'message',1200);
        if(!goods().some(p=>p.slug===sku)||!Number.isInteger(rating)||rating<1||rating>5) fail(400,'请选择商品和评分 / Select a product and rating');
        atomic(()=>{
          db.prepare('INSERT INTO reviews(uid,sku,rating,message) VALUES(?,?,?,?)').run(uid,sku,rating,msg);
          queueMail('KikiBuddy · 评价待审',catalog.get(sku).name_zh+' · '+rating+'/5\n'+msg);
        });
      } else if(path==='/api/password'){
        rate(ip+':auth',40);
        if(data.old===data.password)fail(400,'新密码不能与原密码相同');
        const account=db.prepare('SELECT * FROM accounts WHERE id=?').get(uid);
        const old=await scrypt(String(data.old),account.salt,64);
        if(!timingSafeEqual(old,Buffer.from(account.hash,'hex')))fail(403,'原密码不正确');
        if(typeof data.password!=='string'||data.password.length<8||data.password.length>128)fail(400,'密码长度应为 8 至 128 位');
        const salt=randomBytes(16).toString('hex');
        const hash=await scrypt(data.password,salt,64);
        atomic(()=>{
          backup=randomBytes(20).toString('hex');
          if(!db.prepare('UPDATE accounts SET recovery=?,salt=?,hash=? WHERE id=? AND hash=?').run(digest(backup),salt,hash.toString('hex'),uid,account.hash).changes)fail(409,'请重新登录');
          db.prepare('DELETE FROM sessions WHERE uid=? AND token<>?').run(uid,sid);
        });
      } else operate(path,uid,data);
    }
    send(200,{...current(uid),key:backup}); if(!hosted) void deliverMail().catch(console.error);
  } catch(err) {
    if(!err.status) console.error('Shop API error',err.code || err.name);
    send(err.status||500,{error:err.status?err.message:'服务暂时不可用 / Service unavailable'});
  }
}
