import { E,USER_QUOTA,MAX_FILE,HEAD,result,run,fail,stmt,sameOrigin,decimal,bytes,body } from './cloud-common';
import { need,type User } from './cloud-auth';

const utf=new TextEncoder();
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
function parentId(p:unknown){
  if(p===null||p===undefined||p==='')return null;
  if(typeof p!=='string'||!uuid.test(p))fail(400,'invalid_parent');
  return p;
}
function filename(n:unknown){
  if(typeof n!=='string')fail(400,'invalid_name');
  const s=n.normalize('NFC');
  if(!s||s.trim()!==s||s==='.'||s==='..'||utf.encode(s).length>180||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069/\\]/u.test(s))fail(400,'invalid_name');
  return s;
}
const fields='id,name,size,kind,createdAt';
type Item={id:string;name:string;size:number;kind:'file'|'folder';createdAt:string};
export const filesGet=(r:Request)=>run(async()=>{
  const u=await need(r),p=parentId(new URL(r.url).searchParams.get('parent'));
  if(p&&!await stmt("SELECT id FROM entries WHERE id=? AND owner=? AND kind='folder' AND state='ready'",p,u.id).first())fail(404,'parent_not_found');
  const rows=await stmt('SELECT '+fields+" FROM entries WHERE owner=? AND parent IS ? AND state='ready' ORDER BY kind DESC,name COLLATE NOCASE,id LIMIT 1000",u.id,p).all<Item>();
  const usage=await stmt('SELECT used FROM meter WHERE owner=?',u.id).first<number>('used');
  return result({items:rows.results,usage:usage??0,quota:USER_QUOTA,parent:p});
});
function insert(u:User,p:string|null,i:Item,state:string){
  return stmt('INSERT INTO entries(id,owner,parent,name,kind,size,state,createdAt) VALUES(?,?,?,?,?,?,?,?)',i.id,u.id,p,i.name,i.kind,i.size,state,i.createdAt).run();
}
export const foldersPost=(r:Request)=>run(async()=>{
  sameOrigin(r);const u=await need(r),d=await body(r),p=parentId(d.parent);
  const item:Item={id:crypto.randomUUID(),kind:'folder',size:0,name:filename(d.name),createdAt:new Date().toISOString()};
  await insert(u,p,item,'ready');
  return result({item},201);
});
export const filesPost=(r:Request)=>run(async()=>{
  sameOrigin(r);const u=await need(r),params=new URL(r.url).searchParams,p=parentId(params.get('parent')),name=filename(params.get('name'));
  const declared=decimal(r.headers.get('X-Upload-Size'))??decimal(r.headers.get('Content-Length'));
  if(declared===null)fail(411,'length_required');
  if(declared>MAX_FILE)fail(413,'too_large');
  const item:Item={id:crypto.randomUUID(),kind:'file',size:declared,name,createdAt:new Date().toISOString()};
  await insert(u,p,item,'pending');
  const key='objects/'+item.id;
  let data:Uint8Array;
  try{data=await bytes(r,MAX_FILE,declared)}catch(e){
    await stmt("DELETE FROM entries WHERE owner=? AND id=? AND state='pending'",u.id,item.id).run();throw e;
  }
  try{await E().FILES.put(key,data,{httpMetadata:{contentType:'application/octet-stream'}})}catch(e){
    await E().FILES.delete(key);
    await stmt("DELETE FROM entries WHERE owner=? AND id=? AND state='pending'",u.id,item.id).run();throw e;
  }
  const applied=await stmt("UPDATE entries SET state='ready' WHERE owner=? AND id=? AND state='pending'",u.id,item.id).run();
  if(applied.meta.changes!==1)fail(503,'service_unavailable');
  return result({item},201);
});
type Ctx={params:Promise<{id:string}>};
async function target(r:Request,c:Ctx,del=false){
  const u=await need(r),{id}=await c.params;
  if(!uuid.test(id))fail(404,'not_found');
  const it=await stmt('SELECT '+fields+",state FROM entries WHERE owner=? AND id=? AND (state='ready' OR (?=1 AND state='deleting'))",u.id,id,del?1:0).first<Item&{state:string}>();
  if(!it)fail(404,'not_found');return {u,it};
}
export const itemGet=(r:Request,c:Ctx)=>run(async()=>{
  const {it}=await target(r,c);if(it.kind!=='file')fail(404,'not_found');
  const f=await E().FILES.get('objects/'+it.id);
  if(!f||f.size!==it.size)fail(503,'file_unavailable');
  const encoded=encodeURIComponent(it.name).replace(/['()*]/g,ch=>'%'+ch.charCodeAt(0).toString(16));
  return new Response(f.body,{headers:{...HEAD,'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename=\"download\"; filename*=UTF-8''"+encoded,'Content-Length':String(it.size),'Content-Security-Policy':"default-src 'none'; sandbox"}});
});
export const itemPatch=(r:Request,c:Ctx)=>run(async()=>{
  sameOrigin(r);const {u,it}=await target(r,c),name=filename((await body(r)).name);
  const updated=await stmt("UPDATE entries SET name=? WHERE owner=? AND id=? AND state='ready' RETURNING "+fields,name,u.id,it.id).first<Item>();
  if(!updated)fail(404,'not_found');return result({item:updated});
});
export const itemDelete=(r:Request,c:Ctx)=>run(async()=>{
  sameOrigin(r);const {u,it}=await target(r,c,true);
  if(it.kind==='folder'){
    const x=await stmt("DELETE FROM entries WHERE id=? AND owner=? AND kind='folder' AND state='ready' AND NOT EXISTS (SELECT 1 FROM entries WHERE owner=? AND parent=?)",it.id,u.id,u.id,it.id).run();
    if(!x.meta.changes)fail(409,'folder_not_empty');
  }else{
    const x=await stmt("UPDATE entries SET state='deleting' WHERE id=? AND owner=? AND state IN('ready','deleting')",it.id,u.id).run();
    if(!x.meta.changes)fail(404,'not_found');
    await E().FILES.delete('objects/'+it.id);
    await stmt("DELETE FROM entries WHERE id=? AND owner=? AND state='deleting'",it.id,u.id).run();
  }
  return new Response(null,{status:204,headers:HEAD});
});
