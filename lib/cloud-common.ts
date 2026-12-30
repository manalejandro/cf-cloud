import { ensureSchema } from './cloud-schema';
import { env } from 'cloudflare:workers';
export const E=()=>env as unknown as {DB:D1Database;FILES:R2Bucket;JWT_SECRET?:string;ADMIN_EMAIL?:string;ADMIN_PASSWORD_HASH?:string;EMAIL_FROM?:string;EMAIL?:{send(message:{to:string;from:string;subject:string;text:string}):Promise<unknown>}};
export const USER_QUOTA=268435456, MAX_FILE=20971520;
export const HEAD={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','Vary':'Cookie'};
export function result(data:unknown,status=200,extra:Record<string,string>={}){return Response.json(data,{status,headers:{...HEAD,...extra}})}
class Failure extends Error {constructor(readonly status:number,readonly code:string){super(code)}}
export function fail(status:number,code:string):never {throw new Failure(status,code)}
export async function run(fn:()=>Promise<Response>){
 try{await ensureSchema(E().DB);return await fn()}catch(e){
  if(e instanceof Failure)return result({error:e.code},e.status);
  const m=e instanceof Error?e.message:'';
  if(m.includes('parent_not_found'))return result({error:'parent_not_found'},404);
  if(m.includes('user_quota')||m.includes('service_quota'))return result({error:'quota_exceeded'},507);
  if(m.includes('account_limit'))return result({error:'registration_unavailable'},503);
  if(m.includes('UNIQUE constraint failed: users.email'))return result({error:'email_unavailable'},409);
 if(m.includes('permission_denied'))return result({error:'permission_denied'},403);
 if(m.includes('UNIQUE constraint failed: users.username'))return result({error:'username_unavailable'},409);
  if(m.includes('entry_name'))return result({error:'name_taken'},409);
  return result({error:'service_unavailable'},503);
 }
}
export function sameOrigin(r:Request){
 const u=new URL(r.url);
 if(r.headers.get('Origin')!==u.origin||r.headers.get('Sec-Fetch-Site')==='cross-site')fail(403,'origin_denied');
 if(u.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname))fail(403,'https_required');
 if(r.headers.has('Content-Encoding')&&r.headers.get('Content-Encoding')!=='identity')fail(415,'unsupported_encoding');
}
export function decimal(s:string|null):number|null{
 if(s===null)return null;if(!/^(0|[1-9][0-9]{0,9})$/.test(s))fail(400,'invalid_length');return Number(s);
}
export async function bytes(r:Request,max:number,expected?:number){
 const n=decimal(r.headers.get('Content-Length'));
 if(n!==null&&n>max)fail(413,'too_large');if(n!==null&&expected!==undefined&&expected!==n)fail(400,'length_mismatch');
 const cap=expected??n??max;if(cap>max)fail(413,'too_large');
 const out=new Uint8Array(cap);let used=0;const rd=r.body?.getReader();
 if(rd){try{for(;;){const x=await rd.read();if(x.done)break;if(x.value.byteLength>cap-used){await rd.cancel().catch(()=>{});fail(413,'too_large')}out.set(x.value,used);used+=x.value.byteLength}}finally{rd.releaseLock()}}
 if((n!==null&&used!==n)||(expected!==undefined&&used!==expected))fail(400,'length_mismatch');return out.subarray(0,used);
}
export async function body(r:Request){
 if(r.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')fail(415,'json_required');
 try{const x:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await bytes(r,4096)));if(x&&typeof x==='object'&&!Array.isArray(x))return x as Record<string,unknown>}catch(e){if(e instanceof Failure)throw e}return fail(400,'invalid_json');
}
export function stmt(sql:string,...args:(string|number|null)[]){const s=E().DB.prepare(sql);return args.length?s.bind(...args):s}
