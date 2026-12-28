import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID,randomBytes,scryptSync } from 'node:crypto';
import { Miniflare,convertV4MiniflareOptions } from 'miniflare';

const root=resolve('.cloudflare/output/v1/workers/default');
const base='http://localhost';
const mf=new Miniflare(convertV4MiniflareOptions({host:"127.0.0.1",port:0,cf:false,
  modules:[resolve(root,'bundle/index.js'),...readdirSync(resolve(root,'bundle'),{recursive:true}).filter(p=>typeof p==='string'&&p.endsWith('.js')&&p!=='index.js').map(p=>resolve(root,'bundle',p))].map(path=>({type:'ESModule',path})),modulesRoot:resolve(root,'bundle'),
  compatibilityDate:'2026-12-28',compatibilityFlags:['nodejs_compat'],
  d1Databases:{DB:'cf-cloud-test-db'},r2Buckets:{FILES:'cf-cloud-test-files'},d1Persist:false,r2Persist:false,
  serviceBindings:{ASSETS:()=>new Response('Not found',{status:404})}
}));
let passed=0;
function check(name,condition){assert.ok(condition,name);console.log('PASS',++passed,name)}
async function call(path,method='GET',cookie='',payload,expected=200,extra={}){
  const headers={...(method!=='GET'?{Origin:base}:{}),...(cookie?{Cookie:cookie}:{}),...extra};
  if(payload!==undefined&&!(payload instanceof Uint8Array)){headers['Content-Type']='application/json';payload=JSON.stringify(payload)}
  const r=await mf.dispatchFetch(base+path,{method,headers,body:payload});
  if(r.status!==expected){let code='';try{const d=await r.clone().json();code=typeof d.error==='string'?d.error:''}catch{}throw Error(method+' '+path.split('?')[0]+' expected '+expected+' got '+r.status+' '+code)}
  return r;
}
async function auth(action,username,password,expected=200){const res=await call('/api/auth','POST','',{action,username,password},expected);const set=res.headers.get('set-cookie')||'';if(expected<300){check('secure cookie',set.includes('Secure')&&set.includes('HttpOnly')&&set.includes('SameSite=Strict'));assert.ok(set.startsWith('__Host-cfcloud='))}return set.split(';')[0]}
async function listing(cookie,parent){return (await call('/api/files'+(parent?'?parent='+encodeURIComponent(parent):''),'GET',cookie)).json()}
async function upload(cookie,parent,name,data,expected=201,declared=data.byteLength){const q=new URLSearchParams({name});if(parent)q.set('parent',parent);const r=await call('/api/files?'+q,'POST',cookie,data,expected,{'Content-Type':'application/octet-stream','X-Upload-Size':String(declared)});return r.json()}
try{
  const db=await mf.getD1Database('DB');
  const sql=await readFile('migrations/0001_cloud.sql','utf8');
  for(const s of sql.split(/(?=^CREATE\s)/m).map(s=>s.trim()).filter(Boolean))await db.prepare(s).run();
 await db.prepare(await readFile('migrations/0002_password_kdf.sql','utf8')).run();
  check('fresh local D1 initialized',!!(await db.prepare("SELECT name FROM sqlite_master WHERE name='entries'").first()));
  const home=await call('/');check('app HTML and metadata',/cf-cloud/i.test(await home.text()));
  check('anonymous session',(await (await call('/api/auth')).json()).user===null);
  await call('/api/files','GET','',undefined,401);check('anonymous files denied',true);
  const aUser='a'+randomUUID().replaceAll('-','').slice(0,12),bUser='b'+randomUUID().replaceAll('-','').slice(0,12),pw=randomBytes(24).toString('hex');
  const a=await auth('register',aUser,pw,201),b=await auth('register',bUser,pw,201);check('independent accounts',a!==b);
 const hashRow=await db.prepare('SELECT salt,verifier,kdf FROM users WHERE username=?').bind(aUser).first();check('scrypt KDF and independent Node known answer',hashRow.kdf==='scrypt-32768-8-3'&&hashRow.verifier===scryptSync(pw,Buffer.from(hashRow.salt,'hex'),32,{N:32768,r:8,p:3,maxmem:64*1024*1024}).toString('hex'));
  await auth('login',aUser,'incorrect password',401);const a2=await auth('login',aUser,pw);check('login works',a2!==a);
  check('initial empty drive',(await listing(a)).items.length===0);
  const folder=(await (await call('/api/folders','POST',a,{name:'Documents',parent:null},201)).json()).item;
  await call('/api/folders','POST',a,{name:'Documents',parent:null},409);
  await call('/api/folders','POST',b,{name:'Other',parent:folder.id},404);
  await call('/api/files?parent='+folder.id,'GET',b,undefined,404);
  check('folder name and ownership validation',true);
  const blob=Uint8Array.from([0,1,2,127,128,255,42,0]);
  const file=(await upload(a,folder.id,'文件-español.bin',blob)).item;
  const empty=(await upload(a,folder.id,'empty.txt',new Uint8Array())).item;
  check('upload metadata and quota',(await listing(a,folder.id)).usage===blob.length);
  const down=await call('/api/files/'+file.id,'GET',a);
  assert.deepEqual(new Uint8Array(await down.arrayBuffer()),blob);
  check('exact binary download and attachment',down.headers.get('content-disposition')?.startsWith('attachment')&&down.headers.get('cache-control')?.includes('no-store'));
  check('empty download',(await (await call('/api/files/'+empty.id,'GET',a)).arrayBuffer()).byteLength===0);
  check('second account cannot see files',(await listing(b)).items.length===0);
  for(const method of ['GET','PATCH','DELETE'])await call('/api/files/'+file.id,method,b,method==='PATCH'?{name:'not-allowed'}:undefined,404);
  await call('/api/files/'+file.id,'PATCH',a,{name:'new.bin'},403,{Origin:'https://example.invalid'});
  check('owner authorization and origin validation',true);
  await call('/api/files/'+folder.id,'DELETE',a,undefined,409);
  await upload(a,folder.id,'empty.txt',blob,409);
  await upload(a,folder.id,'oversize.bin',blob,413,20971521);
  await upload(a,folder.id,'bad-length.bin',blob,400,blob.length+1);
  check('conflict, size and length checks',(await listing(a,folder.id)).usage===blob.length);
  await call('/api/files/'+file.id,'PATCH',a,{name:'renamed.bin'});
  check('rename persists',(await listing(a,folder.id)).items.some(x=>x.name==='renamed.bin'));
  await call('/api/files/'+file.id,'DELETE',a,undefined,204);
  await call('/api/files/'+empty.id,'DELETE',a,undefined,204);
  await call('/api/files/'+folder.id,'DELETE',a,undefined,204);
  await call('/api/files/'+file.id,'GET',a,undefined,404);
  check('delete releases quota',(await listing(a)).usage===0&&(await listing(a)).items.length===0);
  await call('/api/auth','POST',a,{action:'logout'});
  await call('/api/files','GET',a,undefined,401);check('logout revokes session',true);
  console.log('LOCAL ONLY: '+passed+' integration checks passed');
}finally{await mf.dispose()}
