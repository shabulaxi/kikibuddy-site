const form=document.querySelector('form');
const password=form.elements.password;
document.querySelector('#show').onclick=function(){
 password.type=password.type==='password'?'text':'password';
 this.textContent=password.type==='password'?'显示':'隐藏';
};
form.onsubmit=async event=>{
 event.preventDefault();
 const button=form.querySelector('.gold');
 button.disabled=true;
 try{
  const response=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});
  if(!response.ok)throw Error((await response.json()).error);
  location.replace('/');
 }catch(error){form.querySelector('[role=alert]').textContent=error.message}
 finally{button.disabled=false}
};
