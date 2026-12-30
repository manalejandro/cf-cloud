import test from 'node:test';
import assert from 'node:assert/strict';
import {planFiles,captureDrop,executePlan} from '../lib/folder-upload.ts';
function file(name,path=''){const f=new File(['sample'],name);Object.defineProperty(f,'webkitRelativePath',{value:path});return f}
const names=nodes=>nodes.map(n=>n.kind+':'+n.path.join('/'));
test('picker preserves nested paths and independent same filenames',()=>{
 const nodes=planFiles([file('a.txt','Root/One/a.txt'),file('a.txt','Root/Two/a.txt'),file('b.txt')]);
 assert.deepEqual(names(nodes),['folder:Root','folder:Root/One','file:Root/One/a.txt','folder:Root/Two','file:Root/Two/a.txt','file:b.txt']);
});
test('rejects invalid names and duplicate paths before requests',()=>{
 for(const bad of ['Root/../a.txt','Root//a.txt','Root/ a.txt','Root/'+String.fromCharCode(0)+'a.txt'])assert.throws(()=>planFiles([file('a.txt',bad)]));
 assert.throws(()=>planFiles([file('a.txt'),file('a.txt')]));
 assert.throws(()=>planFiles([file('x','Root/x'),file('z','Root/x/z')]));
});
const leaf=name=>({name,isFile:true,isDirectory:false,file:ok=>ok(file(name))});
const dir=(name,batches)=>({name,isFile:false,isDirectory:true,createReader(){let i=0;return{readEntries:ok=>ok(batches[i++]??[])}}});
const data=entries=>({items:entries.map(entry=>({kind:'file',webkitGetAsEntry:()=>entry,getAsFile:()=>null})),files:[]});
test('drag reads all batches and empty subfolders',async()=>{
 const batch=Array.from({length:100},(_,i)=>leaf('file'+i+'.txt'));
 const plan=await captureDrop(data([dir('Root',[batch,[leaf('last.txt'),dir('empty',[])]]),leaf('loose.txt')]))();
 assert.equal(plan.length,104);
 assert(names(plan).includes('folder:Root/empty'));assert(names(plan).includes('file:Root/last.txt'));
});
test('ordinary drop and unavailable item handling',async()=>{
 const f=file('loose.txt');assert.deepEqual(names(await captureDrop({items:[],files:[f]})()),['file:loose.txt']);
 await assert.rejects(captureDrop({items:[{kind:'file',webkitGetAsEntry:()=>null,getAsFile:()=>null}],files:[]})());
});
test('upload plan creates parents before files, stops on conflict without overwriting',async()=>{
 const plan=planFiles([file('a','Root/A/a'),file('b','Root/B/b')]);
 const calls=[];let completed=0;await assert.rejects(executePlan(plan,'destination',async(name,parent)=>{calls.push(['folder',name,parent]);if(name==='B')throw Error('conflict');return name+'-id'},async(f,name,parent)=>{calls.push(['file',name,parent]);assert.equal(await f.text(),'sample')},done=>{completed=done}),/conflict/);
 assert.equal(completed,3);assert.deepEqual(calls,[['folder','Root','destination'],['folder','A','Root-id'],['file','a','A-id'],['folder','B','Root-id']]);
});

