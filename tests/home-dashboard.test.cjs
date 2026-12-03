const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const wait=async f=>{for(let i=0;i<100;i++){if(f())return;await new Promise(r=>setTimeout(r,10))}throw Error('No llegó el estado esperado')};
test('Home dashboard filters pending projects, persists workflow state and imports a categorized editable template',async t=>{
 const dom=new JSDOM('<div class="app"><div class="top-actions"></div><div id="panel-templates"></div></div>',{url:'http://localhost',runScripts:'outside-only'}),w=dom.window; t.after(()=>dom.window.close());
 const items=[{id:'p1',name:'Beca pendiente',status:'draft'},{id:'p2',name:'Carrera en curso',status:'in_progress'},{id:'p3',name:'Diseño entregado',status:'completed'}].map(i=>({...i,width:1080,height:1350,background:'#ffffff',revision:1,updated:'2026-10-21T10:00:00Z'}));
 let imported,replaced;w.UnesCore=require('../dist/core.js');w.UnesEditor={ready:Promise.resolve(),running:false,save:async()=>({}),refresh(){},replace:d=>replaced=d,toast(){},document:()=>({})};w.UnesStore={current:{id:'p1'},flush:async()=>true,create:async d=>{imported=d;return d}};
 w.UnesBackend={ready:Promise.resolve(true),available:true,request:async(path,method,data)=>{if(path==='/projects')return{items:structuredClone(items)};if(method==='PATCH'){const i=items.find(i=>path==='/projects/'+i.id);i.status=data.status;return{id:i.id,status:i.status}};throw Error(path)}};
 w.fetch=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync('dist'+url)),blob:async()=>new w.Blob([fs.readFileSync('dist'+url)],{type:'image/png'})});w.URL.createObjectURL=()=> 'blob:preview';w.HTMLDialogElement.prototype.close=function(){this.open=false};w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.eval(fs.readFileSync('dist/home.js','utf8'));w.eval(fs.readFileSync('dist/template-gallery.js','utf8'));const $=s=>w.document.querySelector(s),click=s=>$(s).click();
 await wait(()=>$('#homeCards').children.length===3&&$('#templateCount').textContent===String(JSON.parse(fs.readFileSync('dist/template-gallery/catalog.json')).length));assert.equal($('#pendingCount').textContent,'2');assert.equal($('#completedCount').textContent,'1');assert.ok($('#homeCards [data-id="p3"]'));
 click('[data-overview="completed"]');await wait(()=>$('#homeCards [data-id="p3"]')&&$('#homeCards').children.length===1);assert.equal($('#homeCards').children.length,1);
 const status=$('#homeCards select');status.value='in_progress';status.dispatchEvent(new w.Event('change'));await wait(()=>items[2].status==='in_progress'&&$('#homeCards .home-empty'));assert.equal(items[2].status,'in_progress');
 click('[data-home="templates"]');await wait(()=>!$('#homeTemplateSection').hidden&&$('#homeProjectsSection').hidden&&!$('#homeView').hasAttribute('aria-busy'));
 const category=[...w.document.querySelectorAll('#homeCategories button')].find(b=>b.textContent==='Publicidad de comida');category.click();assert.equal(w.document.querySelectorAll('#homeTemplates article').length,5);
 $('#homeSearch').value='pizza';$('#homeSearch').dispatchEvent(new w.Event('input'));assert.equal(w.document.querySelectorAll('#homeTemplates article').length,1);
 click('#homeTemplates .home-template-use');await wait(()=>!!imported);assert.equal(imported,replaced);assert.ok(imported.layers.length>1);assert.ok(imported.layers.filter(l=>l.src).every(l=>l.src.startsWith('data:')));assert.equal($('#homeView').hidden,true);
 click('#homeButton');await wait(()=>!$('#homeView').hidden&&$('#homeTitle').textContent==='¿Qué vas a diseñar hoy?'&&$('#homeCards').children.length===3);
 assert.equal($('#homeSearch').value,'');assert.equal($('#homeProjectsSection').hidden,false);assert.equal($('#homeTemplateSection').hidden,false);assert.equal(replaced,imported);
});

test('Home opens even if saving and refreshing fail, and returning to the editor preserves the active design',async t=>{
 const dom=new JSDOM('<div class="app"><div class="top-actions"></div></div>',{url:'http://localhost',runScripts:'outside-only'}),w=dom.window;t.after(()=>w.close());let refreshes=0;
 const active={name:'Cambios pendientes',layers:[{text:'No perder'}]};w.UnesEditor={ready:Promise.resolve(),running:false,save:async()=>{throw Error('Guardado no disponible')},document:()=>active,refresh:()=>refreshes++,toast(){}};
 w.UnesStore={current:{dirty:true}};w.UnesBackend={ready:Promise.resolve(false),request:async()=>{throw Error('Servidor desconectado')}};w.fetch=async()=>({ok:true,json:async()=>[]});w.eval(fs.readFileSync('dist/home.js','utf8'));
 const $=s=>w.document.querySelector(s);$('#homeButton').click();await wait(()=>!$('#homeView').hidden&&$('#homeStatus').textContent.includes('No se pudo guardar'));
 assert.equal($('.app').hidden,true);assert.match($('#homeStatus').textContent,/Servidor desconectado/);assert.equal($('#homeProjectsSection').hidden,false);
 $('#resumeEditor').click();assert.equal($('#homeView').hidden,true);assert.equal($('.app').hidden,false);assert.equal(w.UnesEditor.document(),active);assert.equal(refreshes,1);
});

test('Changing home section during the initial load ignores a stale project response',async t=>{
 const dom=new JSDOM('<div class="app"><div class="top-actions"></div></div>',{url:'http://localhost',runScripts:'outside-only'}),w=dom.window;t.after(()=>dom.window.close());let resolve;
 w.UnesEditor={ready:Promise.resolve(),save:async()=>({}),refresh(){},toast(){}};w.UnesStore={current:{},flush:async()=>true};w.UnesBackend={ready:Promise.resolve(true),available:true,request:async()=>new Promise(r=>resolve=r)};w.fetch=async()=>({ok:true,json:async()=>[]});w.eval(fs.readFileSync('dist/home.js','utf8'));
 await wait(()=>!!resolve);w.document.querySelector('[data-home="templates"]').click();await wait(()=>w.document.querySelector('#homeTitle').textContent==='Plantillas para cada idea');resolve({items:[{id:'old',name:'Respuesta antigua'}]});await new Promise(r=>setTimeout(r,20));assert.equal(w.document.querySelector('#homeStatus').textContent,'');assert.equal(w.document.querySelectorAll('#homeCards article').length,0);assert.equal(w.document.querySelector('#homeProjectsSection').hidden,true);
});
