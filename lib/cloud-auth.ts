import { pbkdf2, scryptSync, timingSafeEqual, createHmac } from 'node:crypto';
import { E,body,stmt,run,fail,result,sameOrigin } from './cloud-common';
const ITERS=600000,TTL=604800,COOKIE='__Host-cfcloud',utf=new TextEncoder();
export const ADMIN='00000000-0000-4000-8000-000000000001';
const KDF='scrypt-32768-8-3',LEGACY='pbkdf2-sha256-600000';
const hex=(a:ArrayBuffer|Uint8Array)=>Buffer.from(a instanceof Uint8Array?a:new Uint8Array(a)).toString('hex');
export const rand=(n:number)=>hex(crypto.getRandomValues(new Uint8Array(n)));
export const digest=async(s:string)=>hex(await crypto.subtle.digest('SHA-256',utf.encode(s)));
const now=()=>Math.floor(Date.now()/1000);
async function verifier(password:string,salt:string,kdf=KDF){
 if(kdf===KDF){try{return hex(scryptSync(utf.encode(password),Buffer.from(salt,'hex'),32,{N:32768,r:8,p:3,maxmem:64*1024*1024}))}catch{return fail(503,'password_hash_unavailable')}}
 if(kdf!==LEGACY)return fail(503,'password_hash_unavailable');
 const s=Buffer.from(salt,'hex');
 try{const k=await crypto.subtle.importKey('raw',utf.encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new Uint8Array(s),iterations:ITERS},k,256))}
 catch{try{return hex(await new Promise<Uint8Array>((res,rej)=>pbkdf2(utf.encode(password),s,ITERS,32,'sha256',(e,b)=>e?rej(e):res(b))))}catch{return fail(503,'password_hash_unavailable')}}
}
function equal(a:string,b:string){const x=Buffer.from(a,'hex'),y=Buffer.from(b,'hex');return x.length===32&&y.length===32&&timingSafeEqual(x,y)}
function normalized(v:unknown){return typeof v==='string'?v.trim().toLowerCase():''}
function email(v:unknown){const s=normalized(v);if(s.length>254||!/^[a-z0-9.!#$%&'*+/=?^_{}|~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/i.test(s)||s.includes('..'))fail(400,'invalid_email');return s}
function password(v:unknown,create=false){if(typeof v!=='string'||utf.encode(v).length>256||!v.length||(create&&Array.from(v).length<12))fail(400,'invalid_password');return v}
function key(){const s=E().JWT_SECRET;if(!s||!/^[a-f0-9]{64,}$/i.test(s)||s.length%2)fail(503,'auth_not_configured');return Buffer.from(s,'hex')}
const b64=(s:string)=>Buffer.from(s).toString('base64url');
const HEADER=b64(JSON.stringify({alg:'HS256',typ:'JWT'}));
type Claims={iss:string;aud:string;sub:string;jti:string;iat:number;exp:number;av?:string};
function adminVersion(){const hash=E().ADMIN_PASSWORD_HASH;if(!hash)return null;return createHmac('sha256',key()).update('cf-cloud-admin-password-version:'+hash).digest('hex')}
function sign(c:Claims){const p=HEADER+'.'+b64(JSON.stringify(c));return p+'.'+createHmac('sha256',key()).update(p).digest('base64url')}
function token(r:Request){return /(?:^|;\s*)__Host-cfcloud=([A-Za-z0-9._-]{1,2048})(?:;|$)/.exec(r.headers.get('Cookie')??'')?.[1]}
function claims(r:Request):Claims|null{
 const t=token(r);if(!t)return null;const p=t.split('.');if(p.length!==3||p[0]!==HEADER)return null;
 try{const actual=Buffer.from(p[2],'base64url'),expected=createHmac('sha256',key()).update(p[0]+'.'+p[1]).digest();if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return null;
 const c=JSON.parse(Buffer.from(p[1],'base64url').toString('utf8')) as Claims;
 if(c.iss!=='cf-cloud'||c.aud!=='cf-cloud-session'||typeof c.sub!=='string'||!/^[a-f0-9-]{36}$/.test(c.sub)||typeof c.jti!=='string'||!/^[a-f0-9]{64}$/.test(c.jti)||!Number.isInteger(c.iat)||!Number.isInteger(c.exp)||c.iat>now()+30||c.exp<=now()||c.exp-c.iat!==TTL)return null;if(c.sub===ADMIN){const version=adminVersion();if(!version||typeof c.av!=='string'||!equal(c.av,version))return null}return c}catch{return null}
}
export type User={id:string;username:string;email:string|null;admin:boolean;quota:number|null;maxUpload:number|null;canUpload:boolean;canDelete:boolean};
type Row={id:string;username:string;email:string|null;status:string;verified_at:number|null;quota:number;maxUpload:number;canUpload:number;canDelete:number};
export const USER_COLUMNS='u.id,u.username,u.email,u.status,u.verified_at,coalesce(u.quota_bytes,c.quota_bytes) AS quota,coalesce(u.upload_bytes,c.upload_bytes) AS maxUpload,coalesce(u.can_upload,c.can_upload) AS canUpload,coalesce(u.can_delete,c.can_delete) AS canDelete';
function publicUser(u:Row):User|null{
 const admin=u.id===ADMIN;
 if(admin){if(!E().ADMIN_EMAIL||!E().ADMIN_PASSWORD_HASH||u.email!==normalized(E().ADMIN_EMAIL))return null}
 else if(u.status!=='legacy'&&(u.status!=='approved'||!u.verified_at))return null;
 return {id:u.id,username:u.email??u.username,email:u.email,admin,quota:admin?null:u.quota,maxUpload:admin?null:u.maxUpload,canUpload:admin||!!u.canUpload,canDelete:admin||!!u.canDelete}
}
async function account(id:string){const u=await stmt('SELECT '+USER_COLUMNS+' FROM users u CROSS JOIN instance_settings c WHERE c.id=1 AND u.id=?',id).first<Row>();return u?publicUser(u):null}
async function who(r:Request){
 const c=claims(r);if(!c)return null;
 const u=await stmt('SELECT '+USER_COLUMNS+' FROM sessions s JOIN users u ON u.id=s.owner CROSS JOIN instance_settings c WHERE c.id=1 AND s.digest=? AND u.id=? AND s.expires>?',await digest(c.jti),c.sub,now()).first<Row>();return u?publicUser(u):null
}
export async function need(r:Request){return (await who(r))??fail(401,'unauthorized')}
export async function adminOnly(r:Request){const u=await need(r);if(!u.admin)fail(403,'permission_denied');return u}
const cookie=(s:string,age:number)=>COOKIE+'='+s+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Strict';
async function session(id:string){const user=await account(id);if(!user)fail(403,'approval_required');const iat=now(),jti=rand(32),jwt=sign({iss:'cf-cloud',aud:'cf-cloud-session',sub:id,jti,iat,exp:iat+TTL,...(id===ADMIN?{av:adminVersion()??fail(503,'auth_not_configured')}: {})});await stmt('INSERT INTO sessions VALUES(?,?,?)',await digest(jti),id,iat+TTL).run();return result({user},200,{'Set-Cookie':cookie(jwt,TTL)})}
async function throttle(r:Request,action:string,user:string){
 const bucket=Math.floor(Date.now()/900000),ip=r.headers.get('CF-Connecting-IP')??'local',reg=action!=='login';
 for(const [i,k,limit] of [[0,ip,reg?6:35],[1,user,reg?6:20]] as const){
 const slot=parseInt((await digest(k)).slice(0,4),16)+(i+(reg?2:0))*65536;
 const hit=await stmt('INSERT INTO auth_windows(slot,bucket,hits) VALUES(?,?,1) ON CONFLICT(slot) DO UPDATE SET hits=CASE WHEN bucket=excluded.bucket THEN MIN(hits+1,1000) ELSE 1 END,bucket=excluded.bucket RETURNING hits',slot,bucket).first<{hits:number}>();
 if(!hit||hit.hits>limit)fail(429,'rate_limited');
 }}
async function sendVerification(owner:string,address:string,locale:unknown){
 const env=E();if(!env.EMAIL||!env.EMAIL_FROM)fail(503,'mail_not_configured');
 const t=rand(32),h=await digest(t);
 await stmt('INSERT INTO email_tokens(owner,email,digest,expires) VALUES(?,?,?,?) ON CONFLICT(owner) DO UPDATE SET email=excluded.email,digest=excluded.digest,expires=excluded.expires',owner,address,h,now()+86400).run();
 const link='https://cf-cloud.manalejandro.com/#verify='+t;
 const message=locale==='es'?['Verifica tu correo de cf-cloud','Confirma tu correo. El enlace caduca en 24 horas. Si no solicitaste esta cuenta, ignora el mensaje.']:locale==='zh'?['验证 cf-cloud 邮箱','请确认邮箱。链接将在 24 小时后过期。如果您未申请账户，请忽略此邮件。']:['Verify your cf-cloud email','Confirm your email. The link expires in 24 hours. If you did not request an account, ignore this message.'];
 try{await env.EMAIL.send({to:address,from:env.EMAIL_FROM,subject:message[0],text:message[1]+'\n\n'+link})}catch{await stmt('DELETE FROM email_tokens WHERE owner=? AND digest=?',owner,h).run();fail(503,'mail_unavailable')}
}
type Credentials={id:string;salt:string;verifier:string;kdf:string;status:string;email:string|null;verified_at:number|null};
async function credentials(identifier:string,pw:string){
 const u=await stmt("SELECT id,salt,verifier,kdf,status,email,verified_at FROM users WHERE id!=? AND (email=? OR (status='legacy' AND username=? AND verified_at IS NULL))",ADMIN,identifier,identifier).first<Credentials>();
 const v=await verifier(pw,u?.salt??'00'.repeat(16),u?.kdf??KDF);if(!equal(v,u?.verifier??'00'.repeat(32))||!u)fail(401,'invalid_credentials');return u;
}
export const authGet=(r:Request)=>run(async()=>result({user:await who(r)}));
export const authPost=(r:Request)=>run(async()=>{
 sameOrigin(r);const d=await body(r),action=d.action;
 if(action==='logout'){const c=claims(r);if(c)await stmt('DELETE FROM sessions WHERE digest=? AND owner=?',await digest(c.jti),c.sub).run();return result({user:null},200,{'Set-Cookie':cookie('',0)})}
 if(action==='verify'){
 const t=d.token;if(typeof t!=='string'||!/^[a-f0-9]{64}$/.test(t))fail(400,'invalid_token');
 const h=await digest(t),n=now();
 const row=await stmt('SELECT u.id,u.salt,u.verifier,u.kdf,u.verified_at FROM email_tokens t JOIN users u ON u.id=t.owner WHERE t.digest=? AND t.expires>?',h,n).first<{id:string;salt:string;verifier:string;kdf:string;verified_at:number|null}>();
 if(!row||row.verified_at)fail(400,'invalid_token');await throttle(r,'verify',row.id);const v=await verifier(password(d.password),row.salt,row.kdf);if(!equal(v,row.verifier))fail(401,'invalid_credentials');
 const changed=await stmt("UPDATE users SET email=(SELECT email FROM email_tokens WHERE digest=? AND owner=users.id),verified_at=?,email_verification_method='link',status=CASE WHEN status='legacy' THEN 'approved' ELSE status END WHERE id!=? AND id=(SELECT owner FROM email_tokens WHERE digest=? AND expires>?) AND verified_at IS NULL AND status IN('legacy','pending','approved') AND EXISTS(SELECT 1 FROM email_tokens WHERE digest=? AND email!=?) RETURNING id",h,n,ADMIN,h,n,h,normalized(E().ADMIN_EMAIL)).first<{id:string}>();
 if(!changed)fail(400,'invalid_token');
 await stmt('DELETE FROM email_tokens WHERE owner=? AND digest=?',changed.id,h).run();
 return result({verified:true});
 }
 if(action==='legacy_email'){
 const u=await need(r);if(u.admin||u.email)fail(403,'permission_denied');
 const address=email(d.email);if(address===normalized(E().ADMIN_EMAIL)||await stmt('SELECT 1 FROM users WHERE email=?',address).first())fail(409,'email_unavailable');
 await throttle(r,'register',address);await sendVerification(u.id,address,d.locale);return result({pending:true},202)
 }
 if(action!=='register'&&action!=='login'&&action!=='resend')fail(400,'invalid_action');
 key();const identifier=normalized(d.email??d.username),pw=password(d.password,action==='register');
 if(!identifier||identifier.length>254)fail(400,'invalid_email');
 await throttle(r,String(action),identifier);
 const adminEmail=normalized(E().ADMIN_EMAIL),adminHash=E().ADMIN_PASSWORD_HASH??'';
 if(action==='login'&&adminEmail&&identifier===adminEmail){
 const m=/^([a-f0-9]{32}):([a-f0-9]{64})$/.exec(adminHash);
 if(!m||!equal(await verifier(pw,m[1]),m[2]))fail(401,'invalid_credentials');
 await stmt("INSERT INTO users(id,username,salt,verifier,iterations,kdf,email,verified_at,status) VALUES(?,?,?,?,?,?,?,?, 'approved') ON CONFLICT(id) DO UPDATE SET email=excluded.email,verified_at=excluded.verified_at,status='approved'",ADMIN,'__cfcloud_admin__',rand(16),rand(32),ITERS,KDF,adminEmail,now()).run();
 return session(ADMIN);
 }
 if(action==='register'){
 const address=email(identifier);if(!E().EMAIL||!E().EMAIL_FROM)fail(503,'mail_not_configured');
 if(address===adminEmail)fail(409,'email_unavailable');
 const id=crypto.randomUUID(),salt=rand(16),v=await verifier(pw,salt);
 const existing=await stmt('SELECT id FROM users WHERE email=?',address).first();
 if(existing)fail(409,'email_unavailable');
 await stmt("INSERT INTO users(id,username,salt,verifier,iterations,kdf,email,status) VALUES(?,?,?,?,?,?,?,'pending')",id,'u_'+id.replaceAll('-',''),salt,v,ITERS,KDF,address).run();
 await sendVerification(id,address,d.locale);return result({pending:true,user:null},202);
 }
 const u=await credentials(identifier,pw);
 if(action==='resend'){
 if((u.status==='pending'||u.status==='approved')&&!u.verified_at&&u.email)await sendVerification(u.id,u.email,d.locale);
 return result({pending:true},202)
 }
 if(u.status==='suspended')fail(403,'approval_required');
 if(u.status!=='legacy'&&!u.verified_at)fail(403,'email_verification_required');
 if(u.status!=='legacy'&&u.status!=='approved')fail(403,'approval_required');
 return session(u.id);
});
