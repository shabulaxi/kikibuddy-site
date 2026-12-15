import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
await mkdir('site',{recursive:true});
for(const file of ['login.html','market.css'])await cp(file,'site/'+file);
for(const file of ['recovery.js','security.js'])await cp('../src/'+file,'site/'+file);
await cp('../src/styles.css','site/styles.css');
for(const name of ['assets','fonts'])await cp('../public/'+name,'site/'+name,{recursive:true});
const login=await readFile('login.js','utf8');
await writeFile('site/login.js',login
 .replace(/预览未能连接商家服务。[^']+/, '商家服务暂时不可用，请稍后重试。')
 .replace(/当前预览来源被拒绝。[^']+/, '请在商家站点直接登录。')
 .replace('请在电脑浏览器中打开后台并允许本站 Cookie。','请允许本站 Cookie 并重试。'));
await writeFile('site/_headers','/*\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Robots-Tag: noindex, nofollow\n');
