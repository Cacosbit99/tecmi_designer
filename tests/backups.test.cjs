'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {join}=require('node:path');
const {tmpdir}=require('node:os');
const {createHash,randomUUID}=require('node:crypto');
const {createApp}=require('../server/index.cjs');
const {createBackups}=require('../server/backups.cjs');
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
const project=name=>({version:1,name,width:1080,height:1080,background:'#ffffff',layers:[],flow:[]});
async function fixture(t){const directory=fs.mkdtempSync(join(tmpdir(),'unes-backup-')),app=createApp({filename:join(directory,'test.sqlite'),backupDirectory:join(directory,'backups')});await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+app.server.address().port,session=await(await fetch(base+'/api/session')).json();t.after(async()=>{await app.close();fs.rmSync(directory,{recursive:true,force:true});});const request=async(path,method='GET',data,headers={})=>{const response=await fetch(base+path,{method,headers:{'Content-Type':'application/json','X-UNES-Token':session.token,...headers},body:data===undefined?undefined:JSON.stringify(data)});return {status:response.status,result:await response.json()};};return {app,directory,base,request};}
function seed(app) {
  const {store}=app,{db}=store,folderId=randomUUID();db.prepare('INSERT INTO folders VALUES (?,?)').run(folderId,'Fotografías');
  const asset=store.addAsset('Foto original.png',png);db.prepare('UPDATE assets SET folder=? WHERE id=?').run(folderId,asset.id);
  const fontBytes=Buffer.alloc(12);fontBytes.writeUInt32BE(0x00010000);const fontSource='data:font/ttf;base64,'+fontBytes.toString('base64'),family='UnesFont_'+createHash('sha256').update(fontBytes).digest('hex');db.prepare('INSERT INTO fonts VALUES (?,?,?)').run(family,'Nuestra fuente',fontSource);
  const doc=project('Presentación educativa');doc.pageId='first';doc.pageName='Portada';doc.pageOrder=['first','second'];doc.layers=[{id:'photo',name:'Foto',type:'image',src:asset.url,originalSrc:png,x:20,y:20,w:200,h:200,opacity:1,visible:true,locked:false,mask:{shape:'circle',roundness:20},animation:{preset:'rise',duration:1,delay:.2}},{id:'text',name:'Título',type:'text',text:'Aprende',fontSize:40,weight:700,fontFamily:family,fontSource,color:'#123456',x:10,y:250,w:400,h:100,opacity:1,visible:true,locked:false}];doc.pages=[{...project('Segunda'),id:'second',layers:[{...doc.layers[0],id:'second-photo'}]}];doc.pageMotion={transition:'fade',duration:.5,hold:5};
  const created=store.createProject(doc),changed={...doc,name:'Presentación educativa editada'};store.saveProject(created.id,changed,1);
  const component={...project('Foto circular'),layers:[doc.layers[0]]};db.prepare('INSERT INTO components VALUES (?,?,?,?)').run(randomUUID(),component.name,JSON.stringify(component),new Date().toISOString());db.prepare('INSERT INTO templates VALUES (?,?,?,?)').run(randomUUID(),doc.name,JSON.stringify(doc),new Date().toISOString());
  const brand={name:'UNES',font:'Inter',logo:asset.url,colors:['#123456']};db.prepare("INSERT INTO settings VALUES ('brand',?)").run(JSON.stringify(brand));db.prepare("INSERT INTO settings VALUES ('private-test-secret','never-export-me')").run();db.prepare('INSERT INTO jobs VALUES (?,?,?,?,?,?)').run(randomUUID(),'completed','{"secret":"never-export-me"}',null,null,new Date().toISOString());
  return {projectId:created.id,asset,doc:changed,family,fontSource,brand};
}
function mutateManifest(folder,change){const file=join(folder,'manifest.json'),m=JSON.parse(fs.readFileSync(file,'utf8'));change(m);fs.writeFileSync(file,JSON.stringify(m));}
function editDocument(folder,edit){const manifest=JSON.parse(fs.readFileSync(join(folder,'manifest.json'),'utf8')),entry=manifest.records.projects[0],file=join(folder,entry.file),doc=JSON.parse(fs.readFileSync(file,'utf8'));edit(doc);const bytes=Buffer.from(JSON.stringify(doc));fs.writeFileSync(file,bytes);mutateManifest(folder,m=>{const row=m.files.find(f=>f.path===entry.file);row.bytes=bytes.length;row.sha256=createHash('sha256').update(bytes).digest('hex');});}

test('Backup folders contain editable projects, versions, library and originals without credentials or jobs',async t=>{
  const f=await fixture(t),seeded=seed(f.app),before=f.app.store.db.prepare('SELECT * FROM projects').all(),backup=f.app.backups.create({label:'Entrega interna',notes:'Editable por el equipo'}),folder=join(f.app.backups.directory,backup.id),manifest=JSON.parse(fs.readFileSync(join(folder,'manifest.json'),'utf8'));
  assert.equal(manifest.format,'tecmi-backup');
  assert.ok(manifest.records.projects.every(record=>record.file===`projects/${record.id}.json`));
  assert.deepEqual(backup.counts,{projects:1,versions:2,assets:1,fonts:1,templates:1,components:1});assert.equal(backup.label,'Entrega interna');assert.ok(manifest.files.every(file=>!file.path.includes('sqlite')&&!file.path.includes('.env')&&!file.path.includes('jobs')));
  assert.deepEqual(JSON.parse(fs.readFileSync(join(folder,manifest.records.projects[0].file),'utf8')),seeded.doc);assert.equal(f.app.backups.verify(backup.id).valid,true);assert.deepEqual(f.app.store.db.prepare('SELECT * FROM projects').all(),before);
  const allText=manifest.files.filter(file=>file.path.endsWith('.json')).map(file=>fs.readFileSync(join(folder,file.path),'utf8')).join('');assert.ok(!allText.includes('never-export-me'));
  const portable=f.app.backups.project(backup.id,seeded.projectId).document;assert.equal(portable.layers[0].src,png);assert.equal(portable.pages[0].layers[0].src,png);assert.equal(portable.layers[0].originalSrc,png);assert.equal(portable.layers[1].fontSource,seeded.fontSource);assert.equal(seeded.doc.layers[0].src,seeded.asset.url);
});
test('Previous backup format imports with the original institutional logo intact',async t=>{
  const source=await fixture(t),target=await fixture(t),document=project('Diseño anterior');
  document.layers.push({id:'logo',name:'Logo original',type:'image',src:'/assets/unes-desing-logo.png',x:10,y:10,w:100,h:100,opacity:1,visible:true,locked:false});
  const {id:projectId}=source.app.store.createProject(document);
  const backup=source.app.backups.create(),folder=join(source.app.backups.directory,backup.id);
  const logoPath='builtin/unes-desing-logo.png',bytes=Buffer.from(png.split(',')[1],'base64');
  fs.mkdirSync(join(folder,'builtin'),{recursive:true});
  fs.writeFileSync(join(folder,logoPath),bytes);
  mutateManifest(folder,manifest=>{
    manifest.format='unes-backup';
    manifest.files=manifest.files.filter(file=>!file.path.startsWith('builtin/'));
    manifest.files.push({path:logoPath,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
    const record=manifest.records.projects[0],file=manifest.files.find(item=>item.path===record.file);
    file.path=record.file.replace(/\.json$/,'.unes.json');
    fs.renameSync(join(folder,record.file),join(folder,file.path));
    record.file=file.path;
  });
  const imported=target.app.backups.importDirectory(folder);
  assert.equal(target.app.backups.project(imported.id,projectId).document.layers[0].src,png);
  const restored=target.app.backups.restore(imported.id);
  const logo=target.app.store.getProject(restored.projects[0].id).document.layers[0].src;
  assert.match(logo,/^\/api\/assets\//);
  assert.deepEqual(Buffer.from(await (await fetch(target.base+logo)).arrayBuffer()),bytes);
});
test('Restore merges new copies, remaps resources, preserves history, originals and existing brand',async t=>{
  const source=await fixture(t),seeded=seed(source.app),backup=source.app.backups.create({label:'Origen'}),target=await fixture(t),existing=target.app.store.createProject(project('Actual que debe conservarse')),brand={name:'Marca actual',font:'Inter',logo:'/assets/unes-desing-logo.png',colors:['#ffffff']};target.app.store.db.prepare("INSERT INTO settings VALUES ('brand',?)").run(JSON.stringify(brand));
  const imported=target.app.backups.importDirectory(join(source.app.backups.directory,backup.id));assert.equal(imported.reason,'imported');assert.notEqual(imported.id,backup.id);
  const restored=target.app.backups.restore(imported.id);assert.equal(restored.projects.length,1);assert.equal(restored.projects[0].originalId,seeded.projectId);assert.notEqual(restored.projects[0].id,seeded.projectId);assert.deepEqual(target.app.store.getProject(existing.id),existing);
  const copy=target.app.store.getProject(restored.projects[0].id);assert.equal(copy.revision,2);assert.equal(copy.document.name,'Presentación educativa editada · restaurado');const assetId=/\/assets\/([^/]+)\//.exec(copy.document.layers[0].src)[1];assert.notEqual(assetId,seeded.asset.id);assert.equal(copy.document.pages[0].layers[0].src,copy.document.layers[0].src);assert.equal(copy.document.layers[0].originalSrc,png);assert.equal(target.app.store.db.prepare('SELECT count(*) AS n FROM versions WHERE project_id=?').get(copy.id).n,2);assert.equal(target.app.store.db.prepare('SELECT source FROM fonts WHERE family=?').get(seeded.family).source,seeded.fontSource);assert.deepEqual(JSON.parse(target.app.store.db.prepare("SELECT value FROM settings WHERE key='brand'").get().value),brand);
  assert.equal(target.app.backups.verify(restored.safetyBackupId).valid,true);assert.equal(target.app.store.db.prepare('SELECT count(*) AS n FROM jobs').get().n,0);assert.equal(target.app.store.db.prepare("SELECT value FROM settings WHERE key='private-test-secret'").get(),undefined);
  const second=target.app.backups.restore(imported.id);assert.notEqual(second.projects[0].id,copy.id);assert.equal(target.app.store.db.prepare('SELECT count(*) AS n FROM assets').get().n,1);assert.equal(target.app.store.db.prepare('SELECT count(*) AS n FROM folders').get().n,1);
});
test('Backup controls remain editable and exporting verified folders never overwrites a destination',async t=>{
  const f=await fixture(t);seed(f.app);const backup=f.app.backups.create(),folder=join(f.app.backups.directory,backup.id),out=join(f.directory,'external');fs.mkdirSync(out);
  fs.writeFileSync(join(folder,'control.json'),JSON.stringify({label:'Mi control',notes:'Notas modificadas a mano'}));assert.equal(f.app.backups.list()[0].label,'Mi control');assert.equal(f.app.backups.verify(backup.id).valid,true);const updated=f.app.backups.update(backup.id,{label:'Revisado'});assert.equal(updated.notes,'Notas modificadas a mano');const exported=f.app.backups.exportDirectory(backup.id,out);assert.ok(fs.existsSync(join(exported.directory,'manifest.json')));assert.throws(()=>f.app.backups.exportDirectory(backup.id,out),/ya existe/);assert.equal(f.app.backups.importDirectory(exported.directory).counts.projects,1);
});
test('Corrupted and edited backup files are rejected before creating a safety copy or changing projects',async t=>{
  const f=await fixture(t);seed(f.app);const backup=f.app.backups.create(),folder=join(f.app.backups.directory,backup.id),manifest=JSON.parse(fs.readFileSync(join(folder,'manifest.json'),'utf8')),before=f.app.store.db.prepare('SELECT * FROM projects').all();fs.appendFileSync(join(folder,manifest.records.projects[0].file),' ');
  assert.throws(()=>f.app.backups.verify(backup.id),/cambió o está dañado/);assert.throws(()=>f.app.backups.restore(backup.id),/cambió o está dañado/);assert.deepEqual(f.app.store.db.prepare('SELECT * FROM projects').all(),before);assert.equal(f.app.backups.list().length,1);
});
test('Checksums are complemented by document, reference, font and path validation',async t=>{
  const f=await fixture(t);seed(f.app);
  let backup=f.app.backups.create(),folder=join(f.app.backups.directory,backup.id);editDocument(folder,d=>d.pages[0].layers[0].src='/api/assets/'+randomUUID()+'/content');assert.throws(()=>f.app.backups.verify(backup.id),/recurso que falta/);
  backup=f.app.backups.create();folder=join(f.app.backups.directory,backup.id);editDocument(folder,d=>d.width=999999);assert.throws(()=>f.app.backups.verify(backup.id),/proyecto no válido/);
  backup=f.app.backups.create();folder=join(f.app.backups.directory,backup.id);mutateManifest(folder,m=>m.files[0].path='../outside.json');assert.throws(()=>f.app.backups.verify(backup.id),/ruta no válida/);
  backup=f.app.backups.create();folder=join(f.app.backups.directory,backup.id);mutateManifest(folder,m=>{m.files[0].path='projects\\outside.json';});assert.throws(()=>f.app.backups.verify(backup.id),/ruta no válida/);
  backup=f.app.backups.create();folder=join(f.app.backups.directory,backup.id);mutateManifest(folder,m=>m.counts.projects++);assert.throws(()=>f.app.backups.verify(backup.id),/cantidades/);
});
test('Restore rolls back all inserted rows if any document fails during the transaction',async t=>{
  const source=await fixture(t);seed(source.app);source.app.store.createProject(project('Segundo'));const backup=source.app.backups.create(),f=await fixture(t);f.app.store.createProject(project('Actual'));const imported=f.app.backups.importDirectory(join(source.app.backups.directory,backup.id)),before=f.app.store.db.prepare('SELECT * FROM projects ORDER BY id').all(),validate=f.app.store.validate;let calls=0;
  const service=createBackups({store:{...f.app.store,validate:doc=>{if(++calls===2)throw Error('simulated interrupted restoration');validate(doc);}},directory:f.app.backups.directory});
  assert.throws(()=>service.restore(imported.id),/interrupted restoration/);assert.deepEqual(f.app.store.db.prepare('SELECT * FROM projects ORDER BY id').all(),before);for(const table of ['assets','fonts','folders','components','templates'])assert.equal(f.app.store.db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n,0);assert.equal(f.app.backups.list().filter(b=>b.reason==='before-restore').length,1);service.close();
});
test('Automatic backups skip unchanged data and never delete manual or older automatic snapshots',async t=>{
  const f=await fixture(t),service=createBackups({store:f.app.store,directory:f.app.backups.directory,automatic:true});service.automaticBackup();assert.equal(service.list().length,0);const p=f.app.store.createProject(project('Pendiente'));service.automaticBackup();service.automaticBackup();assert.equal(service.list().length,1);service.create({label:'Manual'});
  for(let i=0;i<4;i++){const item=f.app.store.getProject(p.id);f.app.store.saveProject(p.id,{...item.document,name:'Cambio '+i},item.revision);service.automaticBackup();}assert.equal(service.list().filter(b=>b.reason==='automatic').length,5);assert.equal(service.list().filter(b=>b.reason==='manual').length,1);service.close();
});
test('Backup HTTP routes require tokens for reads, support portable copies and reject arbitrary filesystem paths',async t=>{
  const f=await fixture(t),seeded=seed(f.app);assert.equal((await fetch(f.base+'/api/backups')).status,403);assert.equal((await f.request('/api/backups','POST',{label:'API'})).status,201);const listed=await f.request('/api/backups');assert.equal(listed.status,200);assert.equal(listed.result.items.length,1);const id=listed.result.items[0].id;assert.equal((await f.request('/api/backups/'+id+'/verify','POST',{})).result.valid,true);assert.equal((await f.request('/api/backups/'+id)).result.projects.length,1);assert.equal((await f.request('/api/backups/'+id+'/projects/'+seeded.projectId)).result.document.layers[0].src,png);assert.equal((await f.request('/api/backups/'+id,'PATCH',{label:'Control API',notes:'Revisado'})).result.label,'Control API');assert.equal((await f.request('/api/backups/'+id+'/restore','POST',{})).result.projects.length,1);assert.equal((await f.request('/api/backups/invalid/restore','POST',{})).status,400);assert.equal((await f.request('/api/backups/import','POST',{directory:f.directory})).status,404);
});
test('Native backup destination changes leave previous snapshots intact and keep automatic backup behavior',async t=>{
  const f=await fixture(t);f.app.store.createProject(project('Mantener'));const oldDirectory=f.app.backups.directory,old=f.app.backups.create(),next=join(f.directory,'selected-backups');assert.equal(f.app.backups.setDirectory(next).directory,next);assert.equal(f.app.backups.directory,next);assert.equal(f.app.backups.list().length,0);await f.app.backups.automaticBackup();assert.equal(f.app.backups.list().length,1);assert.ok(fs.existsSync(join(oldDirectory,old.id,'manifest.json')));assert.throws(()=>f.app.backups.setDirectory(''),/carpeta/);f.app.backups.setDirectory(oldDirectory);assert.equal(f.app.backups.verify(old.id).valid,true);
});
test('Backup media cannot be read through directory junctions or symbolic links',async t=>{
  const f=await fixture(t);seed(f.app);const backup=f.app.backups.create(),folder=join(f.app.backups.directory,backup.id),outside=join(f.directory,'outside-assets'),inside=join(folder,'assets');fs.renameSync(inside,outside);
  try{fs.symlinkSync(outside,inside,process.platform==='win32'?'junction':'dir');}catch(error){if(['EPERM','EACCES'].includes(error.code)){t.skip('El sistema no permite crear enlaces para esta prueba.');return;}throw error;}
  assert.throws(()=>f.app.backups.verify(backup.id),/enlace no permitido/);assert.throws(()=>f.app.backups.restore(backup.id),/enlace no permitido/);assert.equal(f.app.store.listProjects().length,1);
});
test('A snapshot cannot restore a future history revision that would break the next project save',async t=>{
  const f=await fixture(t);seed(f.app);const backup=f.app.backups.create(),folder=join(f.app.backups.directory,backup.id),file=join(folder,'manifest.json'),manifest=JSON.parse(fs.readFileSync(file,'utf8')),revision=manifest.records.versions.find(v=>v.revision===2),before=revision.file;revision.revision=3;revision.file=`versions/${revision.projectId}/3.json`;fs.renameSync(join(folder,before),join(folder,revision.file));manifest.files.find(item=>item.path===before).path=revision.file;fs.writeFileSync(file,JSON.stringify(manifest));const current=f.app.store.db.prepare('SELECT * FROM projects').all();
  assert.throws(()=>f.app.backups.verify(backup.id),/historial.*revisión supera/);assert.throws(()=>f.app.backups.restore(backup.id),/historial.*revisión supera/);assert.deepEqual(f.app.store.db.prepare('SELECT * FROM projects').all(),current);assert.equal(f.app.backups.list().filter(item=>item.reason==='before-restore').length,0);
});
