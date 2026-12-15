import {escapeHtml as e} from './store-ui.js';
import {money} from './data/demo-prices.js';
const main=document.querySelector('main');
let data;
async function api(action,body){
 const r=await fetch('/api/admin/'+action,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
 const result=await r.json();
 if(!r.ok)throw Error(result.error);
 return result;
}
async function render(){
 data=await api('list');
 const tab=location.hash.slice(1)||'goods';
 if(tab==='new'||tab.startsWith('edit/')){
 const p=data.goods.find(i=>i.slug===tab.slice(5))||{};
 main.innerHTML=`<a href="#goods">← 商品管理</a><h1>${p.slug?'编辑':'添加'}商品</h1><form id="edit">
 <label>商品名称<input required maxlength="60" name="title" value="${e(p.name_zh)}"></label><label>英文名称<input name="english" value="${e(p.name_en)}"></label>
 <label>商品描述<textarea required name="description">${e(p.tagline_zh)}</textarea></label><label>英文描述<textarea name="subtitle">${e(p.tagline_en)}</textarea></label>
 <label>单价（元）<input type="number" name="price" required min="0.01" step=".01" value="${p.cents?p.cents/100:''}"></label>
 <label>库存<input type="number" name="stock" required min="0" value="${p.stock??1}"></label>
 <label>商品图片（2 MB 以内，更换图片后使用静态展示）<input type="file" accept="image/png,image/jpeg,image/webp" name="file" ${p.slug?'':'required'}></label>
 <label><input type="checkbox" name="active" ${p.active===0?'':'checked'}> 上架销售</label><button class="gold">保存商品</button></form>`;
 main.querySelector('form').onsubmit=async ev=>{
 ev.preventDefault();
 const form=ev.target,button=form.querySelector('button');
 button.disabled=true;
 try{
 const {file,price,stock,active,...fields}=Object.fromEntries(new FormData(form));
 let photo='';
 if(file.size){
 if(file.size>2097152)throw Error('图片超过 2 MB');
 const bitmap=await createImageBitmap(file);bitmap.close();
 photo=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(file)});
 }
 await api('save',{...fields,slug:p.slug,stock:Number(stock),cents:Math.round(Number(price)*100),active:!!active,photo});
 location.hash='goods';
 }catch(err){alert(err.message)}finally{button.disabled=false}
 };
 return;
 }
 const titles={goods:'商品管理',orders:'订单记录',inquiries:'购买咨询',reviews:'评价投稿'};
 const rows=data[tab]||[];
 main.innerHTML=`<small>KIKIBUDDY　 /　 ADMIN</small><h1>${titles[tab]||'后台'}</h1>${tab==='goods'?'<a class="gold new" href="#new">＋ 添加商品</a>':''}${rows.map(p=>{
 if(tab==='goods')return `<div class="line"><img src="${p.image}"><div>${e(p.name_zh)}<p>${money(p.cents)} · 库存 ${p.stock} · ${p.active?'上架中':'已下架'}</p></div><a href="#edit/${p.slug}">编辑 ↗</a></div>`;
 if(tab==='orders')return `<div class="order">${p.id}　${money(p.total)}　${p.created} UTC<p>${JSON.parse(p.lines).map(i=>e(i.title||i.sku)+' × '+i.qty).join(' · ')}</p></div>`;
 return `<div class="order">${e(p.sku)} · ${p.rating?p.rating+'/5':e(p.name)+'　'+e(p.contact)}<p>${e(p.message)}</p>${p.rating?`<span>${({pending:'待审核',approved:'已公开',rejected:'已隐藏'})[p.status]}　</span><button data-status="approved" data-id="${p.id}">通过</button>　<button data-status="rejected" data-id="${p.id}">隐藏</button>`:''}</div>`;
 }).join('')||'<p>暂无记录</p>'}`;
}
window.onhashchange=render;
render();

window.addEventListener('pageshow',ev=>{if(ev.persisted)location.reload()});

main.onclick=async ev=>{
 const {status,id}=ev.target.dataset;
 if(!status)return;
 try { await api('moderate',{status,id:Number(id)}); await render(); }
 catch(error){alert(error.message)}
};
