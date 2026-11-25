'use strict';
const assert=require('node:assert/strict');
const {mkdtemp,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os');
const {join,resolve,sep}=require('node:path');
const {createApp}=require('../server/index.cjs');
const Project=require('../dist/project-core.js');

const PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
const document=()=>({version:1,name:'Prueba interna aislada',width:1600,height:900,background:'#ffffff',layers:[],flow:[]});

// This runner never reads .env, chooses a live provider or opens the normal
// data directory. Its only HTTP requests target its own temporary loopback app.
async function runSmoke() {
  const directory=await mkdtemp(join(tmpdir(),'tecmi-internal-'));
  const filename=join(directory,'smoke.sqlite'),checks=[];
  let app,base,token,fixtureCalls=0;
  const provider={catalog:()=>[{id:'internal-fixture',configured:true,models:[]}],generate:async input=>{
    fixtureCalls++;return {text:'Respuesta simulada: '+input.prompt};
  }};
  async function start() {
    app=createApp({filename,provider,imageRemover:async()=>PNG});
    await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
    base='http://127.0.0.1:'+app.server.address().port;
    token=(await (await fetch(base+'/api/session')).json()).token;
  }
  async function request(path,method='GET',input,headers={}) {
    assert.ok(path.startsWith('/api/'));
    const response=await fetch(base+path,{method,headers:{'Content-Type':'application/json','X-UNES-Token':token,...headers},body:input===undefined?undefined:JSON.stringify(input)});
    return {status:response.status,result:await response.json()};
  }
  try {
    await start();
    assert.equal((await request('/api/health')).result.status,'ok');
    assert.equal((await request('/api/diagnostics')).result.status,'ok');
    checks.push('database-schema-storage-ready');
    assert.equal((await request('/api/projects','POST',{document:document()},{'X-UNES-Token':''})).status,403);
    assert.equal((await request('/api/projects','POST',{document:document()},{Origin:'https://external.invalid'})).status,403);
    assert.equal((await request('/api/diagnostics','GET',undefined,{'X-UNES-Token':''})).status,403);
    checks.push('token-and-origin-protection');

    const asset=await request('/api/assets','POST',{name:'Prueba PNG',data:PNG});assert.equal(asset.status,201);
    const folder=await request('/api/folders','POST',{name:'Prueba interna'});assert.equal(folder.status,201);
    assert.equal((await request('/api/assets/'+asset.result.id,'PATCH',{folder:folder.result.id})).result.folder,folder.result.id);
    const range=await fetch(base+asset.result.url,{headers:{Range:'bytes=0-7'}});assert.equal(range.status,206);assert.equal((await range.arrayBuffer()).byteLength,8);
    checks.push('upload-library-and-range');

    const doc=document();
    doc.layers=[{id:'smoke-photo',name:'Foto editable',type:'image',src:asset.result.url,originalSrc:PNG,x:120,y:100,w:400,h:400,visible:true,locked:false,opacity:1,mask:{shape:'circle',roundness:20}},
      {id:'smoke-text',name:'Texto editable',type:'text',text:'Tecmilenio · prueba interna',x:600,y:180,w:700,h:180,visible:true,locked:false,opacity:1,fontSize:64,weight:700,color:'#123456',animation:{preset:'fade',duration:.6,delay:0}}];
    doc.pageMotion={transition:'fade',duration:.5,hold:5};
    const multi=Project.addPage(doc,true);
    const created=await request('/api/projects','POST',{document:multi});assert.equal(created.status,201);
    const id=created.result.id;
    const edited=structuredClone(multi);edited.name='Prueba actualizada';
    const saved=await request('/api/projects/'+id,'PUT',{document:edited,revision:1});assert.equal(saved.result.revision,2);
    assert.equal((await request('/api/projects/'+id,'PUT',{document:multi,revision:1})).status,409);
    assert.equal((await request('/api/projects/'+id+'/versions')).result.items.length,2);
    assert.equal((await request('/api/projects/'+id+'/versions/1')).result.document.name,multi.name);
    assert.equal((await request('/api/projects/'+id,'PATCH',{status:'in_progress'})).status,200);
    checks.push('multipage-native-layers-revisions-and-conflicts');

    const component=Project.component(doc,doc.layers,'Componente de prueba');
    const reusable=await request('/api/components','POST',{document:component});assert.equal(reusable.status,201);
    const template=await request('/api/templates','POST',{document:multi});assert.equal(template.status,201);
    assert.deepEqual((await request('/api/components/'+reusable.result.id)).result.document,component);
    assert.deepEqual((await request('/api/templates/'+template.result.id)).result.document,multi);
    const preview=await fetch(base+'/api/projects/'+id+'/preview.svg');assert.equal(preview.status,200);assert.match(await preview.text(),/<svg/);
    checks.push('components-templates-and-preview');

    assert.equal((await request('/api/images/remove-background','POST',{src:asset.result.url})).result.src,PNG);
    const job=await request('/api/ai/generate','POST',{type:'prompt',prompt:'Sin proveedor externo',document:{width:1600,height:900}});assert.equal(job.status,202);
    const result=await request('/api/ai/jobs/'+job.result.jobId);assert.equal(result.result.status,'completed');assert.equal(fixtureCalls,1);
    checks.push('image-tool-and-ai-job-contract-with-fixtures');

    await app.close();app=null;
    await start();
    assert.deepEqual((await request('/api/projects/'+id)).result.document,edited);
    assert.equal((await request('/api/projects/'+id)).result.status,'in_progress');
    assert.deepEqual((await request('/api/components/'+reusable.result.id)).result.document,component);
    assert.equal((await request('/api/assets')).result.items.length,1);
    checks.push('persistence-after-restart');

    assert.equal((await request('/api/projects/'+id,'DELETE',{revision:1})).status,409);
    assert.equal((await request('/api/projects/'+id,'DELETE',{revision:2})).status,200);
    assert.equal((await request('/api/projects/'+id)).status,404);
    assert.equal(app.store.db.prepare('SELECT count(*) AS n FROM versions').get().n,2);
    assert.equal((await request('/api/trash')).result.items.length,1);
    assert.equal((await request('/api/trash/'+id+'/restore','POST',{})).status,200);
    assert.equal((await request('/api/projects/'+id)).result.revision,2);
    assert.equal((await request('/api/components/'+reusable.result.id,'DELETE',{})).status,200);
    assert.equal((await request('/api/templates/'+template.result.id,'DELETE',{})).status,200);
    checks.push('recoverable-trash-and-preserved-versions');
    assert.equal((await fetch(base+'/')).status,200);
    assert.equal((await fetch(base+'/%2eenv')).status,404);
    assert.equal((await fetch(base+'/data/tecmi.sqlite')).status,404);
    checks.push('editor-served-without-private-files');
    return {status:'ok',mode:'isolated',externalProviderCalls:0,checks};
  }finally{
    if(app)await app.close();
    // Deletion is limited to the directory just created under the OS temp root.
    if(!resolve(directory).startsWith(resolve(tmpdir())+sep))throw Error('Directorio temporal fuera del espacio de pruebas.');
    await rm(directory,{recursive:true,force:true});
  }
}
if(require.main===module)runSmoke().then(report=>console.log(JSON.stringify(report,null,2))).catch(error=>{console.error('Prueba interna fallida:',error.message);process.exitCode=1;});
module.exports={runSmoke};
