import './catalog.mjs';
import {db} from './shop-db.mjs';
import {createInterface} from 'node:readline/promises';
const prompt=createInterface({input:process.stdin,output:process.stdout});
const account=(process.argv[2]||await prompt.question('输入已注册的管理员账号（用户名、手机号或邮箱）> ')).trim().toLowerCase();
prompt.close();
const result=db.prepare('UPDATE accounts SET admin=1 WHERE email=?').run(account);
console.log(result.changes?'管理员权限已开通，请打开 /admin.html':'找不到账号，请先在网站注册。');
