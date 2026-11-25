'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {openDatabase}=require('../server/database.cjs');
const {createApp}=require('../server/index.cjs');
const project=name=>({version:1,name,width:1080,height:1080,background:'#ffffff',layers:[],flow:[]});

test('Idempotent project creates return the same project and reject reusing an intent for another document',()=>{
  const store=openDatabase(':memory:');try{const requestId=randomUUID(),doc=project('Sin duplicados'),one=store.createProject(doc,requestId),two=store.createProject(structuredClone(doc),requestId);assert.equal(one.id,two.id);assert.equal(store.db.prepare('SELECT count(*) AS n FROM projects').get().n,1);assert.equal(store.db.prepare('SELECT count(*) AS n FROM versions').get().n,1);assert.deepEqual(store.requestProject(requestId),one);assert.throws(()=>store.createProject(project('Distinto'),requestId),error=>error.status===409);assert.throws(()=>store.createProject(doc,'not-a-uuid'),error=>error.status===400);assert.throws(()=>store.requestProject(randomUUID()),error=>error.status===404);assert.throws(()=>store.requestProject(null),error=>error.status===400);const updated=store.saveProject(one.id,project('Editado después'),1);assert.equal(store.createProject(doc,requestId).revision,updated.revision);assert.equal(store.requestProject(requestId).document.name,'Editado después');}finally{store.db.close();}
});
test('Request intents survive restart and cascade away when their project is removed',()=>{
  const dir=mkdtempSync(join(tmpdir(),'unes-request-')),filename=join(dir,'requests.sqlite'),requestId=randomUUID();let store=openDatabase(filename);try{const created=store.createProject(project('Persistente'),requestId);store.db.close();store=openDatabase(filename);assert.equal(store.requestProject(requestId).id,created.id);assert.equal(store.createProject(project('Persistente'),requestId).id,created.id);store.db.prepare('DELETE FROM projects WHERE id=?').run(created.id);assert.equal(store.db.prepare('SELECT count(*) AS n FROM project_requests').get().n,0);assert.throws(()=>store.requestProject(requestId),error=>error.status===404);}finally{store.db.close();rmSync(dir,{recursive:true,force:true});}
});
test('Nested project transactions use savepoints and roll back the complete outer operation on failure',()=>{
  const store=openDatabase(':memory:');try{assert.throws(()=>store.transaction(()=>{store.createProject(project('Primero'),randomUUID());store.transaction(()=>store.createProject(project('Segundo'),randomUUID()));throw Error('abort all');}),/abort all/);for(const table of ['projects','versions','project_requests'])assert.equal(store.db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n,0);store.transaction(()=>{const one=store.createProject(project('Conservar'),randomUUID());assert.throws(()=>store.transaction(()=>{store.createProject(project('Revertir'),randomUUID());throw Error('inner only');}),/inner only/);store.saveProject(one.id,project('Conservar actualizado'),1);});assert.equal(store.listProjects().length,1);assert.equal(store.listProjects()[0].name,'Conservar actualizado');assert.equal(store.listProjects()[0].revision,2);assert.equal(store.db.isTransaction,false);}finally{store.db.close();}
});
test('Savepoints also respect a transaction opened directly through SQLite',()=>{
  const store=openDatabase(':memory:');try{store.db.exec('BEGIN IMMEDIATE');store.createProject(project('External transaction'),randomUUID());assert.equal(store.db.isTransaction,true);store.db.exec('ROLLBACK');assert.equal(store.listProjects().length,0);store.createProject(project('Después'),randomUUID());assert.equal(store.listProjects().length,1);}finally{store.db.close();}
});
test('HTTP project intent retries create one copy and expose its latest revision without duplicate history',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'unes-http-request-')),app=createApp({filename:join(dir,'requests.sqlite')});await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));t.after(async()=>{await app.close();rmSync(dir,{recursive:true,force:true});});const base='http://127.0.0.1:'+app.server.address().port,session=await(await fetch(base+'/api/session')).json(),requestId=randomUUID(),doc=project('Solicitud única');
  const create=async(document=doc,id=requestId)=>{const response=await fetch(base+'/api/projects',{method:'POST',headers:{'Content-Type':'application/json','X-UNES-Token':session.token},body:JSON.stringify({document,requestId:id})});return {status:response.status,result:await response.json()};};
  const attempts=await Promise.all([create(),create(),create()]);assert.ok(attempts.every(item=>item.status===201));assert.equal(new Set(attempts.map(item=>item.result.id)).size,1);assert.equal(app.store.listProjects().length,1);assert.equal((await create(project('Conflicto'))).status,409);assert.equal((await create(doc,'bad')).status,400);const response=await fetch(base+'/api/project-requests/'+requestId);assert.equal(response.status,200);assert.equal((await response.json()).id,attempts[0].result.id);assert.equal((await fetch(base+'/api/project-requests/'+randomUUID())).status,404);
});
