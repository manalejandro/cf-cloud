import {mkdtemp} from 'node:fs/promises';import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {createServer as httpServer} from 'node:http';
import {readFile} from 'node:fs/promises';import {resolve} from 'node:path';
import {once} from 'node:events';

export async function checkBrowser(mf,adminEmail,adminPw,temp,check){
 const portProbe=createServer();await new Promise(r=>portProbe.listen(0,'127.0.0.1',r));const port=portProbe.address().port;await new Promise(r=>portProbe.close(r));
 const profile=await mkdtemp(join(temp,'firefox-'));
 const ff=spawn('firefox',['--headless','--no-remote','--profile',profile,'--remote-debugging-port',String(port),'about:blank'],{stdio:['ignore','pipe','pipe']});
 let socket,proxy;
 try{
  await new Promise((resolve,reject)=>{let buf='';const timer=setTimeout(()=>reject(Error('Firefox BiDi start timed out')),20000);
   const handle=b=>{buf+=b.toString();if(buf.includes('WebDriver BiDi listening')){clearTimeout(timer);resolve()}};
   ff.stdout.on('data',handle);ff.stderr.on('data',handle);ff.once('error',e=>{clearTimeout(timer);reject(e)});ff.once('exit',c=>{clearTimeout(timer);reject(Error('Firefox exited '+c))})});
  socket=new WebSocket('ws://127.0.0.1:'+port+'/session');await once(socket,'open');
  let seq=0;const calls=new Map();
  socket.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&calls.has(m.id)){const f=calls.get(m.id);calls.delete(m.id);f(m)}});
  function bidi(method,params={}){return new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>{calls.delete(id);reject(Error('BiDi timeout '+method))},15000);calls.set(id,m=>{clearTimeout(timer);if(m.type==='error')reject(Error(method+': '+m.message));else resolve(m.result)});socket.send(JSON.stringify({id,method,params}))})}
  await bidi('session.new',{capabilities:{alwaysMatch:{}}});
  const {context}=await bidi('browsingContext.create',{type:'tab'});
  const target={context};
  const assets=resolve('.cloudflare/output/v1/workers/default/assets');
 proxy=httpServer(async(req,res)=>{try{const origin='http://127.0.0.1:'+proxy.address().port;const url=new URL(req.url,origin);if(url.pathname.includes('/_next/static/')||url.pathname.startsWith('/pdfjs-assets/')){const suffix=url.pathname.startsWith('/pdfjs-assets/')?url.pathname:url.pathname.slice(url.pathname.indexOf('/_next/static/'));const p=resolve(assets,'.'+suffix);if(!p.startsWith(assets+'/'))throw Error('invalid path');const data=await readFile(p);res.writeHead(200,{'Content-Type':p.endsWith('.css')?'text/css':(p.endsWith('.js')||p.endsWith('.mjs'))?'application/javascript':p.endsWith('.wasm')?'application/wasm':'application/octet-stream'});res.end(data);return}const buffers=[];for await(const chunk of req)buffers.push(chunk);const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v!==undefined&&k!=='host'&&k!=='connection'&&k!=='content-length')headers.set(k,Array.isArray(v)?v.join(', '):v);const r=await mf.dispatchFetch(url.href,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(buffers)});res.statusCode=r.status;for(const [k,v] of r.headers)if(k!=='transfer-encoding'&&k!=='content-encoding')res.setHeader(k,v);res.end(Buffer.from(await r.arrayBuffer()))}catch{res.writeHead(404);res.end('Not found')}});await new Promise(r=>proxy.listen(0,'127.0.0.1',r));const page='http://127.0.0.1:'+proxy.address().port;
  async function evaluate(expression){const r=await bidi('script.evaluate',{expression,target,awaitPromise:true});if(r.type==='exception')throw Error('Browser script: '+r.exceptionDetails.text);return r.result.value}
  async function until(expression){for(let i=0;i<60;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,200))}console.log('UI diagnostic',await evaluate("JSON.stringify({title:document.title,body:document.body?.innerText.slice(0,160),resources:performance.getEntriesByType('resource').map(e=>({path:new URL(e.name).pathname,status:e.responseStatus})).slice(0,15)})"));throw Error('UI not ready: '+expression)}
  const layout=()=>evaluate("JSON.stringify({width:innerWidth,scroll:document.documentElement.scrollWidth,css:[...document.styleSheets].length})");
  await bidi('browsingContext.navigate',{context,url:page+'/',wait:'complete'});
  await until("!!document.querySelector('.auth-page form input')");
 for (const [locale,label] of [['es','Descargar para Android'],['zh','下载 Android 版'],['en','Download for Android']]) {
 await evaluate("(()=>{const el=document.querySelector('select.language');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(el,"+JSON.stringify(locale)+");el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
 await until("document.querySelector('.android-download-button strong')?.textContent==="+JSON.stringify(label));
 check('Android download link '+locale,await evaluate("document.querySelector('.android-download-button')?.href==='https://github.com/manalejandro/cf-cloud/releases/latest/download/cf-cloud-app.apk' && document.querySelector('.android-release-notes')?.href==='https://github.com/manalejandro/cf-cloud/releases'"));
 }
 for(const width of [360,768,1280]){
 await bidi('browsingContext.setViewport',{context,viewport:{width,height:800}});
 check('Android download fits '+width,await evaluate("(()=>{const a=document.querySelector('.android-download-button');const r=a.getBoundingClientRect();return r.width>0&&r.height>=44&&r.left>=0&&r.right<=innerWidth+1&&getComputedStyle(a).display==='flex' && !a.closest('form')})()"));
 }

  for(const width of [360,768,1280]){await bidi('browsingContext.setViewport',{context,viewport:{width,height:800}});const m=JSON.parse(await layout());check('Firefox auth responsive '+width,m.width===width&&m.scroll<=width+1&&m.css>0)}
  check('Brand palette applied in browser',await evaluate("getComputedStyle(document.documentElement).getPropertyValue('--blue').trim().toLowerCase()==='#116d70' && getComputedStyle(document.querySelector('.auth-page')).backgroundColor==='rgb(242, 246, 247)'"));
 check('Login inputs have labels',await evaluate("[...document.querySelectorAll('.auth-page form input')].every(e=>e.labels.length>0)"));
  const credentials=JSON.stringify({email:adminEmail,password:adminPw});
  await evaluate("(()=>{const v="+credentials+";const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;for(const [e,x] of [[document.querySelector('input[autocomplete=username]'),v.email],[document.querySelector('input[autocomplete=current-password]'),v.password]]){set.call(e,x);e.dispatchEvent(new Event('input',{bubbles:true}))}})()");
  await evaluate("document.querySelector('.auth-page form button.primary').click();true");
  await until("!!document.querySelector('.drive-content[aria-busy=false]')");
  for(const width of [360,768,1280]){await bidi('browsingContext.setViewport',{context,viewport:{width,height:800}});const m=JSON.parse(await layout());check('Firefox workspace responsive '+width,m.width===width&&m.scroll<=width+1&&m.css>0)}
   check('Brand sidebar applied in browser',await evaluate("getComputedStyle(document.querySelector('.sidebar')).backgroundColor==='rgb(16, 45, 70)'"));
 check('Folder picker is enabled',await evaluate("!!document.querySelector('.upload-folder:not([disabled])')&&!!document.querySelector('input[type=file][webkitdirectory]')"));
 await evaluate("(()=>{const dt=new DataTransfer();const f=new File(['folder file'],'nested-test.txt');Object.defineProperty(f,'webkitRelativePath',{value:'PickerTest/Sub/nested-test.txt'});dt.items.add(f);const el=document.querySelector('input[webkitdirectory]');el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
 await until("Array.from(document.querySelectorAll('.file-name')).some(e=>e.textContent.includes('PickerTest'))");
 await evaluate("Array.from(document.querySelectorAll('.file-name')).find(e=>e.textContent.includes('PickerTest')).click();true");
 await until("Array.from(document.querySelectorAll('.file-name')).some(e=>e.textContent.includes('Sub'))");
 await evaluate("Array.from(document.querySelectorAll('.file-name')).find(e=>e.textContent.includes('Sub')).click();true");
 await until("Array.from(document.querySelectorAll('.file-name')).some(e=>e.textContent.includes('nested-test.txt'))");
 check('Firefox folder picker preserves nested path');
 await evaluate("document.querySelector('.breadcrumb button').click();true");
 await until("Array.from(document.querySelectorAll('.file-name')).some(e=>e.textContent.includes('PickerTest'))");
 await evaluate("(()=>{const dt=new DataTransfer();dt.items.add(new File(['drag bytes'],'drag-test.txt'));const el=document.querySelector('.drive-content');el.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));return true})()");
 await until("Array.from(document.querySelectorAll('.file-name')).some(e=>e.textContent.includes('drag-test.txt'))");
 check('Firefox drag and drop actually uploads file');
await evaluate("(function(){const dt=new DataTransfer();dt.items.add(new File([Uint8Array.from(atob(\"JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9Db3VudCAyIC9LaWRzIFszIDAgUiA0IDAgUl0gPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCAzMDAgNDAwXSAvUmVzb3VyY2VzIDw8ID4+IC9Db250ZW50cyA1IDAgUiA+PgplbmRvYmoKNCAwIG9iago8PCAvVHlwZSAvUGFnZSAvUGFyZW50IDIgMCBSIC9NZWRpYUJveCBbMCAwIDMwMCA0MDBdIC9SZXNvdXJjZXMgPDwgPj4gL0NvbnRlbnRzIDYgMCBSID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggMjYgPj4Kc3RyZWFtCjEgMCAwIHJnIDAgMCAzMDAgNDAwIHJlIGYKZW5kc3RyZWFtCmVuZG9iago2IDAgb2JqCjw8IC9MZW5ndGggMjYgPj4Kc3RyZWFtCjAgMCAxIHJnIDAgMCAzMDAgNDAwIHJlIGYKZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNwowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1OCAwMDAwMCBuIAowMDAwMDAwMTIxIDAwMDAwIG4gCjAwMDAwMDAyMjUgMDAwMDAgbiAKMDAwMDAwMDMyOSAwMDAwMCBuIAowMDAwMDAwNDA0IDAwMDAwIG4gCnRyYWlsZXIKPDwgL1NpemUgNyAvUm9vdCAxIDAgUiA+PgpzdGFydHhyZWYKNDc5CiUlRU9GCg==\"),c=>c.charCodeAt(0))],'viewer-test.pdf',{type:'application/pdf'}));const el=document.querySelector('.drive-content');el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));return true})()");
await until("Array.from(document.querySelectorAll('.file-name')).some(e=>e.textContent.includes('viewer-test.pdf'))");
await evaluate("Array.from(document.querySelectorAll('.file-name')).find(e=>e.textContent.includes('viewer-test.pdf')).click();true");
await until("!!document.querySelector('.pdf-page[data-rendered=true] canvas')");
check('PDF rendered first page',await evaluate("(()=>{const c=document.querySelector('.pdf-page canvas');return Array.from(c.getContext('2d').getImageData(c.width>>1,c.height>>1,1,1).data).join(',')})()==='255,0,0,255'"));
await evaluate("document.querySelector('.pdf-controls button:last-child').click();true");
await until("!!document.querySelector('.pdf-page[data-rendered=true] canvas') && (()=>{const c=document.querySelector('.pdf-page canvas');return Array.from(c.getContext('2d').getImageData(c.width>>1,c.height>>1,1,1).data).join(',')})()==='0,0,255,255'");
check('PDF rendered second page with different pixels');
await evaluate("document.querySelector('.pdf-controls button:first-child').click();true");
await until("!!document.querySelector('.pdf-page[data-rendered=true] canvas') && (()=>{const c=document.querySelector('.pdf-page canvas');return Array.from(c.getContext('2d').getImageData(c.width>>1,c.height>>1,1,1).data).join(',')})()==='255,0,0,255'");
check('PDF previous page restored');
await bidi('browsingContext.setViewport',{context,viewport:{width:360,height:800}});
check('PDF fits narrow screen',await evaluate("document.querySelector('.pdf-page canvas').getBoundingClientRect().width<=innerWidth && document.documentElement.scrollWidth<=innerWidth+1"));
await evaluate("document.querySelector('dialog[open] .modal-actions button.secondary').click();true");
await until("!document.querySelector('dialog[open]')");
check('PDF closed and canvas released',await evaluate("!document.querySelector('.pdf-page canvas')"));
await bidi('browsingContext.setViewport',{context,viewport:{width:1280,height:800}});

await evaluate("document.querySelector('.admin-nav').click();true");
  await until("!!document.querySelector('.admin-panel .policy-form')");
  for(const width of [360,768,1280]){await bidi('browsingContext.setViewport',{context,viewport:{width,height:800}});const m=JSON.parse(await layout());check('Firefox admin responsive '+width,m.width===width&&m.scroll<=width+1&&m.css>0)}
  check('Admin inputs have labels',await evaluate("[...document.querySelectorAll('.policy-form input,.policy-form select')].every(e=>e.labels.length>0)"));
  await evaluate("document.querySelector('.admin-panel .drive-title button').click();true");
  await until("!!document.querySelector('.toolbar button.secondary')");
  await evaluate("document.querySelector('.toolbar button.secondary').click();true");
  await until("!!document.querySelector('dialog[open]')");
  check('Dialog named and focus contained',await evaluate("!!document.querySelector('dialog[open]').getAttribute('aria-label')&&document.querySelector('dialog[open]').contains(document.activeElement)"));
  await evaluate("document.querySelector('dialog[open] button.secondary').click();true");
  await until("!document.querySelector('dialog[open]')");
  check('Dialog closes from cancel');
  await bidi('session.end');
 }finally{if(socket)socket.close();ff.kill('SIGTERM');if(proxy)await new Promise(r=>proxy.close(r))}
}
