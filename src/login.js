const merchant=new URLSearchParams(location.search).has('merchant');
if(merchant){
 document.querySelector('h1').textContent='商家登录';
 document.querySelector('small:last-of-type')?.setAttribute('lang','en');
 document.querySelector('#switch').hidden=true;
 document.querySelector('#switch').style.display='none';
 document.querySelector('form small').textContent='KIKIBUDDY / MERCHANT';
}
const form=document.querySelector('#auth'), password=form.elements.password;
const message=form.querySelector('[role=alert]');
const recovery=new URLSearchParams(location.search).has('recover');
if(recovery){
 form.querySelector('h1').textContent='重设密码';
 form.querySelector('.gold').textContent='确认重设';
 form.querySelector('#switch').style.display='none';
 form.querySelector('a').outerHTML='<label>恢复码<input required name="key" placeholder="账户页预先生成的一次性恢复码"></label><a href="/login.html">返回登录</a>';
 password.placeholder='输入新密码';
 password.autocomplete='new-password';
}
let register=false;
document.querySelector('#switch').onclick=function(){
 register=!register;
 document.querySelector('#confirm').hidden=!register;
 form.elements.repeat.required=register;
 password.autocomplete=register?'new-password':'current-password';
 form.querySelector('h1').textContent=register?'创建账号':'欢迎回来';
 form.querySelector('.gold').textContent=register?'注册并进入':'登录';
 this.textContent=register?'已有账号？去登录':'没有账号？立即注册';
 message.textContent='';
};
document.querySelector('#show').onclick=function(){
 password.type=password.type==='password'?'text':'password';
 this.textContent=password.type==='password'?'显示':'隐藏';
};
form.onsubmit=async ev=>{
 ev.preventDefault();
 if(register&&password.value!==form.elements.repeat.value){message.textContent='两次密码不一致';return}
 const button=form.querySelector('.gold');
 button.disabled=true;
 try{
  const r=await fetch(recovery?'/api/recover':register?'/api/register':'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:form.elements.key?.value,merchant,email:form.elements.email.value,password:password.value,remember:form.elements.remember.checked})});
  const data=await r.json();
  if(!r.ok){message.textContent=data.error;return}
  if(data.reset){location.replace('/login.html');return}
  const target=new URL(new URLSearchParams(location.search).get('next')||'/',location.origin);
  if(merchant)return location.replace('/admin.html');
  location.replace(target.origin===location.origin?target.href:'/');
 }catch{message.textContent='连接失败，请稍后再试'}finally{button.disabled=false}
};
