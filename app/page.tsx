'use client';
import {planFiles,captureDrop,executePlan,type UploadNode} from '../lib/folder-upload';

import { useState, useEffect, useRef, type FormEvent, type DragEvent } from 'react';
import {words,Modal,AdminPanel,ShareModal,PreviewModal,type Account} from './cloud-ui';
const androidReleases = "https://github.com/manalejandro/cf-cloud/releases";
const androidApk = androidReleases + "/latest/download/cf-cloud-app.apk";
const copy = {
  "en": {
    "title": "Your files, your space.",
    "subtitle": "A private cloud on the edge. Keep your work, photos and documents close, wherever you are.",
    "signin": "Sign in",
    "register": "Create account",
    "username": "Username",
    "password": "Password",
    "signinHint": "Already have an account?",
    "registerHint": "New to cf-cloud?",
    "private": "Private by default",
    "feature": "Your own secure file space",
    "files": "All files",
    "recent": "Recent",
    "storage": "Storage",
    "plan": "Personal cloud",
    "upload": "Upload files",
    "folder": "New folder",
    "search": "Search files",
    "name": "Name",
    "size": "Size",
    "modified": "Created",
    "actions": "Actions",
    "empty": "Your space starts here",
    "emptyHint": "Drop files here or choose Upload files to get started.",
    "download": "Download",
 "androidDownload": "Download for Android",
 "androidNote": "Android 7.0+ · Signed APK; new key each release",
 "androidReleases": "Release notes",
    "rename": "Rename",
    "remove": "Delete",
    "cancel": "Cancel",
    "save": "Save",
    "deleteTitle": "Delete this item?",
    "deleteHint": "This removes the item from your cloud. Folders must be empty.",
    "logout": "Sign out",
    "working": "Working…",
    "loading": "Loading your cloud…",
    "uploading": "Uploading",
    "used": "used",
    "root": "My files",
    "error": "Something went wrong",
    "done": "Saved",
    "drop": "Drop files to upload",
    "language": "Language",
    "noResults": "No matching files",
    "secure": "Private storage",
    "file": "File",
    "folderType": "Folder",
    "session": "Your session has ended. Sign in again.",
    "quota": "Storage quota exceeded.",
    "invalid": "Check the values and try again.",
    "exists": "That name is already in use.",
    "forbidden": "This action is not available.",
    "limit": "Too many requests. Please try again later.",
    "tooBig": "This file exceeds the upload limit.",
    "invalidCredentials": "Incorrect email or password.",
    "notFound": "Item not found.",
    "folderNotEmpty": "Empty the folder before deleting it.",
    "unavailable": "Service is temporarily unavailable.",
    "showPassword": "Show password",
    "hidePassword": "Hide password",
    "passwordHint": "Use at least 12 characters.",
    "back": "Back",
    "uploadHint": "Up to 20 MiB per file",
    "privacyNote": "Files are private unless you create a temporary download link.",
    "count": "items"
  },
  "es": {
    "title": "Tus archivos, tu espacio.",
    "subtitle": "Una nube privada en el edge. Lleva tu trabajo, fotos y documentos contigo, estés donde estés.",
    "signin": "Iniciar sesión",
    "register": "Crear cuenta",
    "username": "Usuario",
    "password": "Contraseña",
    "signinHint": "¿Ya tienes una cuenta?",
    "registerHint": "¿Eres nuevo en cf-cloud?",
    "private": "Privado por defecto",
    "feature": "Tu espacio seguro de archivos",
    "files": "Todos los archivos",
    "recent": "Recientes",
    "storage": "Almacenamiento",
    "plan": "Nube personal",
    "upload": "Subir archivos",
    "folder": "Nueva carpeta",
    "search": "Buscar archivos",
    "name": "Nombre",
    "size": "Tamaño",
    "modified": "Creado",
    "actions": "Acciones",
    "empty": "Tu espacio empieza aquí",
    "emptyHint": "Arrastra archivos aquí o elige Subir archivos para empezar.",
    "download": "Descargar",
 "androidDownload": "Descargar para Android",
 "androidNote": "Android 7.0+ · APK firmado; nueva clave por versión",
 "androidReleases": "Notas de versión",
    "rename": "Renombrar",
    "remove": "Eliminar",
    "cancel": "Cancelar",
    "save": "Guardar",
    "deleteTitle": "¿Eliminar este elemento?",
    "deleteHint": "Se eliminará de tu nube. Las carpetas deben estar vacías.",
    "logout": "Cerrar sesión",
    "working": "Procesando…",
    "loading": "Cargando tu nube…",
    "uploading": "Subiendo",
    "used": "usado",
    "root": "Mis archivos",
    "error": "Algo ha salido mal",
    "done": "Guardado",
    "drop": "Suelta archivos para subirlos",
    "language": "Idioma",
    "noResults": "No hay coincidencias",
    "secure": "Almacenamiento privado",
    "file": "Archivo",
    "folderType": "Carpeta",
    "session": "Tu sesión ha terminado. Vuelve a iniciar sesión.",
    "quota": "Has superado la cuota de almacenamiento.",
    "invalid": "Revisa los valores e inténtalo de nuevo.",
    "exists": "Ese nombre ya está en uso.",
    "forbidden": "Esta acción no está disponible.",
    "limit": "Demasiadas solicitudes. Inténtalo más tarde.",
    "tooBig": "El archivo supera el límite de subida.",
    "invalidCredentials": "Correo o contraseña incorrectos.",
    "notFound": "Elemento no encontrado.",
    "folderNotEmpty": "Vacía la carpeta antes de eliminarla.",
    "unavailable": "Servicio temporalmente no disponible.",
    "showPassword": "Mostrar contraseña",
    "hidePassword": "Ocultar contraseña",
    "passwordHint": "Usa al menos 12 caracteres.",
    "back": "Volver",
    "uploadHint": "Hasta 20 MiB por archivo",
    "privacyNote": "Los archivos son privados salvo que crees un enlace temporal de descarga.",
    "count": "elementos"
  },
  "zh": {
    "title": "你的文件，你的空间。",
    "subtitle": "在边缘运行的私有云。无论身在何处，工作文件、照片和文档都触手可及。",
    "signin": "登录",
    "register": "创建账户",
    "username": "用户名",
    "password": "密码",
    "signinHint": "已有账户？",
    "registerHint": "第一次使用 cf-cloud？",
    "private": "默认私有",
    "feature": "专属安全文件空间",
    "files": "所有文件",
    "recent": "最近文件",
    "storage": "存储空间",
    "plan": "个人云盘",
    "upload": "上传文件",
    "folder": "新建文件夹",
    "search": "搜索文件",
    "name": "名称",
    "size": "大小",
    "modified": "创建时间",
    "actions": "操作",
    "empty": "从这里开启你的空间",
    "emptyHint": "将文件拖到此处，或点击上传文件开始。",
    "download": "下载",
 "androidDownload": "下载 Android 版",
 "androidNote": "Android 7.0+ · 已签名 APK，每版使用新密钥",
 "androidReleases": "版本说明",
    "rename": "重命名",
    "remove": "删除",
    "cancel": "取消",
    "save": "保存",
    "deleteTitle": "删除此项目？",
    "deleteHint": "此项目将从你的云盘删除。文件夹必须为空。",
    "logout": "退出登录",
    "working": "处理中…",
    "loading": "正在加载云盘…",
    "uploading": "正在上传",
    "used": "已使用",
    "root": "我的文件",
    "error": "出现错误",
    "done": "已保存",
    "drop": "松开以上传文件",
    "language": "语言",
    "noResults": "没有匹配的文件",
    "secure": "私有存储",
    "file": "文件",
    "folderType": "文件夹",
    "session": "会话已结束，请重新登录。",
    "quota": "存储空间配额已用完。",
    "invalid": "请检查输入后重试。",
    "exists": "名称已存在。",
    "forbidden": "无法执行此操作。",
    "limit": "请求过多，请稍后重试。",
    "tooBig": "文件超过上传大小限制。",
    "invalidCredentials": "邮箱或密码不正确。",
    "notFound": "找不到此项目。",
    "folderNotEmpty": "请先清空文件夹。",
    "unavailable": "服务暂时不可用。",
    "showPassword": "显示密码",
    "hidePassword": "隐藏密码",
    "passwordHint": "至少使用 12 个字符。",
    "back": "返回",
    "uploadHint": "每个文件最大 20 MiB",
    "privacyNote": "文件默认为私有，仅在创建临时下载链接后分享。",
    "count": "项"
  }
} as const;
type Locale = keyof typeof copy;
type User=Account;
type Entry = {id:string;name:string;size:number;kind:'file'|'folder';createdAt:string};
type Listing={items:Entry[];usage:number;quota:number|null;maxUpload:number|null;canUpload:boolean;canDelete:boolean;parent:string|null;nextOffset:number|null};
type Dialog = {kind:'folder'|'rename'|'delete';item?:Entry};
const bytes=(n:number)=>{if(!Number.isFinite(n))return '—';const units=['B','KiB','MiB','GiB','TiB'];let i=0;while(n>=1024&&i<units.length-1){n/=1024;i++}return n.toFixed(i===0?0:1)+' '+units[i]};
function Cloud(){return <svg viewBox="0 0 42 42" aria-hidden="true"><path d="M12 30h18a7 7 0 0 0 1-14 11 11 0 0 0-21-1 7.5 7.5 0 0 0 2 15Z" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"/><path d="m18 23 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/></svg>}
function Glyph({type}:{type:string}){const shapes:Record<string,React.ReactNode>={folder:<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z"/>,file:<><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></>,upload:<><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M4 16v4h16v-4"/></>,download:<><path d="M12 4v12m-5-5 5 5 5-5"/><path d="M4 16v4h16v-4"/></>,plus:<path d="M12 5v14M5 12h14"/>,search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,logout:<><path d="M10 4H4v16h6M10 12h11m-4-4 4 4-4 4"/></>,edit:<><path d="m4 20 4-1L20 7l-4-4L4 15zM13 6l4 4"/></>,trash:<><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/></>,lock:<><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,chevron:<path d="m9 6 6 6-6 6"/>,clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>};return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[type]||shapes.file}</svg>}
class ApiError extends Error{constructor(public code:string,public status:number){super(code)}}
async function request<T>(url:string,init?:RequestInit):Promise<T>{const r=await fetch(url,{...init,credentials:'same-origin',cache:'no-store'});if(!r.ok){let code='unavailable';try{const j:unknown=await r.json();if(j&&typeof j==='object'&&'error' in j&&typeof j.error==='string')code=j.error}catch{}throw new ApiError(code,r.status)}return (r.status===204?undefined:await r.json()) as T}
const json=(obj:unknown,method='POST')=>({method,headers:{'Content-Type':'application/json'},body:JSON.stringify(obj)});
export default function Home(){
	const [locale,setLocale]=useState<Locale>('en'),[user,setUser]=useState<User|null>(null),[checking,setChecking]=useState(true),[mode,setMode]=useState<'login'|'register'>('login');
	const [username,setUsername]=useState(''),[password,setPassword]=useState(''),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(false);
	const [trail,setTrail]=useState<{id:string;name:string}[]>([]),[listing,setListing]=useState<Listing|null>(null),[listFailed,setListFailed]=useState(false),[search,setSearch]=useState(''),[revision,setRevision]=useState(0),[sort,setSort]=useState<'name'|'recent'>('name'),[dialog,setDialog]=useState<Dialog|null>(null),[draft,setDraft]=useState(''),[drag,setDrag]=useState(false),[progress,setProgress]=useState('');
	const input=useRef<HTMLInputElement>(null),folderInput=useRef<HTMLInputElement>(null),op=useRef(false);
	const t=copy[locale], w=words[locale],parent=trail.at(-1)?.id??null;
 const ucopy={en:{folder:'Upload folder',drop:'Drop files or folders here',hint:'Drop files or folders here, or choose an upload option.',scan:'Reading folders…',invalid:'Some items could not be read, have invalid names or exceed the batch limit.',partial:'Uploaded items',path:'Item'},es:{folder:'Subir carpeta',drop:'Suelta archivos o carpetas aquí',hint:'Arrastra archivos o carpetas aquí, o elige una opción de subida.',scan:'Leyendo carpetas…',invalid:'No se pudieron leer algunos elementos, tienen nombres no válidos o superan el límite del lote.',partial:'Elementos subidos',path:'Elemento'},zh:{folder:'上传文件夹',drop:'将文件或文件夹拖放到此处',hint:'拖放文件或文件夹，或选择上传方式。',scan:'正在读取文件夹…',invalid:'部分项目无法读取、名称无效或超出批次限制。',partial:'已上传项目',path:'项目'}}[locale];
 const [verify,setVerify]=useState(''),[admin,setAdmin]=useState(false),[share,setShare]=useState<Entry|null>(null),[preview,setPreview]=useState<Entry|null>(null),[legacy,setLegacy]=useState('');
 useEffect(()=>{const token=new URLSearchParams(location.hash.slice(1)).get('verify');if(token&&/^[a-f0-9]{64}$/.test(token)){setVerify(token);history.replaceState(null,'',location.pathname+location.search)}},[]);
	useEffect(()=>{try{const stored=localStorage.getItem('cf-cloud-locale');if(stored&&Object.hasOwn(copy,stored))setLocale(stored as Locale)}catch{}},[]);
	useEffect(()=>{document.documentElement.lang=locale;try{localStorage.setItem('cf-cloud-locale',locale)}catch{}},[locale]);
	function translate(e:unknown){if(!(e instanceof ApiError))return t.error;const key=e.code.toLowerCase();if(key==='approval_required')return w.pending;if(key==='email_verification_required')return w.unverified;if(e.status===401)return key.includes('credential')||key.includes('login')?t.invalidCredentials:t.session;if(e.status===413||key.includes('too_large')||key.includes('size_limit'))return t.tooBig;if(e.status===429)return t.limit;if(e.status===403)return t.forbidden;if(e.status===404)return t.notFound;if(key.includes('quota')||e.status===507)return t.quota;if(key.includes('not_empty'))return t.folderNotEmpty;if(e.status===409)return t.exists;if(e.status===400)return t.invalid;return t.unavailable}
	function notice(s:string,isError=false){setError(isError);setMessage(s)}
	function reset(){setUser(null);setAdmin(false);setShare(null);setPreview(null);setTrail([]);setListing(null);setSearch('');setDialog(null);setChecking(false);setPassword('')}
	useEffect(()=>{let active=true;request<{user:User|null}>('/api/auth').then(x=>{if(active)setUser(x.user)}).catch(()=>{if(active)notice(copy.en.unavailable,true)}).finally(()=>{if(active)setChecking(false)});return()=>{active=false}},[]);
	useEffect(()=>{if(!user)return;let active=true;setListing(null);setListFailed(false);const q=parent?'?parent='+encodeURIComponent(parent):'';request<Listing>('/api/files'+q).then(x=>{if(active)setListing(x)}).catch(e=>{if(active){setListFailed(true);if(e instanceof ApiError&&e.status===401)reset();notice(translate(e),true)}});return()=>{active=false}},[user?.id,parent,revision]);
	useEffect(()=>{if(!dialog)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!op.current)setDialog(null)};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close)},[dialog]);
	async function authenticate(e:FormEvent){e.preventDefault();if(op.current)return;op.current=true;setBusy(true);setMessage('');try{const x=await request<{user:User|null}>('/api/auth',json({action:verify?'verify':mode,email:username,password,token:verify,locale}));setTrail([]);setUser(x.user??null);setPassword('');if(verify){setVerify('');setMode('login');notice(w.verified)}else if(mode==='register'){setMode('login');notice(w.sent)}setRevision(v=>v+1)}catch(e){notice(translate(e),true)}finally{setBusy(false);op.current=false}}
	async function resend(){if(op.current)return;op.current=true;setBusy(true);try{await request('/api/auth',json({action:'resend',email:username,password,locale}));notice(w.sent)}catch(e){notice(translate(e),true)}finally{op.current=false;setBusy(false)}}
 async function legacyEmail(e:FormEvent){e.preventDefault();try{await request('/api/auth',json({action:'legacy_email',email:legacy,locale}));setLegacy('');notice(w.sent)}catch(e){notice(translate(e),true)}}
 async function more(){if(listing?.nextOffset===null||!listing)return;try{const q=new URLSearchParams({offset:String(listing.nextOffset)});if(parent)q.set('parent',parent);const x=await request<Listing>('/api/files?'+q);setListing(p=>p?{...x,items:[...p.items,...x.items]}:x)}catch(e){notice(translate(e),true)}}
 async function logout(){if(op.current)return;op.current=true;setBusy(true);try{await request('/api/auth',json({action:'logout'}));reset();setMessage('')}catch(e){notice(translate(e),true)}finally{setBusy(false);op.current=false}}
	async function uploadPlan(make:()=>UploadNode[]|Promise<UploadNode[]>){
 if(op.current||!user||!(listing?.canUpload??user.canUpload))return;
 op.current=true;setBusy(true);setDrag(false);setMessage('');setProgress(ucopy.scan);
 let completed=0,total=0,current='';
 const destination=parent;
 try{
 const nodes=await make();total=nodes.length;
 if(!total){notice(ucopy.invalid,true);return}
 const max=listing?listing.maxUpload:user.maxUpload;
 if(max!==null&&nodes.some(n=>n.file&&n.file.size>max))throw new ApiError('too_large',413);
 const remaining=listing?.quota!==null&&listing?Math.max(0,listing.quota-listing.usage):null;
 if(remaining!==null&&nodes.reduce((sum,n)=>sum+(n.file?.size??0),0)>remaining)throw new ApiError('quota_exceeded',507);
 await executePlan(nodes,destination,async(name,parent)=>{const x=await request<{item:Entry}>('/api/folders',json({name,parent}));return x.item.id},async(file,name,parent)=>{
 const qs=new URLSearchParams({name});if(parent)qs.set('parent',parent);
 await request('/api/files?'+qs.toString(),{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Upload-Size':String(file.size)},body:file});
 },(done,count,path)=>{completed=done;current=path;setProgress(t.uploading+' '+Math.min(done+1,count)+' / '+count)});
 notice(t.done+' · '+ucopy.partial+': '+completed+' / '+total);
 }catch(e){if(e instanceof ApiError&&e.status===401)reset();notice((e instanceof ApiError?translate(e):ucopy.invalid)+(total?' · '+ucopy.partial+': '+completed+' / '+total:'')+(current?' · '+ucopy.path+': '+current:''),true)}
 finally{setProgress('');setBusy(false);op.current=false;setRevision(v=>v+1);if(input.current)input.current.value='';if(folderInput.current)folderInput.current.value=''}
 }
 function upload(files:FileList|File[]){const snapshot=Array.from(files);if(snapshot.length)void uploadPlan(()=>planFiles(snapshot))}
 function openDialog(kind:Dialog['kind'],item?:Entry){setDraft(item?.name||'');setDialog({kind,item});setMessage('')}
	async function submitDialog(e:FormEvent){e.preventDefault();if(!dialog||op.current)return;op.current=true;setBusy(true);try{if(dialog.kind==='folder')await request('/api/folders',json({name:draft,parent}));else if(dialog.item)await request('/api/files/'+encodeURIComponent(dialog.item.id),dialog.kind==='rename'?json({name:draft},'PATCH'):{method:'DELETE'});setDialog(null);notice(t.done);setRevision(v=>v+1)}catch(e){if(e instanceof ApiError&&e.status===401)reset();notice(translate(e),true)}finally{op.current=false;setBusy(false)}}
	function dropped(e:DragEvent){e.preventDefault();setDrag(false);if(op.current||!(listing?.canUpload??user?.canUpload))return;if(e.dataTransfer.types.includes('Files'))void uploadPlan(captureDrop(e.dataTransfer))}
	const languages=<select className="language" aria-label={t.language} value={locale} onChange={e=>setLocale(e.target.value as Locale)}><option value="en">English</option><option value="es">Español</option><option value="zh">简体中文</option></select>;
	const status=message?<div className={'toast '+(error?'error':'success')} role={error?'alert':'status'}>{message}<button aria-label={w.close} onClick={()=>setMessage('')}>×</button></div>:null;
	const brand=<div className="brand"><div className="mark"><img src="/cfcloud-logo.svg" alt="" width="44" height="44"/></div><span>CF<span className="brandAccent"> Cloud</span></span></div>;
	if(checking)return <main className="loading"><div className="mark"><img src="/cfcloud-logo.svg" alt="" width="44" height="44"/></div><p>{t.loading}</p></main>;
	if(verify||!user)return <main className="auth-page"><header className="auth-top">{brand}{languages}</header><div className="auth-grid"><section className="pitch"><div className="eyebrow"><Glyph type="lock"/>{t.private}</div><h1>{t.title}</h1><p>{t.subtitle}</p><div className="cloud-illustration" aria-hidden="true"><div className="orbit o1"/><div className="orbit o2"/><div className="orbit o3"/><div className="illus-cloud"><img src="/cfcloud-logo.svg" alt="" width="152" height="152"/></div><div className="float f1"><Glyph type="folder"/></div><div className="float f2"><Glyph type="file"/></div><div className="float f3"><Glyph type="lock"/></div></div><div className="pitch-note"><span className="dot"/>{t.feature}</div></section><section className="auth-panel"><div className="auth-box"><div className="small-mark"><Glyph type="lock"/></div><h2>{verify?w.verify:mode==='login'?t.signin:t.register}</h2><p>{verify?w.verifyHint:t.feature}</p><form onSubmit={authenticate}>{!verify&&<label>{mode==='register'?w.email:w.login}<input type={mode==='register'?'email':'text'} autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} required maxLength={254} placeholder="name@example.com"/></label>}<label>{t.password}<div className="password-wrap"><input autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} type={show?'text':'password'} required maxLength={128} minLength={mode==='register'?12:undefined}/><button type="button" className="textbtn" onClick={()=>setShow(x=>!x)}>{show?t.hidePassword:t.showPassword}</button></div>{mode==='register'&&<small>{t.passwordHint}</small>}</label><button className="primary full" disabled={busy}>{busy?t.working:verify?w.verify:mode==='login'?t.signin:t.register}<Glyph type="chevron"/></button></form>{!verify&&<div className="switch-mode">{mode==='login'?t.registerHint:t.signinHint} <button className="textbtn" onClick={()=>{setMode(m=>m==='login'?'register':'login');setMessage('')}}>{mode==='login'?t.register:t.signin}</button>{mode==='login'&&<button className="textbtn" disabled={busy||!username||!password} onClick={()=>void resend()}>{w.resend}</button>}</div>}<div className="safety"><Glyph type="lock"/>{t.privacyNote}</div><div className="android-download"><a className="android-download-button" href={androidApk} rel="noreferrer"><Glyph type="download"/><span><strong>{t.androidDownload}</strong><small>{t.androidNote}</small></span></a><a className="android-release-notes" href={androidReleases} rel="noreferrer">{t.androidReleases}</a></div></div>{status}</section></div></main>;
	const entries=(listing?.items||[]).filter(e=>e.name.toLocaleLowerCase(locale).includes(search.toLocaleLowerCase(locale))).sort((a,b)=>a.kind===b.kind?(sort==='recent'?b.createdAt.localeCompare(a.createdAt):a.name.localeCompare(b.name,locale)):a.kind==='folder'?-1:1);
	const used=listing?.usage??0,quota=listing?listing.quota:user.quota,percent=quota?Math.min(100,used/quota*100):0,canUpload=listing?.canUpload??user.canUpload,canDelete=listing?.canDelete??user.canDelete;
	return <div className="workspace"><aside className="sidebar">{brand}<div className="side-label">{t.plan}</div><button className={'side-item '+(sort==='name'?'active':'')} disabled={busy} onClick={()=>{setSort('name');setTrail([])}}><Glyph type="folder"/>{t.files}</button><button className={'side-item '+(sort==='recent'?'active':'')} onClick={()=>setSort('recent')}><Glyph type="clock"/>{t.recent}</button><div className="storage"><h3>{t.storage}</h3><div className="meter"><div style={{width:percent+'%'}}/></div><p>{bytes(used)} / {quota===null?w.unlimited:(quota/1e6).toLocaleString(locale)+" MB"} {t.used}</p><div className="secure"><Glyph type="lock"/>{t.secure}</div></div>{user.admin&&<button className="side-item admin-nav" disabled={busy} onClick={()=>setAdmin(v=>!v)}>{w.admin}</button>}<div className="side-bottom"><div className="avatar">{user.username.slice(0,1).toUpperCase()}</div><div className="account"><strong>{user.username}</strong><small>{t.plan}</small></div><button className="icon-btn" title={t.logout} aria-label={t.logout} onClick={logout} disabled={busy}><Glyph type="logout"/></button></div></aside><main className="drive"><header className="drive-header"><div className="mobile-brand">{brand}</div><div className="searchbox"><Glyph type="search"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t.search} aria-label={t.search}/></div>{languages}</header>{admin&&user.admin?<AdminPanel locale={locale} close={()=>setAdmin(false)}/>:<section className="drive-content" aria-busy={!listing&&!listFailed} onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect=busy||!canUpload?'none':'copy';if(!busy&&canUpload)setDrag(true)}}} onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setDrag(false)}} onDrop={dropped}>{!user.email&&<form className="legacy-email" onSubmit={legacyEmail}><label>{w.legacy}<input type="email" required value={legacy} onChange={e=>setLegacy(e.target.value)}/></label><button className="secondary">{w.verify}</button></form>}<div className="breadcrumb"><button disabled={busy} onClick={()=>setTrail([])}>{t.root}</button>{trail.map((f,i)=><span key={f.id}><Glyph type="chevron"/><button disabled={busy} onClick={()=>setTrail(p=>p.slice(0,i+1))}>{f.name}</button></span>)}</div><div className="drive-title"><div><h1>{trail.at(-1)?.name||t.files}</h1><p>{listing?listing.items.length+' '+t.count:listFailed?t.unavailable:t.loading}</p></div><div className="toolbar"><button className="secondary" onClick={()=>openDialog('folder')} disabled={busy||!canUpload}><Glyph type="plus"/>{t.folder}</button><button className="primary" onClick={()=>input.current?.click()} disabled={busy||!canUpload}><Glyph type="upload"/>{progress||t.upload}</button><button className="secondary upload-folder" onClick={()=>folderInput.current?.click()} disabled={busy||!canUpload}><Glyph type="folder"/>{ucopy.folder}</button><input ref={input} hidden type="file" multiple onChange={e=>e.target.files&&void upload(e.target.files)}/><input ref={folderInput} hidden type="file" multiple {...({webkitdirectory:""} as Record<string,string>)} onChange={e=>e.target.files&&void upload(e.target.files)}/></div></div>{progress&&<div className="upload-progress" role="status" aria-live="polite">{progress}</div>}{drag&&<div className="drop-overlay"><Glyph type="upload"/>{ucopy.drop}</div>}{status}{!listing?<div className="empty small">{listFailed?<><h2>{t.unavailable}</h2><button className="secondary" onClick={()=>setRevision(v=>v+1)}>{{en:"Try again",es:"Reintentar",zh:"重试"}[locale]}</button></>:<><span className="spinner"/>{t.loading}</>}</div>:entries.length===0?<div className="empty"><div className="empty-icon"><Glyph type="folder"/></div><h2>{search?t.noResults:t.empty}</h2><p>{!search&&ucopy.hint}</p>{!search&&<><button className="primary" onClick={()=>input.current?.click()} disabled={busy||!canUpload}><Glyph type="upload"/>{t.upload}</button><small>{(listing?.maxUpload??user.maxUpload)===null?w.unlimited:bytes((listing?.maxUpload??user.maxUpload)!)}</small></>}</div>:<div className="table-card"><table><thead><tr><th>{t.name}</th><th>{t.size}</th><th>{t.modified}</th><th className="right">{t.actions}</th></tr></thead><tbody>{entries.map(item=><tr key={item.id}><td><button className="file-name" disabled={busy} onClick={()=>item.kind==='folder'?setTrail(p=>[...p,item]):setPreview(item)}><span className={'file-icon '+item.kind}><Glyph type={item.kind}/></span><span>{item.name}<small>{item.kind==='folder'?t.folderType:t.file}</small></span></button></td><td>{item.kind==='folder'?'—':bytes(item.size)}</td><td>{new Date(item.createdAt).toLocaleDateString(locale==='zh'?'zh-CN':locale)}</td><td><div className="row-actions">{item.kind==='file'&&<button className="textbtn" onClick={()=>setShare(item)} aria-label={w.share+' '+item.name}>{w.share}</button>}{item.kind==='file'&&<a className="icon-btn" aria-label={t.download+' '+item.name} title={t.download} href={'/api/files/'+encodeURIComponent(item.id)}><Glyph type="download"/></a>}<button className="icon-btn" aria-label={t.rename+' '+item.name} title={t.rename} disabled={busy||!canUpload} onClick={()=>openDialog('rename',item)}><Glyph type="edit"/></button><button className="icon-btn danger" aria-label={t.remove+' '+item.name} title={t.remove} disabled={busy||!canDelete} onClick={()=>openDialog('delete',item)}><Glyph type="trash"/></button></div></td></tr>)}</tbody></table>{listing.nextOffset!==null&&<button className="secondary" onClick={()=>void more()}>{w.more}</button>}</div>}<div className="drive-footer"><Glyph type="lock"/>{t.privacyNote}</div></section>}</main>{share&&<ShareModal id={share.id} name={share.name} locale={locale} close={()=>setShare(null)}/ >}{preview&&<PreviewModal id={preview.id} name={preview.name} locale={locale} close={()=>setPreview(null)}/ >}{dialog&&<Modal title={dialog.kind==='folder'?t.folder:dialog.kind==='rename'?t.rename:t.deleteTitle} close={()=>{if(!busy)setDialog(null)}}><form onSubmit={submitDialog}>{dialog.kind==='delete'?<><p>{dialog.item?.name}</p><small>{t.deleteHint}</small></>:<label>{t.name}<input autoFocus value={draft} onChange={e=>setDraft(e.target.value)} required maxLength={255}/></label>}<div className="modal-actions"><button type="button" className="secondary" onClick={()=>setDialog(null)} disabled={busy}>{t.cancel}</button><button className={dialog.kind==='delete'?'danger-btn':'primary'} disabled={busy}>{busy?t.working:dialog.kind==='delete'?t.remove:t.save}</button></div></form></Modal>}</div>;
}
