import { body,stmt,run,fail,result,sameOrigin,E } from './cloud-common';
import { ADMIN,adminOnly } from './cloud-auth';
const maxBytes=Number.MAX_SAFE_INTEGER;
function size(x:unknown,nullable:boolean){if(x===null&&nullable)return null;if(typeof x!=='number'||!Number.isSafeInteger(x)||x<0||x>maxBytes)fail(400,'invalid_limit');return x}
function flag(x:unknown,nullable:boolean){if(x===null&&nullable)return null;if(typeof x!=='boolean')fail(400,'invalid_limit');return x?1:0}
export const adminGet=(r:Request)=>run(async()=>{
 await adminOnly(r);
 const settings=await stmt('SELECT quota_bytes,upload_bytes,can_upload,can_delete FROM instance_settings WHERE id=1').first();
 const users=await stmt('SELECT u.id,u.username,u.email,u.status,u.verified_at,u.email_verification_method,EXISTS(SELECT 1 FROM entries WHERE owner=u.id) AS has_entries,u.quota_bytes,u.upload_bytes,u.can_upload,u.can_delete,coalesce(m.used,0) AS usage FROM users u LEFT JOIN meter m ON m.owner=u.id WHERE u.id!=? ORDER BY u.status,u.email,u.username LIMIT 500',ADMIN).all();
 return result({settings,users:users.results});
});
export const adminPost=(r:Request)=>run(async()=>{
 sameOrigin(r);await adminOnly(r);const d=await body(r);
 if(d.action==='defaults'){
 const q=size(d.quota,false),up=size(d.maxUpload,false),cu=flag(d.canUpload,false),cd=flag(d.canDelete,false);
 await E().DB.batch([stmt('UPDATE instance_settings SET quota_bytes=?,upload_bytes=?,can_upload=?,can_delete=? WHERE id=1',q,up,cu,cd),stmt('INSERT INTO admin_audit(action,target,at) VALUES(?,?,?)','defaults','instance',Math.floor(Date.now()/1000))]);return result({saved:true})
 }
 if(typeof d.id!=='string'||!/^[a-f0-9-]{36}$/.test(d.id)||d.id===ADMIN)fail(400,'invalid_user');
 const id=d.id,n=Math.floor(Date.now()/1000);
 if(d.action==='verify_email'){
 if(typeof d.confirmation!=='string')fail(400,'confirmation_required');
 const statements=[stmt("INSERT INTO admin_audit(action,target,at) SELECT 'email_verified_manually',id,? FROM users WHERE id=? AND email=? AND verified_at IS NULL AND status!='suspended'",n,id,d.confirmation),stmt("UPDATE users SET verified_at=?,email_verification_method='admin' WHERE id=? AND email=? AND verified_at IS NULL AND status!='suspended' RETURNING id",n,id,d.confirmation)];
 const changes=await E().DB.batch(statements);
 if(!changes[1].results?.length)fail(409,'email_verification_unavailable');
 return result({saved:true});
 }
 if(d.action==='delete_user'){
 if(d.confirmation!==id)fail(400,'confirmation_required');
 const statements=[stmt("INSERT INTO admin_audit(action,target,at) SELECT 'account_deleted',id,? FROM users WHERE id=? AND NOT EXISTS(SELECT 1 FROM entries WHERE owner=users.id)",n,id),stmt("DELETE FROM users WHERE id=? AND NOT EXISTS(SELECT 1 FROM entries WHERE owner=users.id) RETURNING id",id),stmt("DELETE FROM meter WHERE owner=? AND NOT EXISTS(SELECT 1 FROM users WHERE id=?)",id,id)];
 const changes=await E().DB.batch(statements);
 if(!changes[1].results?.length)fail(409,'account_not_empty_or_missing');
 return result({saved:true});
 }
 if(d.action==='approve'||d.action==='suspend'){
 const status=d.action==='approve'?'approved':'suspended';
 const u=await stmt("UPDATE users SET status=CASE WHEN ?='approved' AND status IN('legacy','suspended') AND email IS NULL AND verified_at IS NULL THEN 'legacy' ELSE ? END WHERE id=? RETURNING id",status,status,id).first();
 if(!u)fail(404,'not_found');
 if(status==='suspended')await stmt('DELETE FROM sessions WHERE owner=?',id).run();
 await stmt('INSERT INTO admin_audit(action,target,at) VALUES(?,?,?)',status,id,n).run();return result({saved:true});
 }
 if(d.action==='limits'){
 const q=size(d.quota,true),up=size(d.maxUpload,true),cu=flag(d.canUpload,true),cd=flag(d.canDelete,true);
 const u=await stmt('UPDATE users SET quota_bytes=?,upload_bytes=?,can_upload=?,can_delete=? WHERE id=? RETURNING id',q,up,cu,cd,id).first();
 if(!u)fail(404,'not_found');await stmt('INSERT INTO admin_audit(action,target,at) VALUES(?,?,?)','limits',id,n).run();return result({saved:true});
 }
 return fail(400,'invalid_action');
});
