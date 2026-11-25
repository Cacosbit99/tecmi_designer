'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{tmpdir}=require('node:os'),{join}=require('node:path'),{randomUUID}=require('node:crypto');
const {createApp}=require('../server/index.cjs'),Core=require('../dist/core.js');
const PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
const document=(name='Diseño local')=>({version:1,name,width:1080,height:1080,background:'#ffffff',layers:[],flow:[]});
async function fixture(t,options={}){const directory=fs.mkdtempSync(join(tmpdir(),'unes-services-'));let app,base,token;const filename=join(directory,'library.sqlite');async function start(extra={}){app=createApp({filename,provider:{catalog:()=>[]},...options,...extra});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+app.server.address().port;token=(await(await fetch(base+'/api/session')).json()).token;}await start();t.after(async()=>{await app.close();fs.rmSync(directory,{recursive:true,force:true});});const request=async(path,method='GET',data)=>{const r=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json','X-UNES-Token':token},body:data===undefined?undefined:JSON.stringify(data)});return {status:r.status,result:await r.json()};};return {request,get app(){return app;},get base(){return base;},filename,close:()=>app.close(),start};}
async function until(fn){for(let i=0;i<100;i++){const value=await fn();if(value)return value;await new Promise(r=>setTimeout(r,5));}throw Error('El proceso no completó su estado esperado.');}
test('Additive migrations preserve native documents and history; trash restores the same project and revisions',async t=>{
 const f=await fixture(t),d=document(),created=f.app.store.createProject(d),bytes=JSON.stringify(d);f.app.store.saveProject(created.id,{...d,name:'Editado'},1);
 assert.equal(f.app.store.db.prepare('SELECT COUNT(*) n FROM schema_migrations').get().n,require('../server/schema.cjs').version);
 assert.equal((await f.request('/projects/'+created.id,'DELETE',{revision:1})).status,409);assert.equal((await f.request('/projects/'+created.id,'DELETE',{revision:2})).result.recoverable,true);
 assert.equal((await f.request('/projects')).result.items.length,0);assert.equal((await f.request('/projects/'+created.id)).status,404);assert.equal(f.app.store.db.prepare('SELECT COUNT(*) n FROM versions').get().n,2);
 await f.close();await f.start();assert.equal((await f.request('/trash')).result.items[0].id,created.id);assert.equal((await f.request('/trash/'+created.id+'/restore','POST',{})).result.revision,2);
 assert.equal(f.app.store.db.prepare('SELECT document FROM versions WHERE revision=1').get().document,bytes);assert.equal((await f.request('/maintenance')).result.integrity,'ok');assert.equal((await f.request('/maintenance/optimize','POST',{})).result.optimized,true);
});
test('Brand kits allow installed fonts, switch without losing identity, and survive editable backup restoration',async t=>{
 const f=await fixture(t),logo=(await f.request('/assets','POST',{name:'Logo',data:PNG})).result.url;
 const font=(await f.request('/fonts','POST',{name:'Propia',source:'data:font/ttf;base64,'+Buffer.from([0,1,0,0,0,0,0,0,0,0,0,0]).toString('base64')})).result;
 const original=(await f.request('/brand')).result,kit=(await f.request('/brands','POST',{name:'Restaurante',logo,font:font.family,colors:['#ff5511']})).result;
 assert.equal((await f.request('/brands/'+kit.id+'/activate','POST',{})).status,200);assert.equal((await f.request('/brand')).result.font,font.family);assert.equal((await f.request('/brands/'+kit.id,'DELETE',{})).status,409);
 const backup=f.app.backups.create({label:'Marcas'});assert.equal(f.app.backups.verify(backup.id).valid,true);await f.request('/brands/default/activate','POST',{});assert.deepEqual((await f.request('/brand')).result,original);
 const restored=f.app.backups.restore(backup.id);assert.ok(restored.safetyBackupId);assert.ok((await f.request('/brands')).result.items.some(k=>k.name==='Restaurante'&&k.font===font.family));assert.deepEqual((await f.request('/brand')).result,original);
 assert.equal((await f.request('/brands','POST',{name:'Inválida',font:'UnesFont_'+'a'.repeat(64),logo,colors:['#ff5511']})).status,400);
});
test('Indexed catalog searches accents and tags, paginates, filters workflow and keeps classifications in backups',async t=>{
 const f=await fixture(t);for(let i=0;i<29;i++)f.app.store.createProject(document('Educación '+String(i).padStart(2,'0')));const first=f.app.store.listProjects()[0];await f.request('/projects/'+first.id,'PATCH',{status:'completed'});
 await f.request('/catalog/projects/'+first.id,'PATCH',{category:'Escuelas',tags:['admisiones','campaña']});
 const a=(await f.request('/catalog?kind=projects&q=educacion&limit=10')).result,b=(await f.request('/catalog?kind=projects&q=educacion&limit=10&offset=10')).result;assert.equal(a.total,29);assert.equal(a.items.length,10);assert.equal(b.items.length,10);assert.ok(!a.items.some(i=>b.items.some(j=>j.id===i.id)));
 assert.equal((await f.request('/catalog?kind=projects&q=campana')).result.items[0].id,first.id);assert.equal((await f.request('/catalog?kind=projects&status=completed')).result.total,1);assert.equal((await f.request('/catalog?q=%22%20OR%201%3D1%20--')).status,200);
 const backup=f.app.backups.create({label:'Clasificación'});f.app.backups.restore(backup.id);assert.equal((await f.request('/catalog?kind=projects&q=campana')).result.total,2);
});
test('Recoverable AI jobs poll the existing remote request after restart and stable IDs prevent duplicate submissions',async t=>{
 let generated=0,resumed=0;const provider={catalog:()=>[],generate:async(input,signal,update,context)=>{generated++;context.checkpoint({id:'remote-existing'});return new Promise((resolve,reject)=>{signal.addEventListener('abort',()=>reject(signal.reason),{once:true});});},resume:async(input,checkpoint)=>{assert.equal(checkpoint.id,'remote-existing');resumed++;return {text:'Recuperado'};}};
 const f=await fixture(t,{provider}),id=randomUUID(),input={requestId:id,type:'prompt',prompt:'Una idea',document:{width:1080,height:1080}};
 assert.equal((await f.request('/ai/generate','POST',input)).status,202);assert.equal((await f.request('/ai/generate','POST',input)).status,200);assert.equal(generated,1);assert.equal((await f.request('/ai/generate','POST',{...input,prompt:'Otro'})).status,409);
 await f.close();await f.start();await until(async()=>{const r=await f.request('/ai/jobs/'+id);return r.result.status==='completed'&&r.result;});assert.equal(resumed,1);assert.equal(generated,1);assert.equal((await f.request('/ai/jobs/'+id)).result.text,'Recuperado');
});
test('Interrupted requests without a remote checkpoint are never resubmitted automatically',async t=>{
 const f=await fixture(t),id=randomUUID();f.app.store.db.prepare('INSERT INTO jobs VALUES (?,?,?,?,?,?)').run(id,'running','{}',null,null,new Date().toISOString());await f.close();await f.start();assert.equal((await f.request('/ai/jobs/'+id)).result.status,'interrupted');
});
test('Local queue validates documents, resolves library media, retains result bytes and cancels a queued export',async t=>{
 let runs=0,release;const f=await fixture(t,{render:async(input,signal)=>{runs++;assert.equal(input.document.layers[0].src,PNG);if(runs===1)await new Promise(r=>{release=r;signal.addEventListener('abort',r,{once:true});});return {bytes:Buffer.from('%PDF-local-test'),mime:'application/pdf'};}});
 const asset=(await f.request('/assets','POST',{name:'Foto',data:PNG})).result,d=document();d.layers=[{id:'photo',type:'image',name:'Foto',src:asset.url,x:0,y:0,w:100,h:100,visible:true,locked:false,opacity:1}];
 const first=(await f.request('/processing','POST',{kind:'export',document:d,format:'pdf'})).result;await until(()=>release);const second=(await f.request('/processing','POST',{kind:'export',document:d,format:'pdf'})).result;await f.request('/processing/'+second.id,'DELETE',{});release();
 const result=await until(async()=>{const r=await f.request('/processing/'+first.id);return r.result.status==='completed'&&r.result;});const bytes=await fetch(f.base+result.url);assert.equal(await bytes.text(),'%PDF-local-test');assert.equal(runs,1);assert.equal((await f.request('/processing/'+second.id)).result.status,'cancelled');
 assert.equal((await f.request('/processing','POST',{kind:'export',document:{...d,width:99999},format:'pdf'})).status,400);
});
test('Local jobs resume from persisted snapshots and schema extensions reject unsafe paths and rich styles',async t=>{
 const f=await fixture(t,{render:async()=>({bytes:Buffer.from('png'),mime:'image/png'})}),id=randomUUID();f.app.store.db.prepare('INSERT INTO processing_jobs(id,kind,status,request,created) VALUES (?,?,?,?,?)').run(id,'export','running',JSON.stringify({document:document(),format:'png'}),new Date().toISOString());await f.close();await f.start();await until(async()=>{const r=await f.request('/processing/'+id);return r.result.status==='completed';});
 const d=document();d.schemaVersion=1;d.layers=[{id:'title',name:'Título',type:'text',text:'Hola mundo',fontSize:70,weight:700,color:'#123456',x:0,y:0,w:500,h:100,visible:true,locked:false,opacity:1,textRuns:[{start:0,end:4,color:'#ff0000',weight:900}]}];assert.equal(Core.validProject(d),true);assert.equal((await f.request('/projects','POST',{document:d})).status,201);
 d.layers[0].textRuns[0].color='url(javascript:1)';assert.equal(Core.validProject(d),false);d.layers=[{id:'path',name:'Vector',type:'rect',vector:{d:'M0 0L100 0L50 100Z',width:100,height:100},color:'#ff0000',x:0,y:0,w:100,h:100,visible:true,locked:false,opacity:1}];assert.equal(Core.validProject(d),true);d.layers[0].vector.d='<script>';assert.equal(Core.validProject(d),false);
});
