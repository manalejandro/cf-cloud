'use client';
import {useEffect,useRef,useState} from 'react';
import type {PDFDocumentProxy,PDFDocumentLoadingTask,RenderTask} from 'pdfjs-dist';
const labels={
en:{loading:'Loading PDF…',error:'Unable to display this PDF. You can download the original.',previous:'Previous page',next:'Next page',page:'Page'},
es:{loading:'Cargando PDF…',error:'No se puede mostrar este PDF. Puedes descargar el original.',previous:'Página anterior',next:'Página siguiente',page:'Página'},
zh:{loading:'正在加载 PDF…',error:'无法显示此 PDF。你可以下载原文件。',previous:'上一页',next:'下一页',page:'页'}
};
export default function PdfPreview({src,locale}:{src:string;locale:keyof typeof labels}){
const w=labels[locale];
const [doc,setDoc]=useState<PDFDocumentProxy|null>(null);
const [page,setPage]=useState(1);
const [ready,setReady]=useState(false);
const [failed,setFailed]=useState(false);
const surface=useRef<HTMLDivElement>(null);
useEffect(()=>{
let active=true;let task:PDFDocumentLoadingTask|undefined;
setDoc(null);setPage(1);setFailed(false);setReady(false);
(async()=>{
const url=new URL(src,window.location.origin);
if(url.origin!==window.location.origin)throw Error('Invalid origin');
const pdf=await import('pdfjs-dist');
if(!active)return;
const assets='/pdfjs-assets/'+pdf.version+'/';
pdf.GlobalWorkerOptions.workerSrc=assets+'pdf.worker.min.mjs';
task=pdf.getDocument({url:url.href,withCredentials:true,cMapUrl:assets+'cmaps/',cMapPacked:true,standardFontDataUrl:assets+'standard_fonts/',wasmUrl:assets+'wasm/',iccUrl:assets+'iccs/',enableXfa:false,maxImageSize:16000000,disableAutoFetch:true,disableStream:true});
const loaded=await task.promise;
if(active)setDoc(loaded);
})().catch(()=>{if(active)setFailed(true)});
return()=>{active=false;if(task)void task.destroy().catch(()=>{});};
},[src]);
useEffect(()=>{
if(!doc||!surface.current)return;
const host=surface.current;
let active=true;let job:RenderTask|undefined;
const canvas=document.createElement('canvas');
setReady(false);setFailed(false);host.replaceChildren();
(async()=>{
const p=await doc.getPage(page);
if(!active)return;
const original=p.getViewport({scale:1});
if(!Number.isFinite(original.width)||!Number.isFinite(original.height)||original.width<=0||original.height<=0)throw Error('Invalid page size');
const scale=Math.min(1600/Math.max(original.width,original.height),Math.sqrt(3000000/(original.width*original.height)));
const viewport=p.getViewport({scale});
canvas.width=Math.max(1,Math.floor(viewport.width));canvas.height=Math.max(1,Math.floor(viewport.height));
canvas.setAttribute('role','img');canvas.setAttribute('aria-label',w.page+' '+page);
job=p.render({canvas,viewport,background:'white'});
await job.promise;
if(active){host.replaceChildren(canvas);setReady(true)}
})().catch(()=>{if(active)setFailed(true)});
return()=>{active=false;job?.cancel();host.replaceChildren();canvas.width=0;canvas.height=0;};
},[doc,page,w.page]);
return <section className="pdf-preview" aria-label="PDF">
{doc&&<div className="pdf-controls"><button className="secondary" type="button" disabled={page<=1||!ready} onClick={()=>setPage(n=>n-1)} aria-label={w.previous}>‹</button><span aria-live="polite">{w.page} {page} / {doc.numPages}</span><button className="secondary" type="button" disabled={page>=doc.numPages||!ready} onClick={()=>setPage(n=>n+1)} aria-label={w.next}>›</button></div>}
{failed?<p role="alert">{w.error}</p>:!ready?<p role="status">{w.loading}</p>:null}
<div ref={surface} className="pdf-page" data-rendered={ready?'true':'false'}/>
</section>;
}
