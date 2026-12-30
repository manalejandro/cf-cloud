import { schemaSteps, ensureSchema } from '../lib/cloud-schema.ts';
import assert from 'node:assert/strict';
import { readFile,mkdtemp,readdir } from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import { resolve,join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID,randomBytes,scryptSync,createHash,createHmac } from 'node:crypto';
import { Miniflare,convertV4MiniflareOptions } from 'miniflare';
const root=resolve('.cloudflare/output/v1/workers/default'),base='http://localhost';
const temp=await mkdtemp(join(tmpdir(),'cfcloud-test-'));process.env.TMPDIR=temp;
const adminEmail='admin@example.invalid',adminPw=randomBytes(24).toString('hex'),salt=randomBytes(16),hash=scryptSync(adminPw,salt,32,{N:32768,r:8,p:3,maxmem:64*1024*1024}),jwtSecret=randomBytes(32).toString('hex');
const mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port:0,cf:false,modules:[resolve(root,'bundle/index.js'),...readdirSync(resolve(root,'bundle'),{recursive:true}).filter(p=>typeof p==='string'&&p.endsWith('.js')&&p!=='index.js').map(p=>resolve(root,'bundle',p))].map(path=>({type:'ESModule',path})),modulesRoot:resolve(root,'bundle'),compatibilityDate:'2026-12-28',compatibilityFlags:['nodejs_compat'],
 d1Databases:{DB:'cf-cloud-test-db',FRESH_DB:'cf-cloud-fresh-test-db',V3_DB:'cf-cloud-v3-test-db'},r2Buckets:{FILES:'cf-cloud-test-files'},d1Persist:false,r2Persist:false,
 bindings:{JWT_SECRET:jwtSecret,ADMIN_EMAIL:adminEmail,ADMIN_PASSWORD_HASH:salt.toString('hex')+':'+hash.toString('hex'),EMAIL_FROM:'sender@example.invalid'},
 email:{send_email:[{name:'EMAIL'}]},serviceBindings:{ASSETS:async req=>{const pathname=new URL(req.url).pathname;const target=resolve(root,'assets','.'+pathname);if(!target.startsWith(resolve(root,'assets')+'/')||(!pathname.startsWith('/_next/static/')&&pathname!=='/cfcloud-logo.svg'))return new Response('Not found',{status:404});try{return new Response(await readFile(target),{headers:{'Content-Type':pathname.endsWith('.svg')?'image/svg+xml':pathname.endsWith('.css')?'text/css':pathname.endsWith('.js')?'application/javascript':'application/octet-stream'}})}catch{return new Response('Not found',{status:404})}}}}));
let passed=0;
function check(name,condition=true){assert.ok(condition,name);console.log('PASS',++passed,name)}
async function call(path,method='GET',cookie='',payload,expected=200,extra={}){
 const headers={...(method!=='GET'&&method!=='HEAD'?{Origin:base}:{}),...(cookie?{Cookie:cookie}:{}),...extra};
 if(payload!==undefined&&!(payload instanceof Uint8Array)){headers['Content-Type']='application/json';payload=JSON.stringify(payload)}
 const r=await mf.dispatchFetch(base+path,{method,headers,body:payload});
 if(r.status!==expected){let code='';try{code=(await r.clone().json()).error??''}catch{}throw Error(method+' '+path.split('?')[0]+' expected '+expected+' got '+r.status+' '+code)}
 return r
}
const post=(path,payload,cookie='',expected=200,extra={})=>call(path,'POST',cookie,payload,expected,extra);
let ip=1;const auth=(action,email,password,expected=200,extra={})=>post('/api/auth',{action,email,password,...extra},'',expected,{'CF-Connecting-IP':'192.0.2.'+(ip++)});
function cookie(r){const set=r.headers.get('set-cookie')??'';assert.match(set,/^__Host-cfcloud=/);assert.match(set,/Secure/);assert.match(set,/HttpOnly/);assert.match(set,/SameSite=Strict/);return set.split(';')[0]}
async function listing(c,parent){return (await call('/api/files'+(parent?'?parent='+parent:''),'GET',c)).json()}
async function upload(c,parent,name,data,expected=201,declared=data.byteLength){const q=new URLSearchParams({name});if(parent)q.set('parent',parent);const r=await call('/api/files?'+q,'POST',c,data,expected,{'Content-Type':'application/octet-stream','X-Upload-Size':String(declared)});return r.json()}
async function tokenFor(db,address){
 const row=await db.prepare('SELECT digest FROM email_tokens WHERE email=?').bind(address).first();assert.ok(row);
 const candidates=(await readdir(temp,{recursive:true})).filter(p=>typeof p==='string'&&p.includes('email-text')&&p.endsWith('.txt'));
 for(const p of candidates){const content=await readFile(join(temp,p),'utf8');for(const m of content.matchAll(/#verify=([a-f0-9]{64})/g)){if(createHash('sha256').update(m[1]).digest('hex')===row.digest)return m[1]}}
 throw Error('Simulated verification email content not found')
}
try{
 const db=await mf.getD1Database('DB'),r2=await mf.getR2Bucket('FILES');
 for (const step of schemaSteps.slice(0,2)) await db.batch(step.map(sql=>db.prepare(sql)));
 const oldId=randomUUID(),oldFile=randomUUID(),oldFolder=randomUUID(),oldPw=randomBytes(24).toString('hex'),osalt=randomBytes(16);
 await db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').bind(oldId,'old-user',osalt.toString('hex'),scryptSync(oldPw,osalt,32,{N:32768,r:8,p:3,maxmem:64*1024*1024}).toString('hex'),600000,'scrypt-32768-8-3').run();
 await db.prepare("INSERT INTO entries VALUES(?,?,NULL,'Legacy folder','folder',0,'ready','2026-12-01')").bind(oldFolder,oldId).run();
 await db.prepare("INSERT INTO entries VALUES(?,?,?,'legacy.txt','file',3,'ready','2026-12-01')").bind(oldFile,oldId,oldFolder).run();
 await r2.put('objects/'+oldFile,'old');
 await call('/api/auth');
 const fresh=await mf.getD1Database('FRESH_DB'); await Promise.all([ensureSchema(fresh),ensureSchema(fresh)]); await ensureSchema(fresh); check('fresh native schema is repeatable and contains default quota',(await fresh.prepare('SELECT quota_bytes FROM instance_settings WHERE id=1').first()).quota_bytes===100000000 && (await fresh.prepare('PRAGMA table_info(users)').all()).results.some(c=>c.name==='email_verification_method'));
 const v3=await mf.getD1Database('V3_DB'); for(const step of schemaSteps.slice(0,3))await v3.batch(step.map(sql=>v3.prepare(sql))); await v3.prepare("INSERT INTO users(id,username,salt,verifier,iterations,kdf,email,status) VALUES('pending-fixture','pending-fixture','s','v',600000,'scrypt-32768-8-3','pending@example.invalid','pending')").run();await ensureSchema(v3);check('native v3 upgrade preserves pending status and verification provenance',(await v3.prepare("SELECT status,email_verification_method FROM users WHERE id='pending-fixture'").first()).status==='pending'&&(await v3.prepare("SELECT email_verification_method FROM users WHERE id='pending-fixture'").first()).email_verification_method===null);
 check('migration preserves account and original file metadata',(await db.prepare('SELECT count(*) AS n FROM entries WHERE owner=?').bind(oldId).first()).n===2);
 const old=cookie(await auth('login','old-user',oldPw));
 check('legacy login and quota preserved',(await listing(old)).quota===268435456);
 check('legacy bytes preserved',await (await call('/api/files/'+oldFile,'GET',old)).text()==='old');
 const home=await call('/');const html=await home.text();check('app HTML and metadata',html.includes('CF Cloud | Your private drive')&&html.includes('/cfcloud-logo.svg'));const logo=await call('/cfcloud-logo.svg');check('brand SVG served',logo.headers.get('content-type')?.includes('image/svg+xml')&&(await logo.text()).includes('#39D8C1'));
 check('anonymous session',(await (await call('/api/auth')).json()).user===null);
 await call('/api/files','GET','',undefined,401);await call('/api/admin','GET','',undefined,401);check('anonymous access denied');
 const admin=cookie(await auth('login',adminEmail,adminPw));const adm=(await (await call('/api/auth','GET',admin)).json()).user;
 check('admin secret-only identity and unlimited application quota',adm.admin&&adm.quota===null&&adm.maxUpload===null);
 const pw=randomBytes(24).toString('hex'),aUser='a@example.invalid',bUser='b@example.invalid';
 await auth('register',adminEmail,pw,409);
 const aReg=await auth('register',aUser,pw,202);check('registration does not issue session',!aReg.headers.get('set-cookie'));
 let at=await tokenFor(db,aUser);
 await auth('login',aUser,pw,403);
 const aRow=await db.prepare('SELECT id,salt,verifier,kdf FROM users WHERE email=?').bind(aUser).first();
 check('scrypt independent known answer',aRow.kdf==='scrypt-32768-8-3'&&aRow.verifier===scryptSync(pw,Buffer.from(aRow.salt,'hex'),32,{N:32768,r:8,p:3,maxmem:64*1024*1024}).toString('hex'));
 await post('/api/admin',{action:'approve',id:aRow.id},admin);const preapproved=await db.prepare('SELECT status,verified_at FROM users WHERE id=?').bind(aRow.id).first();check('admin approves before verification without claiming email ownership',preapproved.status==='approved'&&preapproved.verified_at===null);await auth('login',aUser,pw,403);check('preapproved unverified account cannot sign in');
 await auth('resend',aUser,pw,202);const renewed=await tokenFor(db,aUser);assert.notEqual(renewed,at);
 await auth('verify','',pw,400,{token:at});at=renewed;
 await auth('verify','',pw+'wrong',401,{token:at});
 await auth('verify','',pw,200,{token:at});await auth('verify','',pw,400,{token:at});check('email link replacement, password proof and single use');
 check('verification preserves prior administrative approval',(await db.prepare('SELECT status FROM users WHERE id=?').bind(aRow.id).first()).status==='approved');
 await post('/api/admin',{action:'approve',id:aRow.id},admin);
 const a=cookie(await auth('login',aUser,pw));let p=a.split('=')[1].split('.');
 check('JWT signature and claims',p.length===3&&createHmac('sha256',Buffer.from(jwtSecret,'hex')).update(p[0]+'.'+p[1]).digest('base64url')===p[2]&&JSON.parse(Buffer.from(p[1],'base64url')).sub===aRow.id);
 await call('/api/admin','GET',a,undefined,403);check('approved non-admin cannot access administration');await post('/api/admin',{action:'verify_email',id:aRow.id,confirmation:aUser},a,403);await post('/api/admin',{action:'delete_user',id:aRow.id,confirmation:aRow.id},a,403);check('admin-only manual verification and deletion');const manualEmail='manual@example.invalid';await auth('register',manualEmail,pw,202);const manualRow=await db.prepare('SELECT id FROM users WHERE email=?').bind(manualEmail).first();await post('/api/admin',{action:'verify_email',id:manualRow.id},admin,400);await post('/api/admin',{action:'verify_email',id:manualRow.id,confirmation:'wrong@example.invalid'},admin,409);await post('/api/admin',{action:'verify_email',id:manualRow.id,confirmation:manualEmail},admin);const manuallyConfirmed=await db.prepare('SELECT verified_at,email_verification_method,status FROM users WHERE id=?').bind(manualRow.id).first();check('manual verification records provenance without approving account',!!manuallyConfirmed.verified_at&&manuallyConfirmed.email_verification_method==='admin'&&manuallyConfirmed.status==='pending');await auth('login',manualEmail,pw,403);await post('/api/admin',{action:'approve',id:manualRow.id},admin);const manualSession=cookie(await auth('login',manualEmail,pw));await listing(manualSession);check('manually verified and approved account can sign in');await post('/api/admin',{action:'delete_user',id:manualRow.id},admin,400);await post('/api/admin',{action:'delete_user',id:adm.id,confirmation:adm.id},admin,400);await post('/api/admin',{action:'delete_user',id:manualRow.id,confirmation:manualRow.id},admin);await call('/api/files','GET',manualSession,undefined,401);check('confirmed empty-account deletion revokes access and removes pending verification',(await db.prepare('SELECT count(*) AS n FROM users WHERE id=?').bind(manualRow.id).first()).n===0&&(await db.prepare('SELECT count(*) AS n FROM email_tokens WHERE owner=?').bind(manualRow.id).first()).n===0);
 await auth('register',bUser,pw,202);const bt=await tokenFor(db,bUser);
 const bRow=await db.prepare('SELECT id FROM users WHERE email=?').bind(bUser).first();
 await auth('verify','',pw,200,{token:bt});await auth('login',bUser,pw,403);check('verified alone cannot sign in');await post('/api/admin',{action:'approve',id:bRow.id},admin);
 const b=cookie(await auth('login',bUser,pw));
 check('new account default quota 100 MB',(await listing(a)).quota===100000000);
 const folder=(await (await post('/api/folders',{name:'Documents',parent:null},a,201)).json()).item;
 await post('/api/folders',{name:'Other',parent:folder.id},b,404);
 const blob=Uint8Array.from([0,1,2,127,128,255,42,0]);const f=(await upload(a,folder.id,'file.bin',blob)).item;
 const text=new TextEncoder().encode('hello preview');const txt=(await upload(a,folder.id,'hello.txt',text)).item;
 check('file quota includes exact byte counts',(await listing(a,folder.id)).usage===blob.length+text.length);await post('/api/admin',{action:'delete_user',id:aRow.id,confirmation:aRow.id},admin,409);check('nonempty account deletion preserves data',(await db.prepare('SELECT count(*) AS n FROM entries WHERE owner=?').bind(aRow.id).first()).n>0);
 const down=await call('/api/files/'+f.id,'GET',a);assert.deepEqual(new Uint8Array(await down.arrayBuffer()),blob);check('original file download attachment',down.headers.get('content-disposition').startsWith('attachment'));
 const preview=await call('/api/files/'+txt.id+'?preview=1','GET',a);check('plain text preview',preview.headers.get('content-type').startsWith('text/plain')&&await preview.text()==='hello preview');
 await call('/api/files/'+txt.id+'?preview=1','HEAD',a);
 await call('/api/files/'+f.id+'?preview=1','GET',a,undefined,415);
 await call('/api/files/'+txt.id+'?preview=1','GET',b,undefined,404);check('preview uses owner authorization');
 const sh=(await (await post('/api/shares',{action:'create',entry:f.id,seconds:3600},a,201)).json());
 const link=new URL(sh.url);assert.equal(link.origin,'https://cf-cloud.manalejandro.com');
 const shared=await call(link.pathname+link.search),body=new Uint8Array(await shared.arrayBuffer());check('public share returns attachment with exact bytes',Buffer.from(body).equals(Buffer.from(blob))&&shared.headers.get('content-disposition').startsWith('attachment'));
 const partial=await call(link.pathname+link.search,'GET','',undefined,206,{Range:'bytes=2-4'});check('shared range bytes',Buffer.from(await partial.arrayBuffer()).equals(Buffer.from(blob.slice(2,5))));
 await post('/api/shares',{action:'revoke',id:sh.id},b);await call(link.pathname+link.search);
 await post('/api/shares',{action:'revoke',id:sh.id},a);await call(link.pathname+link.search,'GET','',undefined,404);check('owner-only link revocation');
 await post('/api/admin',{action:'limits',id:aRow.id,quota:10,maxUpload:4,canUpload:true,canDelete:false},admin);
 await upload(a,folder.id,'too-big.bin',blob,413);await upload(a,folder.id,'over-quota.bin',Uint8Array.of(1),507);
 await call('/api/files/'+f.id,'DELETE',a,undefined,403);check('admin changes apply immediately and preserve existing files');
 await post('/api/admin',{action:'limits',id:aRow.id,quota:null,maxUpload:null,canUpload:false,canDelete:true},admin);
 await upload(a,folder.id,'disabled.bin',blob,403);await call('/api/files/'+f.id,'DELETE',a,undefined,204);check('upload and deletion policies independent');
 const big=new Uint8Array(20971521);big[big.length-1]=91;const af=(await upload(admin,null,'large-admin.bin',big)).item;
 check('admin streams file above former 20 MiB cap',(await listing(admin)).usage===big.length&&af.size===big.length);
 const tail=await call('/api/files/'+af.id,'GET',admin,undefined,206,{Range:'bytes=-1'});check('large file last byte preserved',new Uint8Array(await tail.arrayBuffer())[0]===91);
 await call('/api/files/'+af.id,'DELETE',admin,undefined,204);check('admin deletion releases actual bytes',(await listing(admin)).usage===0);
 await post('/api/admin',{action:'suspend',id:bRow.id},admin);await call('/api/files','GET',b,undefined,401);check('suspension revokes access');await auth('login',bUser,pw,403);await post('/api/admin',{action:'approve',id:bRow.id},admin);await call('/api/files','GET',b,undefined,401);const restored=cookie(await auth('login',bUser,pw));await listing(restored);check('reactivation requires a fresh session');await post('/api/admin',{action:'suspend',id:oldId},admin);await call('/api/files','GET',old,undefined,401);await post('/api/admin',{action:'approve',id:oldId},admin);await call('/api/files','GET',old,undefined,401);const oldRestored=cookie(await auth('login','old-user',oldPw));check('legacy reactivation preserves original files and quota',(await listing(oldRestored)).quota===268435456&&await (await call('/api/files/'+oldFile,'GET',oldRestored)).text()==='old');
 await post('/api/auth',{action:'logout'},a);await call('/api/files','GET',a,undefined,401);check('JWT logout revokes session');
 if(process.env.CFCLOUD_BROWSER_TEST==='1'){const {checkBrowser}=await import('./browser-check.mjs');await checkBrowser(mf,adminEmail,adminPw,temp,check)}
 console.log('LOCAL ONLY: '+passed+' integration checks passed; simulated emails never sent.');
}finally{await mf.dispose()}
