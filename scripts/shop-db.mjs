import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';

export const recipient = '2559972398@qq.com';
export const hosted = !!process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.KIKI_CLOUD === '1';
const path = hosted ? ':memory:' : process.env.KIKI_DATABASE || fileURLToPath(new URL('../.local/shop.sqlite', import.meta.url));
if (!hosted) mkdirSync(dirname(resolve(path)), { recursive: true });
export const db = new DatabaseSync(path);
db.exec(`
  PRAGMA journal_mode=WAL;
  PRAGMA busy_timeout=5000;
  PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, hash TEXT NOT NULL, salt TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid INTEGER REFERENCES accounts, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS cart(uid INTEGER REFERENCES accounts, sku TEXT, qty INTEGER NOT NULL CHECK(qty BETWEEN 1 AND 99), PRIMARY KEY(uid,sku));
  CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, uid INTEGER REFERENCES accounts, lines TEXT NOT NULL, total INTEGER NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS subscriptions(email TEXT PRIMARY KEY, created TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS inquiries(id INTEGER PRIMARY KEY, name TEXT, contact TEXT, sku TEXT, message TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY, uid INTEGER REFERENCES accounts, sku TEXT, rating INTEGER, message TEXT, status TEXT DEFAULT 'pending');
  CREATE TABLE IF NOT EXISTS outbox(id INTEGER PRIMARY KEY, subject TEXT, body TEXT, status TEXT DEFAULT 'queued', attempts INTEGER DEFAULT 0, retry INTEGER DEFAULT 0);
`);
export function atomic(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const result = fn(); db.exec('COMMIT'); return result; }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}
export function queueMail(subject, body) {
  db.prepare('INSERT INTO outbox(subject,body) VALUES(?,?)').run(subject,body);
}
const envPath = fileURLToPath(new URL('../.env', import.meta.url));
function mailConfig() {
  let saved = {};
  try { saved = parseEnv(readFileSync(envPath,'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const config = { ...saved, ...process.env };
  if (!config.SMTP_PASS) return null;
  const user = config.SMTP_USER || recipient;
  const port = Number(config.SMTP_PORT || 465);
  const transport = nodemailer.createTransport({
    host: config.SMTP_HOST || 'smtp.qq.com', port, secure: port === 465 || config.SMTP_SECURE === 'true',
    requireTLS: true, auth: {user, pass:config.SMTP_PASS}, connectionTimeout:12000, socketTimeout:30000
  });
  return { user,transport };
}
let active = false;
export async function deliverMail() {
  if (active || !db.prepare("SELECT 1 FROM outbox WHERE status <> 'sent' AND retry<=? LIMIT 1").get(Date.now())) return;
  const config = mailConfig();
  if (!config) return;
  const { user,transport } = config;
  active = true;
  try {
    for (let i = 0; i < 10; i++) {
      const now = Date.now();
      const row = atomic(() => {
        const mail = db.prepare("SELECT * FROM outbox WHERE status <> 'sent' AND retry <= ? ORDER BY id LIMIT 1").get(now);
        if (mail) db.prepare('UPDATE outbox SET retry=?, attempts=attempts+1 WHERE id=?').run(now+120000,mail.id);
        return mail;
      });
      if (!row) break;
      try {
        await transport.sendMail({from:user, to:recipient, subject:row.subject, text:row.body, messageId:'<kiki-'+row.id+'@'+user.split('@').pop()+'>'});
        db.prepare("UPDATE outbox SET status='sent',body='' WHERE id=?").run(row.id);
      } catch {
        db.prepare("UPDATE outbox SET status='retry',retry=? WHERE id=?").run(now+Math.min(3600000,30000*2**Math.min(row.attempts,7)),row.id);
        console.warn('SMTP delivery deferred for notification', row.id);
        break;
      }
    }
  } finally { active = false; }
}
if (!hosted) setInterval(() => deliverMail().catch(console.error),15000).unref();
