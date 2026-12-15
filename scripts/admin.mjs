import './staff.mjs';
import {db,atomic} from './shop-db.mjs';
import {randomBytes,scryptSync,createHash} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
const prompt=createInterface({input:process.stdin,output:process.stdout});
try{
 const login=(await prompt.question('商家账号（独立于顾客账号）> ')).trim().toLowerCase();
 if(!login||login.length>128)throw Error('账号无效');
 const staff=db.prepare('SELECT id FROM staff WHERE login=?').get(login);
 if(staff&&(await prompt.question('已有同名商家，输入 RESET 重设其商家密码 > '))!=='RESET')process.exit(0);
 const password=randomBytes(18).toString('base64url');
 const recovery=randomBytes(20).toString('hex');
 const backup=createHash('sha256').update(recovery).digest('hex');
 const salt=randomBytes(16).toString('hex');
 const hash=scryptSync(password,salt,64).toString('hex');
 atomic(()=>{
  if(staff){
   db.prepare('DELETE FROM staff_sessions WHERE staff_id=?').run(staff.id);
   db.prepare('UPDATE staff SET recovery=?,salt=?,hash=? WHERE id=?').run(backup,salt,hash,staff.id);
  }else db.prepare('INSERT INTO staff(login,salt,hash,recovery) VALUES(?,?,?,?)').run(login,salt,hash,backup);
 });
 console.log('商家密码仅显示一次，请妥善保存。',password);
 console.log('商家恢复码仅显示一次，请单独保存。',recovery);
 console.log('商家网站 http://127.0.0.1:5187/');
}finally{prompt.close()}
