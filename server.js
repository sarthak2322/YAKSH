const express=require('express'),Database=require('better-sqlite3'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),
cookie=require('cookie-parser'),multer=require('multer'),rate=require('express-rate-limit'),path=require('path'),fs=require('fs'),crypto=require('crypto');
const SECRET=process.env.JWT_SECRET;if(!SECRET||SECRET.length<24){console.error('Set JWT_SECRET (24+ random chars)');process.exit(1)}
const db=new Database(process.env.DB_PATH||'tracker.db');
db.exec(`create table if not exists users(name text primary key,hash text,zone text,admin int);
create table if not exists docs(col text,id text,data text,primary key(col,id));
create table if not exists audit(at text,who text,bug text,change text)`);
const UP=process.env.UPLOAD_DIR||'uploads';fs.mkdirSync(UP,{recursive:true});
const upload=multer({storage:multer.diskStorage({destination:UP,filename:(q,f,cb)=>cb(null,crypto.randomUUID()+path.extname(f.originalname).toLowerCase().replace(/[^.a-z0-9]/g,''))}),
 limits:{fileSize:50e6},fileFilter:(q,f,cb)=>cb(null,/^(image|video)\//.test(f.mimetype))});
const app=express();app.set('trust proxy',1);app.use(express.json({limit:'1mb'}),cookie());
const auth=(q,r,n)=>{try{const t=jwt.verify(q.cookies.t||'',SECRET);const u=db.prepare('select * from users where name=?').get(t.n);if(!u)throw 0;q.u=u;n()}catch(e){r.status(401).json({error:'login'})}};
const adminOnly=(q,r,n)=>q.u.admin?n():r.status(403).json({error:'Super Admin only'});
app.post('/api/login',rate({windowMs:15*60e3,max:15}),(q,r)=>{
 const u=db.prepare('select * from users where name=?').get(String(q.body.name||'').toLowerCase().trim());
 if(!u||!bcrypt.compareSync(String(q.body.password||''),u.hash))return r.status(401).json({error:'Invalid username or password'});
 r.cookie('t',jwt.sign({n:u.name},SECRET,{expiresIn:'12h'}),{httpOnly:true,sameSite:'strict',secure:process.env.HTTPS==='1',maxAge:12*3600e3});r.json({ok:1})});
app.post('/api/logout',(q,r)=>{r.clearCookie('t');r.json({ok:1})});
app.get('/api/me',auth,(q,r)=>r.json({id:q.u.name,zone:q.u.zone,admin:!!q.u.admin}));
const ok=(q,r,n)=>{if(!['bugs','status'].includes(q.params.col)||(q.params.id&&!/^[a-z0-9]{3,30}$/.test(q.params.id)))return r.status(400).json({error:'bad request'});n()};
const str=(v,n)=>String(v??'').slice(0,n);
app.get('/api/db/:col',auth,ok,(q,r)=>r.json(db.prepare('select id,data from docs where col=?').all(q.params.col).map(x=>({id:x.id,...JSON.parse(x.data)}))));
app.put('/api/db/:col/:id',auth,ok,(q,r)=>{const{col,id}=q.params,b=q.body||{},now=new Date().toISOString();
 const old=db.prepare('select data from docs where col=? and id=?').get(col,id);let d;
 if(col==='status'){if(!q.u.admin)return r.status(403).json({error:'Super Admin only'});
  d={status:str(b.status,20),priority:str(b.priority,10),note:str(b.note,500),mergedInto:str(b.mergedInto,30),updatedAt:now,resolvedAt:str(b.resolvedAt,40)};
  if(d.mergedInto===id)return r.status(400).json({error:'bad merge'});
  db.prepare('insert into audit values(?,?,?,?)').run(now,q.u.name,id,JSON.stringify(d));}
 else{if(old&&!q.u.admin)return r.status(403).json({error:'Only Super Admin can edit'});
  const prev=old?JSON.parse(old.data):{};
  d={title:str(b.title,200),desc:str(b.desc,5000),module:str(b.module,40),severity:str(b.severity,10),
   zone:q.u.admin?str(b.zone,40):q.u.zone,by:prev.by||q.u.name,createdAt:prev.createdAt||now,
   media:(Array.isArray(b.media)?b.media:[]).slice(0,10).filter(m=>/^\/uploads\/[\w.-]+$/.test(m.url||'')).map(m=>({id:str(m.id,80),url:m.url,type:m.type==='video'?'video':'image'}))};
  if(!d.title||!d.desc)return r.status(400).json({error:'title and description required'})}
 db.prepare('insert or replace into docs values(?,?,?)').run(col,id,JSON.stringify(d));r.json({ok:1})});
app.delete('/api/db/:col/:id',auth,adminOnly,ok,(q,r)=>{db.prepare('delete from docs where col=? and id=?').run(q.params.col,q.params.id);r.json({ok:1})});
app.post('/api/upload',auth,upload.single('file'),(q,r)=>q.file?r.json({id:q.file.filename,url:'/uploads/'+q.file.filename}):r.status(400).json({error:'Only image/video up to 50 MB'}));
app.get('/api/audit',auth,adminOnly,(q,r)=>r.json(db.prepare('select * from audit order by at desc limit 500').all()));
app.use('/uploads',auth,(q,r,n)=>{r.set('X-Content-Type-Options','nosniff');n()},express.static(UP));
app.use(express.static(path.join(__dirname,'public')));
app.listen(process.env.PORT||3000,()=>console.log('YAKSH tracker on port '+(process.env.PORT||3000)));
