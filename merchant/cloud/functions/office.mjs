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
 if(post&&path==='/api/login'){
  const text=await req.text();
  if(text.length>2048)return error('表单过长',413);
  const bucket='limits/'+digest(context.ip||'unknown');
  const limit=await sessions.get(bucket,{type:'json'});
  const now=Date.now(),active=limit?.until>now;
  if(active&&limit.count>=8)return error('请一分钟后再试',429);
  const data=JSON.parse(text);
  const hash=digest(String(data.password));
  if(!timingSafeEqual(Buffer.from(hash,'hex'),Buffer.from(credential,'hex'))||String(data.email).trim().toLowerCase()!=='admin'){
   await sessions.setJSON(bucket,{count:active?limit.count+1:1,until:active?limit.until:now+60000});
   return error('商家账号或密码错误',401);
  }
  const value=randomBytes(32).toString('hex');
  await sessions.setJSON('sessions/'+digest(value),{expires:now+28800000,version:digest(credential)});
  if(sessionKey)await sessions.delete(sessionKey);
  return ok(value,28800);
 }
 const session=sessionKey&&await sessions.get(sessionKey,{type:'json'});
 if(!session||session.expires<=Date.now()||session.version!==digest(credential)){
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
