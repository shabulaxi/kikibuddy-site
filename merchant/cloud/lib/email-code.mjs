import {createHash,createHmac,randomInt,timingSafeEqual} from 'node:crypto';
import nodemailer from 'nodemailer';

const hash=s=>createHash('sha256').update(s).digest('hex');
const local=new Map();
function fail(status,message){throw Object.assign(Error(message),{status})}
export const mailbox=s=>typeof s==='string' && s.length<=254 && /^[a-z0-9_+.-]+@[a-z0-9.-]+\.[a-z]{2,63}$/i.test(s);
export const ownerMailbox='2559972398@qq.com';
export function smtp(config=process.env){
 if(!config.SMTP_PASS)return null;
 const user=config.SMTP_USER||ownerMailbox;
 const port=Number(config.SMTP_PORT||465);
 const transport=nodemailer.createTransport({host:config.SMTP_HOST||'smtp.qq.com',port,secure:port===465||config.SMTP_SECURE==='true',
  requireTLS:true,auth:{user,pass:config.SMTP_PASS},connectionTimeout:8000,greetingTimeout:8000,socketTimeout:12000,
  disableFileAccess:true,disableUrlAccess:true});
 return {user,transport};
}

// Conditional writes keep the attempt budget shared by concurrent function instances.
async function update(store,key,fn){
 for(let attempt=0;attempt<4;attempt++){
  const last=store?await store.getWithMetadata(key,{type:'json'}):local.get(key);
  const next=fn(last?.data);
  if(!next)return false;
  if(!store){
   for(const [k,v] of local)if(v.data.until<Date.now())local.delete(k);
   local.set(key,{data:next});return true;
  }
  const result=await store.setJSON(key,next,last?{onlyIfMatch:last.etag}:{onlyIfNew:true});
  if(result.modified)return true;
 }
 return false;
}
const index=(scope,id)=>'reset/'+hash(scope+'|'+id);
const proof=(scope,id,version,until,code)=>createHmac('sha256',version).update([scope,id,until,code].join('|')).digest('hex');

export async function issueCode({scope,id,recipient,version,ip,store,mail}){
 if(!mail)fail(503,'邮箱服务尚未配置，请联系管理员。');
 const now=Date.now();
 const allowed=await update(store,'reset-rate/'+hash(scope+'|'+ip),row=>{
  if(!row||row.until<=now)return {n:1,until:now+600000};
  if(row.n>=10)return null;
  return {...row,n:row.n+1};
 });
 if(!allowed)fail(429,'请求频繁，请稍后再试。');
 const code=String(randomInt(100000000)).padStart(8,'0');
 const until=now+600000;
 const digest=proof(scope,id,version||'missing',until,code);
 const reserved=await update(store,index(scope,id),row=>{
  if(row?.sent>now-60000)return null;
  return {until,sent:now,digest,tries:0};
 });
 if(!reserved)fail(429,'请等待 60 秒再获取验证码。');
 if(version&&mailbox(recipient)){
  const title=scope==='bind'?'绑定邮箱':scope==='customer'?'顾客商城':'商家后台';
  try{
   await mail.transport.sendMail({from:mail.user,to:{address:recipient,name:''},subject:'KikiBuddy · '+title+'验证码',
    text:'你的'+title+'验证码为 '+code+'，10 分钟内有效。请勿向任何人提供此码。如果并非本人操作，请忽略此邮件。'});
  }catch(error){
   // A failed delivery must not leave a usable challenge or an artificial cooldown.
   await update(store,index(scope,id),row=>row?.digest===digest?{sent:0,until:0,tries:5}:null);
   if(error.code==='EAUTH'||error.responseCode===535)
    fail(503,'发件邮箱授权验证失败，请联系网站管理员检查 SMTP 服务和授权码。');
   if(['ETIMEDOUT','ECONNECTION','ESOCKET','EDNS'].includes(error.code))
    fail(503,'网站暂时无法连接邮件服务器，请稍后再试。');
   fail(503,'邮件未能发送，请确认邮箱可以收信或联系管理员。');
  }
 }
 return {message:scope==='bind'?'验证码已发送，10 分钟内有效。':'如果账号已绑定邮箱，验证码将发往该邮箱，10 分钟内有效。'};
}

export async function verifyCode({scope,id,version,store,code}){
 if(!version||!/^\d{8}$/.test(code))return false;
 let valid=false;
 const committed=await update(store,index(scope,id),row=>{
  if(!row||row.until<=Date.now()||row.tries>=5)return null;
  const digest=proof(scope,id,version,row.until,code);
  valid=timingSafeEqual(Buffer.from(digest),Buffer.from(row.digest));
  return {...row,tries:valid?5:row.tries+1};
 });
 // The reset also conditionally replaces the credential. A fresh password hash invalidates this proof.
 return committed&&valid;
}
