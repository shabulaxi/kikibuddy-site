import {syncCart} from './cart.js';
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
function render(){
 const tab=location.hash.slice(1)||'store';
 document.querySelector('nav').innerHTML=`<a href="/">${t('首页','Home')}</a><a href="#store">${t('选购','Shop')}</a><button data-cart-open>${t('购物车','Cart')} (<span data-cart-count></span>)</button><a href="#orders">${t('订单','Orders')}</a><a href="#messages">${t('消息','Messages')}</a><a href="#profile">${t('账户','Account')}</a><button data-do="logout">${t('退出','Logout')}</button>`;
 syncCart(state.cart);
 const heading=title=>`<small>KIKIBUDDY　 /　 ${e(state.nickname||state.email)}</small><h1>${title}</h1>`;
 if(tab==='messages'){
 main.innerHTML=heading(t('消息中心','Messages'))+`<a href="/#inquiry">${t('提交咨询','Contact us')} ↗</a>${[...state.inquiries,...state.reviews].map(m=>`<div class="order"><small>${e(find(m.sku)?.name_zh||m.sku)} · ${m.rating?m.rating+'/5':t('咨询','Inquiry')}</small><p>${e(m.message)}</p><strong>${m.reply?t('商家回复 · ','Merchant · ')+e(m.reply):t('等待回复','Awaiting reply')}</strong></div>`).join('')||'<p>暂无消息</p>'}`;
 }else if(tab==='profile'||tab==='address'){
 const a=state.addresses.find(i=>i.id===Number(main.dataset.edit))||{};
 main.innerHTML=heading(t('收货地址','Address book'))+`<div class="cart-layout"><div>${state.addresses.map(i=>`<div class="order">${e(i.name)}　${e(i.phone)}<p>${e(i.detail)}</p><button data-do="edit" data-id="${i.id}">编辑</button>　<button data-do="delete-address" data-id="${i.id}">删除</button></div>`).join('')}<form id="address"><input type="hidden" name="id" value="${a.id||''}"><label>收货人<input required name="name" value="${e(a.name)}"></label><label>联系电话<input required name="phone" value="${e(a.phone)}"></label><label>详细地址<input required name="detail" value="${e(a.detail)}"></label><button class="gold">${a.id?'保存修改':'新增地址'}</button></form><a href="#bag">返回购物车 ↗</a></div><aside><form id="profile"><label>显示名称<input name="nickname" required value="${e(state.nickname)}"></label><button>更新昵称</button></form><form id="password"><label>原密码<input type="password" required name="old"></label><label>新密码<input type="password" required minlength="8" name="password"></label><button>修改密码</button></form><form id="key"><label>一次性恢复码<input type="password" name="old" required placeholder="输入当前密码"></label><button>生成并替换旧恢复码</button><p style="overflow-wrap:anywhere" role="status"></p></form></aside></div>`;
 }else if(tab==='bag'){
  const total=state.cart.reduce((n,i)=>n+i.qty*i.unit,0);
  main.innerHTML=heading(t('购物车','Shopping bag'))+(state.cart.length?`<div class="cart-layout"><div>${state.cart.map(i=>`<article class="line"><img src="${e(i.image)}"><div><h3>${e(i.title)}</h3><button data-do="minus" data-id="${i.sku}">−</button>　${i.qty}　<button data-do="plus" data-id="${i.sku}">+</button>　<button data-do="remove" data-id="${i.sku}">${t('移除','Remove')}</button></div><strong>${money(i.unit*i.qty)}</strong></article>`).join('')}</div><aside><h2>${t('订单小计','Subtotal')}</h2><h2>${money(total)}</h2><p>${t('模拟支付，无实际扣款或配送。','Simulated checkout. No charge or delivery.')}</p><label>${t('收货地址','Delivery address')}<select id="shipTo">${state.addresses.map(a=>`<option value="${a.id}">${e(a.name+' · '+a.detail)}</option>`).join('')}</select></label><a href="#profile">${t('添加或编辑地址','Manage addresses')} ↗</a>${state.addresses.length?`<button class="gold" data-do="checkout">${t('提交订单','Place order')}</button>`:''}</aside></div>`:`<p>${t('购物车还是空的。','Your bag is empty.')}</p><a href="#store">${t('去选购','Shop now')} ↗</a>`);
 }else if(tab==='orders'){
  main.innerHTML=heading(t('我的订单','Orders'))+(state.orders.map(o=>`<section class="order"><small>${o.id}　·　${o.created} UTC</small><h3>${statusText[o.status]}　${money(o.total)}</h3>${orderTools(o)}${o.lines.map(i=>`<div class="line"><img src="${i.image||find(i.sku)?.image||'/assets/8c05addb232f7fd9.webp'}"><span>${e(i.title||find(i.sku)?.name_zh||i.sku)} × ${i.qty}</span>${o.status==='complete'&&products.some(p=>p.slug===i.sku)?`<a href="?review=${i.sku}#review">${t('写评价','Review')} ↗</a>`:''}</div>`).join('')}</section>`).join('')||t('暂无订单','No orders yet'));
 }else if(tab==='review'){
  main.innerHTML=heading(t('分享体验','Write a review'))+`<form id="review"><select name="sku">${products.map(p=>`<option value="${p.slug}" ${q.get('review')===p.slug?'selected':''}>${e(p['name_'+lang])}</option>`).join('')}</select><select name="rating">${[5,4,3,2,1].map(n=>`<option value="${n}">${'★'.repeat(n)}</option>`).join('')}</select><textarea name="message" required maxlength="1200"></textarea><button class="gold">${t('提交评价','Submit')}</button></form>`;
 }else{
 const chosen=find(q.get('item'));
 const list=chosen?[chosen,...items.filter(p=>p!==chosen)]:items;
 main.innerHTML=heading(t('日常护理系列','Everyday care'))+`<div class="shop-filters"><input type="search" id="find" placeholder="${t('搜索商品或套装','Search products')}"><select id="sort"><option value="default">${t('推荐顺序','Featured')}</option><option value="asc">${t('价格从低到高','Price ↑')}</option><option value="desc">${t('价格从高到低','Price ↓')}</option></select></div><p id="none" hidden>${t('没有匹配的商品','No matching products')}</p><div class="shelf">${list.map((p,index)=>`<article data-price="${demoPrices[p.slug]}" data-rank="${index}" data-search="${e(p.name_zh+' '+p.name_en)}"><a href="${p.items?'/#bundles':'/product/'+p.slug}"><img src="${picture(p)}"><h3>${e(p['name_'+lang])} ↗</h3></a><p>${money(demoPrices[p.slug])}　·　${t('模拟价','Demo')}</p><button class="gold" data-cart-add="${p.slug}" ${p.stock===0?'disabled':''}>${p.stock===0?t('已售罄','Sold out'):t('加入购物车','Add to cart')}</button></article>`).join('')}</div>`;
 }
}
async function act(action,data){
 if(busy)return;
 busy=true;
 try{
  await call(action,data);
  if(action==='logout')return location.replace('/login.html');
  delete main.dataset.edit;
  location.hash=action==='cart'?'bag':['profile','address','password','delete-address'].includes(action)?'profile':action==='review'?'messages':'orders';
  if(['profile','address','password'].includes(action))alert('保存成功');
  render();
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
 if(action==='edit'){main.dataset.edit=id;render();return}
 if(action==='delete-address'){if(confirm('删除此地址？'))act(action,{id:Number(id)});return}
 const old=state.cart.find(i=>i.sku===id)?.qty||0;
 act('cart',{sku:id,qty:action==='remove'?0:old+(action==='minus'?-1:1)});
};
main.onsubmit=async ev=>{ev.preventDefault();
if(ev.target.id==='key'){
 const form=ev.target;
 const r=await fetch('/api/recovery-key',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({old:form.elements.old.value})});
 const result=await r.json();form.reset();
 form.querySelector('p').textContent=result.key?'请单独保存，改密后失效。 '+result.key:result.error;
 return;
}
const data=Object.fromEntries(new FormData(ev.target));if(ev.target.getAttribute('id')==='review')act('review',{...data,rating:Number(data.rating)});else act(ev.target.getAttribute('id'),{...data,id:Number(data.id)||null})};
async function refresh(){
 try {await call('state');render()}
 catch(error){
  main.innerHTML='<h1>购物车暂时无法加载</h1><p>请检查网络连接，稍后重试。</p><button class="gold">重新加载</button>　<a href="/login.html?next=/shop">重新登录</a>';
  main.querySelector('button').onclick=refresh;
 }
}
if(q.has('review')&&!location.hash)location.hash='review';
window.addEventListener('cartchange',ev=>{
 state.cart=ev.detail;
 if(location.hash==='#bag')render();
});
window.onhashchange=async()=>{await refresh();scrollTo(0,0)};
window.addEventListener('focus',async()=>{if(!busy&&['#messages','#orders'].includes(location.hash)){await refresh()}});
await refresh();

main.oninput=ev=>{
 if(!['find','sort'].includes(ev.target.id))return;
 const term=document.querySelector('#find').value.trim().toLowerCase();
 const direction=document.querySelector('#sort').value;
 const cards=[...main.querySelectorAll('.shelf article')];
 for(const card of cards){
   card.hidden=!card.dataset.search.toLowerCase().includes(term);
   card.style.order=direction==='default'?card.dataset.rank:String(Number(card.dataset.price)*(direction==='asc'?1:-1));
 }
 document.querySelector('#none').hidden=cards.some(card=>!card.hidden);
};
