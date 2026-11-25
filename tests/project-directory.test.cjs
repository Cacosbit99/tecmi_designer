'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {JSDOM}=require('jsdom');
const Projects=require('../desktop/project-directory.cjs'),S=require('../desktop/security.cjs');
const doc=name=>({version:1,name,width:1080,height:1350,background:'#ffffff',layers:[],flow:[]});
test('Project folder lists only valid editable documents without changing files or scanning subfolders',async t=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'unes-folder-'));t.after(()=>fs.rm(base,{recursive:true,force:true}));
  await fs.writeFile(path.join(base,'Design.unes'),S.projectText(doc('Mi diseño')));await fs.writeFile(path.join(base,'legacy.json'),S.projectText(doc('Anterior')));await fs.writeFile(path.join(base,'bad.json'),'{');await fs.writeFile(path.join(base,'control-proyectos.json'),JSON.stringify({notes:'No es un diseño'}));await fs.mkdir(path.join(base,'nested'));await fs.writeFile(path.join(base,'nested','hidden.unes'),S.projectText(doc('Oculto')));
  await fs.writeFile(path.join(base,'New.tecmi'),S.projectText(doc('Nuevo')));
  const before=await fs.readFile(path.join(base,'Design.unes'),'utf8'),result=await Projects.list(base);
  assert.equal(result.items.length,3);assert.equal(result.items.find(i=>i.file==='New.tecmi').name,'Nuevo');assert.equal(result.invalid,1);assert.equal(result.items.find(i=>i.file==='Design.unes').name,'Mi diseño');assert.equal(result.items[0].document,undefined);
  assert.deepEqual((await Projects.read(base,'Design.unes')).document,doc('Mi diseño'));assert.equal(await fs.readFile(path.join(base,'Design.unes'),'utf8'),before);
  for(const name of ['../Design.unes',path.join(base,'Design.unes'),'nested/hidden.unes','bad.json:secret','x.exe','..\\escape.json'])await assert.rejects(Projects.read(base,name));
  await fs.symlink(path.join(base,'nested'),path.join(base,'linked'),'junction');await assert.rejects(Projects.directory(path.join(base,'linked')),/carpeta real/);
  await fs.symlink(path.join(base,'Design.unes'),path.join(base,'link.unes'),'file').then(async()=>assert.rejects(Projects.read(base,'link.unes'),/archivo real/)).catch(error=>{if(error.code!=='EPERM')throw error;});
});
test('Project folder settings survive normalization without changing database or backup paths',()=>{
  const base=path.resolve(os.tmpdir(),'unes-folder-profile'),custom=path.join(base,'chosen');assert.equal(S.settings({},base).projectDirectory,path.join(base,'projects'));
  const settings=S.settings({projectDirectory:custom,backupDirectory:path.join(base,'backups-custom'),port:18234},base);assert.equal(settings.projectDirectory,custom);assert.equal(settings.backupDirectory,path.join(base,'backups-custom'));assert.equal(settings.port,18234);assert.equal(S.settings({projectDirectory:'relative'},base).projectDirectory,path.join(base,'projects'));
});
test('Lazy gallery reloads cards scrolled away before their queued preview starts and releases image URLs',async t=>{
  const dom=new JSDOM('<body><div class="top-actions"></div><div class="app"></div><div id="homeView"><button id="homeCreate"></button></div><dialog id="projectFilesDialog"><div class="file-heading"></div><button id="fileSave"></button></dialog></body>',{runScripts:'outside-only'}),w=dom.window;t.after(()=>w.close());
  let observed,release,calls=0,urls=0;const revoked=[];const gate=new Promise(resolve=>release=resolve),settle=()=>new Promise(resolve=>setImmediate(resolve));
  w.URL.createObjectURL=()=> 'blob:gallery-'+(++urls);w.URL.revokeObjectURL=url=>revoked.push(url);w.IntersectionObserver=class{constructor(callback){observed={callback,cards:[]};}observe(card){observed.cards.push(card);}disconnect(){}};
  w.UnesEditor={ready:Promise.resolve(),running:false,toast:()=>{},thumbnail:async()=>{if(++calls===1)await gate;return new w.Blob(['thumb']);}};w.UnesBackend={ready:Promise.resolve(true)};w.UnesProjectFiles={open:async()=>{w.document.querySelector('dialog').open=true;},importDocument:async()=>{}};
  w.UnesDesktop={projectDirectory:async()=>({directory:'C:\\Gallery'}),listProjectDirectory:async()=>({directory:'C:\\Gallery',items:['a','b'].map(file=>({file:file+'.unes',name:file,width:100,height:100,pages:1,modified:'2026-10-27T12:00:00Z',bytes:100}))}),readDirectoryProject:async()=>({document:doc('Vista')})};
  w.eval(await fs.readFile(path.join(__dirname,'../dist/project-directory.js'),'utf8'));await settle();w.document.querySelector('#fileSettingsButton').click();await settle();const [first,second]=observed.cards;
  observed.callback([{target:first,isIntersecting:true},{target:second,isIntersecting:true}]);await settle();observed.callback([{target:second,isIntersecting:false}]);release();await settle();await settle();assert.equal(calls,1);
  observed.callback([{target:second,isIntersecting:true}]);await settle();await settle();assert.equal(calls,2);assert.ok(second.querySelector('img').src.startsWith('blob:'));
  observed.callback([{target:second,isIntersecting:false}]);assert.equal(second.querySelector('img').hasAttribute('src'),false);assert.ok(revoked.length);w.document.querySelector('dialog').dispatchEvent(new w.Event('close'));assert.equal(revoked.length,2);
});
test('Directory UI chooses, searches, sorts and imports a fresh copy without changing the source file',async t=>{
  const dom=new JSDOM('<body><div class="top-actions"></div><div class="app"></div><div id="homeView"><button id="homeCreate">Crear</button></div><dialog id="projectFilesDialog"><div class="file-heading"></div><button id="fileSave">Guardar</button></dialog></body>',{runScripts:'outside-only',url:'http://127.0.0.1:8765'});t.after(()=>dom.window.close());const w=dom.window,dialog=w.document.querySelector('dialog');
  let chosen=false,saved=0,imported=[],opened=0;const original=doc('Elegido');
  let previews=0;const revoked=[];w.URL.createObjectURL=()=> 'blob:preview-'+(++previews);w.URL.revokeObjectURL=url=>revoked.push(url);
  w.UnesEditor={ready:Promise.resolve(),running:false,toast:()=>{},thumbnail:async page=>{assert.equal(page.name,'Elegido');return new w.Blob(['preview'],{type:'image/jpeg'});}};w.UnesBackend={ready:Promise.resolve(true)};w.UnesProjectFiles={open:async()=>{dialog.open=true;},importDocument:async value=>imported.push(value)};
  w.UnesDesktop={available:true,projectDirectory:async()=>({directory:'C:\\Projects'}),chooseProjectDirectory:async()=>{chosen=true;return {directory:'C:\\Elegida'};},openProjectDirectory:async()=>opened++,listProjectDirectory:async()=>({directory:chosen?'C:\\Elegida':'C:\\Projects',invalid:1,items:[{file:'z.unes',name:'Zeta',width:1080,height:1350,pages:2,bytes:100,modified:'2026-10-20T12:00:00Z'},{file:'a.unes',name:'Alfa',width:1080,height:1350,pages:1,bytes:200,modified:'2026-10-22T12:00:00Z'}]}),readDirectoryProject:async file=>({name:file,document:original})};w.document.querySelector('#fileSave').onclick=()=>saved++;
  w.eval(await fs.readFile(path.join(__dirname,'../dist/project-directory.js'),'utf8'));const settle=()=>new Promise(resolve=>setTimeout(resolve,10));await settle();w.document.querySelector('#fileSettingsButton').click();await settle();
  assert.equal(w.document.querySelectorAll('.file-directory-card').length,2);assert.equal(w.document.querySelector('.file-directory-card b').textContent,'Alfa');assert.equal(w.document.querySelectorAll('.file-directory-cover img[src]').length,2);assert.equal(imported.length,0);assert.equal(original.name,'Elegido');
  w.document.querySelector('#chooseProjectDirectory').click();await settle();assert.equal(chosen,true);assert.equal(w.document.querySelector('#projectDirectoryPath').textContent,'C:\\Elegida');
  const search=w.document.querySelector('#directorySearch');search.value='z.unes';search.dispatchEvent(new w.Event('input'));assert.equal(w.document.querySelectorAll('.file-directory-card').length,1);w.document.querySelector('.file-directory-card button').click();await settle();assert.equal(imported.length,1);assert.equal(original.name,'Elegido');
  w.document.querySelector('#directorySaveProject').click();assert.equal(saved,1);w.document.querySelector('#openProjectDirectory').click();await settle();assert.equal(opened,1);assert.match(w.document.querySelector('#directoryStatus').textContent,/no compatibles/);dialog.dispatchEvent(new w.Event('close'));assert.ok(revoked.length>=2);
});
