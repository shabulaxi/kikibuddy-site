import {escapeHtml as e,getLanguage} from './store-ui.js';
import {money} from './data/demo-prices.js';

let lines=[],lang=getLanguage(),noticeTimer,version=0;
const t=(zh,en)=>lang==='zh'?zh:en;
const panel=document.createElement('dialog');
panel.className='kb-cart';
panel.setAttribute('aria-labelledby','cart-title');
const notice=document.createElement('div');
notice.className='kb-notice';
notice.setAttribute('role','status');
notice.hidden=true;
const mini=document.createElement('button');
mini.type='button';
mini.hidden=true;
mini.className='kb-mini';
mini.dataset.cartOpen='';
mini.setAttribute('aria-haspopup','dialog');
mini.innerHTML=`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 3h3l3 13h11l3-9H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg><span data-mini-count></span>`;
document.body.append(panel,notice,mini);

export function syncCart(cart){
 lines=cart;
 version++;
 const count=cart.reduce((sum,line)=>sum+line.qty,0);
 document.querySelectorAll('[data-cart-count]').forEach(el=>el.textContent=count);
 mini.hidden=!count||!!document.querySelector('.member');
 mini.ariaLabel=t('打开购物车','Open cart')+' ('+count+')';
 mini.querySelector('span').textContent=count;
 if(panel.open)draw();
}
export function mountCart(language){
 lang=language;
 const tools=document.querySelector('.header-tools');
 if(!tools.querySelector('[data-cart-open]'))tools.insertAdjacentHTML('afterbegin',`<button type="button" class="kb-icon" data-cart-open aria-haspopup="dialog">
 <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 8h16l1 13H3L4 8Z M8 10V6a4 4 0 1 1 8 0v4"/></svg><span data-cart-count>0</span></button>`);
 mini.ariaLabel=t('打开购物车','Open cart');
 tools.querySelector('[data-cart-open]').ariaLabel=t('购物车','Cart');
 reloadCart();
}
async function request(data){
 const r=await fetch(data?'/api/cart':'/api/state',data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
 if(r.status===401){
  location.replace('/login.html?next='+encodeURIComponent(location.pathname+location.search+location.hash));
  throw Error(t('请重新登录','Please sign in'));
 }
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error();
 const result=await r.json();
 if(!r.ok)throw Error(result.error);
 return result.cart;
}
async function reloadCart(){
 const before=version;
 try{
  const cart=await request();
  if(version===before && JSON.stringify(lines)!==JSON.stringify(cart))syncCart(cart);
 }catch{
  if(panel.open)panel.querySelector('[role=status]').textContent=t('暂时无法刷新，请重新打开购物车','Unable to refresh. Reopen your cart.');
 }
}
function draw(){
 const sum=lines.reduce((n,i)=>n+i.unit*i.qty,0);
 const count=lines.reduce((n,i)=>n+i.qty,0);
 const scroll=panel.querySelector('.kb-list')?.scrollTop||0;
 const focused=document.activeElement;
 panel.innerHTML=`<div class="kb-top"><h2 id="cart-title">${t('购物车','Cart')} <small>${count}</small></h2><button data-close aria-label="${t('关闭','Close')}">×</button></div>
 <div class="kb-list">${lines.map(i=>`<div class="kb-row" data-sku="${e(i.sku)}">
 <img alt="" src="${e(i.image)}"><div><strong>${e(i.title)}</strong><div class="kb-step">
 <button data-step="-1" aria-label="${t('减少','Decrease')}" ${i.qty===1?'disabled':''}>−</button>${i.qty}<button data-step="1" aria-label="${t('增加','Increase')}" ${i.qty>=99?'disabled':''}>+</button></div></div>
 <div>${money(i.unit*i.qty)}<button data-step="0">${t('移除','Remove')}</button></div></div>`).join('')||`<p>${t('购物车还是空的','Your cart is empty')}</p>`}</div>
 <div role="status"></div><div class="kb-bottom">${count?`<div>${t('小计','Subtotal')}<strong>${money(sum)}</strong></div><a href="/shop.html#bag">${t('去结算','Checkout')}　→</a>`:''}
 <button data-close>${t('继续选购','Continue shopping')}</button></div>`;
 panel.querySelector('.kb-list').scrollTop=scroll;
 if(focused?.dataset.step){
  const row=[...panel.querySelectorAll('[data-sku]')].find(r=>r.dataset.sku===focused.closest('[data-sku]')?.dataset.sku);
  (row?.querySelector('[data-step="'+focused.dataset.step+'"]:enabled')||panel.querySelector('[data-close]')).focus({preventScroll:true});
 }
}
function notify(message,item){
 clearTimeout(noticeTimer);
 notice.innerHTML=`${item?`<img alt="" src="${e(item.image)}">`:''}<div>${item?`<strong>${e(item.title)}</strong>`:''}${e(message)}</div><button data-cart-open>${t('查看购物车','View cart')} →</button>`;
 notice.hidden=false;
 noticeTimer=setTimeout(()=>notice.hidden=true,3600);
}
let queue=Promise.resolve();
function change(data,button){
 const label=button.dataset.original??=button.textContent;
 const adding=button.hasAttribute('data-cart-add');
 if(button.ariaBusy==='true')return;
 button.ariaBusy='true';
 if(adding)button.textContent=t('正在加入…','Adding…');
 queue=queue.then(async()=>{
  try{
   const cart=await request(data);
   syncCart(cart);
   window.dispatchEvent(new CustomEvent('cartchange',{detail:cart}));
   if(adding){
    notify(t('已加入购物车','Added to cart'),cart.find(i=>i.sku===data.sku));
    button.textContent=t('✓ 已加入','✓ Added');
    setTimeout(()=>{if(button.ariaBusy!=='true')button.textContent=label},1100);
   }
  }catch(err){
   const message=err.message||t('更新失败，请检查连接后重试','Please reconnect and try again');
   if(panel.open)panel.querySelector('[role=status]').textContent=message;
   else notify(message);
   button.textContent=label;
  }finally{button.ariaBusy='false'}
 });
}
document.addEventListener('click',event=>{
 const b=event.target.closest('button');
 if(!b)return;
 if(b.hasAttribute('data-cart-open')){
  notice.hidden=true;
  draw();panel.showModal();reloadCart();
 }else if(b.hasAttribute('data-close')&&panel.contains(b))panel.close();
 else if(b.dataset.cartAdd)change({sku:b.dataset.cartAdd,delta:1},b);
 else if(b.dataset.step&&panel.contains(b)){
  const sku=b.closest('[data-sku]').dataset.sku;
  change(b.dataset.step==='0'?{sku,qty:0}:{sku,delta:Number(b.dataset.step)},b);
 }
});
panel.addEventListener('click',ev=>{
 if(ev.clientX<panel.getBoundingClientRect().left||ev.target.closest('a'))panel.close();
});
