import { authorized, execute } from '../../scripts/merchant-bridge.mjs';
import { getStore } from '@netlify/blobs';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { db, atomic, hosted } from '../../scripts/shop-db.mjs';
import { shopApi } from '../../scripts/shop-api.mjs';
import { gate } from '../../scripts/catalog.mjs';
import { pages, renderPage } from '../../scripts/pages.mjs';

export const config = {
  path: ['/', '/index.html', '/shop', '/shop/', '/shop.html', '/api/*', '/product/*', '/concept/*', '/policies/*', '/data/reviews.js','/data/products.js','/data/bundles.js','/data/demo-prices.js','/photo/*'],
  preferStatic: false
};

// A single versioned snapshot keeps a demo order and its stock change atomic.
const tables = ['accounts','sessions','cart','orders','subscriptions','inquiries','reviews',
  'outbox','addresses','activity','categories','inventory.goods'];
function snapshot() {
  return Object.fromEntries(tables.map(name => [name, db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all()]));
}
const seed = snapshot();
function restore(data) {
  atomic(() => {
    db.exec('DELETE FROM inventory.photos');
    for (const name of tables.slice().reverse()) db.exec('DELETE FROM '+name);
    for (const name of tables) {
      const rows = data[name];
      if (!rows.length) continue;
      const columns = db.prepare('SELECT * FROM '+name+' LIMIT 0').columns().map(c=>c.name);
      const insert = db.prepare('INSERT INTO '+name+' VALUES('+columns.map(()=>'?').join(',')+')');
      for (const row of rows) insert.run(...columns.map(k=>row[k]??null));
    }
  });
}
async function html(req,res) {
  const path = req.url.split('?')[0].replace(/\/$/,'');
  const file = ['', '/index.html'].includes(path) ? 'index' :
    ['/shop','/shop.html'].includes(path) ? 'shop' : null;
  const page = pages.find(p=>p.path===path);
  if (!file && !page) { res.writeHead(404,{}); return res.end('Not found'); }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
  res.end(file ? await readFile('src/'+file+'.html','utf8') : renderPage(page));
}
async function run(request,context,store) {
  if (!hosted) throw Error('Cloud mode required');
  const url = new URL(request.url);
  url.pathname = url.pathname.replace(/^(\/product\/[^/]+|\/policies\/[^/]+|\/concept\/[^/]+)\/index\.html$/, '$1');
  const method = request.method;
  const bytes = Buffer.from(await request.arrayBuffer());
  const bridge=url.pathname==='/api/merchant-bridge';
  if(bridge && (method!=='POST'||!authorized(request,bytes)))return new Response('Not found',{status:404});
  if (bytes.length>(bridge?4200000:12000)) return Response.json({error:'表单过长'},{status:413});
  const headers = {...Object.fromEntries(request.headers),host:url.host};
  const anonymous = !bridge && !headers.cookie?.includes('kiki_session=') && !['/api/register','/api/email-code','/api/recover','/api/login'].includes(url.pathname);
  for (let i=0;i<3;i++) {
    const prior = anonymous ? null : await store.getWithMetadata('shop-v1',{type:'json'});
    restore(prior ? prior.data : seed);
    const req = Object.assign(Readable.from([bytes]),{url:url.pathname+url.search,method,headers,codeStore:store,socket:{remoteAddress:context.ip}});
    const out = new Headers();
    let status=200, body;
    out.set('Cache-Control','private, no-store');
    if(bridge){
      let op;
      try{
        op=JSON.parse(bytes);
        body=JSON.stringify(execute(op));
        out.set('Content-Type','application/json');
      }catch(err){
        return Response.json({error:err.status?err.message:'操作失败，请核对内容'},{status:err.status||400});
      }
      if(op.action==='list')return new Response(body,{headers:out});
      if(op.action==='save'){
        for(const row of db.prepare('SELECT * FROM inventory.photos').all()){
          await store.set('images/'+row.id,new Uint8Array(row.bytes),{metadata:{mime:row.mime},onlyIfNew:true});
        }
      }
    }else if(/^\/photo\/[a-f0-9]{32}$/.test(url.pathname)){
      const image=await store.getWithMetadata('images/'+url.pathname.slice(7),{type:'arrayBuffer'});
      if(!image)return new Response('Missing',{status:404});
      out.set('Content-Type',image.metadata.mime);
      out.set('X-Content-Type-Options','nosniff');
      return new Response(image.data,{headers:out});
    }else await gate(req,{
      setHeader:(k,v)=>out.set(k,v),
      writeHead(code,h){ status=code; for(const [k,v] of Object.entries(h)) out.set(k,v); },
      end(value){ body=value; }
    },html,shopApi);
    if (!anonymous && !['/api/email-code','/api/bind-code'].includes(url.pathname) && method==='POST' && url.pathname.startsWith('/api/') && status<300) {
      const result=await store.setJSON('shop-v1',snapshot(),prior?{onlyIfMatch:prior.etag}:{onlyIfNew:true});
      if (!result.modified) continue;
    }
    return new Response(method==='HEAD'?null:body,{status,headers:out});
  }
  return Response.json({error:'数据刚刚更新，请重试'},{status:409});
}
// Serialize the in-memory SQLite connection. ETags protect writes across instances.
let pending = Promise.resolve();
export function handle(request,context,store) {
  const task = pending.then(()=>run(request,context,store));
  pending = task.catch(()=>{});
  return task;
}
export default async function handler(request,context) {
  try {
    return await handle(request,context,getStore({name:'kiki-store',consistency:'strong'}));
  } catch (error) {
    console.error('Store failed',error.name,error.code);
    return Response.json({error:'商城暂时不可用，请稍后重试'},{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
