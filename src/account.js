import {syncCart} from './cart.js';
import {products} from './data/products.js';
import {bundles} from './data/bundles.js';
import {money} from './data/demo-prices.js';
import {escapeHtml as e,getLanguage} from './store-ui.js';
const items=[...products,...bundles.filter(b=>b.items.every(id=>products.some(p=>p.slug===id)))];
const find=id=>items.find(p=>p.slug===id);
let selectedAddress;
const q=new URLSearchParams(location.search);
const main=document.querySelector('main');
const lang=getLanguage(),t=(zh,en)=>lang==='zh'?zh:en;
let state, busy=false;
async function call(action,data){
 const r=await fetch('/api/'+action,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
 if(r.status===401){location.replace('/login.html?next='+encodeURIComponent(location.pathname+location.search+location.hash));throw Error('请先登录')}
 const result=await r.json();
 if(!r.ok)throw Error(result.error);
 state=result;
}
const statusText={pending:t('待付款','Awaiting payment'),paid:t('待发货','Processing'),shipped:t('待收货','Shipped'),complete:t('已完成','Complete'),cancelled:t('已取消','Cancelled'),refunded:t('已退款','Refunded')};
function orderTools(o){
 const actions={pending:[['pay',t('模拟支付','Demo payment')],['cancel',t('取消订单','Cancel')]],paid:[['refund',t('模拟退款','Demo refund')]],shipped:[['receive',t('确认收货','Confirm receipt')]]};
 return `<p>${e(o.address)}　${e(o.tracking)}</p>${(actions[o.status]||[]).map(([k,label])=>`<button class="op" data-do="order" data-id="${o.id}" data-action="${k}">${label}</button>`).join('')}`;
}
function addressForm(a={}){
 return `<form data-form="address"><input type="hidden" name="id" value="${a.id||''}"><label>收货人<input required name="name" value="${e(a.name)}"></label><label>联系电话<input required name="phone" value="${e(a.phone)}"></label><label>详细地址<input required name="detail" value="${e(a.detail)}"></label><button class="gold">${a.id?'保存修改':'保存地址'}</button></form>`;
}
function delivery(){
 const selected=state.addresses.find(a=>a.id===selectedAddress)||state.addresses[0];
 if(!selected)return `<h3>${t('收货地址','Delivery address')}</h3>${addressForm()}`;
 return `<label>${t('收货地址','Delivery address')}<select id="shipTo">${state.addresses.map(a=>`<option value="${a.id}" ${a.id===selected.id?'selected':''}>${e(a.name+' · '+a.phone)}</option>`).join('')}</select></label>
 <p>${e(selected.detail)}</p>
 <details><summary>${t('编辑当前地址','Edit address')}</summary>${addressForm(selected)}</details>
 <details><summary>${t('新增地址','Add address')}</summary>${addressForm()}</details>
 <button class="gold" data-do="checkout">${t('提交订单','Place order')}</button>`;
}
function render(){
 const tab=location.hash.slice(1)||'member';
 document.querySelector('nav').innerHTML=`<a href="/">${t('首页','Home')}</a><button data-cart-open>${t('购物车','Cart')} (<span data-cart-count></span>)</button><a href="#orders">${t('订单','Orders')}</a><a href="#messages">${t('消息','Messages')}</a><a href="#member">${t('会员中心','Account')}</a><button data-do="logout">${t('退出','Logout')}</button>`;
 syncCart(state.cart);
 const heading=title=>`<small>KIKIBUDDY　 /　 ${e(state.nickname||state.email)}</small><h1>${title}</h1>`;
 if(tab==='messages'){
 main.innerHTML=heading(t('消息中心','Messages'))+`<a href="/#inquiry">${t('提交咨询','Contact us')} ↗</a>${[...state.inquiries,...state.reviews].map(m=>`<div class="order"><small>${e(find(m.sku)?.name_zh||m.sku)} · ${m.rating?m.rating+'/5':t('咨询','Inquiry')}</small><p>${e(m.message)}</p><strong>${m.reply?t('商家回复 · ','Merchant · ')+e(m.reply):t('等待回复','Awaiting reply')}</strong></div>`).join('')||'<p>暂无消息</p>'}`;
 }else if(tab==='profile'){
  main.innerHTML=heading(t('个人资料','Profile'))+`<div class="member-form"><form id="profile"><label>显示名称<input name="nickname" required value="${e(state.nickname)}"></label><button>更新昵称</button></form></div>`;
 }else if(tab==='security'){
  main.innerHTML=heading(t('账户安全','Account security'))+`<div class="member-form"><form id="password"><label>原密码<input type="password" required name="old"></label><label>新密码<input type="password" required minlength="8" name="password"></label><button>修改密码</button></form><form id="key"><label>一次性恢复码<input type="password" name="old" required placeholder="输入当前密码"></label><button>生成并替换旧恢复码</button><p style="overflow-wrap:anywhere" role="status"></p></form></div>`;
 }else if(tab==='address'){
  const editing=state.addresses.find(i=>i.id===Number(main.dataset.edit));
  main.innerHTML=heading(t('收货地址','Address book'))+`<div class="member-form">
  ${state.addresses.map(i=>`<div class="order">${e(i.name)}　${e(i.phone)}<p>${e(i.detail)}</p><button data-do="edit" data-id="${i.id}">编辑</button>　<button data-do="delete-address" data-id="${i.id}">删除</button></div>`).join('')}
  <h3>${editing?'编辑地址':'新增地址'}</h3>${addressForm(editing)}</div>`;
 }else if(tab==='bag'){
  const total=state.cart.reduce((n,i)=>n+i.qty*i.unit,0);
  main.innerHTML=heading(t('确认订单','Checkout'))+(state.cart.length?`<div class="cart-layout"><div>${state.cart.map(i=>`<article class="line"><img src="${e(i.image)}"><div><h3>${e(i.title)}</h3><button data-do="minus" data-id="${i.sku}">−</button>　${i.qty}　<button data-do="plus" data-id="${i.sku}">+</button>　<button data-do="remove" data-id="${i.sku}">${t('移除','Remove')}</button></div><strong>${money(i.unit*i.qty)}</strong></article>`).join('')}</div><aside><h2>${t('订单小计','Subtotal')}</h2><h2>${money(total)}</h2><p>${t('模拟支付，无实际扣款或配送。','Simulated checkout. No charge or delivery.')}</p><div id="delivery">${delivery()}</div></aside></div>`:`<p>${t('购物车还是空的。','Your bag is empty.')}</p><a href="/#collection">${t('去选购','Shop now')} ↗</a>`);
 }else if(tab==='orders'){
  main.innerHTML=heading(t('我的订单','Orders'))+(state.orders.map(o=>`<section class="order"><small>${o.id}　·　${o.created} UTC</small><h3>${statusText[o.status]}　${money(o.total)}</h3>${orderTools(o)}${o.lines.map(i=>`<div class="line"><img src="${i.image||find(i.sku)?.image||'/assets/8c05addb232f7fd9.webp'}"><span>${e(i.title||find(i.sku)?.name_zh||i.sku)} × ${i.qty}</span>${o.status==='complete'&&products.some(p=>p.slug===i.sku)?`<a href="?review=${i.sku}#review">${t('写评价','Review')} ↗</a>`:''}</div>`).join('')}</section>`).join('')||t('暂无订单','No orders yet'));
 }else if(tab==='review'){
  main.innerHTML=heading(t('分享体验','Write a review'))+`<form id="review"><select name="sku">${products.map(p=>`<option value="${p.slug}" ${q.get('review')===p.slug?'selected':''}>${e(p['name_'+lang])}</option>`).join('')}</select><select name="rating">${[5,4,3,2,1].map(n=>`<option value="${n}">${'★'.repeat(n)}</option>`).join('')}</select><textarea name="message" required maxlength="1200"></textarea><button class="gold">${t('提交评价','Submit')}</button></form>`;
 }else{
  const links=[
   ['orders',t('我的订单','Orders'),state.orders.length],
   ['messages',t('消息中心','Messages'),state.inquiries.length+state.reviews.length],
   ['address',t('收货地址','Address book'),state.addresses.length],
   ['profile',t('个人资料','Profile'),''],
   ['security',t('账户安全','Account security'),'']
  ];
  main.innerHTML=heading(t('会员中心','Member center'))+`<div class="member-links">${links.map(([id,title,n])=>`<a href="#${id}">${title}<span>${n}　→</span></a>`).join('')}</div>`;
 }
 document.title=main.querySelector('h1').textContent+' · KikiBuddy';
}
main.onchange=ev=>{
 if(ev.target.id==='shipTo'){
  selectedAddress=Number(ev.target.value);
  document.querySelector('#delivery').innerHTML=delivery();
 }
};
async function act(action,data){
 if(busy)return;
 busy=true;
 try{
  await call(action,data);
  if(action==='logout')return location.replace('/login.html');
  delete main.dataset.edit;
  if(action==='address')selectedAddress=data.id||state.addresses[0]?.id;
  if(action==='checkout'||action==='review'){
   location.hash=action==='checkout'?'orders':'messages';
  }
  render();
  if(['profile','address','password'].includes(action)){
   const area=main.querySelector('#delivery,.member-form');
   area.insertAdjacentHTML('afterbegin','<p role="status">保存成功</p>');
   if(action==='address'&&location.hash==='#bag')area.scrollIntoView({block:'center'});
  }
  if(action==='review')alert(t('已提交，等待审核','Submitted for moderation'));
 }catch(err){alert(err.message)}finally{busy=false}
}
window.addEventListener('pageshow',ev=>{if(ev.persisted)location.reload()});
document.onclick=ev=>{
 const b=ev.target.closest('[data-do]'); if(!b)return;
 const {do:action,id}=b.dataset;
 if(action==='logout')return act('logout',{});
 if(action==='checkout')return act('checkout',{lines:state.cart,addressId:Number(document.querySelector('#shipTo').value)});
 if(action==='order')return act('order',{id,action:b.dataset.action});
 if(action==='edit'){main.dataset.edit=id;render();main.querySelector('[name=name]').focus();return}
 if(action==='delete-address'){if(confirm('删除此地址？'))act(action,{id:Number(id)});return}
 const old=state.cart.find(i=>i.sku===id)?.qty||0;
 act('cart',{sku:id,qty:action==='remove'?0:old+(action==='minus'?-1:1)});
};
main.onsubmit=async ev=>{ev.preventDefault();
if(ev.target.getAttribute('id')==='key'){
 const form=ev.target;
 const r=await fetch('/api/recovery-key',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({old:form.elements.old.value})});
 const result=await r.json();form.reset();
 form.querySelector('p').textContent=result.key?'请单独保存，改密后失效。 '+result.key:result.error;
 return;
}
const data=Object.fromEntries(new FormData(ev.target));if(ev.target.getAttribute('id')==='review')act('review',{...data,rating:Number(data.rating)});else act(ev.target.dataset.form||ev.target.getAttribute('id'),{...data,id:Number(data.id)||null})};
async function refresh(){
 try {await call('state');render()}
 catch(error){
  main.innerHTML='<h1>页面暂时无法加载</h1><p>请检查网络连接，稍后重试。</p><button class="gold">重新加载</button>　<a href="/login.html?next=/shop">重新登录</a>';
  main.querySelector('button').onclick=refresh;
 }
}
if(q.has('review')&&!location.hash)location.hash='review';
window.addEventListener('cartchange',ev=>{
 state.cart=ev.detail;
 if(location.hash==='#bag')render();
});
window.onhashchange=async()=>{delete main.dataset.edit;await refresh();scrollTo(0,0)};
window.addEventListener('focus',async()=>{if(!busy&&['#messages','#orders'].includes(location.hash)){await refresh()}});
await refresh();
