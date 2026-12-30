export type UploadNode={kind:'folder'|'file';path:string[];file?:File};
const MAX_ITEMS=2000,MAX_DEPTH=64;
function segment(value:string){
 const s=value.normalize('NFC');
 if(!s||s.trim()!==s||s==='.'||s==='..'||new TextEncoder().encode(s).length>180||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069/\\]/u.test(s))throw Error('invalid_path');
 return s;
}
function collector(){
 const nodes=new Map<string,UploadNode>();
 function add(kind:UploadNode['kind'],raw:string[],file?:File){
 if(raw.length>MAX_DEPTH||!raw.length)throw Error('invalid_path');
 const path=raw.map(segment);
 for(let i=1;i<=path.length;i++){
 const p=path.slice(0,i),k=JSON.stringify(p),type=i===path.length?kind:'folder',old=nodes.get(k);
 if(old){if(old.kind!==type||type==='file')throw Error('duplicate_path');continue}
 if(nodes.size>=MAX_ITEMS)throw Error('too_many_items');
 nodes.set(k,{kind:type,path:p,...(type==='file'?{file}: {})});
 }
 }
 return {add,finish:()=>Array.from(nodes.values())};
}
export function planFiles(files:File[]){
 const plan=collector();
 for(const file of files)plan.add('file',file.webkitRelativePath?file.webkitRelativePath.split('/'):[file.name],file);
 return plan.finish();
}
type DropEntry={name:string;isFile:boolean;isDirectory:boolean;file?:(ok:(f:File)=>void,fail:(e:unknown)=>void)=>void;createReader?:()=>{readEntries:(ok:(entries:DropEntry[])=>void,fail:(e:unknown)=>void)=>void}};
export function captureDrop(data:DataTransfer){
 const items=Array.from(data.items??[]).filter(i=>i.kind==='file');
 const files=Array.from(data.files??[]);
 const entries=items.map(i=>({entry:i.webkitGetAsEntry?.() as DropEntry|null|undefined,file:i.getAsFile()}));
 return async()=>{
 if(!entries.length)return planFiles(files);
 const plan=collector();
 async function visit(entry:DropEntry,parent:string[]){
 const path=[...parent,entry.name];
 if(entry.isDirectory&&entry.createReader){
 plan.add('folder',path);
 const reader=entry.createReader();
 for(;;){const batch=await new Promise<DropEntry[]>((resolve,reject)=>reader.readEntries(resolve,reject));if(!batch.length)break;for(const child of batch)await visit(child,path);}
 }else if(entry.isFile&&entry.file){
 const f=await new Promise<File>((resolve,reject)=>entry.file!(resolve,reject));plan.add('file',path,f);
 }else throw Error('unreadable_item');
 }
 for(const item of entries){if(item.entry)await visit(item.entry,[]);else if(item.file)plan.add('file',[item.file.name],item.file);else throw Error('unreadable_item')}
 return plan.finish();
 };
}
export async function executePlan(nodes:UploadNode[],parent:string|null,createFolder:(name:string,parent:string|null)=>Promise<string>,uploadFile:(file:File,name:string,parent:string|null)=>Promise<void>,progress:(done:number,total:number,path:string)=>void){
 const folderIds=new Map<string,string>();let done=0;
 for(const node of nodes){
 const k=JSON.stringify(node.path.slice(0,-1)),id=node.path.length===1?parent:folderIds.get(k);
 if(id===undefined)throw Error('missing_parent');
 const name=node.path.at(-1)!;
 progress(done,nodes.length,node.path.join('/'));
 if(node.kind==='folder')folderIds.set(JSON.stringify(node.path),await createFolder(name,id));
 else await uploadFile(node.file!,name,id);
 done++;
 }
 progress(done,nodes.length,'');
}

