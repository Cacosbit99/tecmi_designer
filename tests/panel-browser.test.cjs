'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const Core=require('../dist/core.js'),Pro=require('../dist/pro-core.js'),Studio=require('../dist/studio-core.js'),Flyers=require('../dist/flyers.js');
const tick=()=>new Promise(r=>setImmediate(r)),read=n=>fs.readFileSync('dist/'+n,'utf8');
async function fixture(t){
 const dom=new JSDOM(read('index.html'),{url:'http://localhost',runScripts:'outside-only'}),w=dom.window,$=s=>w.document.querySelector(s);t.after(()=>w.close());w.structuredClone=structuredClone;w.HTMLElement.prototype.scrollIntoView=()=>{};
 let writes=0,inserted=[],calls=[],toolCalls=0;const document={version:1,name:'Proyecto conservado',width:1080,height:1080,background:'#ffffff',layers:[{id:'text',name:'Título',type:'text',text:'Editable',x:20,y:20,w:400,h:100,fontSize:50,weight:800,color:'#2563eb',visible:true,locked:false,opacity:1}],flow:[]};
 const sourceFiles=[{id:'img',type:'image',name:'Logo escolar',url:'/api/assets/img/content'},{id:'vid',type:'video',name:'Video educativo',url:'/api/assets/vid/content'}];
 w.UnesCore=Core;w.UnesPro=Pro;w.UnesFlyers={presets:[],compile:Flyers.compile};w.UnesStudio=Studio;w.UnesStore={current:{id:'p'},flush:async()=>true,preservePending:async()=>null};
 w.UnesEditor={ready:Promise.resolve(),document:()=>structuredClone(document),selection:()=>structuredClone(document.layers.slice(0,1)),selected:()=>document.layers[0],bindDrag(){},template:()=>null,toast(){},previewEffects(){},save:async()=>{},addAsset:a=>inserted.push(a),addLayer:l=>{writes++;document.layers.push(l);},updateLayers:changes=>{writes++;for(const c of changes){const l=document.layers.find(l=>l.id===c.id);for(const [k,v]of Object.entries(c.patch)){if(v===undefined)delete l[k];else l[k]=structuredClone(v);}}w.dispatchEvent(new w.Event('unes:selection'));}};
 w.UnesBackend={ready:Promise.resolve(true),available:true,providers:[],request:async path=>path==='/templates'?{items:[]}:path==='/assets'?{items:structuredClone(sourceFiles)}:path==='/folders'?{items:[]}:Promise.reject(Error(path))};
 const items=[...Array.from({length:6},(_,i)=>({id:'food'+i,name:'Restaurante '+i,category:'Publicidad de comida',preview:'/example.png'})),{id:'career',name:'Carrera de Sistemas',category:'Publicidad de carreras',preview:'/example.png'},{id:'edu',name:'Becas',category:'Educación',preview:'/example.png'}];
 w.UnesGallery={ready:Promise.resolve(),items:()=>items,use:async id=>calls.push(id),open(){}};
 const add=w.document.createElement('button');add.id='addQr';add.onclick=()=>toolCalls++;$('#toolsQr').append(add);
 const background=w.document.createElement('details');background.id='backgroundTools';background.className='toolbar-menu';background.innerHTML='<summary>Quitar fondo</summary><button>Procesar</button>';$('#toolsPhoto').append(background);
 const brand=w.document.createElement('div');brand.id='serverBrand';brand.innerHTML='<input aria-label="Nombre de marca" value="UNES"><button>Guardar marca</button>';$('#panel-brand').append(brand);let brandSaved=0;brand.querySelector('button').onclick=()=>brandSaved++;
 for(const id of ['serverProjects','serverVersions']){const root=w.document.createElement('div');root.id=id;root.className='server-list';for(let i=0;i<8;i++){const r=w.document.createElement('div');r.className='server-row';r.innerHTML='<span>'+((id==='serverProjects'?'Diseño ':'Versión ')+i)+'</span><button>Abrir</button>';root.append(r);}$('#panel-projects').append(root);}
 for(const file of ['studio-panels.js','tool-browser.js','effects.js','text-studio.js','ai-cards.js'])w.eval(read(file));await w.UnesPanelsReady;await tick();w.eval(read('panel-browser.js'));for(let i=0;i<8;i++)await tick();assert.equal(w.UnesPanelBrowser?.ready,true);w.eval(read('panel-polish.js'));for(let i=0;i<6;i++)await tick();assert.equal(w.UnesPanelPolish?.ready,true);
 return{w,$,document:()=>structuredClone(document),writes:()=>writes,calls,inserted,toolCalls:()=>toolCalls,brandSaved:()=>brandSaved,input:(selector,value)=>{const n=$(selector);n.value=value;n.dispatchEvent(new w.Event('input',{bubbles:true}));},click:s=>$(s).click()};
}
test('Every sidebar has one search at the top; browsing and filters preserve the canvas and original brand handler',async t=>{
 const f=await fixture(t),before=JSON.stringify(f.document());
 for(const key of ['tools','templates','effects','brand','assets','projects','ai']){const panel=f.$('#panel-'+key);assert.equal(panel.querySelectorAll('.panel-navigation').length,1,key);assert.ok(panel.querySelector('.panel-search input[type=search]'),key);assert.ok(panel.querySelector('.panel-type-tabs button'),key);}
 f.input('#panelSearch-brand','tipografía');assert.equal(f.w.document.querySelectorAll('#panel-brand .panel-resource-group:not([hidden])').length,1);assert.match(f.$('#panel-brand .panel-resource-group:not([hidden])').textContent,/Tipografía/);
 f.input('#panelSearch-brand','');f.click('#serverBrand button');assert.equal(f.brandSaved(),1);
 f.input('#panelSearch-projects','Diseño 7');assert.equal(f.w.document.querySelectorAll('#serverProjects .server-row:not([hidden])').length,1);f.input('#panelSearch-projects','');assert.equal(f.w.document.querySelectorAll('#serverProjects .server-row:not([hidden])').length,6);f.click('#panel-projects [data-category="Proyectos"]');assert.equal(f.w.document.querySelectorAll('#serverProjects .server-row:not([hidden])').length,8);
 assert.equal(f.writes(),0);assert.equal(JSON.stringify(f.document()),before);
});
test('Template shelves, category tabs and shared search keep safe original insertion actions',async t=>{
 const f=await fixture(t);assert.equal(f.w.document.querySelectorAll('#inlineTemplateGrid .panel-shelf').length,3);assert.equal(f.w.document.querySelectorAll('#inlineTemplateGrid .panel-shelf:not([hidden]) .studio-tile').length,6);
 f.click('#panel-templates [data-category="Publicidad de comida"]');await tick();assert.equal(f.w.document.querySelectorAll('#inlineTemplateGrid .panel-shelf:not([hidden]) .studio-tile').length,6);
 f.input('#panel-templates .panel-search input','Restaurante 5');await tick();assert.equal(f.w.document.querySelectorAll('#inlineTemplateGrid .studio-tile').length,1);f.click('#inlineTemplateGrid .studio-thumb');await tick();assert.deepEqual(f.calls,['food5']);assert.equal(f.writes(),0);
});
test('Tool gallery search and category filtering preserve QR and selection-aware original controls',async t=>{
 const f=await fixture(t);f.input('#toolSearch','codigo qr');await tick();assert.equal(f.w.document.querySelectorAll('#toolGallery .tool-tile:not([hidden])').length,1);f.click('#toolGallery [data-tool="addQr"]');assert.equal(f.toolCalls(),1);
 f.input('#toolSearch','');f.click('#panel-tools [data-category="Foto"]');await tick();assert.equal(f.w.document.querySelectorAll('#toolGallery .tool-tile:not([hidden])').length,1);assert.equal(f.writes(),0);
});
test('Effects open one original editor; sliders still apply and undo-compatible layer patches remain valid',async t=>{
 const f=await fixture(t);f.input('#panelSearch-effects','contorno');assert.equal(f.w.document.querySelectorAll('.panel-effect-tile:not([hidden])').length,1);f.click('[aria-label="Abrir efecto Contorno"]');assert.equal(f.$('#outlineFields').hidden,false);assert.equal(f.$('#effectShadowFields').hidden,true);
 f.$('#effectOutlineEnabled').checked=true;f.$('#effectOutlineWidth').value=7;f.click('#effectApplyOutline');assert.equal(f.document().layers[0].outline.width,7);assert.equal(f.writes(),1);assert.ok(Core.validProject(f.document()));
 f.w.UnesPanelBrowser.openEffect('Texto creativo y 3D');assert.equal(f.$('#textStudio').hidden,false);assert.equal(f.$('#outlineFields').hidden,true);assert.equal(f.document().layers[0].text,'Editable');
});
test('AI search survives late jobs controls, filters local blocks and does not start or cancel a generation',async t=>{
 const f=await fixture(t);assert.equal(f.w.document.querySelectorAll('#aiCards .ai-card').length,3);f.input('#aiCards [data-name]','Pato amarillo');f.input('#panelSearch-ai','pato');assert.equal(f.w.document.querySelectorAll('#aiCards .ai-card:not([hidden])').length,1);
 f.input('#panelSearch-ai','');f.click('#panel-ai [data-category="layers"]');assert.equal(f.w.document.querySelectorAll('#aiCards .ai-card:not([hidden])').length,0);f.click('#panel-ai [data-category=""]');assert.equal(f.w.document.querySelectorAll('#aiCards .ai-card:not([hidden])').length,3);
 const control=f.w.document.createElement('button');control.textContent='Actualizar trabajos';f.$('#panel-ai').append(control);await tick();assert.equal(f.$('#panel-ai').querySelector('.panel-navigation').parentNode.id,'panel-ai');assert.equal(f.$('#panel-ai').querySelector('.panel-result-bar').parentNode.id,'panel-ai');assert.ok(f.$('#panel-ai .ai-advanced').contains(control));assert.equal(f.writes(),0);
});

test('Library keeps upload visible, type tabs and the original resource insertion while folder filters stay available',async t=>{
 const f=await fixture(t);assert.ok(f.$('#libraryBrowser .panel-library-actions'));assert.equal(f.$('#libraryBrowser .panel-library-actions').closest('[hidden]'),null);assert.ok(f.$('#panelFilters-assets [aria-label="Carpeta de Biblioteca"]'));
 f.click('#panel-assets [data-category="video"]');await tick();assert.equal(f.w.document.querySelectorAll('#libraryGrid .studio-tile').length,1);f.click('#libraryGrid .studio-thumb');await tick();assert.equal(f.inserted[0].name,'Video educativo');
 f.click('#panel-assets [data-category=""]');f.input('#panel-assets .panel-search input','escolar');await tick();assert.equal(f.w.document.querySelectorAll('#libraryGrid .studio-tile').length,1);assert.match(f.$('#libraryGrid').textContent,/Logo escolar/);assert.equal(f.writes(),0);
});

test('Polished launchpad routes shortcuts to the original tool and shows the full chosen category',async t=>{
 const f=await fixture(t),before=JSON.stringify(f.document());assert.equal(f.$('#toolGallery').hidden,true);assert.ok(f.$('.tools-quick-grid [aria-label="Acceso rápido Crear código QR"]'));
 f.click('.tools-quick-grid [aria-label="Acceso rápido Crear código QR"]');assert.equal(f.toolCalls(),1);assert.equal(f.$('#toolGallery').hidden,false);assert.equal(f.$('.tools-launchpad').hidden,true);assert.equal(f.$('#panel-tools .panel-type-tabs [aria-pressed=true]').dataset.category,'QR');assert.equal(JSON.stringify(f.document()),before);f.click('#panel-tools .panel-result-bar button');assert.equal(f.$('.tools-launchpad').hidden,false);assert.equal(f.$('#toolGroups').hidden,true);
});

test('Compact media menus preserve insertion and folder controls, and view switching never changes the document',async t=>{
 const f=await fixture(t),before=JSON.stringify(f.document());assert.equal(f.$('#panel-assets').dataset.libraryView,'compact');assert.equal(f.w.document.querySelectorAll('.asset-gallery-card').length,2);assert.equal(f.$('#libraryGrid .asset-card-actions select').getAttribute('aria-label'),'Carpeta de Logo escolar');
 f.click('[aria-label="Ver miniaturas grandes"]');assert.equal(f.$('#panel-assets').dataset.libraryView,'comfortable');f.click('.library-folder-strip [data-folder="none"]');await tick();assert.equal(f.$('#panelFilters-assets [aria-label="Carpeta de Biblioteca"]').value,'none');assert.equal(f.w.document.querySelectorAll('#libraryGrid .asset-card-actions').length,2);f.click('#libraryGrid .studio-thumb');await tick();assert.equal(f.inserted.length,1);assert.equal(JSON.stringify(f.document()),before);
});

test('Brand identity keeps its approved logo and existing configuration after a palette refresh',async t=>{
 const f=await fixture(t),before=f.$('#approvedLogoBtn img').src;assert.equal(f.$('.brand-identity-heading b').textContent,'UNES');assert.equal(f.w.document.querySelectorAll('.brand-color-chip').length,5);assert.ok(f.$('.brand-color-chip code').textContent.startsWith('#'));assert.equal(f.$('.brand-settings-card').open,false);
 const swatches=f.$('.brand-swatches'),color=f.w.document.createElement('button');let clicks=0;color.title='#abcdef';color.onclick=()=>clicks++;swatches.replaceChildren(color);await tick();assert.equal(swatches.querySelectorAll('.brand-color-chip').length,1);color.click();assert.equal(clicks,1);assert.equal(f.$('#approvedLogoBtn img').src,before);f.input('#panelSearch-brand','configurar');assert.equal(f.$('.brand-settings-card').open,true);assert.equal(f.writes(),0);
});
