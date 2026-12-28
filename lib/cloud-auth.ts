import { pbkdf2, scryptSync, timingSafeEqual } from 'node:crypto';
import { E,body,stmt,run,fail,result,sameOrigin } from './cloud-common';
const ITERS=600000,TTL=604800,COOKIE='__Host-cfcloud',utf=new TextEncoder();
function hex(a:ArrayBuffer|Uint8Array){const b=a instanceof Uint8Array?a:new Uint8Array(a);return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')}
function unhex(s:string){return Uint8Array.from(s.match(/../g)??[],x=>parseInt(x,16))}
const rand=(n:number)=>hex(crypto.getRandomValues(new Uint8Array(n)));
async function digest(s:string){return hex(await crypto.subtle.digest('SHA-256',utf.encode(s)))}
const KDF='scrypt-32768-8-3';
const LEGACY='pbkdf2-sha256-600000';
// The iterations field is retained for old PBKDF2 databases; kdf selects the actual algorithm.
async function verifier(password:string,salt:string,kdf=KDF){
 if(kdf===KDF){try{return hex(scryptSync(utf.encode(password),unhex(salt),32,{N:32768,r:8,p:3,maxmem:64*1024*1024}))}catch{return fail(503,'password_hash_unavailable')}}
 if(kdf!==LEGACY)return fail(503,'password_hash_unavailable');
 const s=unhex(salt);
 try{const k=await crypto.subtle.importKey('raw',utf.encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:s,iterations:ITERS},k,256))}
 catch{try{const v=await new Promise<Uint8Array>((res,rej)=>pbkdf2(utf.encode(password),s,ITERS,32,'sha256',(e,b)=>e?rej(e):res(b)));return hex(v)}catch{return fail(503,'password_hash_unavailable')}}
}
export type User={id:string;username:string};
function token(r:Request){return /(?:^|;\s*)__Host-cfcloud=([a-f0-9]{64})(?:;|$)/.exec(r.headers.get('Cookie')??'')?.[1]}
async function who(r:Request){const t=token(r);return t?await stmt('SELECT u.id,u.username FROM sessions s JOIN users u ON u.id=s.owner WHERE s.digest=? AND s.expires>?',await digest(t),Math.floor(Date.now()/1000)).first<User>():null}
export async function need(r:Request){return (await who(r))??fail(401,'unauthorized')}
const cookie=(s:string,age:number)=>COOKIE+'='+s+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Strict';
async function throttle(r:Request,action:string,user:string){
 const bucket=Math.floor(Date.now()/900000),ip=r.headers.get('CF-Connecting-IP')??'local';
 for(const [i,key,limit] of [[0,ip,action==='register'?6:35],[1,user,action==='register'?6:20]] as const){
  const slot=parseInt((await digest(key)).slice(0,4),16)+(i+(action==='register'?2:0))*65536;
  const hit=await stmt('INSERT INTO auth_windows(slot,bucket,hits) VALUES(?,?,1) ON CONFLICT(slot) DO UPDATE SET hits=CASE WHEN bucket=excluded.bucket THEN MIN(hits+1,1000) ELSE 1 END,bucket=excluded.bucket RETURNING hits',slot,bucket).first<{hits:number}>();
  if(!hit||hit.hits>limit)fail(429,'rate_limited');
 }
}
export const authGet=(r:Request)=>run(async()=>result({user:await who(r)}));
export const authPost=(r:Request)=>run(async()=>{
 sameOrigin(r);const d=await body(r);
 if(d.action==='logout'){const t=token(r);if(t)await stmt('DELETE FROM sessions WHERE digest=?',await digest(t)).run();return result({user:null},200,{'Set-Cookie':cookie('',0)})}
 if(d.action!=='register'&&d.action!=='login')fail(400,'invalid_action');
 const username=typeof d.username==='string'?d.username.toLowerCase():'',password=d.password;
 if(!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(username))fail(400,'invalid_username');
 if(typeof password!=='string'||utf.encode(password).length>256||password.length<1||(d.action==='register'&&Array.from(password).length<12))fail(400,'invalid_password');
 await throttle(r,d.action,username);
 const t=rand(32),hashed=await digest(t),expiry=Math.floor(Date.now()/1000)+TTL;let id:string;
 if(d.action==='register'){
  id=crypto.randomUUID();const salt=rand(16),v=await verifier(password,salt);
  await E().DB.batch([stmt('INSERT INTO users(id,username,salt,verifier,iterations,kdf) VALUES(?,?,?,?,?,?)',id,username,salt,v,ITERS,KDF),stmt('INSERT INTO sessions VALUES(?,?,?)',hashed,id,expiry)]);
 }else{
  const u=await stmt('SELECT id,salt,verifier,kdf FROM users WHERE username=?',username).first<{id:string;salt:string;verifier:string;kdf:string}>();
  const v=await verifier(password,u?.salt??'00000000000000000000000000000000',u?.kdf??KDF);
  const match=timingSafeEqual(unhex(v),unhex(u?.verifier??'00'.repeat(32)));if(!u||!match)fail(401,'invalid_credentials');
  id=u.id;await stmt('INSERT INTO sessions VALUES(?,?,?)',hashed,id,expiry).run();
 }
 return result({user:{id,username}},d.action==='register'?201:200,{'Set-Cookie':cookie(t,TTL)});
});
