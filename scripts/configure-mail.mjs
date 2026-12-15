import { readFile, writeFile, rename } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';

const pass=process.env.KIKI_SETUP_CODE;
const user='2559972398@qq.com';
if(!/^[a-zA-Z0-9]{8,64}$/.test(pass || '')) throw Error('Invalid QQ SMTP authorization code.');
const mail=nodemailer.createTransport({host:'smtp.qq.com',port:465,secure:true,auth:{user,pass},connectionTimeout:12000,socketTimeout:20000});
try {
  await mail.sendMail({from:user,to:user,subject:'KikiBuddy · 邮箱连接测试',text:'商店已连接 QQ SMTP。这是一封由本机配置向导发送的测试通知。'});
  const dest=new URL('../.env',import.meta.url);
  let previous='';
  try { previous=await readFile(dest,'utf8'); } catch(e) { if(e.code!=='ENOENT') throw e; }
  const filtered=previous.split(/\r?\n/).filter(l=>!/^\s*(?:export\s+)?SMTP_(HOST|PORT|USER|PASS|SECURE)\s*=/.test(l)).join('\n').trimEnd();
  const temp=new URL('../.env.'+randomUUID(),import.meta.url);
  await writeFile(temp,filtered+'\nSMTP_HOST=smtp.qq.com\nSMTP_PORT=465\nSMTP_USER='+user+'\nSMTP_PASS='+pass+'\n',{mode:0o600,flag:'wx'});
  await rename(temp,dest);
  console.log('QQ SMTP 已接受测试邮件，配置已保存。请查看收件箱。');
} catch(error) {
  console.error('配置未保存。请核对授权码、QQ 邮箱 SMTP 开关和网络连接。',error.code || '');
  process.exitCode=1;
}
