import {db,hosted} from './shop-db.mjs';
import {products} from '../src/data/products.js';
import {demoPrices} from '../src/data/demo-prices.js';
import {bundles} from '../src/data/bundles.js';
import {randomBytes,createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {renderPage} from './pages.mjs';

const folder=process.env.KIKI_DATABASE?dirname(resolve(process.env.KIKI_DATABASE)):fileURLToPath(new URL('../.local/',import.meta.url));
db.prepare('ATTACH DATABASE ? AS inventory').run(hosted ? ':memory:' : resolve(folder,'products.sqlite'));
db.exec('CREATE TABLE IF NOT EXISTS inventory.goods(sku TEXT PRIMARY KEY, info TEXT, cents INTEGER, stock INTEGER, active INTEGER); CREATE TABLE IF NOT EXISTS inventory.photos(id TEXT PRIMARY KEY, mime TEXT, bytes BLOB)');
if(!db.prepare('PRAGMA table_info(accounts)').all().some(c=>c.name==='admin')) db.exec('ALTER TABLE accounts ADD COLUMN admin INTEGER DEFAULT 0');
for(const p of products) db.prepare('INSERT OR IGNORE INTO inventory.goods VALUES(?,?,?,?,1)').run(p.slug,JSON.stringify(p),demoPrices[p.slug],100);
export function goods(all=false){
 return db.prepare('SELECT * FROM inventory.goods '+(all?'':'WHERE active=1')+' ORDER BY rowid DESC').all().map(r=>({...JSON.parse(r.info),stock:r.stock,cents:r.cents,active:r.active}));
}
export function inventory(){
 const rows=goods(true);
 const kits=bundles.map(b=>({...b,cents:demoPrices[b.slug],image:rows.find(p=>p.slug===b.items[0]).image,stock:Math.min(...b.items.map(s=>rows.find(p=>p.slug===s&&p.active)?.stock||0))}));
 return new Map([...rows,...kits].map(p=>[p.slug,p]));
}
export function debit(lines,catalog){
 const update=db.prepare('UPDATE inventory.goods SET stock=stock-? WHERE sku=? AND active=1 AND stock>=?');
 for(const {sku,qty} of lines){
   for(const id of catalog.get(sku).items||[sku]) if(!update.run(qty,id,qty).changes) throw Object.assign(Error('库存不足或已下架，请调整购物袋'),{status:409});
 }
}
export function save(data){
 const bad=()=>{throw Object.assign(Error('请检查名称、售价、库存或图片格式'),{status:400})};
 const sku=data.slug||'care-'+randomBytes(6).toString('hex');
 const old=goods(true).find(p=>p.slug===sku);
 if(data.slug&&!old) bad();
 if(old&&old.stock!==data.expectedStock)throw Object.assign(Error('库存已变化，请重新打开商品后编辑'),{status:409});
 const {cents,stock,active}=data;
 if(!Number.isInteger(cents)||cents<1||cents>99999999||!Number.isInteger(stock)||stock<0||stock>999999) bad();
 const clean=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[<>]/.test(v))bad();return v.trim()};
 const title=clean(data.title,60), description=clean(data.description,300);
 let image=old?.image;
 const uploads=data.photos||[];
 if(!Array.isArray(uploads)||uploads.length>4)bad();
 const gallery=[];
 for(const photo of uploads){
   const match=/^data:image\/(jpeg|png|webp);base64,([a-z0-9+/=]+)$/i.exec(photo);
   if(!match) bad();
   const bytes=Buffer.from(match[2],'base64');
   if(bytes.length>2097152||bytes.length<12) bad();
   const id=randomBytes(16).toString('hex');
   db.prepare('INSERT INTO inventory.photos VALUES(?,?,?)').run(id,'image/'+match[1],bytes);
   gallery.push('/photo/'+id);
 }
 image=gallery[0]||image;
 if(!image)bad();
 const p={slug:sku,category:{key:'care',zh:'护理',en:'Care'},points:[],specs:[],usage:[],notes:[],...old,image,name_zh:title,name_en:clean(data.english||title,80),tagline_zh:description,tagline_en:clean(data.subtitle||description,400)};
 if(data.category==='care'||data.category==='grooming')p.category=data.category==='care'?{key:'care',zh:'护理',en:'Care'}:{key:'grooming',zh:'洗护',en:'Grooming'};
 else if(data.category){
  const cat=db.prepare('SELECT * FROM categories WHERE id=?').get(Number(data.category));
  if(!cat)bad();
  p.category={key:'custom-'+cat.id,zh:cat.name,en:cat.name};
 }
 if(gallery.length){p.lifestyle=image;p.gallery=gallery}
 db.prepare('INSERT OR REPLACE INTO inventory.goods VALUES(?,?,?,?,?)').run(sku,JSON.stringify(p),cents,stock,active?1:0);
}
export function session(req){
 const token=/(?:^|; *)kiki_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];
 return token&&db.prepare('SELECT uid FROM sessions JOIN accounts ON accounts.id=sessions.uid WHERE token=? AND expires>?').get(createHash('sha256').update(token).digest('hex'),Date.now());
}
export function gate(req,res,staticHandler,api){
 const path=(req.url||'/').split('?')[0];
 const user=session(req);
 res.setHeader('Cache-Control','private, no-store');
 const reply=(type,body,status=200)=>{res.writeHead(status,{'Content-Type':type,'X-Content-Type-Options':'nosniff'});res.end(body)};
 const redirect=url=>{res.writeHead(302,{Location:url});res.end()};
 if(/^\/(?:api\/)?admin(?:[./]|$)/i.test(path))return reply('text/plain','Not found',404);
 if(path==='/favicon.ico')return reply('image/x-icon','',204);
 if(path.startsWith('/api/')){
   if(!user&&!['/api/login','/api/register','/api/email-code','/api/recover'].includes(path))return reply('application/json','{"error":"请重新登录"}',401);
   return api(req,res,path);
 }
 if(['/login.html','/login.js','/recovery.js','/market.css','/styles.css','/assets/8c05addb232f7fd9.webp'].includes(path)||/^\/fonts\/[\w.-]+\.woff2$/.test(path))return staticHandler(req,res);

 if(!user)return redirect('/login.html?next='+encodeURIComponent(req.url));

 if(path.startsWith('/photo/')){
  const photo=db.prepare('SELECT * FROM inventory.photos WHERE id=?').get(path.slice(7));
  return photo?reply(photo.mime,photo.bytes):reply('text/plain','Missing',404);
 }
 const js=code=>reply('text/javascript; charset=utf-8',code);
 if(path==='/data/bundles.js')return js('export const bundles='+JSON.stringify(bundles.filter(b=>b.items.every(id=>goods().some(p=>p.slug===id)))));
 if(path==='/data/reviews.js'){
   const reviews=db.prepare("SELECT sku,rating,message FROM reviews WHERE status='approved' ORDER BY id DESC").all().map(r=>({productSlug:r.sku,rating:r.rating,text_zh:r.message,text_en:r.message,author:'KikiBuddy 会员'}));
   return js('export const reviews='+JSON.stringify(reviews));
 }
 if(path==='/data/products.js')return js('export const products='+JSON.stringify(goods())+";export function relatedProductsFor(currentProduct, catalog=products){const seen=new Set([currentProduct?.slug]);return catalog.filter(p=>p?.slug&&!seen.has(p.slug)&&seen.add(p.slug))}" );
 if(path==='/data/demo-prices.js')return js('export const demoPrices='+JSON.stringify(Object.fromEntries([...inventory()].map(([id,p])=>[id,p.cents])))+";export const money=cents=>'¥'+(cents/100).toFixed(2)" );
 if(path.startsWith('/product/')){
   const p=goods().find(p=>path.replace(/\/$/,'')==='/product/'+p.slug);
   return p?reply('text/html; charset=utf-8',renderPage({title:p.name_zh,description:p.tagline_zh})):reply('text/plain; charset=utf-8','商品已下架',404);
 }
 if(path==='/shop'||path==='/shop/')req.url=req.url.replace(/^\/shop\/?/,'/shop.html');
 return staticHandler(req,res);
}
