import {issueCode,verifyCode,ownerMailbox} from '../merchant/cloud/lib/email-code.mjs';
import {createServer} from 'node:http';
import {createHash,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {readFile} from 'node:fs/promises';
import {db,atomic,mailConfig} from './shop-db.mjs';
import {save} from './catalog.mjs';
import {operate,backoffice} from './operations.mjs';
import './staff.mjs';

const derive=promisify(scrypt);
const digest=text=>createHash('sha256').update(text).digest('hex');
const port=Number(process.env.MERCHANT_PORT||5187);
const host='127.0.0.1';
const files=new Map([
 ['/recovery.js','src/recovery.js'],['/security.js','src/security.js'],
 ['/login.html','merchant/login.html'],['/login.js','merchant/login.js'],
 ['/styles.css','src/styles.css'],['/market.css','merchant/market.css'],
 ['/','merchant/admin.html'],['/admin.js','merchant/admin.js']
]);
const types={js:'text/javascript',html:'text/html',css:'text/css',webp:'image/webp',woff2:'font/woff2'};
const attempts=[];
async function body(req,path){
 if(!req.headers['content-type']?.startsWith('application/json'))throw Error();
 let size=0;
 const chunks=[];
 for await(const chunk of req){
  size+=chunk.length;
  if(size>(path==='/api/admin/save'?11500000:16000))throw Error();
  chunks.push(chunk);
 }
 return JSON.parse(Buffer.concat(chunks));
}
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('X-Frame-Options','DENY');
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))};
 const path=req.url.split('?')[0];
 const authority=host+':'+server.address().port;
 if(req.headers.host!==authority || (req.headers.origin&&req.headers.origin!=='http://'+authority))return send(403,{error:'访问来源无效'});
 try{
  const sid=digest(/(?:^|; *)kb_staff=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1]||'');
  const staff=db.prepare('SELECT staff_id FROM staff_sessions WHERE digest=? AND expires>?').get(sid,Date.now());
  const cookie=(v,age)=>res.setHeader('Set-Cookie','kb_staff='+v+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age);
  if(path==='/favicon.ico'){res.writeHead(204);return res.end()}
  if(path==='/api/email-code'&&req.method==='POST'){
   const data=await body(req,path);
   const id=String(data.email||'').trim().toLowerCase();
   const target=db.prepare('SELECT hash FROM staff WHERE login=?').get(id);
   return send(200,await issueCode({scope:'local-staff',id,recipient:id==='admin'?ownerMailbox:id,version:target?.hash,ip:req.socket.remoteAddress,mail:mailConfig()}));
  }
  if(['/api/login','/api/password','/api/recover','/api/recovery-key'].includes(path)&&req.method==='POST'){
   const reset=path==='/api/recover',login=path==='/api/login';
   if(!reset&&!login&&!staff)return send(401,{error:'请重新登录'});
   while(attempts.length&&attempts[0]<Date.now()-60000)attempts.shift();
   if(attempts.length>=12)return send(429,{error:'请稍后再试'});
   attempts.push(Date.now());
   const data=await body(req,path);
   const account=reset||login?db.prepare('SELECT * FROM staff WHERE login=?').get(String(data.email).trim().toLowerCase()):db.prepare('SELECT * FROM staff WHERE id=?').get(staff.staff_id);
   const hash=await derive(String(login?data.password:data.old),account?.salt||'unknown',64);
   const validReset=reset&&(data.method==='email'?await verifyCode({scope:'local-staff',id:account?.login,version:account?.hash,code:String(data.key||'').trim()}):account?.recovery===digest(String(data.key||'').trim()));
   if(!account||(reset?!validReset:!timingSafeEqual(hash,Buffer.from(account.hash,'hex'))))
    return send(login?401:403,{error:reset?'商家账号、验证码或恢复码错误':login?'商家账号或密码错误':'原密码不正确'});
   if(!login){
    const backup=randomBytes(20).toString('hex');
    const change=path!=='/api/recovery-key';
    if(change&&(typeof data.password!=='string'||data.password.length<12||data.password.length>128||data.old===data.password))return send(400,{error:'请设置 12 至 128 位的新密码'});
    const salt=change?randomBytes(16).toString('hex'):account.salt;
    const next=change?(await derive(data.password,salt,64)).toString('hex'):account.hash;
    atomic(()=>{
     const r=db.prepare('UPDATE staff SET salt=?,hash=?,recovery=? WHERE id=? AND hash=? AND recovery IS ?').run(salt,next,digest(backup),account.id,account.hash,account.recovery);
     if(!r.changes)throw Error();
     if(change)db.prepare('DELETE FROM staff_sessions WHERE staff_id=? AND digest<>?').run(account.id,reset?'':sid);
    });
    return send(200,{reset,key:backup});
   }
   const token=randomBytes(32).toString('hex');
   atomic(()=>{
    db.prepare('DELETE FROM staff_sessions WHERE expires<=? OR digest=?').run(Date.now(),sid);
    const result=db.prepare('INSERT INTO staff_sessions SELECT ?,id,? FROM staff WHERE id=? AND hash=?').run(digest(token),Date.now()+28800000,account.id,account.hash);
    if(!result.changes)throw Error();
   });
   cookie(token,28800);
   return send(200,{ok:true});
  }
  const publicAsset=['/recovery.js','/login.html','/login.js','/market.css','/styles.css','/assets/8c05addb232f7fd9.webp'].includes(path)||/^\/fonts\/[\w.-]+\.woff2$/.test(path);
  if(!staff&&!publicAsset){
   if(path==='/'){res.writeHead(302,{Location:'/login.html'});return res.end()}
   return send(401,{error:'请使用商家账号登录'});
  }
  if(path==='/api/logout'&&req.method==='POST'){
   db.prepare('DELETE FROM staff_sessions WHERE digest=?').run(sid);
   cookie('',0);return send(200,{ok:true});
  }
  if(path==='/api/admin/list'&&req.method==='GET')return send(200,backoffice());
  if(req.method==='POST'&&/^\/api\/admin\/(save|moderate|category|reply|user|order)$/.test(path)){
   const data=await body(req,path);
   if(!db.prepare('SELECT 1 FROM staff_sessions WHERE digest=? AND expires>?').get(sid,Date.now()))return send(401,{error:'请重新登录'});
   if(path==='/api/admin/save')atomic(()=>save(data));
   else if(path==='/api/admin/moderate'){
    if(!['approved','rejected'].includes(data.status)||!Number.isInteger(data.id))throw Error();
    db.prepare('UPDATE reviews SET status=? WHERE id=?').run(data.status,data.id);
   }else operate(path,staff.staff_id,data,true);
   return send(200,{ok:true});
  }
  if(req.method!=='GET')return send(404,{error:'Not found'});
  if(/^\/photo\/[a-f0-9]{32}$/.test(path)){
   const row=db.prepare('SELECT * FROM inventory.photos WHERE id=?').get(path.slice(7));
   if(!row)return send(404,{});
   res.writeHead(200,{'Content-Type':row.mime});return res.end(row.bytes);
  }
  const file=files.get(path)||(/^\/(?:assets\/[\w-]+\.webp|fonts\/[\w.-]+\.woff2)$/.test(path)?'public'+path:null);
  if(!file)return send(404,{error:'Not found'});
  const bytes=await readFile(new URL('../'+file,import.meta.url));
  res.writeHead(200,{'Content-Type':types[file.split('.').pop()]+'; charset=utf-8'});res.end(bytes);
 }catch(err){
  send(err.status||400,{error:err.status?err.message:'请求失败，请检查数据'});
 }
});
server.listen(port,host,()=>console.log('KikiBuddy 商家工作台 http://'+host+':'+server.address().port+'/'));
