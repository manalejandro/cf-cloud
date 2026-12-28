'use client';

import { useState, useEffect, useRef, type FormEvent, type DragEvent } from 'react';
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
    "invalidCredentials": "Incorrect username or password.",
    "notFound": "Item not found.",
    "folderNotEmpty": "Empty the folder before deleting it.",
    "unavailable": "Service is temporarily unavailable.",
    "showPassword": "Show password",
    "hidePassword": "Hide password",
    "passwordHint": "Use at least 12 characters.",
    "back": "Back",
    "uploadHint": "Up to 20 MiB per file",
    "privacyNote": "Files are accessible only from your account. Downloads are always attachments.",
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
    "invalidCredentials": "Usuario o contraseña incorrectos.",
    "notFound": "Elemento no encontrado.",
    "folderNotEmpty": "Vacía la carpeta antes de eliminarla.",
    "unavailable": "Servicio temporalmente no disponible.",
    "showPassword": "Mostrar contraseña",
    "hidePassword": "Ocultar contraseña",
    "passwordHint": "Usa al menos 12 caracteres.",
    "back": "Volver",
    "uploadHint": "Hasta 20 MiB por archivo",
    "privacyNote": "Los archivos solo son accesibles desde tu cuenta. Las descargas se entregan como adjuntos.",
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
    "invalidCredentials": "用户名或密码不正确。",
    "notFound": "找不到此项目。",
    "folderNotEmpty": "请先清空文件夹。",
    "unavailable": "服务暂时不可用。",
    "showPassword": "显示密码",
    "hidePassword": "隐藏密码",
    "passwordHint": "至少使用 12 个字符。",
    "back": "返回",
    "uploadHint": "每个文件最大 20 MiB",
    "privacyNote": "只有你的账户可以访问这些文件。下载始终以附件形式提供。",
    "count": "项"
  }
} as const;
type Locale = keyof typeof copy;
type User = {id:string;username:string};
type Entry = {id:string;name:string;size:number;kind:'file'|'folder';createdAt:string};
type Listing = {items:Entry[];usage:number;quota:number;parent:string|null};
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
	const input=useRef<HTMLInputElement>(null),op=useRef(false);
	const t=copy[locale],parent=trail.at(-1)?.id??null;
	useEffect(()=>{try{const stored=localStorage.getItem('cf-cloud-locale');if(stored&&Object.hasOwn(copy,stored))setLocale(stored as Locale)}catch{}},[]);
	useEffect(()=>{document.documentElement.lang=locale;try{localStorage.setItem('cf-cloud-locale',locale)}catch{}},[locale]);
	function translate(e:unknown){if(!(e instanceof ApiError))return t.error;const key=e.code.toLowerCase();if(e.status===401)return key.includes('credential')||key.includes('login')?t.invalidCredentials:t.session;if(e.status===413||key.includes('too_large')||key.includes('size_limit'))return t.tooBig;if(e.status===429)return t.limit;if(e.status===403)return t.forbidden;if(e.status===404)return t.notFound;if(key.includes('quota')||e.status===507)return t.quota;if(key.includes('not_empty'))return t.folderNotEmpty;if(e.status===409)return t.exists;if(e.status===400)return t.invalid;return t.unavailable}
	function notice(s:string,isError=false){setError(isError);setMessage(s)}
	function reset(){setUser(null);setTrail([]);setListing(null);setSearch('');setDialog(null);setChecking(false);setPassword('')}
	useEffect(()=>{let active=true;request<{user:User|null}>('/api/auth').then(x=>{if(active)setUser(x.user)}).catch(()=>{if(active)notice(copy.en.unavailable,true)}).finally(()=>{if(active)setChecking(false)});return()=>{active=false}},[]);
	useEffect(()=>{if(!user)return;let active=true;setListing(null);setListFailed(false);const q=parent?'?parent='+encodeURIComponent(parent):'';request<Listing>('/api/files'+q).then(x=>{if(active)setListing(x)}).catch(e=>{if(active){setListFailed(true);if(e instanceof ApiError&&e.status===401)reset();notice(translate(e),true)}});return()=>{active=false}},[user?.id,parent,revision]);
	useEffect(()=>{if(!dialog)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!op.current)setDialog(null)};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close)},[dialog]);
	async function authenticate(e:FormEvent){e.preventDefault();if(op.current)return;op.current=true;setBusy(true);setMessage('');try{const x=await request<{user:User}>('/api/auth',json({action:mode,username,password}));setTrail([]);setUser(x.user);setPassword('');setRevision(v=>v+1)}catch(e){notice(translate(e),true)}finally{setBusy(false);op.current=false}}
	async function logout(){if(op.current)return;op.current=true;setBusy(true);try{await request('/api/auth',json({action:'logout'}));reset();setMessage('')}catch(e){notice(translate(e),true)}finally{setBusy(false);op.current=false}}
	async function upload(files:FileList|File[]){if(op.current||!user||!files.length)return;op.current=true;setBusy(true);setMessage('');try{let done=0;for(const f of Array.from(files)){setProgress(t.uploading+' '+(done+1)+' / '+files.length);const qs=new URLSearchParams({name:f.name});if(parent)qs.set('parent',parent);await request('/api/files?'+qs.toString(),{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Upload-Size':String(f.size)},body:f});done++}notice(t.done)}catch(e){if(e instanceof ApiError&&e.status===401)reset();notice(translate(e),true)}finally{setProgress('');setBusy(false);op.current=false;setRevision(v=>v+1);if(input.current)input.current.value=''}}
	function openDialog(kind:Dialog['kind'],item?:Entry){setDraft(item?.name||'');setDialog({kind,item});setMessage('')}
	async function submitDialog(e:FormEvent){e.preventDefault();if(!dialog||op.current)return;op.current=true;setBusy(true);try{if(dialog.kind==='folder')await request('/api/folders',json({name:draft,parent}));else if(dialog.item)await request('/api/files/'+encodeURIComponent(dialog.item.id),dialog.kind==='rename'?json({name:draft},'PATCH'):{method:'DELETE'});setDialog(null);notice(t.done);setRevision(v=>v+1)}catch(e){if(e instanceof ApiError&&e.status===401)reset();notice(translate(e),true)}finally{op.current=false;setBusy(false)}}
	function dropped(e:DragEvent){e.preventDefault();setDrag(false);void upload(e.dataTransfer.files)}
	const languages=<select className="language" aria-label={t.language} value={locale} onChange={e=>setLocale(e.target.value as Locale)}><option value="en">English</option><option value="es">Español</option><option value="zh">简体中文</option></select>;
	const status=message?<div className={'toast '+(error?'error':'success')} role={error?'alert':'status'}>{message}<button aria-label={t.cancel} onClick={()=>setMessage('')}>×</button></div>:null;
	const brand=<div className="brand"><div className="mark"><Cloud/></div><span>cf<span className="brandAccent">-cloud</span></span></div>;
	if(checking)return <main className="loading"><div className="mark"><Cloud/></div><p>{t.loading}</p></main>;
	if(!user)return <main className="auth-page"><header className="auth-top">{brand}{languages}</header><div className="auth-grid"><section className="pitch"><div className="eyebrow"><Glyph type="lock"/>{t.private}</div><h1>{t.title}</h1><p>{t.subtitle}</p><div className="cloud-illustration" aria-hidden="true"><div className="orbit o1"/><div className="orbit o2"/><div className="orbit o3"/><div className="illus-cloud"><Cloud/></div><div className="float f1"><Glyph type="folder"/></div><div className="float f2"><Glyph type="file"/></div><div className="float f3"><Glyph type="lock"/></div></div><div className="pitch-note"><span className="dot"/>{t.feature}</div></section><section className="auth-panel"><div className="auth-box"><div className="small-mark"><Glyph type="lock"/></div><h2>{mode==='login'?t.signin:t.register}</h2><p>{t.feature}</p><form onSubmit={authenticate}><label>{t.username}<input autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} required maxLength={32} placeholder="alex"/></label><label>{t.password}<div className="password-wrap"><input autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} type={show?'text':'password'} required maxLength={128} minLength={mode==='register'?12:undefined}/><button type="button" className="textbtn" onClick={()=>setShow(x=>!x)}>{show?t.hidePassword:t.showPassword}</button></div>{mode==='register'&&<small>{t.passwordHint}</small>}</label><button className="primary full" disabled={busy}>{busy?t.working:mode==='login'?t.signin:t.register}<Glyph type="chevron"/></button></form><div className="switch-mode">{mode==='login'?t.registerHint:t.signinHint} <button className="textbtn" onClick={()=>{setMode(m=>m==='login'?'register':'login');setMessage('')}}>{mode==='login'?t.register:t.signin}</button></div><div className="safety"><Glyph type="lock"/>{t.privacyNote}</div></div>{status}</section></div></main>;
	const entries=(listing?.items||[]).filter(e=>e.name.toLocaleLowerCase(locale).includes(search.toLocaleLowerCase(locale))).sort((a,b)=>a.kind===b.kind?(sort==='recent'?b.createdAt.localeCompare(a.createdAt):a.name.localeCompare(b.name,locale)):a.kind==='folder'?-1:1);
	const used=listing?.usage??0,quota=listing?.quota??0,percent=quota?Math.min(100,used/quota*100):0;
	return <div className="workspace"><aside className="sidebar">{brand}<div className="side-label">{t.plan}</div><button className={'side-item '+(sort==='name'?'active':'')} onClick={()=>{setSort('name');setTrail([])}}><Glyph type="folder"/>{t.files}</button><button className={'side-item '+(sort==='recent'?'active':'')} onClick={()=>setSort('recent')}><Glyph type="clock"/>{t.recent}</button><div className="storage"><h3>{t.storage}</h3><div className="meter"><div style={{width:percent+'%'}}/></div><p>{bytes(used)} / {bytes(quota)} {t.used}</p><div className="secure"><Glyph type="lock"/>{t.secure}</div></div><div className="side-bottom"><div className="avatar">{user.username.slice(0,1).toUpperCase()}</div><div className="account"><strong>{user.username}</strong><small>{t.plan}</small></div><button className="icon-btn" title={t.logout} aria-label={t.logout} onClick={logout} disabled={busy}><Glyph type="logout"/></button></div></aside><main className="drive"><header className="drive-header"><div className="mobile-brand">{brand}</div><div className="searchbox"><Glyph type="search"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t.search} aria-label={t.search}/></div>{languages}</header><section className="drive-content" onDragOver={e=>{e.preventDefault();if(e.dataTransfer.types.includes('Files'))setDrag(true)}} onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setDrag(false)}} onDrop={dropped}><div className="breadcrumb"><button onClick={()=>setTrail([])}>{t.root}</button>{trail.map((f,i)=><span key={f.id}><Glyph type="chevron"/><button onClick={()=>setTrail(p=>p.slice(0,i+1))}>{f.name}</button></span>)}</div><div className="drive-title"><div><h1>{trail.at(-1)?.name||t.files}</h1><p>{listing?listing.items.length+' '+t.count:listFailed?t.unavailable:t.loading}</p></div><div className="toolbar"><button className="secondary" onClick={()=>openDialog('folder')} disabled={busy}><Glyph type="plus"/>{t.folder}</button><button className="primary" onClick={()=>input.current?.click()} disabled={busy}><Glyph type="upload"/>{progress||t.upload}</button><input ref={input} hidden type="file" multiple onChange={e=>e.target.files&&void upload(e.target.files)}/></div></div>{drag&&<div className="drop-overlay"><Glyph type="upload"/>{t.drop}</div>}{status}{!listing?<div className="empty small">{listFailed?<><h2>{t.unavailable}</h2><button className="secondary" onClick={()=>setRevision(v=>v+1)}>{{en:"Try again",es:"Reintentar",zh:"重试"}[locale]}</button></>:<><span className="spinner"/>{t.loading}</>}</div>:entries.length===0?<div className="empty"><div className="empty-icon"><Glyph type="folder"/></div><h2>{search?t.noResults:t.empty}</h2><p>{!search&&t.emptyHint}</p>{!search&&<><button className="primary" onClick={()=>input.current?.click()} disabled={busy}><Glyph type="upload"/>{t.upload}</button><small>{t.uploadHint}</small></>}</div>:<div className="table-card"><table><thead><tr><th>{t.name}</th><th>{t.size}</th><th>{t.modified}</th><th className="right">{t.actions}</th></tr></thead><tbody>{entries.map(item=><tr key={item.id}><td><button className="file-name" onClick={()=>item.kind==='folder'?setTrail(p=>[...p,item]):window.location.assign('/api/files/'+encodeURIComponent(item.id))}><span className={'file-icon '+item.kind}><Glyph type={item.kind}/></span><span>{item.name}<small>{item.kind==='folder'?t.folderType:t.file}</small></span></button></td><td>{item.kind==='folder'?'—':bytes(item.size)}</td><td>{new Date(item.createdAt).toLocaleDateString(locale==='zh'?'zh-CN':locale)}</td><td><div className="row-actions">{item.kind==='file'&&<a className="icon-btn" aria-label={t.download} title={t.download} href={'/api/files/'+encodeURIComponent(item.id)}><Glyph type="download"/></a>}<button className="icon-btn" aria-label={t.rename} title={t.rename} disabled={busy} onClick={()=>openDialog('rename',item)}><Glyph type="edit"/></button><button className="icon-btn danger" aria-label={t.remove} title={t.remove} disabled={busy} onClick={()=>openDialog('delete',item)}><Glyph type="trash"/></button></div></td></tr>)}</tbody></table></div>}<div className="drive-footer"><Glyph type="lock"/>{t.privacyNote}</div></section></main>{dialog&&<div className="modal-backdrop" onMouseDown={e=>{if(e.currentTarget===e.target&&!busy)setDialog(null)}}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading"><h2 id="modal-heading">{dialog.kind==='folder'?t.folder:dialog.kind==='rename'?t.rename:t.deleteTitle}</h2><form onSubmit={submitDialog}>{dialog.kind==='delete'?<><p>{dialog.item?.name}</p><small>{t.deleteHint}</small></>:<label>{t.name}<input autoFocus value={draft} onChange={e=>setDraft(e.target.value)} required maxLength={255}/></label>}<div className="modal-actions"><button type="button" className="secondary" onClick={()=>setDialog(null)} disabled={busy}>{t.cancel}</button><button className={dialog.kind==='delete'?'danger-btn':'primary'} disabled={busy}>{busy?t.working:dialog.kind==='delete'?t.remove:t.save}</button></div></form></section></div>}</div>;
}
