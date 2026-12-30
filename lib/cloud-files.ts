import { E,HEAD,result,run,fail,stmt,sameOrigin,decimal,bytes,body } from './cloud-common';
import { need,type User,rand,digest,ADMIN } from './cloud-auth';
const utf=new TextEncoder();
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
function parentId(p:unknown){if(p===null||p===undefined||p==='')return null;if(typeof p!=='string'||!uuid.test(p))fail(400,'invalid_parent');return p}
function filename(n:unknown){
 if(typeof n!=='string')fail(400,'invalid_name');const s=n.normalize('NFC');
 if(!s||s.trim()!==s||s==='.'||s==='..'||utf.encode(s).length>180||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069/\\]/u.test(s))fail(400,'invalid_name');return s;
}
const fields='id,name,coalesce(size_bytes,size) AS size,kind,createdAt';
type Item={id:string;name:string;size:number;kind:'file'|'folder';createdAt:string};
type Ctx={params:Promise<{id:string}>};
export const filesGet=(r:Request)=>run(async()=>{
 const u=await need(r),params=new URL(r.url).searchParams,p=parentId(params.get('parent')),offset=decimal(params.get('offset'))??0;
 if(p&&!await stmt("SELECT id FROM entries WHERE id=? AND owner=? AND kind='folder' AND state='ready'",p,u.id).first())fail(404,'parent_not_found');
 const rows=await stmt('SELECT '+fields+" FROM entries WHERE owner=? AND parent IS ? AND state='ready' ORDER BY kind DESC,name COLLATE NOCASE,id LIMIT 1001 OFFSET ?",u.id,p,offset).all<Item>();
 const usage=await stmt('SELECT used FROM meter WHERE owner=?',u.id).first<number>('used');
 return result({items:rows.results.slice(0,1000),nextOffset:rows.results.length>1000?offset+1000:null,usage:usage??0,quota:u.quota,maxUpload:u.maxUpload,canUpload:u.canUpload,canDelete:u.canDelete,parent:p});
});
function insert(u:User,p:string|null,i:Item,state:string){
 return stmt('INSERT INTO entries(id,owner,parent,name,kind,size,state,createdAt,size_bytes) VALUES(?,?,?,?,?,?,?,?,?)',i.id,u.id,p,i.name,i.kind,Math.min(i.size,20971520),state,i.createdAt,i.size).run();
}
export const foldersPost=(r:Request)=>run(async()=>{
 sameOrigin(r);const u=await need(r);if(!u.canUpload)fail(403,'permission_denied');const d=await body(r),p=parentId(d.parent);
 const item:Item={id:crypto.randomUUID(),kind:'folder',size:0,name:filename(d.name),createdAt:new Date().toISOString()};
 await insert(u,p,item,'ready');return result({item},201);
});
export const filesPost=(r:Request)=>run(async()=>{
 sameOrigin(r);const u=await need(r);if(!u.canUpload)fail(403,'permission_denied');
 const params=new URL(r.url).searchParams,p=parentId(params.get('parent')),name=filename(params.get('name'));
 const actual=decimal(r.headers.get('Content-Length')),declared=decimal(r.headers.get('X-Upload-Size'))??actual;
 if(declared===null)fail(411,'length_required');if(actual!==null&&actual!==declared)fail(400,'length_mismatch');
 if(u.maxUpload!==null&&declared>u.maxUpload)fail(413,'too_large');
 const item:Item={id:crypto.randomUUID(),kind:'file',size:declared,name,createdAt:new Date().toISOString()};
 await insert(u,p,item,'pending');const key='objects/'+item.id;
 try{
  let stored:R2Object|null;
  if(declared<=20971520){stored=await E().FILES.put(key,await bytes(r,20971520,declared),{httpMetadata:{contentType:'application/octet-stream'}})}
  else{
   if(!r.body)fail(400,'length_mismatch');
   const stream=new FixedLengthStream(declared);
   const write=r.body.pipeTo(stream.writable);
   const put=E().FILES.put(key,stream.readable,{httpMetadata:{contentType:'application/octet-stream'}});
   try{[stored]=await Promise.all([put,write])}catch{await Promise.allSettled([put,write]);fail(400,'upload_incomplete')}
  }
  if(!stored||stored.size!==declared)fail(400,'length_mismatch');
 }catch(e){try{await E().FILES.delete(key);await stmt("DELETE FROM entries WHERE owner=? AND id=? AND state='pending'",u.id,item.id).run()}catch{}throw e}
 const applied=await stmt("UPDATE entries SET state='ready' WHERE owner=? AND id=? AND state='pending'",u.id,item.id).run();
 if(applied.meta.changes!==1)fail(503,'service_unavailable');return result({item},201);
});
async function target(r:Request,c:Ctx,del=false){
 const u=await need(r),{id}=await c.params;if(!uuid.test(id))fail(404,'not_found');
 const it=await stmt('SELECT '+fields+",state FROM entries WHERE owner=? AND id=? AND (state='ready' OR (?=1 AND state='deleting'))",u.id,id,del?1:0).first<Item&{state:string}>();
 if(!it)fail(404,'not_found');return {u,it};
}
function contentRange(value:string|null,size:number){
 if(!value)return null;const m=/^bytes=(\d*)-(\d*)$/.exec(value);if(!m||(!m[1]&&!m[2])||size===0)return false;
 const a=m[1]?Number(m[1]):Math.max(0,size-Number(m[2])),b=m[1]?(m[2]?Math.min(size-1,Number(m[2])):size-1):size-1;
 if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||a>=size||b<a)return false;return {offset:a,length:b-a+1}
}
async function previewType(it:Item){
 const ext=it.name.split('.').at(-1)?.toLowerCase()??'';
 if(['txt','csv','log','md','json','xml','html','css','js','ts','yaml','yml'].includes(ext))return 'text/plain; charset=utf-8';
 if(it.size===0)return null;
 const head=await E().FILES.get('objects/'+it.id,{range:{offset:0,length:Math.min(it.size,32)}});
 if(!head)return null;const x=new Uint8Array(await head.arrayBuffer()),ascii=new TextDecoder().decode(x);
 const starts=(...b:number[])=>b.every((v,i)=>x[i]===v);
 if(ext==='png'&&starts(137,80,78,71,13,10,26,10))return 'image/png';
 if(['jpg','jpeg'].includes(ext)&&starts(255,216,255))return 'image/jpeg';
 if(ext==='gif'&&(ascii.startsWith('GIF87a')||ascii.startsWith('GIF89a')))return 'image/gif';
 if(ext==='webp'&&ascii.startsWith('RIFF')&&ascii.slice(8,12)==='WEBP')return 'image/webp';
 if(ext==='pdf'&&ascii.startsWith('%PDF-'))return 'application/pdf';
 if(ext==='mp3'&&(ascii.startsWith('ID3')||(x[0]===255&&(x[1]&224)===224)))return 'audio/mpeg';
 if(ext==='wav'&&ascii.startsWith('RIFF')&&ascii.slice(8,12)==='WAVE')return 'audio/wav';
 if(['ogg','oga','ogv'].includes(ext)&&ascii.startsWith('OggS'))return ext==='ogv'?'video/ogg':'audio/ogg';
 if(['mp4','m4a','mov'].includes(ext)&&ascii.slice(4,8)==='ftyp')return ext==='m4a'?'audio/mp4':ext==='mov'?'video/quicktime':'video/mp4';
 if(ext==='webm'&&starts(26,69,223,163))return 'video/webm';
 return null
}
async function deliver(r:Request,it:Item,preview=false){
 if(it.kind!=='file')fail(404,'not_found');const kind=preview?await previewType(it):null;
 if(preview&&!kind)fail(415,'preview_unavailable');
 const range=contentRange(r.headers.get('Range'),it.size);
 if(range===false)return new Response(null,{status:416,headers:{...HEAD,'Content-Range':'bytes */'+it.size}});
 const key='objects/'+it.id;
 const f=await E().FILES.get(key,range?{range}:undefined);
 if(!f||f.size!==it.size)fail(503,'file_unavailable');
 const encoded=encodeURIComponent(it.name).replace(/['()*]/g,ch=>'%'+ch.charCodeAt(0).toString(16));
 const h:Record<string,string>={...HEAD,'Content-Type':kind??'application/octet-stream','Content-Disposition':(preview?'inline':'attachment')+"; filename=\"download\"; filename*=UTF-8''"+encoded,'Content-Length':String(range?range.length:it.size),'Accept-Ranges':'bytes','Content-Security-Policy':"default-src 'none'; sandbox"};
 if(range)h['Content-Range']='bytes '+range.offset+'-'+(range.offset+range.length-1)+'/'+it.size;
 if(r.method==='HEAD'){await f.body.cancel();return new Response(null,{status:range?206:200,headers:h})}
 return new Response(f.body,{status:range?206:200,headers:h})
}
export const itemGet=(r:Request,c:Ctx)=>run(async()=>{const {it}=await target(r,c);return deliver(r,it,new URL(r.url).searchParams.get('preview')==='1')});
export const itemPatch=(r:Request,c:Ctx)=>run(async()=>{
 sameOrigin(r);const {u,it}=await target(r,c),name=filename((await body(r)).name);if(!u.canUpload)fail(403,'permission_denied');
 const updated=await stmt("UPDATE entries SET name=? WHERE owner=? AND id=? AND state='ready' RETURNING "+fields,name,u.id,it.id).first<Item>();
 if(!updated)fail(404,'not_found');return result({item:updated});
});
export const itemDelete=(r:Request,c:Ctx)=>run(async()=>{
 sameOrigin(r);const {u,it}=await target(r,c,true);if(!u.canDelete)fail(403,'permission_denied');
 if(it.kind==='folder'){
 const x=await stmt("DELETE FROM entries WHERE id=? AND owner=? AND kind='folder' AND state='ready' AND NOT EXISTS (SELECT 1 FROM entries WHERE owner=? AND parent=?)",it.id,u.id,u.id,it.id).run();if(!x.meta.changes)fail(409,'folder_not_empty');
 }else{
 const x=await stmt("UPDATE entries SET state='deleting' WHERE id=? AND owner=? AND state IN('ready','deleting')",it.id,u.id).run();if(!x.meta.changes)fail(404,'not_found');
 await E().FILES.delete('objects/'+it.id);await stmt("DELETE FROM entries WHERE id=? AND owner=? AND state='deleting'",it.id,u.id).run();
 }return new Response(null,{status:204,headers:HEAD})
});
export const sharesGet=(r:Request)=>run(async()=>{
 const u=await need(r),entry=new URL(r.url).searchParams.get('entry');if(!entry||!uuid.test(entry))fail(400,'invalid_item');
 const rows=await stmt("SELECT s.id,s.expires,s.created FROM shares s JOIN entries e ON e.id=s.entry AND e.owner=s.owner WHERE s.owner=? AND s.entry=? AND s.expires>? AND e.state='ready' ORDER BY s.created DESC LIMIT 50",u.id,entry,Math.floor(Date.now()/1000)).all();return result({shares:rows.results})
});
export const sharesPost=(r:Request)=>run(async()=>{
 sameOrigin(r);const u=await need(r),d=await body(r),n=Math.floor(Date.now()/1000);
 if(d.action==='revoke'){if(typeof d.id!=='string'||!uuid.test(d.id))fail(400,'invalid_item');await stmt('DELETE FROM shares WHERE id=? AND owner=?',d.id,u.id).run();return result({revoked:true})}
 if(d.action!=='create'||typeof d.entry!=='string'||!uuid.test(d.entry)||typeof d.seconds!=='number'||!Number.isInteger(d.seconds)||d.seconds<60||d.seconds>604800)fail(400,'invalid_share');
 const token=rand(32),id=crypto.randomUUID();
 await stmt('DELETE FROM shares WHERE owner=? AND expires<=?',u.id,n).run();
 const x=await stmt("INSERT INTO shares(id,digest,entry,owner,expires,created) SELECT ?,?,id,owner,?,? FROM entries WHERE id=? AND owner=? AND kind='file' AND state='ready' AND (SELECT count(*) FROM shares WHERE owner=? AND entry=?)<50",id,await digest(token),n+d.seconds,n,d.entry,u.id,u.id,d.entry).run();
 if(!x.meta.changes)fail(404,'not_found');return result({id,url:'https://cf-cloud.manalejandro.com/api/share?token='+token,expires:n+d.seconds},201)
});
export const publicShare=(r:Request)=>run(async()=>{
 const t=new URL(r.url).searchParams.get('token');if(!t||!/^[a-f0-9]{64}$/.test(t))fail(404,'not_found');
 const it=await stmt("SELECT e.id,e.name,coalesce(e.size_bytes,e.size) AS size,e.kind,e.createdAt FROM shares s JOIN entries e ON e.id=s.entry AND e.owner=s.owner JOIN users u ON u.id=s.owner WHERE s.digest=? AND s.expires>? AND e.state='ready' AND e.kind='file' AND (u.status='legacy' OR (u.status='approved' AND u.verified_at IS NOT NULL))",await digest(t),Math.floor(Date.now()/1000)).first<Item>();
 if(!it)fail(404,'not_found');return deliver(r,it);
});
