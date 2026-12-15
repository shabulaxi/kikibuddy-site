export function securityPanel(root,merchant=false){
 const min=merchant?12:8;
 root.innerHTML=`<div class="security-panel">
 <h2>修改密码</h2><form id="password">
 <label>原密码<input type="password" autocomplete="current-password" required maxlength="128" name="old"></label>
 <label>新密码<input type="password" autocomplete="new-password" required minlength="${min}" maxlength="128" name="password" placeholder="至少 ${min} 位"></label>
 <label>确认新密码<input type="password" autocomplete="new-password" required maxlength="128" name="repeat"></label>
 <button class="gold">修改密码</button></form>
 <details><summary>生成或替换一次性恢复码</summary>
 <p>仅在忘记密码时使用，生成新码会立即作废旧码。</p>
 <form id="key"><label>当前密码<input type="password" autocomplete="current-password" name="old" required maxlength="128"></label>
 <button class="gold">生成新恢复码</button></form></details>
 <p role="status" aria-live="polite"></p><output class="security-code"></output>
 </div>`;
 const msg=root.querySelector('[role=status]'),out=root.querySelector('output');
 const buttons=root.querySelectorAll('button');
 for(const form of root.querySelectorAll('form'))form.onsubmit=async ev=>{
  ev.preventDefault();ev.stopPropagation();
  const change=form.id==='password';
  const {old,password,repeat}=Object.fromEntries(new FormData(form));
  if(change&&password!==repeat){msg.textContent='两次输入的新密码不一致';return}
  if(change&&password===old){msg.textContent='新密码不能与原密码相同';return}
  buttons.forEach(b=>b.disabled=true);
  msg.textContent='正在验证…';
  try{
   const r=await fetch(change?'/api/password':'/api/recovery-key',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({old,password})});
   if(r.status===401){location.replace('/login.html');return}
   const data=await r.json();
   if(!r.ok){msg.textContent=data.error||'验证失败，请重试';return}
   if(!data.key)throw Error();
   root.querySelectorAll('form').forEach(f=>f.reset());
   msg.textContent=(change?'密码已修改，其他设备需要重新登录。':'已生成新恢复码。')+'请立即保存以下一次性恢复码，旧码已失效。';
   out.textContent=data.key;
   out.scrollIntoView({block:'nearest'});
  }catch{msg.textContent='未能确认操作结果，请检查网络。'}
  finally{buttons.forEach(b=>b.disabled=false)}
 };
}
