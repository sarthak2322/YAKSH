// Usage: node adduser.js <username> <password> <ZoneName|ADMIN>   (re-run to reset a password)
const Database=require('better-sqlite3'),bcrypt=require('bcryptjs');const[,,n,p,z]=process.argv;
if(!n||!p||!z){console.log('Usage: node adduser.js <username> <password> <ZoneName|ADMIN>');process.exit(1)}
const db=new Database(process.env.DB_PATH||'tracker.db');
db.exec('create table if not exists users(name text primary key,hash text,zone text,admin int)');
const a=z.toUpperCase()==='ADMIN';db.prepare('insert or replace into users values(?,?,?,?)').run(n.toLowerCase(),bcrypt.hashSync(p,12),a?null:z,a?1:0);
console.log('Saved',n,a?'(Super Admin)':'(zone '+z+')');
