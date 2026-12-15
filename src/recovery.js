const url=new URL(location.href);
const merchant=document.documentElement.classList.contains('merchant-login');
const site=merchant?'商家后台':'顾客商城';
const form=document.querySelector('#auth');
const link=document.querySelector('[data-forgot]');
const login=new URL(url);
login.searchParams.delete('recover');
if(link){
 const forgot=new URL(login);
 forgot.searchParams.set('recover','1');
 link.href=forgot.href;
}
function showCode(code,reset,next){
 form.reset();
 form.innerHTML=`<small>KIKIBUDDY　 /　${site}</small>
 <h1>${reset?'密码已重置':'注册成功'}</h1>
 <p>请保存你的${site}一次性恢复码。忘记密码时，用它验证身份。${reset?'旧恢复码和原登录状态已失效。':''}</p>
 <label>新恢复码<textarea readonly spellcheck="false" autocomplete="off" rows="2" name="backup"></textarea>
 <button type="button" class="copy-key">复制恢复码</button>
 <p role="status">此码只显示一次，请保存在安全的地方。</p>
 <a class="gold">${reset?'返回登录':'进入商城'}</a>`;
 form.onsubmit=event=>event.preventDefault();
 form.elements.backup.value=code;
 form.querySelector('a').href=next;
 form.querySelector('.copy-key').onclick=async()=>{
  const status=form.querySelector('[role=status]');
  try{await navigator.clipboard.writeText(code);status.textContent='已复制，请妥善保存。'}
  catch{form.elements.backup.select();status.textContent='已选中，请手动复制。'}
 };
 window.addEventListener('pagehide',()=>{if(form.elements.backup)form.elements.backup.value='';},{once:true});
}
export function registered(code,next){showCode(code,false,next)}
export function recover(){
 if(!url.searchParams.has('recover'))return false;
 document.title='找回密码 · '+site;
 const local=['localhost','127.0.0.1'].includes(location.hostname);
 const note=merchant?(local?'请使用本地商家账号及其独立恢复码。':'请使用商家账号 admin 和公网商家恢复码。'):'请使用注册时保存的恢复码，或在「会员中心 → 账户安全」生成的最新恢复码。';
 form.innerHTML=`<small>KIKIBUDDY　 /　${site}</small><h1>找回密码</h1>
 <p>${note}</p>
 <label>${merchant?'商家账号':'顾客账号'}<input name="email" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="254" placeholder="${merchant?'商家账号':'用户名、手机号或邮箱'}"></label>
 <label>一次性恢复码<input name="key" autocomplete="off" autocapitalize="none" spellcheck="false" required maxlength="80" placeholder="粘贴完整恢复码"></label>
 <label>新密码<input type="password" autocomplete="new-password" name="password" minlength="${merchant?12:8}" maxlength="128" required placeholder="至少 ${merchant?12:8} 位"></label>
 <label>确认新密码<input type="password" autocomplete="new-password" name="repeat" required maxlength="128" placeholder="再输入一次新密码"></label>
 <button type="submit" class="gold">重置密码</button><p role="alert"></p><a>返回登录</a>`;
 form.querySelector('a').href=login.href;
 const msg=form.querySelector('[role=alert]');
 const button=form.querySelector('button');
 form.onsubmit=async event=>{
  event.preventDefault();
  if(button.disabled)return;
  const {email,key,password,repeat}=Object.fromEntries(new FormData(form));
  if(password!==repeat){msg.textContent='两次输入的新密码不一致';return}
  button.disabled=true;
  msg.textContent='正在验证…';
  try{
   const r=await fetch('/api/recover',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.trim(),key:key.trim(),password})});
   const result=await r.json();
   if(!r.ok){msg.textContent=result.error||'重置失败，请稍后重试';return}
   if(!result.reset||!result.key)throw Error();
   showCode(result.key,true,login.href);
  }catch{msg.textContent='未能确认重置结果，请检查网络后再登录。'}
  finally{button.disabled=false}
 };
 return true;
}
