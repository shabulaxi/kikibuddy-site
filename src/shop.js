import { products } from './data/products.js';
import { bundles } from './data/bundles.js';
import { demoPrices, money } from './data/demo-prices.js';
import { escapeHtml as e, getLanguage, saveLanguage } from './store-ui.js';

const items = [...products,...bundles];
const params = new URLSearchParams(location.search);
const selected = items.find(p=>p.slug===params.get('item')) || products[0];
const requestedReview = products.find(p=>p.slug===params.get('review'));
const shop = document.querySelector('#shop');
const notice = document.querySelector('#notice');
let lang = getLanguage(), registering = false, busy = false, state;
const t = (zh,en) => lang==='zh'?zh:en;
const name = sku => items.find(p=>p.slug===sku)?.['name_'+lang] || sku;
const btn = (action,label,extra='') => `<button type="button" data-action="${action}" ${extra}>${label}</button>`;
const options = (list,sku) => list.map(p=>`<option value="${p.slug}" ${sku===p.slug?'selected':''}>${e(name(p.slug))}</option>`).join('');

async function request(path,data) {
  const response=await fetch('/api/'+path,data ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)} : {});
  const result=await response.json();
  if(!response.ok) throw new Error(result.error);
  state=result;
}
function accountForm() {
  const title=registering?t('注册账号','Create account'):t('登录','Sign in');
  return `<section class="shop-panel"><h2>${title}</h2><form id="auth"><label>${t('邮箱','Email')}<input name="email" type="email" autocomplete="email" required maxlength="254"></label><label>${t('密码（8 至 128 位）','Password (8–128 characters)')}<input name="password" type="password" autocomplete="${registering?'new-password':'current-password'}" minlength="8" maxlength="128" required></label><button>${title}</button></form>${btn('switch',registering?t('已有账号，去登录','Have an account? Sign in'):t('新用户注册','Create an account'))}</section>`;
}
function purchase() {
  return `<section class="shop-panel"><h2>${t('模拟购买','Demo purchase')}</h2><p>${t('课堂演示，所有金额为示例，下单不会扣款或发货。','Classroom demo with sample prices. No charge or shipment.')}</p><form id="add"><label>${t('商品或套装','Product or set')}<select name="sku">${options(items,selected.slug)}</select></label><p id="unit"></p><label>${t('数量','Quantity')}<input name="qty" type="number" min="1" max="99" value="1" required></label><button>${t('加入购物车','Add to cart')}</button></form></section>`;
}
function cart() {
  const rows=state.cart.map(i=>`<li><span>${e(name(i.sku))} · ${money(i.unit)}</span><div>${btn('less','−',`data-sku="${i.sku}" aria-label="${t('减少','Decrease')}"`)} <b>${i.qty}</b> ${btn('more','+',`data-sku="${i.sku}" aria-label="${t('增加','Increase')}" ${i.qty>=99?'disabled':''}`)} ${btn('remove',t('移除','Remove'),`data-sku="${i.sku}"`)}</div></li>`).join('');
  const total=state.cart.reduce((s,i)=>s+i.qty*i.unit,0);
  return `<section class="shop-panel"><h2>${t('购物车','Cart')}</h2>${rows?`<ul>${rows}</ul><p>${t('模拟合计','Demo total')} <strong>${money(total)}</strong></p>${btn('checkout',t('确认模拟付款','Confirm demo payment'))}`:`<p>${t('购物车为空。','Your cart is empty.')}</p>`}</section>`;
}
function history() {
  const rows=state.orders.map(o=>`<li><strong>${e(o.id)} · ${money(o.total)}</strong><small>${e(o.created)} UTC · ${t('模拟支付成功','Demo payment complete')}</small><span>${o.lines.map(i=>e(name(i.sku))+' × '+i.qty).join(' · ')}</span></li>`).join('');
  return `<section class="shop-panel" id="history"><h2>${t('我的订单','My orders')}</h2>${rows?`<ul>${rows}</ul>`:`<p>${t('还没有模拟订单。','No demo orders yet.')}</p>`}</section>`;
}
function review() {
  return `<section class="shop-panel" id="review-panel"><h2>${t('写评价','Write a review')}</h2><form id="review"><label>${t('商品','Product')}<select name="sku">${options(products,requestedReview?.slug)}</select></label><label>${t('评分','Rating')}<select name="rating">${[5,4,3,2,1].map(n=>`<option value="${n}">${n} / 5</option>`).join('')}</select></label><label>${t('使用体验','Your experience')}<textarea name="message" maxlength="1200" required></textarea></label><button>${t('提交评价','Submit review')}</button></form></section>`;
}
function updatePrice() {
  const sku=shop.querySelector('#add select')?.value;
  if(sku) shop.querySelector('#unit').textContent=t('模拟单价 ','Demo unit price ')+money(demoPrices[sku]);
}
function render() {
  saveLanguage(lang);
  document.querySelector('#title').textContent=t('我的商店','My shop');
  document.querySelector('#back').textContent=t('返回商品系列','Back to collection');
  document.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===lang));
  if(!state) return;
  shop.innerHTML=state.email ? `<div class="shop-session"><span>${e(state.email)}</span>${btn('logout',t('退出登录','Sign out'))}</div><div class="shop-grid">${purchase()}${cart()}${history()}${review()}</div>` : `<p>${requestedReview?t('登录后即可提交评价。','Sign in to write a review.'):t('登录后可购买演示商品并查看自己的订单。','Sign in to buy demo products and view your orders.')}</p>${accountForm()}`;
  updatePrice();
}
async function act(path,data,success,focus) {
  if(busy)return;
  busy=true; shop.inert=true; notice.textContent='';
  try {
    await request(path,data); render(); notice.textContent=success;
    if(focus) document.querySelector(focus)?.scrollIntoView({block:'center'});
  } catch(error) { notice.textContent=error.message; notice.scrollIntoView({block:'center'}); }
  finally {busy=false; shop.inert=false;}
}
shop.addEventListener('change',updatePrice);
shop.addEventListener('submit',ev=>{
  ev.preventDefault();
  const form=ev.target, data=Object.fromEntries(new FormData(form));
  if(form.id==='auth') return act(registering?'register':'login',data,t('已登录。','Signed in.'),requestedReview?'#review-panel':null);
  if(form.id==='review') return act('review',{...data,rating:Number(data.rating)},t('评价已保存，等待审核。','Review saved for moderation.'));
  const qty=Number(data.qty)+(state.cart.find(i=>i.sku===data.sku)?.qty||0);
  return act('cart',{sku:data.sku,qty},t('购物车已更新。','Cart updated.'));
});
shop.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-action]'); if(!b || busy)return;
  const {action,sku}=b.dataset;
  if(action==='switch'){registering=!registering;notice.textContent='';render();return;}
  if(action==='logout'){registering=false;return act('logout',{},t('已退出。','Signed out.'));}
  if(action==='checkout')return act('checkout',{},t('模拟付款成功，订单已保存。','Demo payment complete. Order saved.'),'#history');
  const qty=state.cart.find(i=>i.sku===sku)?.qty;
  if(qty)return act('cart',{sku,qty:action==='remove'?0:qty+(action==='more'?1:-1)},t('购物车已更新。','Cart updated.'));
});
document.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{lang=b.dataset.lang;notice.textContent='';render();});
try { await request('state'); render(); if(requestedReview && state.email) document.querySelector('#review-panel').scrollIntoView(); }
catch { notice.textContent=t('连接商店失败。请通过 npm run dev 启动网站，然后刷新。','Start the shop using npm run dev and refresh.'); }
