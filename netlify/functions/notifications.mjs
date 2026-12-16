import {getStore} from '@netlify/blobs';
import {smtp,ownerMailbox} from '../../merchant/cloud/lib/email-code.mjs';


export const config={schedule:'*/5 * * * *'};

async function edit(store,mutate){
 for(let i=0;i<5;i++){
  const prior=await store.getWithMetadata('shop-v1',{type:'json'});
  if(!prior)return;
  const result=mutate(prior.data.outbox);
  if(!result)return;
  const saved=await store.setJSON('shop-v1',prior.data,{onlyIfMatch:prior.etag});
  if(saved.modified)return result;
 }
}
export async function flush(store,mail){
 const now=Date.now(),lease=now+180000;
 const rows=await edit(store,list=>{
  const batch=list.filter(row=>row.status!=='sent'&&row.retry<=now&&row.attempts<8).slice(0,5);
  if(!batch.length)return;
  for(const row of batch){row.retry=lease;row.attempts++}
  return batch;
 });
 if(!rows)return;
 for(const item of rows){
  let sent=false;
  try{
   const result=await mail.transport.sendMail({from:mail.user,to:ownerMailbox,subject:item.subject,text:item.body,
    messageId:'<kiki-cloud-'+item.id+'@'+mail.user.split('@')[1]+'>'});
   sent=!!result.accepted?.length;
  }catch{ /* Never log mail content or credentials. */ }
  await edit(store,list=>{
   const row=list.find(r=>r.id===item.id&&r.retry===lease&&r.status!=='sent');
   if(!row)return;
   row.status=sent?'sent':row.attempts>=8?'failed':'retry';
   if(sent)row.body='';
   else row.retry=Date.now()+Math.min(3600000,60000*2**row.attempts);
   return true;
  });
 }
}

export default async function handler(){
 const mail=smtp();
 if(mail)await flush(getStore({name:'kiki-store',consistency:'strong'}),mail);
}
