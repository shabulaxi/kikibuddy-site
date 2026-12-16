export function securityPanel(root,merchant=false,email){
 const min=merchant?12:8;
 root.innerHTML=`<div class="security-panel">
 <h2>找回密码邮箱</h2>
 ${merchant?'<p>验证码仅发往预设商家邮箱。</p>':email?'<p id="bound"></p>':`<form id="binding">
 <label>邮箱地址<input name="email" type="email" autocomplete="email" required maxlength="254" placeholder="填写你本人的邮箱"></label>
 <label>当前密码<input name="old" type="password" autocomplete="current-password" required maxlength="128"></label>
 <button type="button" id="send-binding">发送验证码</button>
 <label>邮箱验证码<input name="code" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" required autocomplete="one-time-code" placeholder="8 位数字"></label>
 <button class="gold">确认绑定</button><p role="status"></p></form>`}
 <h2>修改密码</h2><form id="password">
 <label>原密码<input type="password" autocomplete="current-password" required maxlength="128" name="old"></label>
 <label>新密码<input type="password" autocomplete="new-password" required minlength="${min}" maxlength="128" name="password" placeholder="至少 ${min} 位"></label>
 <label>确认新密码<input type="password" autocomplete="new-password" required maxlength="128" name="repeat"></label>
 <button class="gold">修改密码</button></form>
 <a href="/login.html?recover=1">忘记密码？通过邮箱重置</a><p role="status" id="change-status"></p></div>`;
 if(!merchant&&email)root.querySelector('#bound').textContent=email;
 const binding=root.querySelector('#binding');
 if(binding){
  const send=binding.querySelector('#send-binding'),confirm=binding.querySelector('.gold');
  const status=binding.querySelector('[role=status]');
  let busy=false,remaining=0;
  async function submit(verify){
   if(busy||!binding.elements.email.reportValidity()||!binding.elements.old.reportValidity())return;
   busy=true;send.disabled=confirm.disabled=true;
   status.textContent=verify?'正在验证…':'正在发送…';
   try{
    const r=await fetch(verify?'/api/bind-email':'/api/bind-code',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(binding)))});
    const data=await r.json();
    if(!r.ok){status.textContent=data.error||'请重新登录';return}
    if(verify){location.reload();return}
    status.textContent=data.message;
    remaining=60;send.textContent='60 秒';
    const timer=setInterval(()=>{
     if(!send.isConnected||--remaining<=0){clearInterval(timer);send.disabled=busy;send.textContent='重新发送'}
     else send.textContent=remaining+' 秒';
    },1000);
   }catch{status.textContent='请求失败，请稍后再试'}
   finally{busy=false;confirm.disabled=false;send.disabled=remaining>0}
  }
  send.onclick=()=>submit(false);
  binding.onsubmit=ev=>{ev.preventDefault();ev.stopPropagation();submit(true)};
 }
 const msg=root.querySelector('#change-status');
 const form=root.querySelector('#password'),button=form.querySelector('button');
 form.onsubmit=async ev=>{
  ev.preventDefault();ev.stopPropagation();
  const {old,password,repeat}=Object.fromEntries(new FormData(form));
  if(password!==repeat){msg.textContent='两次输入的新密码不一致';return}
  if(password===old){msg.textContent='新密码不能与原密码相同';return}
  button.disabled=true;
  try{
   const r=await fetch('/api/password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({old,password})});
   if(r.status===401){location.replace('/login.html');return}
   const data=await r.json();
   if(!r.ok){msg.textContent=data.error||'修改失败';return}
   form.reset();msg.textContent='密码已修改，其他设备需要重新登录。';
  }catch{msg.textContent='未能确认操作结果，请检查网络。'}
  finally{button.disabled=false}
 };
}
