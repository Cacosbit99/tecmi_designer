const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const source=readFileSync(join(__dirname,'../dist/editor/persistence-core.js'),'utf8')+';'+readFileSync(join(__dirname,'../dist/workspace-store.js'),'utf8');
test('Unsynced local work survives reload and conflicts cannot silently replace another project',async()=>{
  const dom=new JSDOM('',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;
  let cached={name:'Trabajo sin sincronizar'};
  w.localStorage.setItem('unes_desing_server_state_v1',JSON.stringify({id:'first',revision:1,dirty:true}));
  w.UnesStore={read:async()=>cached,save:async value=>cached=value};
  w.UnesBackend={available:true,ready:Promise.resolve(true),request:async(path,method,body)=>{
    if(method==='PUT')throw Object.assign(new Error('Conflicto'),{status:409});
    if(method==='POST')return {id:'copy',revision:1,document:body.document};
    throw Error('No debería reemplazar el trabajo local.');
  }};
  w.eval(source);
  assert.equal((await w.UnesStore.read()).name,'Trabajo sin sincronizar');
  const result=await w.UnesStore.save({name:'Edición más reciente'});
  assert.match(result.message,/Conflicto/);assert.equal(await w.UnesStore.flush(),false);
  await assert.rejects(w.UnesStore.open('other'),/copia/);
  assert.equal(cached.name,'Edición más reciente');
  await w.UnesStore.create(cached);
  assert.equal(w.UnesStore.current.id,'copy');assert.equal(w.UnesStore.current.dirty,false);
  dom.window.close();
});
test('Serial saves keep the latest snapshot and report a local fallback on server failure',async()=>{
  const dom=new JSDOM('',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;
  let cached=null,revision=0;const received=[];
  w.UnesStore={read:async()=>null,save:async value=>{cached=value;}};
  w.UnesBackend={available:true,ready:Promise.resolve(true),request:async(path,method,body)=>{
    if(method==='GET')return {items:[]};
    received.push(body.document.name);
    if(body.document.name==='offline')throw Error('Offline');
    return {id:'first',revision:++revision,document:body.document};
  }};
  w.eval(source);await w.UnesStore.read();
  await Promise.all([w.UnesStore.save({name:'a'}),w.UnesStore.save({name:'b'})]);
  assert.deepEqual(received,['a','b']);assert.equal(cached.name,'b');
  const result=await w.UnesStore.save({name:'offline'});
  assert.match(result.message,/Solo en navegador/);assert.equal(cached.name,'offline');assert.equal(w.UnesStore.current.dirty,true);
  dom.window.close();
});

test('Opening after a conflict preserves the latest local snapshot in one recovery project',async()=>{
 const dom=new JSDOM('',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;let cached={name:'Diseño pendiente',layers:[{originalSrc:'original',src:'recorte'}]},copies=[];
 w.localStorage.setItem('unes_desing_server_state_v1',JSON.stringify({id:'first',revision:1,dirty:true}));w.UnesStore={read:async()=>cached,save:async d=>cached=d};
 w.UnesBackend={available:true,ready:Promise.resolve(true),request:async(path,method,body)=>{if(method==='PUT')throw Object.assign(Error('Conflicto'),{status:409});if(method==='POST'){copies.push(body.document);return{id:'recovery',revision:1,document:body.document}}return{id:'target',revision:3,document:{name:'Otro proyecto'}}}};
 w.eval(source);await w.UnesStore.read();await w.UnesStore.save({...cached,name:'Última edición'});const results=await Promise.all([w.UnesStore.preservePending(),w.UnesStore.preservePending()]);assert.equal(copies.length,1);assert.equal(results[1],null);assert.match(copies[0].name,/Última edición.*recuperación/);assert.equal(copies[0].layers[0].originalSrc,'original');assert.equal(w.UnesStore.current.dirty,false);assert.equal((await w.UnesStore.open('target')).name,'Otro proyecto');assert.equal(copies[0].layers[0].src,'recorte');dom.window.close();
});
test('A failed recovery never discards local edits or opens another project',async()=>{
 const dom=new JSDOM('',{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;let cached={name:'Trabajo que conservar'};
 w.localStorage.setItem('unes_desing_server_state_v1',JSON.stringify({id:'first',revision:1,dirty:true}));w.UnesStore={read:async()=>cached,save:async d=>cached=d};w.UnesBackend={available:true,ready:Promise.resolve(true),request:async()=>{throw Error('Servidor fuera de servicio')}};w.eval(source);await w.UnesStore.read();await assert.rejects(w.UnesStore.preservePending(),/fuera de servicio/);await assert.rejects(w.UnesStore.open('other'),/fuera de servicio|copia/);assert.equal(cached.name,'Trabajo que conservar');assert.equal(w.UnesStore.current.dirty,true);dom.window.close();
});
