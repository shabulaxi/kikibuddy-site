import {createHmac,timingSafeEqual} from 'node:crypto';
import {db,atomic} from './shop-db.mjs';
import {save} from './catalog.mjs';
import {backoffice,operate} from './operations.mjs';

// Only the separate merchant service signs these requests. No customer cookies.
export function authorized(request,bytes) {
 const key=process.env.KIKI_BRIDGE_KEY;
 const time=request.headers.get('x-kiki-time');
 const sig=request.headers.get('x-kiki-signature');
 if(!key||key.length<43||!/^\d{13}$/.test(time)||Math.abs(Date.now()-Number(time))>60000||!/^[a-f0-9]{64}$/.test(sig))return false;
 const expected=createHmac('sha256',key).update(time+'.').update(bytes).digest();
 return timingSafeEqual(expected,Buffer.from(sig,'hex'));
}
export function execute({action,data}){
 if(action==='list')return backoffice();
 if(!['save','moderate','category','reply','user','order'].includes(action)||!data)throw Error('Invalid operation');
 if(action==='save')atomic(()=>save(data));
 else if(action==='moderate'){
  if(!['approved','rejected'].includes(data.status)||!Number.isInteger(data.id))throw Error('Invalid review');
  db.prepare('UPDATE reviews SET status=? WHERE id=?').run(data.status,data.id);
 }else operate('/api/admin/'+action,1,data,true);
 return {ok:true};
}
