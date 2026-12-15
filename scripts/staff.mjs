import './catalog.mjs';
import {db,atomic} from './shop-db.mjs';

// Only migrate previously authorized accounts once. Customer password changes
// and recovery requests never update the merchant credential.
atomic(()=>{
 const migrated=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='staff'").get();
 db.exec(`CREATE TABLE IF NOT EXISTS staff(
   id INTEGER PRIMARY KEY,login TEXT UNIQUE NOT NULL,hash TEXT NOT NULL,salt TEXT NOT NULL
 );
 CREATE TABLE IF NOT EXISTS staff_sessions(
   digest TEXT PRIMARY KEY,staff_id INTEGER REFERENCES staff,expires INTEGER NOT NULL
 );`);
 if(!migrated)db.exec(`INSERT INTO staff(login,hash,salt)
   SELECT email,hash,salt FROM accounts WHERE admin=1 AND disabled=0`);
});

if(!db.prepare('PRAGMA table_info(staff)').all().some(c=>c.name==='recovery'))db.exec('ALTER TABLE staff ADD COLUMN recovery TEXT');
