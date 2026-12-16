import {db,atomic,queueMail} from './shop-db.mjs';
import {inventory,debit,goods} from './catalog.mjs';
import {randomBytes} from 'node:crypto';

atomic(()=>{
 for(const [table,columns] of Object.entries({
   orders:{status:"TEXT DEFAULT 'paid'",address:"TEXT DEFAULT ''",tracking:"TEXT DEFAULT ''"},
   inquiries:{uid:'INTEGER',reply:"TEXT DEFAULT ''"},
   reviews:{reply:"TEXT DEFAULT ''"},
   accounts:{bound_email:'TEXT',recovery:'TEXT',disabled:'INTEGER DEFAULT 0',nickname:"TEXT DEFAULT ''"}
 })){
   const present=db.prepare('PRAGMA table_info('+table+')').all();
   for(const [key,type] of Object.entries(columns))if(!present.some(c=>c.name===key))
     db.exec('ALTER TABLE '+table+' ADD COLUMN '+key+' '+type);
 }
 db.exec(`CREATE TABLE IF NOT EXISTS addresses(id INTEGER PRIMARY KEY,uid INTEGER REFERENCES accounts,name TEXT,phone TEXT,detail TEXT);
 CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY,uid INTEGER,action TEXT,target TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY,name TEXT UNIQUE);`);
});
export function backoffice(){
 return {
  goods:goods(true),categories:db.prepare('SELECT * FROM categories').all(),
  orders:db.prepare('SELECT o.*,a.email FROM orders o JOIN accounts a ON a.id=o.uid ORDER BY o.rowid DESC').all(),
  inquiries:db.prepare('SELECT * FROM inquiries ORDER BY id DESC').all(),
  reviews:db.prepare('SELECT * FROM reviews ORDER BY id DESC').all(),
  users:db.prepare('SELECT id,email,nickname,disabled FROM accounts ORDER BY id DESC').all(),
  mail:db.prepare('SELECT subject,status,attempts FROM outbox ORDER BY id DESC LIMIT 100').all(),
  logs:db.prepare('SELECT * FROM activity ORDER BY id DESC LIMIT 100').all()
 };
}
export function member(uid){
 return {
  addresses:db.prepare('SELECT * FROM addresses WHERE uid=? ORDER BY id DESC').all(uid),
  inquiries:db.prepare('SELECT * FROM inquiries WHERE uid=? ORDER BY id DESC').all(uid),
  reviews:db.prepare('SELECT * FROM reviews WHERE uid=? ORDER BY id DESC').all(uid)
 };
}
function requireValue(ok,msg='操作无效，请刷新重试'){
 if(!ok)throw Object.assign(Error(msg),{status:409});
}
function value(v,max){
 requireValue(typeof v==='string'&&v.trim()&&v.length<=max,'请检查填写的内容');
 return v.trim();
}
export function place(uid,items,id,total,addressId){
 const address=db.prepare('SELECT * FROM addresses WHERE id=? AND uid=?').get(addressId,uid);
 requireValue(address,'请先选择收货地址');
 const snapshot=[address.name,address.phone,address.detail].join(' · ');
 db.prepare("INSERT INTO orders(id,uid,lines,total,address,status) VALUES(?,?,?,?,?,'pending')").run(id,uid,JSON.stringify(items),total,snapshot);
}
function changeOrder(uid,admin,data){
 const order=db.prepare('SELECT * FROM orders WHERE id=?').get(data.id);
 requireValue(order&&(admin||order.uid===uid));
 const rules=admin?{ship:['paid','shipped'],refund:['paid','refunded'],cancel:['pending','cancelled']}:
 {pay:['pending','paid'],cancel:['pending','cancelled'],receive:['shipped','complete'],refund:['paid','refunded']};
 const rule=rules[data.action];
 requireValue(Array.isArray(rule)&&rule[0]===order.status,'订单状态已变化，请刷新');
 const rows=JSON.parse(order.lines),catalog=inventory();
 if(data.action==='pay'){
   requireValue(rows.every(i=>catalog.get(i.sku)?.cents===i.unit),'商品价格已变化，请取消订单后重新购买');
   debit(rows,catalog);
 }
 if(data.action==='refund'){
   const restore=db.prepare('UPDATE inventory.goods SET stock=stock+? WHERE sku=?');
   for(const row of rows) for(const sku of catalog.get(row.sku).items||[row.sku])restore.run(row.qty,sku);
 }
 const tracking=data.action==='ship'?'SIM-'+randomBytes(5).toString('hex').toUpperCase():order.tracking;
 db.prepare('UPDATE orders SET status=?,tracking=? WHERE id=?').run(rule[1],tracking,order.id);
 queueMail('KikiBuddy · 模拟订单 '+order.id,'状态 '+rule[1]+' · ¥'+(order.total/100).toFixed(2));
}
export function operate(path,uid,data,merchant=false){
 requireValue(merchant===path.startsWith('/api/admin/'));
 atomic(()=>{
  const id=data.id;
  switch(path){
   case '/api/address': {
    const fields=[value(data.name,60),value(data.phone,24),value(data.detail,240)];
    requireValue(/^[+()0-9 .-]{7,24}$/.test(fields[1])&&fields[1].replace(/\D/g,'').length>=7,'请检查联系电话');
    if(id)requireValue(db.prepare('UPDATE addresses SET name=?,phone=?,detail=? WHERE id=? AND uid=?').run(...fields,id,uid).changes);
    else db.prepare('INSERT INTO addresses(uid,name,phone,detail) VALUES(?,?,?,?)').run(uid,...fields);
    break;
   }
   case '/api/delete-address':requireValue(db.prepare('DELETE FROM addresses WHERE id=? AND uid=?').run(id,uid).changes);break;
   case '/api/profile':db.prepare('UPDATE accounts SET nickname=? WHERE id=?').run(value(data.nickname,32),uid);break;
   case '/api/order':case '/api/admin/order':changeOrder(uid,path.includes('/admin/'),data);break;
   case '/api/admin/category':{
    const name=value(data.name,25);
    requireValue(!/[<>]/.test(name));
    requireValue(db.prepare('INSERT OR IGNORE INTO categories(name) VALUES(?)').run(name).changes,'分类已存在');
    break;
   }
   case '/api/admin/user':
    requireValue(db.prepare('UPDATE accounts SET disabled=? WHERE id=?').run(data.disabled?1:0,id).changes);
    if(data.disabled)db.prepare('DELETE FROM sessions WHERE uid=?').run(id);
    break;
   case '/api/admin/reply':{
    const table=data.kind==='reviews'?'reviews':'inquiries';
    requireValue(db.prepare('UPDATE '+table+' SET reply=? WHERE id=?').run(value(data.reply,1500),id).changes);
    break;
   }
   default:requireValue(false);
  }
  db.prepare('INSERT INTO activity(uid,action,target) VALUES(?,?,?)').run(uid,path+' '+(data.action||''),String(id||''));
 });
}
