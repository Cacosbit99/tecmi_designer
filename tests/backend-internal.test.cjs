'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createApp}=require('../server/index.cjs');
const {diagnostics}=require('../server/diagnostics.cjs');
const {openDatabase}=require('../server/database.cjs');
const {runSmoke}=require('../scripts/smoke-internal.cjs');
const project=()=>({version:1,name:'Proyecto interno',width:1080,height:1080,background:'#ffffff',layers:[],flow:[]});

async function appFixture(t) {
  const provider={catalog:()=>[{id:'fixture',configured:true,key:'NEVER_RETURN_THIS',models:[{id:'model'}]}],generate:async()=>{throw Error('No se debe invocar un proveedor.');}};
  const app=createApp({filename:':memory:',provider});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  t.after(()=>app.close());
  const base='http://127.0.0.1:'+app.server.address().port;
  const token=(await (await fetch(base+'/api/session')).json()).token;
  return {app,base,token,provider};
}
test('Internal diagnostic requires a local token, reports readiness and omits secrets and paths',async t=>{
  const f=await appFixture(t);
  assert.equal((await fetch(f.base+'/api/diagnostics')).status,403);
  const response=await fetch(f.base+'/api/diagnostics',{headers:{'X-UNES-Token':f.token}});
  assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
  const text=await response.text(),report=JSON.parse(text);
  assert.equal(report.status,'ok');assert.equal(report.checks.database.foreignKeys,true);
  assert.equal(report.checks.schema.status,'ok');assert.equal(report.checks.filesystem.kind,'memory');
  assert.deepEqual(report.providers,[{id:'fixture',configured:true,modelCount:1}]);
  assert.equal(report.providerConnectivity,'not-tested');assert.equal(report.jobs.active,0);
  assert.ok(!text.includes('NEVER_RETURN_THIS'));assert.ok(!text.includes(f.token));assert.ok(!text.includes(__dirname));
  assert.equal((await fetch(f.base+'/api/diagnostics',{headers:{'X-UNES-Token':f.token,Origin:'https://external.invalid'}})).status,403);
});
test('Diagnostic detects incomplete schemas and read-only connections instead of declaring readiness',()=>{
  const store=openDatabase(':memory:');
  try {
    store.db.exec('DROP TABLE components');
    let report=diagnostics({store,filename:':memory:',provider:{}});
    assert.equal(report.status,'degraded');assert.deepEqual(report.checks.schema.missing,['components']);
    store.db.exec('PRAGMA query_only=ON');
    report=diagnostics({store,filename:':memory:',provider:{}});
    assert.equal(report.checks.database.writable,false);assert.equal(report.checks.database.status,'error');
  }finally{store.db.close();}
});
test('Encoded private paths, malformed escapes, hostile hosts and non-JSON mutations are rejected',async t=>{
  const f=await appFixture(t);
  for(const path of ['/server/index.cjs','/%2eenv','/%2egit/config','/%zz','/data/unes.sqlite'])assert.equal((await fetch(f.base+path)).status,404,path);
  const hostileHost=await new Promise((resolve,reject)=>{
    const req=require('node:http').get(f.base+'/api/health',{headers:{Host:'evil.invalid'}},res=>{res.resume();resolve(res.statusCode);});req.on('error',reject);
  });
  assert.equal(hostileHost,403);
  assert.equal((await fetch(f.base+'/api/health',{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
  assert.equal((await fetch(f.base+'/api/projects',{method:'POST',headers:{'X-UNES-Token':f.token,'Content-Type':'text/plain'},body:'{}'})).status,415);
});
test('Home project summaries update after revisions and status changes without leaking document bodies',()=>{
  const store=openDatabase(':memory:');
  try {
    const doc=project(),first=store.createProject(doc);
    assert.equal(store.listProjects()[0].headline,'');
    doc.name='Actualizado';doc.layers=[{id:'title',name:'Titular',type:'text',text:'Texto nuevo',x:20,y:20,w:300,h:100,visible:true,locked:false,opacity:1,fontSize:40,weight:700,color:'#123456'}];
    store.saveProject(first.id,doc,1);
    store.db.prepare("UPDATE projects SET status='completed' WHERE id=?").run(first.id);
    const summary=store.listProjects()[0];assert.equal(summary.headline,'Texto nuevo');assert.equal(summary.name,'Actualizado');assert.equal(summary.status,'completed');assert.equal(summary.revision,2);assert.ok(!('document'in summary));
    store.db.prepare('DELETE FROM projects WHERE id=?').run(first.id);assert.deepEqual(store.listProjects(),[]);
  }finally{store.db.close();}
});
test('Validation checks recoverable originals on inactive pages as well as visible media',()=>{
  const store=openDatabase(':memory:');
  try {
    const doc=project(),PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
    doc.layers=[{id:'photo',name:'Recorte',type:'image',src:PNG,originalSrc:PNG,x:0,y:0,w:100,h:100,visible:true,locked:false,opacity:1}];
    const multi=require('../dist/project-core.js').addPage(doc);
    multi.pages[0].layers[0].originalSrc='/api/assets/00000000-0000-0000-0000-000000000000/content';
    assert.throws(()=>store.createProject(multi),error=>error.status===400);
  }finally{store.db.close();}
});
test('Full internal smoke uses disposable storage and provider fixtures, including persistence and conflicts',async()=>{
  const report=await runSmoke();assert.equal(report.status,'ok');assert.equal(report.externalProviderCalls,0);assert.equal(report.checks.length,9);
});
test('Shutdown drains pending requests and rejects late AI submissions before closing the database',async t=>{
  const f=await appFixture(t),{request}=require('node:http');
  let started;
  const requestStarted=new Promise(resolve=>{started=resolve;});
  f.app.server.once('request',started);
  let finish;
  const response=new Promise((resolve,reject)=>{
    const req=request(f.base+'/api/ai/generate',{method:'POST',headers:{'Content-Type':'application/json','X-UNES-Token':f.token,Connection:'close'}},res=>{res.resume();resolve(res.statusCode);});
    req.on('error',reject);req.write('{"type":"prompt",');
    finish=()=>req.end('"prompt":"Petición pendiente","document":{"width":1080,"height":1080}}');
  });
  await requestStarted;
  const firstClose=f.app.close();assert.equal(f.app.close(),firstClose);
  finish();assert.equal(await response,503);await firstClose;
});
