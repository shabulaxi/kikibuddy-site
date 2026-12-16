import {securityPanel} from './security.js';
const e=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const money=cents=>'¥'+(cents/100).toFixed(2);
const main=document.querySelector('main');
let data;
async function api(action,body){
 const r=await fetch('/api/admin/'+action,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
 if(r.status===401)location.replace('/login.html');
 const result=await r.json();
 if(!r.ok)throw Error(result.error);
 return result;
}
async function render(){
 data=await api('list');
 const tab=location.hash.slice(1)||'overview';
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('selected',a.hash==='#'+tab));
 if(tab==='security'){
  main.innerHTML='<h1>账户安全</h1><div id="security"></div>';
  securityPanel(main.querySelector('#security'),true);
  return;
 }
 if(tab==='overview'){
 const sales=data.orders.filter(o=>['paid','shipped','complete'].includes(o.status));
 const sum=rows=>rows.reduce((n,o)=>n+o.total,0);
 const date=i=>new Date(Date.now()+(8-24*i)*3600000).toISOString().slice(0,10);
 const daily=Array.from({length:7},(_,i)=>{
  const day=date(6-i);
  return [day.slice(5),sum(sales.filter(o=>new Date(Date.parse(o.created+'Z')+28800000).toISOString().startsWith(day)))];
 });
 const max=Math.max(1,...daily.map(d=>d[1]));
 const low=data.goods.filter(p=>p.active&&p.stock<=5);
 main.innerHTML=`<small>STORE OVERVIEW　 /　 ${date(0)}</small><h1>经营概览</h1><div class="metrics">${[['累计模拟销售额',money(sum(sales)),'orders'],['今日模拟销售额',money(daily[6][1]),'orders'],['待发货',sales.filter(o=>o.status==='paid').length,'orders'],['注册用户',data.users.length,'users']].map(([k,v,target])=>`<a href="#${target}">${k}<strong>${v}</strong></a>`).join('')}</div>
 <div class="overview"><section><h2>近七日模拟销售额</h2><div class="bars">${daily.map(([d,n])=>`<div><small>${money(n)}</small><i style="height:${2+150*n/max}px"></i>${d}</div>`).join('')}</div></section>
 <section><h2>待办事项</h2><a href="#inquiries">待回复咨询　${data.inquiries.filter(m=>!m.reply).length} ↗</a><a href="#reviews">待审评价　${data.reviews.filter(m=>m.status==='pending').length} ↗</a><a href="#goods">低库存商品　${low.length} ↗</a>${low.map(p=>`<a href="#edit/${p.slug}">${e(p.name_zh)} · 剩余 ${p.stock}</a>`).join('')}</section></div><h2>最新订单</h2>${data.orders.slice(0,5).map(orderCard).join('')||'<p>暂无订单</p>'}`;
 return;
 }
 if(tab==='settings'){
 main.innerHTML=`<h1>商品分类</h1><p>护理 · 洗护 · ${data.categories.map(c=>e(c.name)).join(' · ')}</p><form data-task="category"><input name="name" required maxlength="25" placeholder="分类名称"><button class="gold">新增分类</button></form>`;
 return;
 }
 if(tab==='new'||tab.startsWith('edit/')){
 const p=data.goods.find(i=>i.slug===tab.slice(5))||{};
 main.innerHTML=`<a href="#goods">← 商品管理</a><h1>${p.slug?'编辑':'添加'}商品</h1><form id="edit">
 <label>商品分类<select name="category"><option value="">${e(p.category?.zh||'护理')}</option><option value="care">护理</option><option value="grooming">洗护</option>${data.categories.map(c=>`<option value="${c.id}">${e(c.name)}</option>`).join('')}</select></label><label>商品名称<input required maxlength="60" name="title" value="${e(p.name_zh)}"></label><label>英文名称<input name="english" value="${e(p.name_en)}"></label>
 <label>商品描述<textarea required name="description">${e(p.tagline_zh)}</textarea></label><label>英文描述<textarea name="subtitle">${e(p.tagline_en)}</textarea></label>
 <label>单价（元）<input type="number" name="price" required min="0.01" step=".01" value="${p.cents?p.cents/100:''}"></label>
 <label>库存<input type="number" name="stock" required min="0" value="${p.stock??1}"></label>
 <label>商品图片（最多四张，每张 2 MB，首张为封面，重新上传会替换图集）<input type="file" multiple accept="image/png,image/jpeg,image/webp" name="file" ${p.slug?'':'required'}></label>
 <label><input type="checkbox" name="active" ${p.active===0?'':'checked'}> 上架销售</label><button class="gold">保存商品</button></form>`;
 main.querySelector('form').onsubmit=async ev=>{
 ev.preventDefault();
 const form=ev.target,button=form.querySelector('button');
 button.disabled=true;
 try{
 const {file,price,stock,active,...fields}=Object.fromEntries(new FormData(form));
 const photos=[];
 if(form.elements.file.files.length>4)throw Error('最多上传四张');
 for(const file of form.elements.file.files){
 if(file.size>2097152)throw Error('图片超过 2 MB');
 const bitmap=await createImageBitmap(file);bitmap.close();
 const photo=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(file)});
 photos.push(photo);
 }
 await api('save',{...fields,slug:p.slug,stock:Number(stock),cents:Math.round(Number(price)*100),active:!!active,photos,expectedStock:p.stock});
 location.hash='goods';
 }catch(err){alert(err.message)}finally{button.disabled=false}
 };
 return;
 }
 const titles={logs:'操作记录',mail:'邮件队列',users:'用户管理',goods:'商品管理',orders:'订单记录',inquiries:'购买咨询',reviews:'评价投稿'};
 const rows=data[tab]||[];
 main.innerHTML=`<small>KIKIBUDDY　 /　 ADMIN</small><h1>${titles[tab]||'后台'}</h1><input type="search" id="filter" placeholder="搜索当前列表">${tab==='goods'?'<a class="gold new" href="#new">＋ 添加商品</a>':''}${rows.map(p=>{
 if(tab==='goods')return `<div class="line"><img src="${p.image}"><div>${e(p.name_zh)}<p>${money(p.cents)} · 库存 ${p.stock} · ${p.active?'上架中':'已下架'}</p></div><a href="#edit/${p.slug}">编辑 ↗</a></div>`;
 if(tab==='orders')return orderCard(p);
 if(tab==='logs')return `<div class="order">${p.created} UTC　#${p.uid}　${e(p.action)}　${e(p.target)}</div>`;
 if(tab==='mail')return `<div class="order">${e(p.subject)}　${e(({queued:'排队中',retry:'等待重试',sent:'已发送',failed:'发送失败'})[p.status]||p.status)} · 尝试 ${p.attempts} 次</div>`;
 if(tab==='users')return `<div class="line"><span>#${p.id}　${e(p.email)}　${e(p.nickname)}</span>${p.admin?'管理员':`<button class="op" data-user="${p.id}" data-disable="${p.disabled?0:1}">${p.disabled?'启用':'停用'}</button>`}</div>`;
 return `<div class="order">${e(p.sku)} · ${p.rating?p.rating+'/5':e(p.name)+'　'+e(p.contact)}<p>${e(p.message)}</p><form data-task="reply" data-id="${p.id}" data-kind="${tab}"><textarea name="reply" required maxlength="1500" placeholder="回复顾客">${e(p.reply)}</textarea><button class="op">${p.reply?'更新回复':'发送回复'}</button></form>${p.rating?`<span>${({pending:'待审核',approved:'已公开',rejected:'已隐藏'})[p.status]}　</span><button data-status="approved" data-id="${p.id}">通过</button>　<button data-status="rejected" data-id="${p.id}">隐藏</button>`:''}</div>`;
 }).join('')||'<p>暂无记录</p>'}`;
}
function orderCard(o){
 const label={pending:'待付款',paid:'待发货',shipped:'待收货',complete:'已完成',cancelled:'已取消',refunded:'已退款'};
 const buttons=o.status==='paid'?[['ship','模拟发货'],['refund','模拟退款']]:o.status==='pending'?[['cancel','取消订单']]:[];
 return `<div class="order"><strong>${o.id}　${money(o.total)}　${label[o.status]}</strong><p>${e(o.email)} · ${o.created} UTC</p><p>${JSON.parse(o.lines).map(i=>e(i.title||i.sku)+' × '+i.qty).join(' · ')}</p>${e(o.address)}　${e(o.tracking)}${buttons.map(([action,title])=>`<button class="op" data-order="${o.id}" data-action="${action}">${title}</button>`).join('')}</div>`;
}
document.querySelector('#exit').onclick=async()=>{
 await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
 location.replace('/login.html');
};
main.oninput=ev=>{
 if(ev.target.id==='filter')main.querySelectorAll('.order,.line').forEach(row=>row.style.display=row.textContent.toLowerCase().includes(ev.target.value.trim().toLowerCase())?'':'none');
};
main.onsubmit=async ev=>{
 const {task,id,kind}=ev.target.dataset;
 if(!task)return;
 ev.preventDefault();
 try{await api(task,{id:Number(id),kind,...Object.fromEntries(new FormData(ev.target))});await render()}catch(err){alert(err.message)}
};
window.onhashchange=render;
window.addEventListener('focus',()=>{if(!main.querySelector('form')&&!main.querySelector('#filter')?.value)render()});
render();

window.addEventListener('pageshow',ev=>{if(ev.persisted)location.reload()});

main.onclick=async ev=>{
 const {status,id}=ev.target.dataset;
 const {order,action,user,disable}=ev.target.dataset;
 if(order||user){
  try{await api(order?'order':'user',order?{id:order,action}:{id:Number(user),disabled:disable==='1'});await render()}catch(err){alert(err.message)}
  return;
 }
 if(!status)return;
 try { await api('moderate',{status,id:Number(id)}); await render(); }
 catch(error){alert(error.message)}
};
