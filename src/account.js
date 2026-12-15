import {products} from './data/products.js';
import {bundles} from './data/bundles.js';
import {money,demoPrices} from './data/demo-prices.js';
import {escapeHtml as e,getLanguage} from './store-ui.js';
const items=[...products,...bundles.filter(b=>b.items.every(id=>products.some(p=>p.slug===id)))];
const find=id=>items.find(p=>p.slug===id);
const picture=p=>p.image||find(p.items[0]).image;
const q=new URLSearchParams(location.search);
const main=document.querySelector('main');
const lang=getLanguage(),t=(zh,en)=>lang==='zh'?zh:en;
let state, busy=false;
async function call(action,data){
 const r=await fetch('/api/'+action,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
 if(r.status===401)location.replace('/login.html');
 const result=await r.json();
 if(!r.ok)throw Error(result.error);
 state=result;
}
function render(){
 const count=state.cart.reduce((n,i)=>n+i.qty,0);
 const tab=location.hash.slice(1)||'store';
 document.querySelector('nav').innerHTML=`<a href="/">${t('首页','Home')}</a><a href="#store">${t('选购','Shop')}</a><a href="#bag">${t('购物袋','Bag')} (${count})</a><a href="#orders">${t('订单','Orders')}</a>${state.admin?'<a href="/admin.html">管理后台</a>':''}<button data-do="logout">${t('退出','Logout')}</button>`;
 const heading=title=>`<small>KIKIBUDDY　 /　 ${e(state.email)}</small><h1>${title}</h1>`;
 if(tab==='bag'){
  const total=state.cart.reduce((n,i)=>n+i.qty*i.unit,0);
  main.innerHTML=heading(t('购物袋','Shopping bag'))+(count?`<div class="cart-layout"><div>${state.cart.map(i=>`<article class="line"><img src="${e(i.image)}"><div><h3>${e(i.title)}</h3><button data-do="minus" data-id="${i.sku}">−</button>　${i.qty}　<button data-do="plus" data-id="${i.sku}">+</button>　<button data-do="remove" data-id="${i.sku}">${t('移除','Remove')}</button></div><strong>${money(i.unit*i.qty)}</strong></article>`).join('')}</div><aside><h2>${t('订单小计','Subtotal')}</h2><h2>${money(total)}</h2><p>${t('模拟支付，无实际扣款或配送。','Simulated checkout. No charge or delivery.')}</p><button class="gold" data-do="checkout">${t('确认模拟付款','Confirm demo payment')}</button></aside></div>`:`<p>${t('购物袋还是空的。','Your bag is empty.')}</p><a href="#store">${t('去选购','Shop now')} ↗</a>`);
 }else if(tab==='orders'){
  main.innerHTML=heading(t('我的订单','Orders'))+(state.orders.map(o=>`<section class="order"><small>${o.id}　·　${o.created} UTC</small><h3>${t('模拟付款成功','Demo payment complete')}　${money(o.total)}</h3>${o.lines.map(i=>`<div class="line"><img src="${i.image||find(i.sku)?.image||'/assets/8c05addb232f7fd9.webp'}"><span>${e(i.title||find(i.sku)?.name_zh||i.sku)} × ${i.qty}</span>${products.some(p=>p.slug===i.sku)?`<a href="?review=${i.sku}#review">${t('写评价','Review')} ↗</a>`:''}</div>`).join('')}</section>`).join('')||t('暂无订单','No orders yet'));
 }else if(tab==='review'){
  main.innerHTML=heading(t('分享体验','Write a review'))+`<form id="review"><select name="sku">${products.map(p=>`<option value="${p.slug}" ${q.get('review')===p.slug?'selected':''}>${e(p['name_'+lang])}</option>`).join('')}</select><select name="rating">${[5,4,3,2,1].map(n=>`<option value="${n}">${'★'.repeat(n)}</option>`).join('')}</select><textarea name="message" required maxlength="1200"></textarea><button class="gold">${t('提交评价','Submit')}</button></form>`;
 }else{
 const chosen=find(q.get('item'));
 const list=chosen?[chosen,...items.filter(p=>p!==chosen)]:items;
 main.innerHTML=heading(t('日常护理系列','Everyday care'))+`<div class="shelf">${list.map(p=>`<article><a href="${p.items?'/#bundles':'/product/'+p.slug}"><img src="${picture(p)}"><h3>${e(p['name_'+lang])} ↗</h3></a><p>${money(demoPrices[p.slug])}　·　${t('模拟价','Demo')}</p><button class="gold" data-do="add" data-id="${p.slug}" ${p.stock===0?'disabled':''}>${p.stock===0?t('已售罄','Sold out'):t('加入购物袋','Add to bag')}</button></article>`).join('')}</div>`;
 }
}
async function act(action,data){
 if(busy)return;
 busy=true;
 try{
  await call(action,data);
  if(action==='logout')return location.replace('/login.html');
  location.hash=action==='cart'?'bag':'orders';
  render();
  if(action==='review')alert(t('已提交，等待审核','Submitted for moderation'));
 }catch(err){alert(err.message)}finally{busy=false}
}
window.addEventListener('pageshow',ev=>{if(ev.persisted)location.reload()});
document.onclick=ev=>{
 const b=ev.target.closest('[data-do]'); if(!b)return;
 const {do:action,id}=b.dataset;
 if(action==='logout')return act('logout',{});
 if(action==='checkout')return act('checkout',{lines:state.cart});
 const old=state.cart.find(i=>i.sku===id)?.qty||0;
 act('cart',{sku:id,qty:action==='remove'?0:old+(action==='minus'?-1:1)});
};
main.onsubmit=ev=>{ev.preventDefault();const data=Object.fromEntries(new FormData(ev.target));act('review',{...data,rating:Number(data.rating)})};
await call('state');
if(q.has('review')&&!location.hash)location.hash='review';
window.onhashchange=()=>{render();scrollTo(0,0)};
render();
