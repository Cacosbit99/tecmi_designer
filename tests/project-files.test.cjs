'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {JSDOM}=require('jsdom');
const vm=require('node:vm');
const Core=require('../dist/core.js');
const Files=require('../dist/project-file-core.js');
const base=join(__dirname,'../dist');
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
const asset='/api/assets/00000000-0000-4000-8000-000000000001/content';
const project=(name='Diseño editable')=>({version:1,name,width:1080,height:1080,background:'#ffffff',layers:[],flow:[]});
const photo=(id='photo',src=asset)=>({id,name:'Foto editable',type:'image',src,originalSrc:png,x:10,y:20,w:200,h:300,opacity:1,visible:true,locked:false,mask:{shape:'circle',roundness:20},crop:{x:.5,y:.5,zoom:1,sourceWidth:1,sourceHeight:1},adjustments:{brightness:110,contrast:90,saturation:80},animation:{preset:'rise',duration:1,delay:.3}});
function presentation(){const d=project();d.pageId='cover';d.pageName='Portada';d.pageOrder=['cover','details'];d.layers=[photo(),{id:'title',name:'Título',type:'text',text:'Aprende',fontSize:40,weight:700,color:'#123456',x:10,y:400,w:500,h:100,opacity:1,visible:true,locked:false,fontFamily:'UnesFont_'+'a'.repeat(64),fontSource:'data:font/woff2;base64,d09GMgAAAAAAAAAA'}];d.pageMotion={transition:'fade',duration:.5,hold:5};d.pages=[{...project('Detalles'),id:'details',layers:[photo('photo-copy'),photo('logo','/assets/unes-desing-logo.png')]}];return d;}
const clone=value=>JSON.parse(JSON.stringify(value));
const settle=()=>new Promise(resolve=>setImmediate(resolve));
async function until(predicate){for(let i=0;i<40;i++){if(predicate())return;await settle();}throw Error('La UI no llegó al estado esperado.');}

test('Editable export embeds repeated media once, preserves originals, custom fonts and all native pages without mutation',async()=>{
  const doc=presentation(),before=JSON.stringify(doc),loads=[];assert.ok(Core.validProject(doc));
  const exported=await Files.portable(doc,async source=>{loads.push(source);return png;});
  assert.deepEqual(loads,[asset,'/assets/unes-desing-logo.png']);assert.equal(JSON.stringify(doc),before);assert.notEqual(exported,doc);assert.notEqual(exported.layers,doc.layers);assert.equal(exported.layers[0].src,png);assert.equal(exported.layers[0].originalSrc,png);assert.equal(exported.pages[0].layers[0].src,png);assert.equal(exported.pages[0].layers[1].src,png);assert.deepEqual(exported.layers[0].crop,doc.layers[0].crop);assert.deepEqual(exported.layers[0].adjustments,doc.layers[0].adjustments);assert.deepEqual(exported.layers[0].animation,doc.layers[0].animation);assert.deepEqual(exported.pageMotion,doc.pageMotion);assert.equal(exported.layers[1].fontSource,doc.layers[1].fontSource);assert.equal(exported.layers[1].fontFamily,doc.layers[1].fontFamily);assert.deepEqual(Files.parse(JSON.stringify(exported)),exported);
  exported.layers[0].x=999;assert.equal(doc.layers[0].x,10);
});
test('Portable documents already containing media do not need a server and failed media cannot be silently dropped',async()=>{
  const doc=project();doc.layers=[photo('embedded',png)];let loads=0;assert.deepEqual(await Files.portable(doc,async()=>{loads++;throw Error('not needed');}),doc);assert.equal(loads,0);
  const local=project();local.layers=[photo()];await assert.rejects(Files.portable(local,async()=>{throw Error('Archivo no disponible');}),/Archivo no disponible/);assert.equal(local.layers[0].src,asset);await assert.rejects(Files.portable(local,async()=>'<html>error</html>'),/formato compatible/);assert.equal(local.layers[0].src,asset);
});
test('Editable project parser enforces byte limits, native schema, supported fonts and safe resource locations',async()=>{
  assert.throws(()=>Files.parse('alert(1)'),/JSON válido/);assert.throws(()=>Files.parse(JSON.stringify({...project(),width:99999})),/editable compatible/);assert.throws(()=>Files.parse(JSON.stringify({version:2,...project(),version:2})),/editable compatible/);assert.throws(()=>Files.parse(' '.repeat(Files.MAX_BYTES+1)),/64 MB/);assert.throws(()=>Files.parse(null),/64 MB/);
  const noFont=presentation();delete noFont.layers[1].fontSource;assert.throws(()=>Files.parse(JSON.stringify(noFont)),/editable compatible/);
  for(const source of ['/api/private-secrets','/../.env','/assets/../private.png','/uploads/file.png']){const doc=project();doc.layers=[photo('unsafe',source)];await assert.rejects(Files.portable(doc,async()=>png),/externo no compatible/);}
  for(const source of ['//evil.example/image.png','https://evil.example/image.png']){const wrong=project();wrong.layers=[photo('unsafe',source)];await assert.rejects(Files.portable(wrong,async()=>png),/proyecto no es válido/);}
  assert.equal(Files.filename('Campaña: otoño/2026?'),'Campaña_ otoño_2026_.tecmi');assert.equal(Files.filename('  ...'),'Proyecto.tecmi');assert.equal(Files.filename('x'.repeat(200)).length,106);
  for(const name of ['CON','prn','AUX.txt','nul','COM1','LPT9.json'])assert.match(Files.filename(name),/^_/);assert.equal(Files.filename('CONTRATO'),'CONTRATO.tecmi');
});
test('Editable serialization remains readable and falls back to compact JSON when indentation exceeds the byte budget',()=>{
  const doc=presentation(),normal=Files.stringify(doc);assert.match(normal,/\n  "version"/);assert.deepEqual(Files.parse(normal),doc);
  const sandbox={module:{exports:{}},require:()=>Core,TextEncoder:class{encode(text){return {byteLength:text.includes('\n')?Files.MAX_BYTES+1:Buffer.byteLength(text)};}}};vm.runInNewContext(readFileSync(join(base,'project-file-core.js'),'utf8'),sandbox);assert.equal(sandbox.module.exports.stringify(doc),JSON.stringify(doc));assert.equal(JSON.stringify(doc),JSON.stringify(presentation()));
});

async function ui(t,options={}) {
  const dom=new JSDOM('<!doctype html><body><div class="top-actions"></div><section id="homeView" hidden><button id="homeCreate">Crear</button></section><main class="app"></main><section id="panel-projects"><div class="project-buttons"></div></section><button id="saveJsonBtn"></button><button id="importJsonBtn"></button><input id="projectInput" type="file"></body>',{url:'http://127.0.0.1:8765',runScripts:'outside-only'}),w=dom.window;
  const current=project('Trabajo previo sin perder'),events=[],saved=[],created=[],downloads=[],toasts=[],requests=[];let active=clone(current);
  w.TextEncoder=TextEncoder;w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};w.confirm=()=>true;
  const native={available:false,...options.desktop};w.UnesDesktop=native;
  w.UnesEditor={ready:Promise.resolve(),running:false,document:()=>active,save:async()=>{events.push('save');saved.push(clone(active));},replace:value=>{events.push('replace');active=clone(value);},refresh:()=>events.push('refresh'),toast:text=>toasts.push(text),download:(blob,name)=>downloads.push({blob,name})};
  w.UnesStore={preservePending:async()=>{events.push('preserve');return options.recovered||null;},flush:async()=>{events.push('flush');return options.flush!==false;},create:async document=>{events.push('create');if(options.createError)throw Error(options.createError);created.push(clone(document));return clone(document);}};
  w.UnesBackend={ready:Promise.resolve(true),available:options.available!==false,request:async(path,method='GET',data)=>{requests.push({path,method,data});return options.request?options.request(path,method,data):{items:[],directory:'C:\\Backups'};}};
  w.fetch=async source=>{events.push('fetch:'+source);if(options.fetchFailure)return {ok:false};return {ok:true,blob:async()=>new w.Blob([Buffer.from(png.split(',')[1],'base64')],{type:'image/png'})};};
  w.eval(readFileSync(join(base,'core.js'),'utf8'));w.eval(readFileSync(join(base,'project-file-core.js'),'utf8'));w.eval(readFileSync(join(base,'project-files.js'),'utf8'));await settle();
  t.after(()=>w.close());return {w,current,events,saved,created,downloads,toasts,requests,get active(){return clone(active);},click:selector=>w.document.querySelector(selector).click()};
}
test('Importing an editable file first preserves current work then opens a new project with editable layers',async t=>{
  const f=await ui(t),incoming=presentation(),before=JSON.stringify(incoming);f.w.document.querySelector('#homeView').hidden=false;f.w.document.querySelector('.app').hidden=true;
  await f.w.UnesProjectFiles.importDocument(JSON.stringify(incoming));assert.equal(JSON.stringify(incoming),before);assert.deepEqual(f.saved,[f.current]);assert.deepEqual(f.events.slice(-6),['save','preserve','flush','create','replace','refresh']);assert.equal(f.created.length,1);assert.equal(f.created[0].layers[0].src,png);assert.equal(f.active.pages.length,1);assert.equal(f.active.layers[1].fontSource,incoming.layers[1].fontSource);assert.equal(f.w.document.querySelector('#homeView').hidden,true);assert.equal(f.w.document.querySelector('.app').hidden,false);assert.match(f.toasts.at(-1),/copia editable/);
});
test('Invalid, missing-resource, unsynchronized and failed imports leave prior project intact',async t=>{
  const invalid=await ui(t);await assert.rejects(invalid.w.UnesProjectFiles.importDocument('{broken'),/JSON válido/);assert.deepEqual(invalid.active,invalid.current);assert.equal(invalid.saved.length,0);assert.equal(invalid.created.length,0);
  const missing=await ui(t,{fetchFailure:true}),doc=project();doc.layers=[photo()];await assert.rejects(missing.w.UnesProjectFiles.importDocument(doc),/incluir un recurso/);assert.deepEqual(missing.active,missing.current);assert.equal(missing.saved.length,0);assert.equal(missing.created.length,0);
  const pending=await ui(t,{flush:false});await assert.rejects(pending.w.UnesProjectFiles.importDocument(project('Nuevo')),/cambios pendientes/);assert.deepEqual(pending.active,pending.current);assert.equal(pending.saved.length,1);assert.equal(pending.created.length,0);
  const offline=await ui(t,{available:false});await assert.rejects(offline.w.UnesProjectFiles.importDocument(project('Nuevo')),/Reconecta/);assert.deepEqual(offline.active,offline.current);assert.equal(offline.created.length,0);
  const failure=await ui(t,{createError:'Error de guardado'});await assert.rejects(failure.w.UnesProjectFiles.importDocument(project('Nuevo')),/Error de guardado/);assert.deepEqual(failure.active,failure.current);assert.deepEqual(failure.saved,[failure.current]);
});
test('Opening a file preserves a recovered local document before replacing it with the imported copy',async t=>{
  const recovered=project('Trabajo previo · recuperación'),f=await ui(t,{recovered});await f.w.UnesProjectFiles.importDocument(project('Importado'));assert.deepEqual(f.events,['save','preserve','replace','flush','create','replace','refresh']);assert.deepEqual(f.saved,[f.current]);assert.equal(f.active.name,'Importado');assert.equal(f.created.length,1);
});
test('Native save and open flows use portable documents and cancellation never replaces active work',async t=>{
  const nativeSaved=[],f=await ui(t,{desktop:{available:true,ready(){},onProjectFile(){},saveProjectFile:async doc=>{nativeSaved.push(clone(doc));return {name:'Trabajo.unes'};},readProjectFile:async()=>null,importBackupDirectory:async()=>null,openBackupDirectory:async()=>{},chooseBackupDirectory:async()=>null,chooseImagePython:async()=>null}});
  await f.w.UnesProjectFiles.saveFile();assert.equal(nativeSaved.length,1);assert.deepEqual(nativeSaved[0],f.current);assert.equal(f.downloads.length,0);assert.equal(f.w.document.querySelector('#nativeBackupActions').hidden,false);f.click('#fileOpen');await settle();assert.equal(f.created.length,0);assert.deepEqual(f.active,f.current);
});
test('Actual Archivo button opens the dialog and loads backup cards, integrity action and portable project copies',async t=>{
  const backup={id:'backup-test',created:'2026-10-24T12:00:00Z',label:'Respaldo QA',notes:'Control',counts:{projects:1,assets:0},bytes:128},doc=project('Desde respaldo');const f=await ui(t,{request:async(path,method)=>{if(path==='/backups')return {items:[backup],directory:'C:\\Backups'};if(path.endsWith('/verify'))return {valid:true};if(path==='/backups/backup-test')return {projects:[{id:'source-id',name:doc.name}]};if(path.endsWith('/projects/source-id'))return {document:doc};throw Error('Ruta inesperada '+method+' '+path);}});
  f.click('#projectFilesButton');await until(()=>f.w.document.querySelectorAll('.file-backup').length===1);assert.equal(f.w.document.querySelector('#projectFilesDialog').open,true);assert.match(f.w.document.querySelector('#backupDirectory').textContent,/Backups/);let button=[...f.w.document.querySelectorAll('.file-backup button')].find(b=>b.textContent==='Comprobar');button.click();await until(()=>f.w.document.querySelector('#fileMessage').textContent.includes('Integridad comprobada'));button=[...f.w.document.querySelectorAll('.file-backup button')].find(b=>b.textContent==='Ver proyectos');button.click();await until(()=>f.w.document.querySelector('.file-project-row'));f.w.document.querySelector('.file-project-row button').click();await until(()=>f.created.length===1);assert.deepEqual(f.saved,[f.current]);assert.equal(f.active.name,doc.name);assert.equal(f.w.document.querySelector('#projectFilesDialog').open,false);
});
test('File controls reject switching while AI flow runs and connection badge reports reconnecting state',async t=>{
  const f=await ui(t);f.w.UnesEditor.running=true;f.click('#projectFilesButton');await settle();assert.equal(f.requests.length,0);assert.equal(f.created.length,0);assert.deepEqual(f.active,f.current);assert.match(f.toasts.at(-1),/flujo activo/);f.w.dispatchEvent(new f.w.CustomEvent('unes:connection',{detail:{available:false}}));assert.match(f.w.document.querySelector('#desktopConnection').textContent,/Reconectando/);f.w.dispatchEvent(new f.w.CustomEvent('unes:connection',{detail:{available:true}}));assert.match(f.w.document.querySelector('#desktopConnection').textContent,/conectado/);
});
test('Consecutive native project events wait for the active import and both become independent saved copies',async t=>{
  let receive;const f=await ui(t,{desktop:{available:true,ready(){},onProjectFile(callback){receive=callback;}}});let release,entered=false;const gate=new Promise(resolve=>release=resolve);
  f.w.UnesStore.create=async doc=>{if(doc.name==='Primero'){entered=true;await gate;}f.created.push(clone(doc));return clone(doc);};receive({document:project('Primero')});receive({document:project('Segundo')});await until(()=>entered);assert.equal(f.created.length,0);assert.deepEqual(f.active,f.current);release();await until(()=>f.created.length===2);await until(()=>f.active.name==='Segundo');assert.deepEqual(f.created.map(d=>d.name),['Primero','Segundo']);assert.deepEqual(f.saved.map(d=>d.name),[f.current.name,'Primero']);assert.equal(f.toasts.filter(text=>text.includes('importado como copia')).length,2);
});
