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
export function recover(){
 if(!url.searchParams.has('recover'))return false;
 document.title='找回密码 · '+site;
 const local=['localhost','127.0.0.1'].includes(location.hostname);
 const note=merchant?(local?'输入本地商家账号，验证码将发送至关联邮箱。':'输入商家账号 admin，验证码将发送至商家预留邮箱。'):'验证码将发送至你的注册邮箱或已绑定邮箱。用户名或手机号账号需先在会员中心的账户安全中绑定邮箱。';
 form.innerHTML=`<small>KIKIBUDDY　 /　${site}</small><h1>找回密码</h1>
 <p id="hint">${note}</p>
 <label>${merchant?'商家账号':'顾客账号'}<input name="email" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="254" placeholder="${merchant?'商家账号':'用户名、手机号或邮箱'}"></label>
 <div><label for="proof">邮箱验证码</label><div class="proof-field"><input id="proof" name="key" inputmode="numeric" autocomplete="one-time-code" required maxlength="8" pattern="[0-9]{8}" placeholder="8 位数字"><button type="button" id="send-code">发送验证码</button></div></div>
 <p role="status" id="delivery-note"></p>
 <label>新密码<input type="password" autocomplete="new-password" name="password" minlength="${merchant?12:8}" maxlength="128" required placeholder="至少 ${merchant?12:8} 位"></label>
 <label>确认新密码<input type="password" autocomplete="new-password" name="repeat" required maxlength="128" placeholder="再输入一次新密码"></label>
 <button type="submit" class="gold">重置密码</button><p role="alert"></p><a>返回登录</a>`;
 form.querySelector('a').href=login.href;
 const msg=form.querySelector('[role=alert]');
 const button=form.querySelector('[type=submit]');
 const send=form.querySelector('#send-code'),status=form.querySelector('#delivery-note');
 const account=form.elements.email;
 if(merchant&&!local)account.value='admin';
 let timer;
 send.onclick=async()=>{
  if(send.disabled)return;
  account.value=account.value.trim();
  if(!account.reportValidity())return;
  send.disabled=true;status.textContent='正在申请验证码…';
  try{
   const response=await fetch('/api/email-code',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account.value.trim()})});
   const result=await response.json().catch(()=>null);
   if(!result||!(response.ok?result.message:result.error))throw Error();
   status.textContent=response.ok?result.message:result.error;
   if(!response.ok){send.disabled=false;return}
   let left=60;send.textContent='60 秒';
   timer=setInterval(()=>{
    if(!send.isConnected||--left<=0){clearInterval(timer);send.disabled=false;send.textContent='重新发送';return}
    send.textContent=left+' 秒';
   },1000);
  }catch{send.disabled=false;status.textContent='暂时无法发送，请检查网络。'}
 };
 form.onsubmit=async event=>{
  event.preventDefault();
  if(button.disabled)return;
  const {email,key,password,repeat}=Object.fromEntries(new FormData(form));
  if(password!==repeat){msg.textContent='两次输入的新密码不一致';return}
  button.disabled=true;
  msg.textContent='正在验证…';
  try{
   const r=await fetch('/api/recover',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.trim(),key:key.trim(),password,method:'email'})});
   const result=await r.json();
   if(!r.ok){msg.textContent=result.error||'重置失败，请稍后重试';return}
   if(!result.reset)throw Error();
   clearInterval(timer);
   form.innerHTML='<h1>密码已重置</h1><p role="status">请使用新密码登录。</p><a>返回登录</a>';
   form.querySelector('a').href=login.href;
  }catch{msg.textContent='未能确认重置结果，请检查网络后再登录。'}
  finally{button.disabled=false}
 };
 return true;
}
