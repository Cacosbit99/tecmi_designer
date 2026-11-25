const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),{JSDOM}=require('jsdom');
const Core=require('../dist/core.js');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function setup(t,{flush=true,save}={}){
 const dom=new JSDOM('<button id="newBtn"><span>Nuevo</span></button><button id="newPresentation">Nueva presentación</button><main id="homeView"><section class="home-intro"><div><h1>¿Qué vas a crear?</h1></div><button id="homeCreate">Crear diseño</button></section></main><div class="app" hidden></div>',{runScripts:'outside-only'});
 const w=dom.window;t.after(()=>w.close());const calls=[],created=[];let documentValue={name:'Original'},presentation=0,native=0;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.UnesCore=Core;w.UnesEditor={ready:Promise.resolve(),running:false,save:async()=>{calls.push('save');await save?.()},replace:value=>{documentValue=value;calls.push('replace')},refresh(){},toast:message=>calls.push(message)};
 w.UnesStore={preservePending:async()=>{calls.push('preserve')},flush:async()=>{calls.push('flush');return flush},create:async value=>{calls.push('create');created.push(value);return value}};
 w.document.querySelector('#newPresentation').onclick=()=>presentation++;
 w.document.querySelector('#homeCreate').onclick=w.document.querySelector('#newBtn').onclick=()=>native++;
 w.eval(readFileSync(join(__dirname,'../dist/project-start.js'),'utf8'));await w.UnesProjectStartReady;
 return{w,calls,created,doc:()=>documentValue,presentations:()=>presentation,native:()=>native,$:s=>w.document.querySelector(s)};
}
test('New project chooser opens from Home and File without creating anything; presentation retains native setup',async t=>{
 const e=await setup(t);e.$('#homeCreate').click();assert.equal(e.$('#projectStartDialog').open,true);assert.equal(e.created.length,0);assert.equal(e.native(),0);
 e.$('#closeProjectStart').click();assert.equal(e.$('#projectStartDialog').open,false);assert.equal(e.doc().name,'Original');
 e.$('#newBtn').click();e.$('#startPresentationChoice').click();assert.equal(e.presentations(),1);assert.equal(e.$('#projectStartDialog').open,false);assert.equal(e.created.length,0);
});
test('Design choice saves the previous project and creates an independent design with the chosen name and size',async t=>{
 const e=await setup(t);e.$('#homeCreate').click();e.$('#startDesignChoice').click();assert.equal(e.$('#startDesignForm').hidden,false);
 e.$('#startProjectName').value='Cartel de prueba';e.$('#startDesignFormat').value='1080,1920';
 e.$('#startDesignForm').dispatchEvent(new e.w.Event('submit',{cancelable:true}));await tick();
 assert.deepEqual(e.calls.slice(0,5),['save','preserve','flush','create','replace']);assert.equal(e.doc().name,'Cartel de prueba');assert.equal(e.doc().width,1080);assert.equal(e.doc().height,1920);assert.ok(Core.validProject(e.doc()));assert.equal(e.$('#homeView').hidden,true);assert.equal(e.$('.app').hidden,false);assert.equal(e.$('#projectStartDialog').open,false);
});
test('Unsaved changes and invalid custom sizes keep the current project and the chooser available',async t=>{
 const e=await setup(t,{flush:false});e.$('#newBtn').click();e.$('#startDesignChoice').click();
 e.$('#startDesignFormat').value='custom';e.$('#startDesignFormat').dispatchEvent(new e.w.Event('change'));assert.equal(e.$('#startCustomSize').hidden,false);
 e.$('#startDesignWidth').value='8192';e.$('#startDesignHeight').value='8192';e.$('#startDesignForm').dispatchEvent(new e.w.Event('submit',{cancelable:true}));await tick();assert.equal(e.calls.length,0);assert.equal(e.created.length,0);
 e.$('#startDesignWidth').value='1200';e.$('#startDesignHeight').value='800';e.$('#startDesignForm').dispatchEvent(new e.w.Event('submit',{cancelable:true}));await tick();assert.equal(e.created.length,0);assert.equal(e.doc().name,'Original');assert.equal(e.$('#projectStartDialog').open,true);assert.match(e.$('#projectStartStatus').textContent,/conservar/);assert.equal(e.$('#confirmStartDesign').disabled,false);
});
test('Double submit and active generation cannot create duplicate projects or close a pending save',async t=>{
 let release;const saved=new Promise(resolve=>release=resolve);const e=await setup(t,{save:()=>saved});
 e.w.UnesEditor.running=true;e.$('#newBtn').click();assert.equal(e.$('#projectStartDialog').open,false);e.w.UnesEditor.running=false;
 e.$('#newBtn').click();e.$('#startDesignChoice').click();
 for(let n=0;n<2;n++)e.$('#startDesignForm').dispatchEvent(new e.w.Event('submit',{cancelable:true}));
 e.$('#projectStartDialog').dispatchEvent(new e.w.Event('cancel',{cancelable:true}));assert.equal(e.$('#projectStartDialog').open,true);release();await tick();assert.equal(e.created.length,1);
});

test('Home shortcuts choose publication or story without creating until confirmed, and reset generic creation',async t=>{
 const e=await setup(t);
 e.$('[data-create-kind="publication"]').click();assert.equal(e.$('#projectStartDialog').open,true);assert.equal(e.$('#startDesignForm').hidden,false);assert.equal(e.$('#startDesignFormat').value,'1080,1080');assert.equal(e.created.length,0);
 e.$('#closeProjectStart').click();e.$('[data-create-kind="story"]').click();assert.equal(e.$('#startDesignFormat').value,'1080,1920');assert.equal(e.$('#startProjectName').value,'Nueva historia');
 e.$('#startDesignForm').dispatchEvent(new e.w.Event('submit',{cancelable:true}));await tick();assert.equal(e.doc().width,1080);assert.equal(e.doc().height,1920);assert.equal(e.created.length,1);
 e.$('#homeCreate').click();assert.equal(e.$('#startDesignForm').hidden,true);assert.equal(e.$('#startDesignFormat').value,'1920,1080');assert.equal(e.$('#startCustomSize').hidden,true);
});

test('Presentation shortcut uses native setup, respects active generation and follows Home section visibility',async t=>{
 const e=await setup(t);e.$('[data-create-kind="presentation"]').click();assert.equal(e.presentations(),1);assert.equal(e.created.length,0);assert.equal(e.$('#projectStartDialog').open,false);
 e.w.UnesEditor.running=true;e.$('[data-create-kind="presentation"]').click();assert.equal(e.presentations(),1);e.$('[data-create-kind="story"]').click();assert.equal(e.$('#projectStartDialog').open,false);
 e.$('#homeCreate').hidden=true;await tick();assert.equal(e.$('.home-create-shortcuts').hidden,true);e.$('#homeCreate').hidden=false;await tick();assert.equal(e.$('.home-create-shortcuts').hidden,false);
});

test('Academic Home shortcuts create independent posters and infographics in their native formats',async t=>{
 const e=await setup(t);
 for(const [kind,name,width,height] of [['poster','Nuevo cartel',1400,2000],['infographic','Nueva infografía',800,2000]]){
   e.$(`[data-create-kind="${kind}"]`).click();
   assert.equal(e.$('#startProjectName').value,name);
   e.$('#startDesignForm').dispatchEvent(new e.w.Event('submit',{cancelable:true}));
   await tick();
   assert.equal(e.doc().width,width);
   assert.equal(e.doc().height,height);
   assert.ok(Core.validProject(e.doc()));
 }
 assert.equal(e.created.length,2);
});
