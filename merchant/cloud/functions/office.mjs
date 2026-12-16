import {issueCode,verifyCode,ownerMailbox,smtp} from '../lib/email-code.mjs';
import {promisify} from 'node:util';
import {scrypt} from 'node:crypto';
const derive=promisify(scrypt);
import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {getStore} from '@netlify/blobs';

export const config={path:['/','/admin.js','/api/*']};
const digest=value=>createHash('sha256').update(value).digest('hex');
const headers={'Cache-Control':'private, no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'};
const error=(message,status)=>Response.json({error:message},{status,headers});
const cookie=(token,ttl)=>'__Host-kb_staff='+token+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+ttl;
const ok=(token,ttl)=>Response.json({ok:true},{headers:{...headers,'Set-Cookie':cookie(token,ttl)}});

export async function office(req,context,sessions,send=fetch){
 const url=new URL(req.url),path=url.pathname;
 const key=process.env.KIKI_BRIDGE_KEY,credential=process.env.KIKI_MERCHANT_HASH;
 if(!key||key.length<43||!/^[a-f0-9]{64}$/.test(credential))return error('商家服务尚未配置',503);
 const post=req.method==='POST';
 if(post&&(req.headers.get('origin')!==url.origin||!req.headers.get('content-type')?.startsWith('application/json')))return error('请求来源无效',403);
 if(!post&&req.method!=='GET')return error('请求方式无效',405);
 const token=/(?:^|;\s*)__Host-kb_staff=([0-9a-f]{64})(?:;|$)/.exec(req.headers.get('cookie')||'')?.[1];
 const sessionKey=token&&'sessions/'+digest(token);
 const stored=await sessions.getWithMetadata('owner-credential',{type:'json'});
 const owner=stored?stored.data:{hash:credential,recovery:process.env.KIKI_MERCHANT_RECOVERY};
 const version=digest(owner.hash);
 const session=sessionKey&&await sessions.get(sessionKey,{type:'json'});
 const signedIn=session?.expires>Date.now()&&session.version===version;
 if(post&&path==='/api/email-code'){
  const id=String((await req.json()).email||'').trim().toLowerCase();
  if(id!=='admin')return error('请输入公网商家账号 admin',400);
  try{
   const result=await issueCode({scope:'merchant',id,recipient:ownerMailbox,version:owner.hash,ip:context.ip,store:sessions,mail:smtp()});
   return Response.json(result,{headers});
  }catch(err){if(err.status)return error(err.message,err.status);throw err}
 }
 if(post&&['/api/login','/api/password','/api/recover','/api/recovery-key'].includes(path)){
  const reset=path==='/api/recover',login=path==='/api/login';
  if(!reset&&!login&&!signedIn)return error('请重新登录',401);
  const text=await req.text();
  if(text.length>2048)return error('表单过长',413);
  const bucket='limits/'+digest(context.ip||'unknown');
  const limit=await sessions.get(bucket,{type:'json'});
  const now=Date.now(),active=limit?.until>now;
  if(active&&limit.count>=8)return error('请一分钟后再试',429);
  const data=JSON.parse(text);
  const supplied=login?data.password:data.old;
  const hash=reset?digest(String(data.key||'').trim()):owner.salt?
    (await derive(String(supplied),owner.salt,64)).toString('hex'):digest(String(supplied));
  const expected=reset?owner.recovery:owner.hash;
  const valid=reset&&data.method==='email'?
    await verifyCode({scope:'merchant',id:'admin',version:owner.hash,store:sessions,code:String(data.key||'').trim()}):
    expected&&hash.length===expected.length&&timingSafeEqual(Buffer.from(hash),Buffer.from(expected));
  if(!valid||((reset||login)&&String(data.email).trim().toLowerCase()!=='admin')){
   await sessions.setJSON(bucket,{count:active?limit.count+1:1,until:active?limit.until:now+60000});
   return error(reset?'商家账号、验证码或恢复码错误':login?'商家账号或密码错误':'原密码不正确',login?401:403);
  }
  if(!login){
   const backup=randomBytes(20).toString('hex');
   const updated={...owner,recovery:digest(backup)};
   if(path!=='/api/recovery-key'){
    if(typeof data.password!=='string'||data.password.length<12||data.password.length>128||data.password===data.old)return error('请设置 12 至 128 位的新密码',400);
    updated.salt=randomBytes(16).toString('hex');
    updated.hash=(await derive(data.password,updated.salt,64)).toString('hex');
   }
   const write=await sessions.setJSON('owner-credential',updated,stored?{onlyIfMatch:stored.etag}:{onlyIfNew:true});
   if(!write.modified)return error('账号信息已更新，请重新登录',409);
   if(!reset&&path==='/api/password')await sessions.setJSON(sessionKey,{...session,version:digest(updated.hash)});
   return Response.json({reset,key:backup},{headers});
  }
  const value=randomBytes(32).toString('hex');
  await sessions.setJSON('sessions/'+digest(value),{expires:now+28800000,version});
  if(sessionKey)await sessions.delete(sessionKey);
  return ok(value,28800);
 }
 if(!signedIn){
  if(path==='/')return new Response(null,{status:302,headers:{...headers,Location:'/login.html'}});
  return error('请使用商家账号登录',401);
 }
 if(post&&path==='/api/logout'){
  await sessions.delete(sessionKey);
  return ok('',0);
 }
 if(!post&&(path==='/'||path==='/admin.js')){
  const script=path==='/admin.js';
  return new Response(await readFile(script?'admin.js':'admin.html'),{headers:{...headers,'Content-Type':script?'text/javascript; charset=utf-8':'text/html; charset=utf-8'}});
 }
 const action=path.split('/').at(-1);
 if(path!=='/api/admin/'+action||!(post?['save','moderate','category','reply','user','order'].includes(action):action==='list'))return error('Not found',404);
 const body=JSON.stringify({action,data:post?await req.json():null});
 if(Buffer.byteLength(body)>4200000)return error('图片合计过大，请压缩后重试',413);
 const time=String(Date.now());
 const signature=createHmac('sha256',key).update(time+'.').update(body).digest('hex');
 const response=await send('https://kikibuddy.netlify.app/api/merchant-bridge',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','x-kiki-time':time,'x-kiki-signature':signature},body});
 if(!response.headers.get('content-type')?.includes('application/json'))return error('商城连接异常，请稍后重试',502);
 return new Response(response.body,{status:response.status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
}
export default async function handler(req,context){
 try{return await office(req,context,getStore({name:'merchant-sessions',consistency:'strong'}))}
 catch{return error('商家服务暂时不可用，请稍后重试',503)}
}
