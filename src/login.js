import {recover,registered} from './recovery.js';
if(!recover()){
const form=document.querySelector('#auth'), password=form.elements.password;
const message=form.querySelector('[role=alert]');
let register=false;
document.querySelector('#switch').onclick=function(){
 register=!register;
 document.querySelector('#confirm').hidden=!register;
 form.elements.repeat.required=register;
 password.autocomplete=register?'new-password':'current-password';
 form.querySelector('h1').textContent=register?'创建账号':'欢迎回来';
 form.querySelector('.gold').textContent=register?'创建账号':'登录';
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
  const r=await fetch(register?'/api/register':'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:form.elements.email.value,password:password.value,remember:form.elements.remember.checked})});
  const data=await r.json();
  if(!r.ok){message.textContent=data.error;return}

  const target=new URL(new URLSearchParams(location.search).get('next')||'/',location.origin);

  const next=target.origin===location.origin?target.href:'/';
  if(data.key)return registered(data.key,next);
  location.replace(next);
 }catch{message.textContent='连接失败，请稍后再试'}finally{button.disabled=false}
};

form.querySelector('.gold').disabled=false;
if(form.querySelector('#switch'))form.querySelector('#switch').disabled=false;
}
