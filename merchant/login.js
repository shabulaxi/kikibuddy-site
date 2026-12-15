import {recover} from './recovery.js';
if(!recover()){
const form=document.querySelector('form');
const password=form.elements.password;
document.querySelector('#show').onclick=function(){
 password.type=password.type==='password'?'text':'password';
 this.textContent=password.type==='password'?'显示':'隐藏';
};
const feedback=form.querySelector('[role=alert]');
const button=form.querySelector('[type=submit]');
const unavailable='预览未能连接商家服务。请在运行后台的电脑浏览器中打开 http://127.0.0.1:5187/ 登录。';
form.onsubmit=async event=>{
 event.preventDefault();
 if(button.disabled)return;
 button.disabled=true;
 button.textContent='登录中…';
 feedback.textContent='';
 try{
  const response=await fetch('./api/login',{
   method:'POST',credentials:'same-origin',redirect:'error',
   headers:{'Content-Type':'application/json','Accept':'application/json'},
   body:JSON.stringify(Object.fromEntries(new FormData(form))),
   signal:AbortSignal.timeout?.(15000)
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok){
   const fallback={
    401:'登录未通过，请检查商家账号和密码。',
    403:'当前预览来源被拒绝。请在电脑浏览器打开 http://127.0.0.1:5187/ 登录。',
    429:'尝试次数过多，请一分钟后再试。'
   }[response.status]||unavailable;
   feedback.textContent=typeof data?.error==='string'?data.error:fallback;
   if(response.status===401&&data?.error)feedback.textContent+=' 请使用商家账号及对应的密码。';
   return;
  }
  if(data?.ok!==true){feedback.textContent=unavailable;return}
  // Verify that the preview retained the session before navigating.
  const check=await fetch('./admin.js',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout?.(10000)});
  if(!check.ok||!check.headers.get('content-type')?.includes('javascript')){
   feedback.textContent='未能保持登录状态。请在电脑浏览器中打开后台并允许本站 Cookie。';
   return;
  }
  location.replace('./');
 }catch{
  feedback.textContent=unavailable;
 }finally{
  button.disabled=false;
  button.textContent='登录工作台';
 }
};

form.querySelector('.gold').disabled=false;
if(form.querySelector('#switch'))form.querySelector('#switch').disabled=false;
}
