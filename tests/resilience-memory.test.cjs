const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {IDBFactory}=require('fake-indexeddb');
const History=require('../dist/history-core.js');
const code=name=>readFileSync(join(__dirname,'../dist',name),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const until=async check=>{for(let i=0;i<80;i++){if(check())return;await tick();}throw Error('La operación no terminó.');};
function browser(){return new JSDOM('',{url:'http://127.0.0.1:8765',runScripts:'outside-only'});}
function response(value,status=200){return {ok:status<400,status,json:async()=>value};}
function apiBrowser(handler){
 const dom=browser(),w=dom.window;w.AbortSignal=AbortSignal;w.AbortController=AbortController;w.fetch=handler;
 const events=[];w.addEventListener('unes:connection',e=>events.push(e.detail));w.eval(code('backend.js'));
 return {dom,w,api:w.UnesBackend,events,close(){w.UnesBackend.dispose();w.close();}};
}
function storeBrowser({state,ready=Promise.resolve(true),available=true,request,cached=null}={}){
 const dom=browser(),w=dom.window;let value=cached;
 if(state)w.localStorage.setItem('unes_desing_server_state_v1',JSON.stringify(state));
 w.UnesStore={read:async()=>value,save:async doc=>{value=doc;},flush:async()=>{}};
 w.UnesBackend={ready,available,request};w.eval(code('editor/persistence-core.js'));w.eval(code('workspace-store.js'));
 return {dom,w,store:w.UnesStore,get cached(){return value;},connect(){w.UnesBackend.available=true;w.dispatchEvent(new w.CustomEvent('unes:connection',{detail:{available:true,state:'connected'}}));},close(){w.UnesStore.dispose();w.close();}};
}

test('Local backend recovers after a failed launch, emits states and clears retries on disposal',async()=>{
 let online=false,sessions=0;
 const b=apiBrowser(async path=>{if(path==='/api/session'){sessions++;if(!online)throw TypeError('Offline');return response({token:'first',storage:'sqlite',providers:[{id:'free'}]});}return response({items:[]});});
 assert.equal(await b.api.ready,false);assert.equal(b.api.available,false);assert.equal(b.api.connection,'offline');assert.equal(b.api.stats().retryScheduled,true);
 online=true;b.w.dispatchEvent(new b.w.Event('online'));await until(()=>b.api.available);
 assert.equal(sessions,2);assert.equal(b.api.providers[0].id,'free');assert.ok(b.events.some(e=>e.state==='connected'));assert.equal(b.api.stats().retryScheduled,false);
 b.close();assert.equal(b.api.connection,'closed');assert.equal(b.api.stats().retryScheduled,false);
});

test('A server restart renews one shared token and repeats only explicitly denied writes',async()=>{
 let sessions=0,token='old',mutations=0,denied=0;
 const b=apiBrowser(async(path,options)=>{
  if(path==='/api/session'){sessions++;await tick();return response({token,storage:'sqlite'});}
  if(options.headers['X-UNES-Token']!==token){denied++;return response({message:'Renueva la sesión'},403);}
  mutations++;return response({ok:true});
 });
 await b.api.ready;token='new';await Promise.all([b.api.request('/projects/a','PUT',{}),b.api.request('/projects/b','PUT',{})]);
 assert.equal(sessions,2);assert.equal(denied,2);assert.equal(mutations,2);assert.equal(b.api.available,true);b.close();
});

test('Ambiguous AI creation is never automatically repeated and intentional aborts keep connection healthy',async()=>{
 let generated=0;
 const b=apiBrowser(async(path,options)=>{if(path==='/api/session')return response({token:'t',storage:'sqlite'});generated++;throw TypeError('Respuesta perdida');});
 await b.api.ready;await assert.rejects(b.api.generate({prompt:'Libro'}),/perdida/);await tick();assert.equal(generated,1);assert.equal(b.api.available,false);
 await b.api.reconnect();const controller=new AbortController();controller.abort();await assert.rejects(b.api.request('/ai/generate','POST',{},controller.signal),{name:'AbortError'});assert.equal(generated,1);assert.equal(b.api.available,true);b.close();
});

test('Saving while connecting persists immediately and network autosaves retain at most two snapshots',async()=>{
 let releaseReady,releaseWrite;const ready=new Promise(r=>releaseReady=r),received=[];
 const b=storeBrowser({ready,request:async(path,method,body)=>{
  if(!method||method==='GET')return {items:[]};received.push(body.document.name);
  if(received.length===1)await new Promise(r=>releaseWrite=r);
  return{id:'project',revision:received.length,document:body.document};
 }});
 const first=b.store.save({name:'Primera'}),waiting=[];
 for(let i=0;i<150;i++)waiting.push(b.store.save({name:'Última '+i}));
 await tick();assert.equal(b.cached.name,'Última 149');assert.equal(received.length,0);assert.equal(b.store.stats().queuedSnapshots,2);
 releaseReady(true);await until(()=>!!releaseWrite);assert.equal(received[0],'Primera');releaseWrite();await Promise.all([first,...waiting]);await b.store.flush();
 assert.deepEqual(received,['Primera','Última 149']);assert.equal(b.store.current.dirty,false);assert.equal(b.store.stats().maxQueuedSnapshots,2);assert.equal(b.store.stats().coalesced,149);b.close();
});

test('Offline edits synchronize their latest snapshot on reconnect without changing project identity',async()=>{
 const writes=[];
 const b=storeBrowser({available:false,ready:Promise.resolve(false),state:{id:'existing',revision:4,dirty:false},cached:{name:'Anterior'},request:async(path,method,body)=>{writes.push({path,method,body});return{id:'existing',revision:5,document:body.document};}});
 await b.store.read();await b.store.save({name:'Edición offline'});assert.equal(b.cached.name,'Edición offline');assert.equal(await b.store.flush(),false);assert.equal(writes.length,0);
 b.connect();await until(()=>!b.store.current.dirty);assert.equal(writes.length,1);assert.equal(writes[0].method,'PUT');assert.equal(writes[0].body.revision,4);assert.equal(writes[0].body.document.name,'Edición offline');assert.equal(b.store.current.id,'existing');b.close();
});

test('Automatic reconnect preserves revision conflicts and never creates surprise recovery copies',async()=>{
 let writes=0;
 const b=storeBrowser({available:false,ready:Promise.resolve(false),state:{id:'existing',revision:1,dirty:true},cached:{name:'Cambios nuestros'},request:async(path,method)=>{if(!method||method==='GET')return {id:'existing',revision:2,document:{name:'Cambios de otro usuario'}};writes++;throw Object.assign(Error('Otro usuario guardó'),{status:409});}});
 await b.store.read();b.connect();await until(()=>b.store.current.conflict);b.connect();await tick();await tick();assert.equal(writes,1);assert.equal(b.cached.name,'Cambios nuestros');assert.equal(b.store.current.dirty,true);assert.match(b.store.status,/Conflicto/);b.close();
});

test('Lost project creation response is reconciled by request identity before saving later edits',async()=>{
 let stored,posts=0,puts=0;const calls=[];
 const b=storeBrowser({cached:{name:'Base'},request:async(path,method,body)=>{
  calls.push([path,method]);
  if(path.startsWith('/project-requests/'))return stored;
  if(method==='POST'){posts++;stored={id:'created-once',revision:1,document:body.document};throw TypeError('Respuesta perdida');}
  if(method==='PUT'){puts++;stored={id:'created-once',revision:2,document:body.document};return stored;}
  return {items:[]};
 }});
 await b.store.read();await b.store.save({name:'Primero'});assert.equal(posts,1);assert.ok(b.store.current.requestId);
 await b.store.save({name:'Después'});assert.equal(posts,1);assert.equal(puts,1);assert.equal(b.store.current.id,'created-once');assert.equal(b.cached.name,'Después');assert.equal(b.store.current.dirty,false);assert.ok(calls.some(([path])=>path.startsWith('/project-requests/')));b.close();
});

test('Local IndexedDB queue coalesces bursts, read and flush observe the newest durable snapshot',async()=>{
 const dom=browser(),w=dom.window;w.indexedDB=new IDBFactory();w.eval(code('storage.js'));const store=w.UnesStore,pending=[];
 for(let i=0;i<180;i++)pending.push(store.save({name:'Proyecto '+i,layers:[{src:'x'.repeat(3000)}]}));
 assert.equal(store.stats().queuedSnapshots,2);await store.flush();await Promise.all(pending);assert.equal((await store.read()).name,'Proyecto 179');assert.equal(store.stats().writes,2);assert.equal(store.stats().coalesced,178);assert.equal(store.stats().retainedSnapshotBytes,0);await store.close();w.close();
});

test('History shares a conservative byte budget across undo and redo, never mutating the current document',()=>{
 const history=History.create({maxEntries:35,maxBytes:1600}),current={name:'Current',photo:'a'.repeat(180)};
 for(let i=0;i<100;i++)history.capture({...current,name:'Paso '+i});
 assert.ok(history.stats().retainedBytes<=1600);assert.ok(history.stats().evicted>90);assert.equal(current.name,'Current');
 let value=history.undo(current);assert.equal(value.name,'Paso 99');assert.equal(history.redo(value).name,'Current');
 history.capture({name:'Nuevo'});assert.equal(history.canRedo,false);assert.equal(history.undo({name:'Ahora'}).name,'Nuevo');history.clear();assert.equal(history.stats().retainedBytes,0);
});

test('An oversized history state keeps one usable undo target and count limits still apply',()=>{
 const history=History.create({maxEntries:2,maxBytes:60});history.capture({title:'a'.repeat(100)});assert.equal(history.stats().past,1);assert.equal(history.stats().oversized,true);
 const current={title:'Actual'},previous=history.undo(current);assert.equal(previous.title.length,100);assert.equal(current.title,'Actual');assert.equal(history.redo(previous).title,'Actual');
 history.capture({title:'Uno'});history.capture({title:'Dos'});history.capture({title:'Tres'});assert.ok(history.stats().past<=2);assert.ok(history.stats().retainedBytes<=60);
});

test('Reconnected workspace mounts controls once, refreshes Home and preserves editable file handlers',async()=>{
 const dom=new JSDOM(code('index.html'),{url:'http://127.0.0.1:8765',runScripts:'outside-only'}),w=dom.window;
 const doc={version:1,name:'Actual',width:1080,height:1080,background:'#fff',layers:[],flow:[]};let available=false,providerRefreshes=0,canvasRefreshes=0;
 w.UnesBackend={ready:Promise.resolve(false),get available(){return available;},providers:[],request:async(path)=>{
  if(path==='/projects')return {items:[{id:'stored',name:'Guardado',width:1080,height:1080,background:'#fff',updated:new Date().toISOString(),revision:1,status:'draft'}]};
  if(path==='/brand')return {name:'UNES',colors:['#2563eb'],logo:'/assets/unes-desing-logo.png'};
  return {items:[]};
 }};
 w.UnesEditor={ready:Promise.resolve(),running:false,document:()=>doc,save:async()=>({}),toast(){},refresh(){canvasRefreshes++;},refreshProviders(){providerRefreshes++;},replace(){},addAsset(){},applyColor(){}};
 w.UnesStore={current:{id:null,dirty:false},flush:async()=>true,preservePending:async()=>null};w.UnesProjectFiles={saveFile(){},open(){}};
 w.fetch=async()=>({ok:true,json:async()=>[]});const save=w.document.querySelector('#saveJsonBtn'),input=w.document.querySelector('#projectInput');
 const saveHandler=()=>{},importHandler=()=>{};save.onclick=saveHandler;input.onchange=importHandler;
 w.eval(code('workspace-ui.js'));w.eval(code('home.js'));await tick();assert.match(w.document.querySelector('#apiStatus').textContent,/Reconectando/);
 // Open Home before the service recovers, then recover it without replacing the canvas.
 w.document.querySelector('#homeButton').click();await tick();available=true;w.dispatchEvent(new w.CustomEvent('unes:connection',{detail:{available:true,state:'connected'}}));
 await until(()=>w.document.querySelector('#serverProjects .server-row')&&w.document.querySelector('#homeCards .home-card'));
 const count=()=>[...w.document.querySelectorAll('button')].filter(b=>b.textContent==='Guardar una copia').length;
 assert.equal(count(),1);assert.equal(save.onclick,saveHandler);assert.equal(input.onchange,importHandler);
 await tick();w.dispatchEvent(new w.CustomEvent('unes:connection',{detail:{available:true,state:'connected'}}));await tick();await tick();
 assert.equal(count(),1);assert.equal(providerRefreshes,2);assert.equal(canvasRefreshes,0);assert.equal(w.document.querySelector('#homeView').hidden,false);
 w.document.querySelector('#resumeEditor').click();assert.equal(canvasRefreshes,1);await tick();w.dispatchEvent(new w.CustomEvent('unes:connection',{detail:{available:true,state:'connected'}}));await tick();assert.equal(w.document.querySelector('#homeView').hidden,true);assert.equal(save.onclick,saveHandler);assert.equal(input.onchange,importHandler);w.close();
});

test('A temporary real SQLite server restart reconnects and persists offline changes without duplicate projects',async t=>{
 const {createApp}=require('../server/index.cjs'),{mkdtemp,rm}=require('node:fs/promises'),{tmpdir}=require('node:os'),{dirname,resolve}=require('node:path');
 const folder=await mkdtemp(join(tmpdir(),'unes-reconnect-')),filename=join(folder,'test.sqlite');let server;
 const start=async port=>{server=createApp({filename,provider:{catalog:()=>[]}});await new Promise(resolve=>server.server.listen(port,'127.0.0.1',resolve));};
 await start(0);const port=server.server.address().port,origin='http://127.0.0.1:'+port;
 const dom=new JSDOM('',{url:origin,runScripts:'outside-only'}),w=dom.window;
 t.after(async()=>{w.UnesBackend?.dispose();w.UnesStore?.dispose();w.close();await server.close();assert.equal(dirname(folder),resolve(tmpdir()));await rm(folder,{recursive:true,force:true});});
 w.indexedDB=new IDBFactory();w.AbortSignal=AbortSignal;w.AbortController=AbortController;
 w.fetch=(url,options)=>fetch(new URL(url,origin),{...options,headers:{...options?.headers,Connection:'close'}});
 for(const module of ['backend.js','storage.js','editor/persistence-core.js','workspace-store.js'])w.eval(code(module));
 await w.UnesStore.read();const first={version:1,name:'Antes de reiniciar',width:100,height:100,background:'#ffffff',layers:[],flow:[]};await w.UnesStore.save(first);
 const id=w.UnesStore.current.id;assert.ok(id);assert.equal(server.store.listProjects().length,1);
 await server.close();await w.UnesStore.save({...first,name:'Edición conservada sin red'});assert.equal(w.UnesStore.current.dirty,true);await w.UnesStore.flushLocal();
 await start(port);assert.equal(await w.UnesBackend.reconnect(),true);
 for(let i=0;i<150&&w.UnesStore.current.dirty;i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(w.UnesStore.current.dirty,false);assert.equal(w.UnesStore.current.id,id);assert.equal(server.store.listProjects().length,1);assert.equal(server.store.getProject(id).document.name,'Edición conservada sin red');
});
