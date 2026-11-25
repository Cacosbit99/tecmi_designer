const {test}=require('node:test');
const assert=require('node:assert/strict');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {createApp}=require('../server/index.cjs');
const {createRouter}=require('../server/providers.cjs');
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
const project=name=>({version:1,name,width:1080,height:1080,background:'#ffffff',layers:[],flow:[]});
test('Local cutout API requires token, validates sources and returns processor result',async t=>{
 let called=0;const f=await fixture(t,{imageRemover:async source=>{assert.equal(source,png);called++;return png}});
 const invalid=await f.request('/api/images/remove-background','POST',{src:'https://example.org/photo.png'});assert.equal(invalid.status,400);assert.equal(called,0);
 const denied=await fetch(f.base+'/api/images/remove-background',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({src:png})});assert.equal(denied.status,403);
 const ok=await f.request('/api/images/remove-background','POST',{src:png});assert.equal(ok.status,200);assert.equal(ok.result.src,png);assert.equal(called,1);
});
test('Professional layer settings survive API save and server restart',async t=>{
 const f=await fixture(t),doc=project('Herramientas');const base={x:0,y:0,w:300,h:300,opacity:1,visible:true,locked:false,outline:{enabled:true,color:'#abcdef',width:6,opacity:.8}};
 doc.layers=[{...base,id:'photo',name:'Foto',type:'image',src:png,originalSrc:png,adjustments:{brightness:120,contrast:80,saturation:0},crop:{x:.7,y:.2,zoom:2,sourceWidth:1,sourceHeight:1}},{...base,id:'qr',name:'QR',type:'image',src:png,qr:{kind:'url',value:'https://example.org',message:'',dark:'#000000',light:'#ffffff'}},{...base,id:'text',name:'Texto',type:'text',text:'Prueba',textCurve:{mode:'circle',amount:85},fontSize:40,weight:700,color:'#000000',gradient:'#abcdef',gradientOptions:{angle:90,startOpacity:1,endOpacity:1},text3d:{enabled:true,color:'#123456',depth:12,angle:60,skew:-8},lineHeight:1.5,letterSpacing:2,italic:true,underline:true},{...base,id:'shape',name:'Degradado',type:'rect',color:'#062c3c',gradient:'#062c3c',gradientOptions:{angle:180,startOpacity:0,endOpacity:1}}];
 doc.pageMotion={transition:'fade',duration:.6,hold:5};doc.layers[2].animation={preset:'rise',duration:1,delay:.2};
 const created=await f.request('/api/projects','POST',{document:doc});assert.equal(created.status,201);const saved=await f.request('/api/projects/'+created.result.id);assert.deepEqual(saved.result.document.layers,doc.layers);assert.deepEqual(saved.result.document.pageMotion,doc.pageMotion);
 const invalidMotion=structuredClone(doc);invalidMotion.pageMotion.duration=99;assert.equal((await f.request('/api/projects','POST',{document:invalidMotion})).status,400);
 const badOutline=structuredClone(doc);badOutline.layers[0].outline.width=51;assert.equal((await f.request('/api/projects','POST',{document:badOutline})).status,400);
 const invalid=structuredClone(doc);invalid.layers[0].crop.zoom=100;assert.equal((await f.request('/api/projects','POST',{document:invalid})).status,400);
 const badColor=structuredClone(doc);badColor.layers[0].adjustments.brightness=201;assert.equal((await f.request('/api/projects','POST',{document:badColor})).status,400);
 const badOriginal=structuredClone(doc);badOriginal.layers[0].originalSrc='https://example.org/original.png';assert.equal((await f.request('/api/projects','POST',{document:badOriginal})).status,400);
 await f.close();const reopened=createApp({filename:f.filename});assert.deepEqual(reopened.store.getProject(created.result.id).document.layers,doc.layers);reopened.store.db.close();
});
async function fixture(t,options={}) {
  const dir=mkdtempSync(join(tmpdir(),'unes-backend-')),filename=join(dir,'test.sqlite');
  const app=createApp({filename,...options});await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+app.server.address().port;
  const session=await (await fetch(base+'/api/session')).json();
  const request=async(path,method='GET',data,extra={})=>{
    const response=await fetch(base+path,{method,headers:{'Content-Type':'application/json','X-UNES-Token':session.token,...extra},body:data===undefined?undefined:JSON.stringify(data)});
    const result=await response.json();return {status:response.status,result};
  };
  let closed=false;
  t.after(async()=>{if(!closed)await app.close();rmSync(dir,{recursive:true,force:true});});
  return {app,base,request,filename,close:async()=>{await app.close();closed=true;}};
}

test('AI API admits three independent concurrent jobs, rejects overflow and retains each completed result',async t=>{
  const gates=[];const f=await fixture(t,{provider:{catalog:()=>[],generate:input=>new Promise(resolve=>gates.push({input,resolve}))}});
  const input={type:'prompt',provider:'google',model:'test',prompt:'Propuesta',document:{width:512,height:512}};
  const jobs=await Promise.all([1,2,3].map(n=>f.request('/api/ai/generate','POST',{...input,prompt:'Propuesta '+n})));
  assert.ok(jobs.every(j=>j.status===202));assert.equal(gates.length,3);
  assert.equal((await f.request('/api/ai/generate','POST',input)).status,429);
  gates.forEach(g=>g.resolve({text:g.input.prompt}));
  for(let n=0;n<30;n++){if(f.app.store.db.prepare("SELECT count(*) AS n FROM jobs WHERE status='completed'").get().n===3)break;await new Promise(r=>setTimeout(r,5))}
  for(let i=0;i<jobs.length;i++){const result=await f.request('/api/ai/jobs/'+jobs[i].result.jobId);assert.equal(result.result.status,'completed');assert.equal(result.result.text,'Propuesta '+(i+1))}
});
test('Projects survive restart, retain versions and reject conflicting writes',async t=>{
  const f=await fixture(t);
  const a=await f.request('/api/projects','POST',{document:project('Uno')});
  const b=await f.request('/api/projects','POST',{document:project('Dos')});
  assert.equal(a.status,201);assert.notEqual(a.result.id,b.result.id);
  const changed=project('Uno actualizado');
  assert.equal((await f.request('/api/projects/'+a.result.id,'PUT',{document:changed,revision:1})).result.revision,2);
  assert.equal((await f.request('/api/projects/'+a.result.id,'PUT',{document:project('Conflicto'),revision:1})).status,409);
  assert.equal((await f.request('/api/projects/'+a.result.id+'/versions')).result.items.length,2);
  assert.equal((await f.request('/api/projects/'+a.result.id+'/versions/1')).result.document.name,'Uno');
  assert.equal((await fetch(f.base+'/api/projects/'+a.result.id+'/preview.svg')).headers.get('content-type'),'image/svg+xml');
  await f.close();
  const reopened=createApp({filename:f.filename});
  assert.equal(reopened.store.getProject(a.result.id).document.name,'Uno actualizado');
  assert.equal(reopened.store.getProject(b.result.id).document.name,'Dos');
  reopened.store.db.close();
});
test('Assets are validated, deduplicated, organized and available to templates and brand',async t=>{
  const f=await fixture(t);
  assert.equal((await f.request('/api/assets','POST',{name:'fake.png',data:'data:image/png;base64,aGVsbG8='})).status,400);
  const asset=(await f.request('/api/assets','POST',{name:'Logo',data:png})).result;
  const same=(await f.request('/api/assets','POST',{name:'Again',data:png})).result;
  assert.equal(asset.id,same.id);
  const folder=(await f.request('/api/folders','POST',{name:'Logos'})).result;
  assert.equal((await f.request('/api/assets/'+asset.id,'PATCH',{folder:folder.id,name:'Logo UNES'})).result.folder,folder.id);
  assert.equal((await f.request('/api/assets/'+asset.id,'PATCH',{folder:'missing'})).status,400);
  const response=await fetch(f.base+asset.url,{headers:{Range:'bytes=0-7'}});
  assert.equal(response.status,206);assert.equal((await response.arrayBuffer()).byteLength,8);
  const doc=project('Plantilla');
  doc.layers=[{id:'logo',type:'image',name:'Logo',src:asset.url,x:0,y:0,w:100,h:100,visible:true,locked:false,opacity:1}];
  const template=(await f.request('/api/templates','POST',{document:doc})).result;
  assert.equal((await f.request('/api/templates/'+template.id)).result.document.layers[0].src,asset.url);
  assert.equal((await f.request('/api/brand','PUT',{name:'UNES',font:'Inter',logo:asset.url,colors:['#123456']})).status,200);
  assert.equal((await f.request('/api/brand')).result.logo,asset.url);
});
test('Local API rejects cross-origin, missing tokens, invalid projects and secret paths',async t=>{
  const f=await fixture(t);
  assert.equal((await f.request('/api/projects','POST',{document:project('Unsafe')},{'X-UNES-Token':''})).status,403);
  assert.equal((await f.request('/api/projects','POST',{document:project('Unsafe')},{Origin:'https://evil.example'})).status,403);
  assert.equal((await f.request('/api/projects','POST',{document:{version:1}})).status,400);
  assert.equal((await f.request('/api/projects','POST',null)).status,400);
  assert.equal((await fetch(f.base+'/.env')).status,404);
  assert.equal((await fetch(f.base+'/data/unes.sqlite')).status,404);
  const providers=(await f.request('/api/providers')).result.items;
  assert.ok(providers.every(p=>!('key' in p)));
});
test('Jobs save results, expose failures and cancel without inserting an asset',async t=>{
  let cancel=false;
  const provider={generate:async(input,signal)=>{
    if(input.prompt==='fail')throw Object.assign(new Error('Proveedor falló.'),{status:502});
    if(input.prompt==='wait')await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>{cancel=true;reject(new Error('cancel'));},{once:true}));
    return {name:'Resultado',data:png};
  }};
  const f=await fixture(t,{provider});
  const generate=prompt=>f.request('/api/ai/generate','POST',{type:'image',prompt,document:{width:1080,height:1080}});
  const success=(await generate('ok')).result;
  assert.equal((await f.request('/api/ai/jobs/'+success.jobId)).result.status,'completed');
  const failure=(await generate('fail')).result;
  assert.equal((await f.request('/api/ai/jobs/'+failure.jobId)).result.status,'failed');
  const pending=(await generate('wait')).result;
  await f.request('/api/ai/jobs/'+pending.jobId,'DELETE',{});
  assert.equal(cancel,true);
  assert.equal((await f.request('/api/ai/jobs/'+pending.jobId)).result.status,'cancelled');
  assert.equal((await f.request('/api/assets')).result.items.length,1);
});
test('Router disables absent credentials and rejects cross-provider model combinations',()=>{
  const router=createRouter({env:{}});
  assert.throws(()=>router.validate({provider:'google',model:'gemini-omni-1.1-flash',type:'video'}),/clave/);
  assert.throws(()=>router.validate({provider:'aihorde',model:'gemini-omni-1.1-flash',type:'image'}),/modelo/);
  assert.equal(router.catalog().find(p=>p.id==='openai').configured,false);
});
test('Google, OpenAI and Higgsfield route through their documented contracts',async()=>{
  const calls=[];
  const fetchImpl=async(url,options)=>{
    calls.push({url,options});
    if(url.includes('googleapis.com'))return {ok:true,status:200,json:async()=>({candidates:[{content:{parts:[{text:'Texto de prueba'}]}}]})};
    if(url.includes('openai.com'))return {ok:true,status:200,json:async()=>({data:[{b64_json:png.split(',')[1]}]})};
    if(url.endsWith('/status'))return {ok:true,status:200,json:async()=>({status:'completed',images:[{url:'https://media.example.test/image.png'}]})};
    return {ok:true,status:200,json:async()=>({request_id:'test',status_url:'https://api.higgsfield.ai/requests/test/status',cancel_url:'https://api.higgsfield.ai/requests/test/cancel'})};
  };
  const router=createRouter({env:{GEMINI_API_KEY:'test-google',OPENAI_API_KEY:'test-openai',HF_API_KEY_ID:'test-id',HF_API_KEY_SECRET:'test-secret'},fetchImpl,
    download:async()=>({buffer:Buffer.from(png.split(',')[1],'base64'),mime:'image/png'})});
  const signal=new AbortController().signal;
  assert.equal((await router.generate({provider:'google',type:'prompt',prompt:'Hola'},signal,()=>{})).text,'Texto de prueba');
  assert.ok((await router.generate({provider:'openai',type:'image',prompt:'Azul'},signal,()=>{})).data.startsWith('data:image/png'));
  assert.ok((await router.generate({provider:'higgsfield',type:'image',prompt:'Azul'},signal,()=>{})).data.startsWith('data:image/png'));
  assert.equal(calls[0].options.headers['x-goog-api-key'],'test-google');
  assert.equal(calls[1].options.headers.Authorization,'Bearer test-openai');
  assert.equal(calls[2].options.headers.Authorization,'Key test-id:test-secret');
});

test('Gemini retries explicit text 503 twice, but not quota, media or timeouts',async()=>{
  const input={provider:'google',type:'prompt',prompt:'Hola'};
  let calls=0;const updates=[];
  const router=createRouter({env:{GEMINI_API_KEY:'test'},retryDelayMs:1,fetchImpl:async()=>{
    calls++;return calls<3?{ok:false,status:503}:{ok:true,status:200,json:async()=>({candidates:[{content:{parts:[{text:'OK'}]}}]})};
  }});
  assert.equal((await router.generate(input,new AbortController().signal,m=>updates.push(m))).text,'OK');
  assert.equal(calls,3);assert.equal(updates.length,2);
  for(const scenario of [{status:503,type:'prompt',count:3},{status:429,type:'prompt',count:1},{status:503,type:'image',count:1},{status:403,type:'prompt',count:1},{timeout:true,type:'prompt',count:1}]){
    calls=0;const r=createRouter({env:{GEMINI_API_KEY:'test'},retryDelayMs:1,fetchImpl:async()=>{calls++;if(scenario.timeout)throw new DOMException('Timeout','TimeoutError');return {ok:false,status:scenario.status};}});
    await assert.rejects(r.generate({...input,type:scenario.type},new AbortController().signal,()=>{}));assert.equal(calls,scenario.count);
  }
});
test('Cancelling Gemini backoff prevents the next request',async()=>{
  let calls=0;const controller=new AbortController();
  const router=createRouter({env:{GEMINI_API_KEY:'test'},retryDelayMs:10,fetchImpl:async()=>{calls++;return {ok:false,status:503};}});
  await assert.rejects(router.generate({provider:'google',type:'prompt',prompt:'Hola'},controller.signal,()=>controller.abort()),{name:'AbortError'});
  assert.equal(calls,1);
});

test('Custom fonts validate signatures, deduplicate and survive restart',async t=>{
  const f=await fixture(t);
  const source='data:font/ttf;base64,'+Buffer.from([0,1,0,0,0,0,0,0,0,0,0,0]).toString('base64');
  assert.equal((await f.request('/api/fonts','POST',{name:'Invalid',source:'data:font/ttf;base64,aGVsbG8='})).status,400);
  const a=await f.request('/api/fonts','POST',{name:'Sample',source});assert.equal(a.status,201);
  const b=await f.request('/api/fonts','POST',{name:'Copy',source});assert.equal(a.result.family,b.result.family);
  assert.equal((await f.request('/api/fonts')).result.items.length,1);
  await f.close();const reopened=createApp({filename:f.filename});assert.equal(reopened.store.db.prepare('SELECT source FROM fonts').get().source,source);reopened.store.db.close();
});

test('Project workflow states persist independently of document edits and reject invalid values',async t=>{
 const f=await fixture(t),created=await f.request('/api/projects','POST',{document:project('Pendiente')});const id=created.result.id;assert.equal(created.result.status,'draft');
 assert.equal((await f.request('/api/projects/'+id,'PATCH',{status:'in_progress'})).status,200);
 const changed=project('Editado');await f.request('/api/projects/'+id,'PUT',{document:changed,revision:1});let record=(await f.request('/api/projects/'+id)).result;assert.equal(record.status,'in_progress');assert.equal(record.revision,2);
 await f.request('/api/projects/'+id,'PATCH',{status:'completed'});assert.equal((await f.request('/api/projects')).result.items.find(i=>i.id===id).status,'completed');
 assert.equal((await f.request('/api/projects/'+id,'PATCH',{status:'deleted'})).status,400);record=(await f.request('/api/projects/'+id)).result;assert.equal(record.status,'completed');assert.equal(record.revision,2);
 await f.close();const reopened=createApp({filename:f.filename});assert.equal(reopened.store.getProject(id).status,'completed');reopened.store.db.close();
});

test('Existing projects migrate to draft without changing document bytes or revision',t=>{
 const dir=mkdtempSync(join(tmpdir(),'unes-migration-')),filename=join(dir,'old.sqlite');t.after(()=>rmSync(dir,{recursive:true,force:true}));const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync(filename),serialized=JSON.stringify(project('Anterior'));
 db.exec('CREATE TABLE projects(id TEXT PRIMARY KEY,name TEXT NOT NULL,document TEXT NOT NULL,revision INTEGER NOT NULL,updated TEXT NOT NULL)');db.prepare('INSERT INTO projects VALUES (?,?,?,?,?)').run('old','Anterior',serialized,7,'2026-10-20');db.close();const migrated=require('../server/database.cjs').openDatabase(filename);const row=migrated.db.prepare('SELECT * FROM projects WHERE id=?').get('old');assert.equal(row.document,serialized);assert.equal(row.revision,7);assert.equal(row.status,'draft');migrated.db.close();
});

test('Multipage projects validate inactive resources and component library persists native masks across restart',async t=>{
 const P=require('../dist/project-core.js'),f=await fixture(t),doc=project('Carrusel');doc.layers=[{id:'photo',name:'Foto',type:'image',src:png,x:20,y:20,w:200,h:200,opacity:1,visible:true,locked:false,mask:{shape:'hexagon',roundness:20}}];const multi=P.addPage(doc,true);multi.layers[0].mask.shape='circle';const created=await f.request('/api/projects','POST',{document:multi});assert.equal(created.status,201);const saved=await f.request('/api/projects/'+created.result.id);assert.deepEqual(saved.result.document,multi);
 const invalid=structuredClone(multi);invalid.pages[0].layers[0].src='/api/assets/00000000-0000-0000-0000-000000000000/content';assert.equal((await f.request('/api/projects','POST',{document:invalid})).status,400);
 const component=P.component(doc,doc.layers,'Foto institucional'),add=await f.request('/api/components','POST',{document:component});assert.equal(add.status,201);const list=await f.request('/api/components');assert.equal(list.result.items[0].name,'Foto institucional');assert.deepEqual((await f.request('/api/components/'+add.result.id)).result.document,component);const changed=structuredClone(component);changed.layers[0].mask.shape='diamond';assert.equal((await f.request('/api/components/'+add.result.id,'PUT',{document:changed})).status,200);await f.close();const reopened=createApp({filename:f.filename});assert.deepEqual(reopened.store.getProject(created.result.id).document,multi);assert.equal(JSON.parse(reopened.store.db.prepare('SELECT document FROM components WHERE id=?').get(add.result.id).document).layers[0].mask.shape,'diamond');reopened.store.db.close();
});
