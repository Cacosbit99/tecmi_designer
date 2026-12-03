const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const Core=require('../dist/core.js');
const base=join(__dirname,'../dist');
const asset='data:image/png;base64,aGVsbG8=';
const project=()=>({version:1,name:'Prueba',width:1920,height:1080,background:'#ffffff',layers:[
  {id:'text1',type:'text',name:'Título',x:100,y:100,w:800,h:300,text:'Texto inicial',fontSize:70,weight:800,color:'#172b4c',opacity:1,visible:true,locked:false},
  {id:'image1',type:'image',name:'Foto',x:900,y:100,w:300,h:300,src:asset,opacity:1,visible:true,locked:false},
  {id:'locked',type:'rect',name:'Bloqueado',x:0,y:0,w:100,h:100,color:'#2563eb',opacity:1,visible:true,locked:true}
],flow:[{id:'p',type:'prompt',prompt:'Una escena'},{id:'g',type:'image',prompt:'Generar escena'},{id:'c',type:'compose',prompt:'Componer'}]});
const settle=()=>new Promise(r=>setImmediate(r));

async function studioTouch(e) {
 const w=e.w;await projectCommands(e);await contextualToolbar(e);
 let change;const media={matches:true,addEventListener:(_name,fn)=>change=fn,removeEventListener(){}};
 w.matchMedia=()=>media;
 w.eval(readFileSync(join(base,'crystal-redesign.js'),'utf8'));await w.UnesCrystalReady;
 w.eval(readFileSync(join(base,'studio-touch.js'),'utf8'));await w.UnesStudioTouchReady;await settle();
 return{resize:async value=>{media.matches=value;change();await settle()}};
}

test('Studio Touch reuses native controls and restores desktop positions without changing design, history, logo or theme',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());
 const logo=d.querySelector('.tecmi-brand-lockup').innerHTML,theme=d.documentElement.dataset.theme;
 const before=JSON.stringify(w.UnesEditor.document()),history=JSON.stringify(w.UnesEditor.historyStats());
 const ui=await studioTouch(e),rail=d.querySelector('.rail'),quick=d.querySelector('#contextAddText');
 assert.equal(w.UnesStudioTouch.active,true);
 assert.deepEqual([...d.querySelectorAll('#touchNavigation button')].map(b=>b.textContent),['Añadir','Capas','Propiedades','Más']);
 assert.ok(d.querySelector('#touchAllResources .rail'));assert.ok(d.querySelector('#touchToolsSheet .touch-quickbar #contextAddText'));
 assert.ok(d.querySelector('.canvas-zoom-controls #zoomFit'));
 assert.ok(d.querySelector('#touchMoreSheet #projectFileMenu'));assert.ok(d.querySelector('#touchMoreSheet #projectSettingsMenu'));assert.ok(d.querySelector('.topbar>#homeButton'));
 assert.equal(d.querySelector('.tecmi-brand-lockup').innerHTML,logo);assert.equal(d.documentElement.dataset.theme,theme);
 await ui.resize(false);assert.equal(d.querySelector('.workspace>.rail'),rail);assert.equal(d.querySelector('.canvas-context-empty #contextAddText'),quick);assert.ok(d.querySelector('.topbar>.project-command-nav'));assert.ok(d.querySelector('.project-command-nav>#homeButton'));assert.ok(d.querySelector('.top-actions>#projectSettingsMenu'));assert.ok(d.querySelector('#canvasViewMenu #zoomFit'));
 await ui.resize(true);assert.equal(d.querySelector('.touch-quickbar #contextAddText'),quick);assert.equal(d.querySelectorAll('#quickOpacity').length,1);
 assert.equal(JSON.stringify(w.UnesEditor.document()),before);assert.equal(JSON.stringify(w.UnesEditor.historyStats()),history);
});

test('Studio Touch exposes all native resource panels, layers, properties, edit undo and locked controls',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());await studioTouch(e);
 for(const b of d.querySelectorAll('.rail-item[data-panel]')){e.click('[data-touch-panel="tools"]');b.click();await settle();assert.equal(w.UnesStudioTouch.panel,'resources');assert.ok(d.querySelector('#panel-'+b.dataset.panel).classList.contains('active'));assert.ok(d.body.classList.contains('library-open'));w.UnesStudioTouch.close();}
 e.click('[data-touch-panel="layers"]');assert.equal(d.querySelector('#layersPane').hidden,false);assert.ok(d.querySelector('.inspector').classList.contains('open'));
 e.click('[data-touch-panel="properties"]');w.UnesEditor.selectLayers(['text1']);await settle();const before=w.UnesEditor.document();
 const originalText=before.layers[0];
 assert.ok(d.querySelector('#touchTextSettings select[aria-label="Fuente"]'));
 assert.equal(d.querySelector('#touchTextSettings .touch-type-styles [aria-label="Negrita"]').getAttribute('aria-pressed'),'true');
 e.click('#touchTextSettings .touch-type-styles [aria-label="Cursiva"]');await settle();assert.equal(w.UnesEditor.document().layers[0].italic,true);
 e.click('#touchTextSettings .touch-alignment-buttons [aria-label="Centro"]');await settle();assert.equal(w.UnesEditor.document().layers[0].textAlign,'center');
 e.click('#undoBtn');await settle();e.click('#undoBtn');await settle();assert.deepEqual(w.UnesEditor.document().layers[0],originalText);
 w.UnesEditor.selectLayers(['text1']);await settle();
 e.change('#propertiesContent [aria-label="TAMAÑO DE FUENTE"]','88');await settle();assert.equal(w.UnesEditor.document().layers[0].fontSize,88);e.click('#undoBtn');await settle();assert.deepEqual(w.UnesEditor.document(),before);
 w.UnesEditor.selectLayers(['locked'],{includeLocked:true});await settle();assert.equal(d.querySelector('#propertiesContent [aria-label="ANCHO"]').disabled,true);
 w.UnesEditor.selectLayers([]);e.click('[data-touch-panel="tools"]');e.click('#contextAddText');await settle();assert.equal(w.UnesEditor.document().layers.length,before.layers.length+1);assert.equal(w.UnesStudioTouch.panel,null);
});

test('Studio Touch keeps dialogs above sheets, Escape/backdrop dismissal and non-destructive touch pan',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());await studioTouch(e);
 e.click('[data-touch-panel="more"]');d.querySelector('.touch-backdrop').click();assert.equal(w.UnesStudioTouch.panel,null);
 e.click('[data-touch-panel="more"]');d.querySelector('#projectFileMenu').open=true;d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(d.querySelector('#projectFileMenu').open,false);assert.equal(w.UnesStudioTouch.panel,'more');w.UnesStudioTouch.close();
 e.click('[data-touch-panel="tools"]');d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(w.UnesStudioTouch.panel,null);
 e.click('[data-touch-panel="more"]');d.querySelector('#canvasFormatDialog').showModal();await settle();assert.equal(w.UnesStudioTouch.panel,null);d.querySelector('#canvasFormatDialog').close();
 const before=JSON.stringify(w.UnesEditor.document()),stage=d.querySelector('#stageWrap');e.click('[data-touch-panel="more"]');e.click('#touchPan');stage.scrollLeft=100;stage.scrollTop=100;
 e.pointer(stage,'pointerdown',100,100);e.pointer(stage,'pointermove',80,70);e.pointer(stage,'pointerup',80,70);assert.equal(stage.scrollLeft,120);assert.equal(stage.scrollTop,130);assert.equal(JSON.stringify(w.UnesEditor.document()),before);
});

test('Crystal navigation preserves logo, every panel and contextual controls without editing the document',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());await contextualToolbar(e);
 const logo=d.querySelector('.tecmi-brand-lockup').innerHTML;
 const panels=[...d.querySelectorAll('.rail-item[data-panel]')].map(b=>b.dataset.panel);
 const controls=[...d.querySelectorAll('.context-floating-bar button,.context-floating-bar input,.context-floating-bar select')];
 const before=JSON.stringify(w.UnesEditor.document()),history=JSON.stringify(w.UnesEditor.historyStats());
 w.eval(readFileSync(join(base,'crystal-redesign.js'),'utf8'));await w.UnesCrystalReady;await settle();
 const toggle=d.querySelector('#railToggle');assert.equal(toggle.getAttribute('aria-expanded'),'false');
 toggle.click();await settle();assert.equal(toggle.getAttribute('aria-expanded'),'true');assert.equal(w.localStorage.getItem('unes-navigation-expanded'),'true');
 assert.equal(d.querySelector('.tecmi-brand-lockup').innerHTML,logo);
 for(const name of panels){const b=d.querySelector('[data-panel="'+name+'"]');assert.ok(b.querySelector('.rail-label').textContent);b.click();assert.equal(d.querySelector('#panel-'+name).classList.contains('active'),true);}
 for(const node of controls)assert.equal(node.isConnected,true,'Preserved original toolbar control '+node.id);
 assert.equal(JSON.stringify(w.UnesEditor.document()),before);assert.equal(JSON.stringify(w.UnesEditor.historyStats()),history);
 toggle.click();assert.equal(toggle.getAttribute('aria-expanded'),'false');
});

test('Crystal properties retain edits, validation, undo, section state and locked-layer protection',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());await contextualToolbar(e);
 w.eval(readFileSync(join(base,'crystal-redesign.js'),'utf8'));await w.UnesCrystalReady;
 w.UnesEditor.selectLayers(['text1']);await settle();
 assert.equal(d.querySelectorAll('.crystal-property-group').length,4);
 const original=w.UnesEditor.document();e.change('#propertiesContent [aria-label="CONTENIDO"]','Texto del nuevo inspector');await settle();
 assert.equal(w.UnesEditor.document().layers[0].text,'Texto del nuevo inspector');e.click('#undoBtn');await settle();assert.deepEqual(w.UnesEditor.document(),original);
 w.UnesEditor.selectLayers(['text1']);await settle();e.change('#propertiesContent [aria-label="Interlineado"]','1.6');await settle();assert.equal(w.UnesEditor.document().layers[0].lineHeight,1.6);
 e.click('#undoBtn');await settle();assert.deepEqual(w.UnesEditor.document(),original);
 w.UnesEditor.selectLayers(['text1']);await settle();e.change('#propertiesContent [aria-label="Interlineado"]','8');await settle();assert.deepEqual(w.UnesEditor.document(),original);
 const section=d.querySelector('[data-section="geometry"]');section.open=false;await new Promise(r=>w.setTimeout(r,10));
 w.UnesEditor.selectLayers(['image1']);await settle();assert.equal(d.querySelector('[data-section="geometry"]').open,false);
 assert.ok(d.querySelector('#propertiesContent [aria-label="ENCUADRE"]'));assert.ok(d.querySelector('#propertiesContent .align-grid'));
 w.UnesEditor.selectLayers(['locked'],{includeLocked:true});await settle();
 for(const input of d.querySelectorAll('#propertiesContent input,#propertiesContent select,#propertiesContent textarea'))assert.equal(input.disabled,true);
 assert.equal(d.querySelectorAll('#railToggle').length,1);
});

async function canvasWorkspace(e){
 const w=e.w;w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.HTMLElement.prototype.scrollIntoView=()=>{};w.UnesPanelsReady=Promise.resolve();w.UnesPlayback={open:()=>{}};
 w.UnesPreviews={document(root,page){root.textContent=page.name||''}};for(const name of ['project-core.js','selection-core.js'])w.eval(readFileSync(join(base,name),'utf8'));
 const focus=w.document.createElement('button');focus.id='flyerFocus';focus.onclick=()=>{w.document.querySelector('.app').classList.toggle('flyer-focus');};w.document.querySelector('.top-actions').prepend(focus);
 const footer=w.document.createElement('div');footer.className='studio-footer-actions';w.document.querySelector('.stage-footer').append(footer);const ai=w.document.createElement('button');ai.id='studioAiShortcut';ai.textContent='IA Studio';footer.append(ai);
 for(const name of ['project-pages.js','workspace-experience.js','motion-ui.js','design-tools.js','project-tools.js','design-aids.js'])w.eval(readFileSync(join(base,name),'utf8'));await settle();await w.UnesDesignAids.ready;
 const originalOpacity=w.document.querySelector('#quickOpacity'),originalScale=w.document.querySelector('#selectionScale');w.eval(readFileSync(join(base,'canvas-workspace.js'),'utf8'));await settle();assert.equal(w.UnesCanvasWorkspace?.ready,true);return{originalOpacity,originalScale};
}

test('Compact canvas modules preserve native controls, zoom, safe guides and the document while browsing',async t=>{
 const e=await editor(),w=e.w;t.after(()=>w.close());const original=await canvasWorkspace(e),before=JSON.stringify(w.UnesEditor.document()),saves=e.saved.length;
 assert.equal(w.document.querySelector('#canvasStyleMenu #quickOpacity'),original.originalOpacity);assert.equal(w.document.querySelector('#canvasPositionMenu #selectionScale'),original.originalScale);assert.ok(w.document.querySelector('.stage-footer #canvasZoom'));assert.ok(w.document.querySelector('#canvasViewMenu #safeAreaTool'));
 const zoom=w.document.querySelector('#canvasZoom');zoom.value=150;zoom.dispatchEvent(new w.Event('input'));assert.equal(w.UnesEditor.view().zoom,1.5);e.click('#zoomFit');assert.equal(w.UnesEditor.view().zoom,1);const safe=w.document.querySelector('#safeAreaEnabled');safe.checked=true;safe.dispatchEvent(new w.Event('change'));assert.equal(w.document.querySelector('#safeAreaOverlay').hidden,false);
 const menu=w.document.querySelector('#canvasViewMenu');menu.open=true;menu.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(menu.open,false);assert.equal(JSON.stringify(w.UnesEditor.document()),before);assert.equal(e.saved.length,saves);
});

test('Context modules follow text, photo and group selections and native opacity/scale retain undo',async t=>{
 const e=await editor(),w=e.w;t.after(()=>w.close());await canvasWorkspace(e);e.click('[data-id="text1"].layer-row');assert.equal(w.document.querySelector('.canvas-context-kind').textContent,'Texto');assert.equal(w.document.querySelector('#canvasPhotoMenu').hidden,true);
 e.change('#quickOpacity','65');await settle();assert.equal(e.latest().layers[0].opacity,.65);e.click('#undoBtn');await settle();assert.equal(e.latest().layers[0].opacity,1);
 e.click('[data-id="text1"].layer-row');e.change('#selectionScale','120');e.click('#applyScale');await settle();assert.equal(e.latest().layers[0].fontSize,84);e.click('#undoBtn');await settle();assert.equal(e.latest().layers[0].fontSize,70);
 e.click('[data-id="image1"].layer-row');assert.equal(w.document.querySelector('#canvasPhotoMenu').hidden,false);assert.equal(w.document.querySelector('#canvasPhotoMenu #frameTool').id,'frameTool');w.document.querySelector('[data-id="text1"].layer-row').dispatchEvent(new w.MouseEvent('click',{bubbles:true,shiftKey:true}));assert.equal(w.document.querySelector('.canvas-context-kind').textContent,'2 capas');assert.equal(w.document.querySelector('#canvasPhotoMenu').hidden,true);assert.equal(w.document.querySelector('#groupBtn').hidden,false);e.click('#groupBtn');await settle();assert.equal(e.latest().layers[0].groupId,e.latest().layers[1].groupId);assert.equal(w.document.querySelector('#ungroupBtn').hidden,false);
});

test('Page dock folds without saving view state and its add-page button keeps editable pages and undo',async t=>{
 const e=await editor(),w=e.w;t.after(()=>w.close());await canvasWorkspace(e);const before=JSON.stringify(w.UnesEditor.document()),saves=e.saved.length,bar=w.document.querySelector('#projectPages');assert.equal(bar.classList.contains('canvas-pages-expanded'),false);
 e.click('#canvasTogglePages');assert.equal(bar.classList.contains('canvas-pages-expanded'),true);e.click('#canvasTogglePages');assert.equal(bar.classList.contains('canvas-pages-expanded'),false);assert.equal(JSON.stringify(w.UnesEditor.document()),before);assert.equal(e.saved.length,saves);
 e.click('#canvasAddPage');await settle();assert.equal(Core.projectPages(w.UnesEditor.document()).length,2);assert.match(w.document.querySelector('#canvasTogglePages').textContent,/2 \/ 2/);e.click('#undoBtn');await settle();assert.equal(Core.projectPages(w.UnesEditor.document()).length,1);assert.ok(w.document.querySelector('#canvasSelectionMenu #openElementPicker'));assert.ok(w.document.querySelector('#canvasSelectionMenu .canvas-selection-tools'));
});
test('Workspace previews, page overview, zoom and element picker preserve document and undo history',async t=>{
 const e=await editor(),w=e.w;t.after(async()=>{await settle();w.close()});
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.eval(readFileSync(join(base,'project-core.js'),'utf8'));w.UnesEditor.applyDocument(w.UnesProject.addPage(w.UnesEditor.document(),true));await settle();
 const pages=w.document.createElement('section');pages.id='projectPages';w.document.body.append(pages);const actions=w.document.createElement('div');actions.className='studio-footer-actions';w.document.querySelector('.stage-footer').append(actions);
 const previews=[];w.UnesPlayback={open:id=>previews.push(id)};w.eval(readFileSync(join(base,'workspace-experience.js'),'utf8'));await settle();
 const before=JSON.stringify(w.UnesEditor.document()),saves=e.saved.length;
 e.click('#previewCurrent');assert.equal(previews[0],w.UnesEditor.document().pageId);e.click('#openPageOverview');assert.equal(w.document.querySelectorAll('#pageOverviewGrid article').length,2);e.click('#preview-page-0');assert.equal(previews[1],'page-1');assert.equal(JSON.stringify(w.UnesEditor.document()),before);
 const range=w.document.querySelector('#canvasZoom');range.value=175;range.dispatchEvent(new w.Event('input'));assert.equal(w.UnesEditor.view().zoom,1.75);e.click('#zoomFit');assert.equal(w.UnesEditor.view().zoom,1);
 e.click('#openElementPicker');const list=w.document.querySelector('#elementPickerList');assert.equal(list.querySelectorAll('button:disabled').length,1);const search=w.document.querySelector('#elementPickerSearch');search.value='IMAGEN';search.dispatchEvent(new w.Event('input'));assert.equal(list.querySelectorAll('button').length,1);search.value='';search.dispatchEvent(new w.Event('input'));const target=list.querySelector('button:not(:disabled)');target.click();assert.equal(w.UnesEditor.selection().length,1);assert.equal(JSON.stringify(w.UnesEditor.document()),before);assert.equal(e.saved.length,saves);
 e.click('#undoBtn');assert.equal(Core.projectPages(w.UnesEditor.document()).length,1);
});
test('Space pan and Alt-click choose overlapping elements without changing positions',async t=>{
 const e=await editor(),w=e.w;t.after(async()=>{await settle();w.close()});w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 const actions=w.document.createElement('div');actions.className='studio-footer-actions';w.document.querySelector('.stage-footer').append(actions);w.eval(readFileSync(join(base,'workspace-experience.js'),'utf8'));await settle();
 const stage=w.document.querySelector('#stageWrap'),before=JSON.stringify(w.UnesEditor.document());stage.focus();stage.scrollLeft=100;stage.scrollTop=100;
 stage.dispatchEvent(new w.KeyboardEvent('keydown',{key:' ',code:'Space',bubbles:true,cancelable:true}));e.pointer(stage,'pointerdown',100,100);e.pointer(stage,'pointermove',80,70);e.pointer(stage,'pointerup',80,70);assert.equal(stage.scrollLeft,120);assert.equal(stage.scrollTop,130);stage.dispatchEvent(new w.KeyboardEvent('keyup',{code:'Space',bubbles:true}));
 const nodes=[...stage.querySelectorAll('.design-layer')];nodes.forEach(n=>n.getBoundingClientRect=()=>({left:0,top:0,right:500,bottom:500}));const event=new w.Event('pointerdown',{bubbles:true,cancelable:true});Object.assign(event,{button:0,pointerId:3,clientX:100,clientY:100,altKey:true});nodes[0].dispatchEvent(event);e.pointer(stage,'pointerup',100,100);const click=new w.MouseEvent('click',{bubbles:true,cancelable:true,altKey:true,clientX:100,clientY:100});stage.dispatchEvent(click);assert.equal(w.document.querySelector('#elementPicker').open,true);assert.equal(w.document.querySelectorAll('#elementPickerList button').length,3);assert.equal(JSON.stringify(w.UnesEditor.document()),before);
});
test('Presentation presets have independent editable slides in both aspect ratios',()=>{
 const P=require('../dist/presentation-core.js');
 for(const format of ['wide','standard'])for(const style of ['crystal','light','blank']){
  const d=P.deck(format,style,'Presentación UNES'),pages=Core.projectPages(d);
  assert.ok(Core.validProject(d));assert.equal(pages.length,3);assert.equal(d.width,format==='wide'?1920:1440);
  const ids=pages.flatMap(p=>p.layers.map(l=>l.id));assert.equal(new Set(ids).size,ids.length);
  assert.equal(d.layers.length,style==='blank'?0:5);
 }
 assert.throws(()=>P.deck('invalid'));
});
test('Motion controls save native settings, preserve geometry and support undo',async t=>{
 const e=await editor(),w=e.w;t.after(async()=>{await settle();await settle();w.close()});
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 const pages=w.document.createElement('section');pages.id='projectPages';w.document.body.append(pages);
 w.eval(readFileSync(join(base,'motion-ui.js'),'utf8'));await settle();
 w.UnesEditor.selectLayers(['text1']);e.click('#openMotionStudio');
 const before=w.UnesEditor.document().layers[0];e.change('#motionPreset','rise');e.change('#motionDuration','1.4');e.change('#motionDelay','.3');e.click('#applyLayerMotion');await settle();
 const after=w.UnesEditor.document().layers[0];assert.deepEqual(JSON.parse(JSON.stringify(after.animation)),{preset:'rise',duration:1.4,delay:.3});const {animation,...native}=after;assert.deepEqual(native,JSON.parse(JSON.stringify(before)));
 e.change('#slideTransition','fade');e.change('#transitionDuration','.9');e.change('#slideHold','7');e.click('#applySlideMotion');await settle();assert.deepEqual(JSON.parse(JSON.stringify(w.UnesEditor.document().pageMotion)),{transition:'fade',duration:.9,hold:7});
 e.click('#closeMotion');e.click('#undoBtn');assert.equal(w.UnesEditor.document().pageMotion,undefined);assert.ok(w.UnesEditor.document().layers[0].animation);e.click('#undoBtn');assert.deepEqual(w.UnesEditor.document().layers[0],before);
});
test('Parallax depth controls preserve editable geometry and undo as one layer update',async t=>{
 const e=await editor(),w=e.w;t.after(()=>w.close());w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 const pages=w.document.createElement('section');pages.id='projectPages';w.document.body.append(pages);w.eval(readFileSync(join(base,'motion-ui.js'),'utf8'));await settle();w.UnesEditor.selectLayers(['text1']);e.click('#openMotionStudio');const before=JSON.stringify(w.UnesEditor.document());e.change('#motionPreset','parallax');e.change('#motionDepth','.85');e.click('#applyLayerMotion');assert.equal(w.UnesEditor.document().layers[0].animation.depth,.85);assert.equal(w.UnesEditor.document().layers[0].animation.preset,'parallax');e.click('#closeMotion');e.click('#undoBtn');assert.equal(JSON.stringify(w.UnesEditor.document()),before);
});
test('Animated playback renders separate ordered layers, respects reduced motion and cancels pending frames on exit',async()=>{
 const seed=project();seed.layers[0].animation={preset:'zoom',duration:1,delay:.2};seed.pageMotion={transition:'fade',duration:.8,hold:5};const e=await editor(seed),w=e.w,calls=[];
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.Element.prototype.animate=function(frames,options){calls.push({frames,options});return{cancel(){},finished:Promise.resolve()}};
 w.eval(readFileSync(join(base,'motion-core.js'),'utf8'));w.eval(readFileSync(join(base,'presentation.js'),'utf8'));await settle();
 const before=JSON.stringify(w.UnesEditor.document()),saved=e.saved.length;e.click('#presentDesign');for(let i=0;i<8;i++)await settle();assert.equal(w.document.querySelectorAll('.presentation-frame img').length,2);assert.equal(calls.length,2);assert.equal(calls[1].options.delay,200);e.click('#closePresentation');assert.equal(w.document.querySelectorAll('.presentation-frame').length,0);
 calls.length=0;w.matchMedia=()=>({matches:true});e.click('#presentDesign');for(let i=0;i<8;i++)await settle();assert.equal(calls.length,0);e.click('#closePresentation');
 let resolve;w.UnesEditor.renderPage=()=>new Promise(r=>resolve=r);e.click('#presentDesign');e.click('#closePresentation');resolve(new Blob(['png']));await settle();assert.equal(w.document.querySelectorAll('.presentation-frame').length,0);assert.equal(JSON.stringify(w.UnesEditor.document()),before);assert.equal(e.saved.length,saved);w.close();
});
test('Presentation navigation and keyboard shortcuts preserve document, history and saved project',async()=>{
 const e=await editor(),w=e.w;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.eval(readFileSync(join(base,'project-core.js'),'utf8'));
 w.UnesEditor.applyDocument(w.UnesProject.addPage(w.UnesEditor.document(),true));await settle();
 const before=JSON.stringify(w.UnesEditor.document()),count=e.saved.length;
 w.eval(readFileSync(join(base,'presentation.js'),'utf8'));await settle();
 e.click('#presentDesign');await settle();assert.equal(w.document.querySelector('#presentationPlayer').open,true);
 assert.match(w.document.querySelector('#slideCounter').textContent,/1 \/ 2/);
 e.click('#nextSlide');await settle();assert.match(w.document.querySelector('#slideCounter').textContent,/2 \/ 2/);
 w.document.querySelector('#presentationPlayer').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Delete',bubbles:true}));
 assert.equal(JSON.stringify(w.UnesEditor.document()),before);assert.equal(e.saved.length,count);
 e.click('#playSlides');assert.equal(w.document.querySelector('#playSlides').textContent,'Pausar');
 e.click('#closePresentation');assert.equal(w.document.querySelector('#presentationPlayer').open,false);assert.equal(w.document.querySelector('#playSlides').textContent,'Reproducir');
 assert.equal(JSON.stringify(w.UnesEditor.document()),before);w.close();
});
async function projectCommands(e) {
 const w=e.w,d=w.document;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.eval(readFileSync(join(base,'canvas-formats.js'),'utf8'));
 w.eval(readFileSync(join(base,'canvas-format-ui.js'),'utf8'));
 await settle();
 const home=d.createElement('button');home.id='homeButton';d.querySelector('.top-actions').append(home);
 const files=d.createElement('button');files.id='projectFilesButton';d.querySelector('.top-actions').append(files);
 w.eval(readFileSync(join(base,'project-topbar.js'),'utf8'));
 await w.UnesTopbarReady;
}

test('Project command bar preserves native controls and history; browsing formats never edits the design',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());
 const name=d.querySelector('#projectName'),undo=d.querySelector('#undoBtn'),exportButton=d.querySelector('#exportBtn');
 await projectCommands(e);
 assert.equal(d.querySelector('.project-command-bar #projectName'),name);
 assert.equal(d.querySelector('.project-command-bar #undoBtn'),undo);
 assert.equal(d.querySelector('.project-command-bar #exportBtn'),exportButton);
 assert.ok(d.querySelector('#projectFileMenu #newBtn'));
 assert.ok(d.querySelector('.project-command-nav #openCanvasFormats'));
 const before=JSON.stringify(w.UnesEditor.document()),count=e.saved.length;
 e.click('#openCanvasFormats');e.click('[data-resize-preset="story"]');
 assert.equal(d.querySelector('#canvasWidth').value,'1080');
 assert.equal(d.querySelector('#canvasHeight').value,'1920');
 e.click('#cancelCanvasFormat');
 assert.equal(JSON.stringify(w.UnesEditor.document()),before);assert.equal(e.saved.length,count);
 e.change('#projectName','Nombre desde la barra');assert.equal(w.UnesEditor.document().name,'Nombre desde la barra');
 e.click('#undoBtn');assert.equal(w.UnesEditor.document().name,'Prueba');
 e.click('#exportBtn');assert.equal(d.querySelector('#exportBackdrop').hidden,false);
});

test('Format dialog adapts every page as a single undoable edit and validates dimensions before applying',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());
 w.eval(readFileSync(join(base,'project-core.js'),'utf8'));
 w.UnesEditor.applyDocument(w.UnesProject.addPage(w.UnesEditor.document(),true));
 await projectCommands(e);
 const before=JSON.stringify(w.UnesEditor.document());
 e.click('#openCanvasFormats');assert.equal(d.querySelector('#canvasResizeScope').value,'all');
 e.click('[data-resize-preset="story"]');assert.equal(JSON.stringify(w.UnesEditor.document()),before);
 e.click('#applyCanvasFormat');await settle();
 const pages=Core.projectPages(w.UnesEditor.document());assert.equal(pages.length,2);
 assert.ok(pages.every(p=>p.width===1080&&p.height===1920));
 assert.ok(pages.every(p=>p.layers[0].fontSize===70*1080/1920));
 assert.equal(d.querySelector('#canvasFormatDialog').open,false);
 e.click('#undoBtn');assert.equal(JSON.stringify(w.UnesEditor.document()),before);
 e.click('#openCanvasFormats');d.querySelector('#canvasWidth').value='9000';d.querySelector('#canvasWidth').dispatchEvent(new w.Event('input'));
 assert.equal(d.querySelector('#applyCanvasFormat').disabled,true);assert.match(d.querySelector('#canvasFormatStatus').textContent,/8192/);
 assert.equal(JSON.stringify(w.UnesEditor.document()),before);
});

test('Current-page canvas resize preserves other pages and reports pending save without claiming success',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());
 w.eval(readFileSync(join(base,'project-core.js'),'utf8'));
 w.UnesEditor.applyDocument(w.UnesProject.addPage(w.UnesEditor.document(),true));
 await projectCommands(e);
 const before=w.UnesEditor.document();
 e.click('#openCanvasFormats');e.click('[data-resize-preset="square"]');
 e.change('#canvasResizeScope','current');e.change('#canvasResizeMode','keep');
 w.UnesStore.save=async()=>{throw Error('Disco no disponible')};
 e.click('#applyCanvasFormat');await settle();
 const next=w.UnesEditor.document();assert.equal(next.width,1080);assert.equal(next.height,1080);
 assert.deepEqual(next.layers,before.layers);assert.deepEqual(next.pages,before.pages);
 assert.equal(d.querySelector('#canvasFormatDialog').open,true);
 assert.match(d.querySelector('#canvasFormatStatus').textContent,/guardado pendiente.*Disco no disponible/);
 e.click('#cancelCanvasFormat');e.click('#undoBtn');assert.deepEqual(w.UnesEditor.document(),before);
 e.click('#commandSave');await settle();assert.match(d.querySelector('#toast').textContent,/Disco no disponible/);
});

async function unifiedSettingsFixture(e) {
 const w=e.w,d=w.document,actions=d.querySelector('.top-actions'),calls={files:0,mcp:0,theme:0,smooth:0};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.eval(readFileSync(join(base,'canvas-formats.js'),'utf8'));
 w.eval(readFileSync(join(base,'canvas-format-ui.js'),'utf8'));
 await settle();
 for(const [id,text] of [['homeButton','Inicio'],['projectFilesButton','Archivo'],['fileSettingsButton','Configuración'],['mcpEditorStatus','MCP local']]){
  const node=d.createElement('button');node.id=id;node.textContent=text;actions.append(node);
  if(id==='fileSettingsButton')node.onclick=()=>calls.files++;
  if(id==='mcpEditorStatus')node.onclick=()=>calls.mcp++;
 }
 const appearance=d.createElement('div');appearance.className='appearance-controls';
 appearance.innerHTML='<select data-ui-theme aria-label="Tema de la interfaz"><option value="light">Claro</option><option value="graphite">Grafito</option></select><button data-ui-smooth aria-label="Modo fluido" aria-pressed="false">Fluidez</button>';
 const theme=appearance.querySelector('select'),smooth=appearance.querySelector('button');
 theme.onchange=()=>calls.theme++;
 smooth.onclick=()=>{calls.smooth++;smooth.setAttribute('aria-pressed',String(smooth.getAttribute('aria-pressed')!=='true'))};
 actions.append(appearance);
 const connection=d.createElement('span');connection.id='desktopConnection';connection.textContent='Servidor local conectado';actions.append(connection);
 const native={files:d.querySelector('#fileSettingsButton'),mcp:d.querySelector('#mcpEditorStatus'),theme,smooth,appearance,connection,inspector:d.querySelector('#toggleInspector')};
 w.eval(readFileSync(join(base,'project-topbar.js'),'utf8'));await w.UnesTopbarReady;await settle();
 return{native,calls};
}

test('Unified settings keep one gear and preserve original configuration, appearance and service controls',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());
 const before=JSON.stringify(w.UnesEditor.document()),saved=e.saved.length,history=JSON.stringify(w.UnesEditor.historyStats());
 const {native,calls}=await unifiedSettingsFixture(e),settings=d.querySelector('#projectSettingsMenu');
 assert.equal(d.querySelectorAll('#projectSettingsMenu').length,1);
 assert.ok(settings.querySelector('summary svg'),'Settings has an icon trigger');
 for(const node of [native.files,native.mcp,native.theme,native.smooth,native.appearance,native.connection])assert.ok(settings.contains(node),'Original control is consolidated in settings');
 for(const selector of ['#fileSettingsButton','#mcpEditorStatus','.appearance-controls','#desktopConnection'])assert.equal(d.querySelector('.top-actions > '+selector),null);
 assert.equal(d.querySelector('#projectEditMenu #mcpEditorStatus'),null);
 assert.ok(native.files.querySelector('svg'));
 settings.open=true;native.files.click();native.mcp.click();native.theme.value='graphite';native.theme.dispatchEvent(new w.Event('change'));native.smooth.click();
 assert.deepEqual(calls,{files:1,mcp:1,theme:1,smooth:1});
 assert.equal(native.theme.value,'graphite');assert.equal(native.smooth.getAttribute('aria-pressed'),'true');
 assert.equal(JSON.stringify(w.UnesEditor.document()),before);assert.equal(e.saved.length,saved);assert.equal(JSON.stringify(w.UnesEditor.historyStats()),history);
 assert.equal(d.querySelector('#commandLayers'),null,'There is no duplicate layers proxy');
 assert.equal(d.querySelector('.top-actions > #toggleInspector'),native.inspector);
 assert.equal(native.inspector.getAttribute('aria-label'),'Capas');
});

test('MCP heartbeat keeps its icon and original action after native status text refreshes',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());const before=JSON.stringify(w.UnesEditor.document());
 const {native,calls}=await unifiedSettingsFixture(e);
 native.mcp.textContent='MCP conectado';await settle();
 assert.equal(d.querySelector('#projectSettingsMenu #mcpEditorStatus'),native.mcp);
 assert.ok(native.mcp.querySelector('svg')||native.mcp.closest('.settings-service-row')?.querySelector('svg'),'Status refresh cannot remove the service icon');
 assert.match(native.mcp.textContent,/MCP conectado/);
 native.mcp.click();assert.equal(calls.mcp,1);
 assert.equal(JSON.stringify(w.UnesEditor.document()),before);
});

async function editor(seed=project(),read=async()=>seed,blocks=false){
  const dom=new JSDOM(readFileSync(join(base,'index.html'),'utf8'),{url:'https://example.test',runScripts:'outside-only'});
  const w=dom.window;const saved=[],draws=[],fills=[],exports=[];
  w.UnesStore={read,save:async p=>saved.push(JSON.parse(JSON.stringify(p)))};
  w.ResizeObserver=class{observe(){}};
  w.HTMLElement.prototype.setPointerCapture=()=>{};
  w.HTMLMediaElement.prototype.play=()=>Promise.resolve();
  w.confirm=()=>true;
  w.fetch=async()=>({status:404,ok:false,headers:{get:()=>''}});
  w.Blob=Blob;w.UnesPdf=require('../dist/pdf.js');w.URL.createObjectURL=blob=>{exports.push(blob);return 'blob:test'};w.URL.revokeObjectURL=()=>{};
  w.HTMLAnchorElement.prototype.click=()=>{};
  Object.defineProperty(w.document,'fonts',{value:{ready:Promise.resolve()}});
  w.Image=class{naturalWidth=1000;naturalHeight=500;set src(v){queueMicrotask(()=>this.onload())}};
  const ctx={save(){},restore(){},translate(){},rotate(){},beginPath(){},rect(){},ellipse(){},roundRect(){},clip(){},createLinearGradient(){return{addColorStop(){}}},measureText(t){return{width:t.length*20}},fillText(){},fillRect(...a){fills.push(a)},drawImage(...a){draws.push(a)}};
  w.HTMLCanvasElement.prototype.getContext=()=>ctx;
  w.HTMLCanvasElement.prototype.toBlob=function(callback,type){callback(new w.Blob(['test'],{type}))};
  w.eval(readFileSync(join(base,'core.js'),'utf8'));w.eval(readFileSync(join(base,'pro-core.js'),'utf8'));w.eval(readFileSync(join(base,'providers.js'),'utf8'));for(const module of ['media-cache.js','canvas-renderer.js','layer-renderer.js','layer-actions-core.js',...(blocks?['layer-blocks.js']:[])])w.eval(readFileSync(join(base,module),'utf8'));w.eval(readFileSync(join(base,'history-core.js'),'utf8'));w.eval(readFileSync(join(base,'app.js'),'utf8'));
  await settle();
  const click=s=>w.document.querySelector(s).click();
  const change=(s,value)=>{const e=w.document.querySelector(s);e.value=value;e.dispatchEvent(new w.Event('change',{bubbles:true}))};
  const pointer=(node,type,x=0,y=0)=>{const e=new w.Event(type,{bubbles:true});Object.assign(e,{clientX:x,clientY:y,button:0,pointerId:1,shiftKey:false,altKey:false});node.dispatchEvent(e)};
  return {dom,w,saved,draws,fills,exports,ctx,click,change,pointer,latest:()=>saved.at(-1)};
}
test('Project validation rejects malformed layer geometry, duplicate IDs and unsafe media',()=>{
  assert.equal(Core.validProject(project()),true);
  const bad=project();bad.layers[0].w=NaN;assert.equal(Core.validProject(bad),false);
  const dupe=project();dupe.layers[1].id='text1';assert.equal(Core.validProject(dupe),false);
  const unsafe=project();unsafe.layers[1].src='javascript:alert(1)';assert.equal(Core.validProject(unsafe),false);
});
test('Cover and contain compute distinct aspect-preserving exports',()=>{
  assert.deepEqual(Core.mediaRect(1000,500,300,300),{sx:250,sy:0,sw:500,sh:500,dx:0,dy:0,dw:300,dh:300});
  assert.deepEqual(Core.mediaRect(1000,500,300,300,'contain'),{sx:0,sy:0,sw:1000,sh:500,dx:0,dy:75,dw:300,dh:150});
});

test('Basic template documents can be previewed without replacing or saving the active design',async()=>{
 const e=await editor(),before=JSON.stringify(e.w.UnesEditor.document());
 for(const key of ['thumbnail','poster','social'])assert.ok(Core.validProject(e.w.UnesEditor.template(key)));
 assert.equal(e.w.UnesEditor.template('unknown'),null);assert.equal(JSON.stringify(e.w.UnesEditor.document()),before);assert.equal(e.saved.length,0);e.w.close();
});

test('Crystal inspector switches between Capas and Propiedades without changing the project',async()=>{
  const e=await editor(),w=e.w,before=JSON.stringify(w.UnesEditor.document()),logo=w.document.querySelector('.tecmi-brand-lockup').outerHTML;
  w.matchMedia=()=>({matches:true,addEventListener(){}});
  w.eval(readFileSync(join(base,'studio-shell.js'),'utf8'));await settle();
  assert.equal(w.document.querySelector('.editor .flow-area'),null);assert.ok(w.document.querySelector('#panel-ai #flowCards'));
  e.click('[data-inspector="properties"]');assert.equal(w.document.querySelector('#layersPane').hidden,true);assert.equal(w.document.querySelector('#propertiesPane').hidden,false);
  e.click('#toggleInspector');assert.equal(w.document.querySelector('#layersPane').hidden,false);assert.equal(w.document.querySelector('#propertiesPane').hidden,true);
  assert.equal(w.document.querySelector('[data-inspector="layers"]').getAttribute('aria-pressed'),'true');
  e.click('[data-inspector="properties"]');e.click('[data-inspector="layers"]');
  assert.equal(w.document.querySelector('#layersPane').hidden,false);assert.equal(w.document.querySelector('#propertiesPane').hidden,true);
  e.click('#studioAiShortcut');assert.ok(w.document.querySelector('#panel-ai').classList.contains('active'));
  assert.equal(w.document.querySelector('.tecmi-brand-lockup').outerHTML,logo);assert.equal(JSON.stringify(w.UnesEditor.document()),before);assert.equal(e.saved.length,0);w.close();
});

test('Desktop fill uses the native picker and accepts arbitrary hex values with undo',async t=>{
  const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());
  const touch=await studioTouch(e);
  await touch.resize(false);
  w.eval(readFileSync(join(base,'tecmi-editor.js'),'utf8'));await w.TecmiEditorLayoutReady;
  assert.equal(d.querySelector('.tecmi-quick-rail'),null);
  w.UnesEditor.selectLayers(['text1']);e.click('[data-inspector="properties"]');await settle();
  const original=w.UnesEditor.selected().color;
  const hex='[aria-label="Código hexadecimal del color"]',picker='#propertiesContent input[aria-label="COLOR"]';
  assert.equal(d.querySelector(picker).closest('.tecmi-color-custom')!==null,true);
  e.change(hex,'c94720');await settle();
  assert.equal(w.UnesEditor.selected().color,'#c94720');assert.equal(d.querySelector(picker).value,'#c94720');
  e.change(picker,'#8a34de');await settle();
  assert.equal(w.UnesEditor.selected().color,'#8a34de');assert.equal(d.querySelector(hex).value,'#8A34DE');
  e.change(hex,'xyz');assert.equal(d.querySelector(hex).validity.valid,false);assert.equal(w.UnesEditor.selected().color,'#8a34de');
  e.click('#undoBtn');await settle();assert.equal(w.UnesEditor.document().layers.find(layer=>layer.id==='text1').color,'#c94720');
  e.click('#undoBtn');await settle();assert.equal(w.UnesEditor.document().layers.find(layer=>layer.id==='text1').color,original);
  w.UnesEditor.selectLayers(['locked'],{includeLocked:true});await settle();
  assert.equal(d.querySelector(picker).disabled,true);assert.equal(d.querySelector(hex).disabled,true);
});
test('Text, color and layer name changes actually update the design',async()=>{
  const e=await editor();e.click('[data-id="text1"].layer-row');
  e.change('.properties textarea','Texto corregido');await settle();assert.equal(e.latest().layers[0].text,'Texto corregido');
  e.change('.properties input[aria-label="NOMBRE"]','Nuevo título');await settle();assert.equal(e.latest().layers[0].name,'Nuevo título');
  e.change('.properties input[aria-label="COLOR"]','#123456');await settle();assert.equal(e.latest().layers[0].color,'#123456');e.dom.window.close();
});
test('Locked layers cannot be edited, deleted or reordered',async()=>{
  const e=await editor();e.click('[data-id="locked"].layer-row');
  assert.equal(e.w.document.querySelector('.properties input').disabled,true);
  e.click('#deleteBtn');assert.equal(e.w.document.querySelectorAll('.layer-row').length,3);
  e.click('#moveDown');assert.equal(e.saved.length,0);e.dom.window.close();
});
test('Selection with no movement preserves redo history',async()=>{
  const e=await editor();e.click('[data-id="text1"].layer-row');e.change('.properties textarea','Cambio');await settle();e.click('#undoBtn');
  assert.equal(e.w.document.querySelector('#redoBtn').disabled,false);
  e.pointer(e.w.document.querySelector('.design-layer[data-id="text1"]'),'pointerdown',100,100);
  e.pointer(e.w.document.querySelector('.design-layer[data-id="text1"]'),'pointerup',100,100);
  assert.equal(e.w.document.querySelector('#redoBtn').disabled,false);e.click('#redoBtn');await settle();assert.equal(e.latest().layers[0].text,'Cambio');e.dom.window.close();
});
test('Shift selection moves, duplicates and deletes several unlocked layers together',async()=>{
  const e=await editor();e.click('[data-id="text1"].layer-row');
  e.w.document.querySelector('[data-id="image1"].layer-row').dispatchEvent(new e.w.MouseEvent('click',{bubbles:true,shiftKey:true}));
  assert.equal(e.w.document.querySelectorAll('.layer-row.selected').length,2);
  assert.match(e.w.document.querySelector('#selectionType').textContent,/2 capas/);
  const original=e.latest()?.layers||project().layers;
  e.w.dispatchEvent(new e.w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));await settle();
  assert.equal(e.latest().layers[0].x,original[0].x+1);assert.equal(e.latest().layers[1].x,original[1].x+1);assert.equal(e.latest().layers[2].x,0);
  e.click('#duplicateBtn');await settle();assert.equal(e.latest().layers.length,5);assert.equal(e.w.document.querySelectorAll('.layer-row.selected').length,2);
  e.click('#deleteBtn');await settle();assert.equal(e.latest().layers.length,3);e.dom.window.close();
});
test('Ctrl+A selects only editable visible layers and Ctrl+D duplicates them',async()=>{
  const e=await editor();e.w.dispatchEvent(new e.w.KeyboardEvent('keydown',{key:'a',ctrlKey:true,bubbles:true}));
  assert.equal(e.w.document.querySelectorAll('.layer-row.selected').length,2);
  e.w.dispatchEvent(new e.w.KeyboardEvent('keydown',{key:'d',ctrlKey:true,bubbles:true}));await settle();
  assert.equal(e.latest().layers.length,5);assert.equal(e.latest().layers.at(-1).name,'Foto copia');e.dom.window.close();
});
test('Dragging a multi-selection preserves relative positions and one undo step',async()=>{
  const e=await editor();e.click('[data-id="text1"].layer-row');
  e.w.document.querySelector('[data-id="image1"].layer-row').dispatchEvent(new e.w.MouseEvent('click',{bubbles:true,shiftKey:true}));
  e.click('#snapBtn');const scale=parseFloat(e.w.document.querySelector('#artboard').style.width)/1920;
  e.pointer(e.w.document.querySelector('.design-layer[data-id="text1"]'),'pointerdown',100,100);
  const surface=e.w.document.querySelector('#layerSurface');e.pointer(surface,'pointermove',100+25*scale,100+10*scale);e.pointer(surface,'pointerup',100+25*scale,100+10*scale);await settle();
  assert.equal(e.latest().layers[0].x,125);assert.equal(e.latest().layers[1].x,925);assert.equal(e.latest().layers[0].y,110);assert.equal(e.latest().layers[1].y,110);
  e.click('#undoBtn');await settle();assert.equal(e.latest().layers[0].x,100);assert.equal(e.latest().layers[1].x,900);e.dom.window.close();
});
test('Alignment and rotation are saved and applied to the selected layer',async()=>{
  const e=await editor();e.click('[data-id="text1"].layer-row');e.w.document.querySelectorAll('.align-grid button')[1].click();await settle();assert.equal(e.latest().layers[0].x,560);
  e.change('.properties input[aria-label="ROTACIÓN (°)"]','45');await settle();assert.equal(e.latest().layers[0].rotation,45);assert.match(e.w.document.querySelector('.design-layer[data-id="text1"]').style.transform,/45deg/);e.dom.window.close();
});
test('PNG export uses cover crop instead of stretching and can omit the page fill',async()=>{
  const e=await editor();e.click('#exportBtn');e.w.document.querySelector('#transparentExport').checked=true;e.click('#downloadExport');await settle();await settle();
  assert.equal(e.draws.length,1);assert.deepEqual(e.draws[0].slice(1),[250,0,500,500,0,0,300,300]);
  assert.equal(e.fills.some(a=>a[2]===1920&&a[3]===1080),false);e.dom.window.close();
});
test('Transparent export omits the covering template background layer',async()=>{
  const seed=project();seed.layers.unshift({id:'bg',type:'rect',name:'Fondo azul',x:0,y:0,w:1920,h:1080,color:'#0d2b5e',opacity:1,visible:true,locked:true});
  const e=await editor(seed);e.click('#exportBtn');e.w.document.querySelector('#transparentExport').checked=true;e.click('#downloadExport');await settle();await settle();
  assert.equal(e.fills.some(a=>a[2]===1920&&a[3]===1080),false);e.dom.window.close();
});
test('A delayed saved project cannot overwrite edits made while the editor loads',async()=>{
  let resolveRead;const pending=new Promise(resolve=>{resolveRead=resolve});
  const e=await editor(project(),()=>pending);e.change('#projectName','Trabajo nuevo');await settle();
  resolveRead(project());await settle();
  assert.equal(e.latest().name,'Trabajo nuevo');assert.equal(e.w.document.querySelector('#projectName').value,'Trabajo nuevo');e.dom.window.close();
});
test('Workflow order and prompt changes are editable; unavailable AI is reported',async()=>{
  const seed=project();seed.flow[1].provider='server';const e=await editor(seed);e.change('.flow-card textarea','Prompt revisado');await settle();assert.equal(e.latest().flow[0].prompt,'Prompt revisado');
  e.click('.flow-card button[title="Mover bloque después"]');await settle();assert.equal(e.latest().flow[1].id,'p');
  const card=[...e.w.document.querySelectorAll('.flow-card')].find(x=>x.textContent.includes('Generar imagen'));card.querySelector('.flow-card-footer button').click();await settle();await settle();
  assert.equal(e.w.document.querySelector('#modalBackdrop').hidden,false);assert.match(e.w.document.querySelector('#flowCards').textContent,/API pendiente/);e.dom.window.close();
});
test('IndexedDB saves in order and reloads the last project with embedded resources',async()=>{
  const dom=new JSDOM('',{url:'https://example.test',runScripts:'outside-only'});dom.window.indexedDB=new IDBFactory();
  dom.window.eval(readFileSync(join(base,'storage.js'),'utf8'));const first=project(),last=project();last.name='Último diseño';
  await Promise.all([dom.window.UnesStore.save(first),dom.window.UnesStore.save(last)]);const loaded=await dom.window.UnesStore.read();
  assert.equal(loaded.name,'Último diseño');assert.equal(loaded.layers[1].src,asset);dom.window.close();
});
test('Unavailable IndexedDB falls back to local storage without losing the project',async()=>{
  const dom=new JSDOM('',{url:'https://example.test',runScripts:'outside-only'});dom.window.eval(readFileSync(join(base,'storage.js'),'utf8'));
  await dom.window.UnesStore.save(project());assert.equal((await dom.window.UnesStore.read()).name,'Prueba');dom.window.close();
});
test('Native color input previews immediately, stays mounted and has one undo step',async()=>{
  const e=await editor();e.click('[data-id="text1"].layer-row');const field=e.w.document.querySelector('.properties input[aria-label="COLOR"]');
  field.value='#aa0000';field.dispatchEvent(new e.w.Event('input',{bubbles:true}));
  assert.equal(e.w.document.querySelector('[data-id="text1"] .text-content').style.color,'rgb(170, 0, 0)');assert.equal(field.isConnected,true);
  field.value='#bb0000';field.dispatchEvent(new e.w.Event('input',{bubbles:true}));field.dispatchEvent(new e.w.Event('change',{bubbles:true}));await settle();
  assert.equal(e.latest().layers[0].color,'#bb0000');e.click('#undoBtn');await settle();assert.equal(e.latest().layers[0].color,'#172b4c');e.dom.window.close();
});
test('Quick color input changes a shape and removes its gradient in the visible canvas',async()=>{
  const seed=project();seed.layers[2].locked=false;seed.layers[2].gradient='#ffffff';const e=await editor(seed);e.click('[data-id="locked"].layer-row');
  const input=e.w.document.querySelector('#quickColor');input.value='#00aaff';input.dispatchEvent(new e.w.Event('input',{bubbles:true}));
  assert.equal(e.w.document.querySelector('.design-layer[data-id="locked"]').style.background,'rgb(0, 170, 255)');input.dispatchEvent(new e.w.Event('change',{bubbles:true}));await settle();assert.equal(e.latest().layers[2].gradient,undefined);assert.equal(e.w.document.querySelector('.properties input[aria-label="COLOR"]').value,'#00aaff');e.dom.window.close();
});
async function providerContext(fetch){const dom=new JSDOM('',{url:'https://example.test',runScripts:'outside-only'});dom.window.fetch=fetch;dom.window.eval(readFileSync(join(base,'core.js'),'utf8'));dom.window.eval(readFileSync(join(base,'providers.js'),'utf8'));return dom}
test('Free image adapter submits a bounded anonymous job and returns a data layer',async()=>{
  const calls=[];const dom=await providerContext(async(url,options)=>{calls.push({url,options});const result=url.endsWith('/async')?{id:'job-1'}:url.includes('/check/')?{done:true}:{generations:[{img:'aGVsbG8=',model:'stable_diffusion'}]};return{ok:true,status:200,json:async()=>result}});
  const signal=new dom.window.AbortController().signal;const result=await dom.window.UnesProviders.horde({prompt:'A blue studio',type:'image',width:1920,height:1080,signal});
  const request=JSON.parse(calls[0].options.body);assert.equal(calls[0].options.headers.apikey,'0000000000');assert.equal(request.params.n,1);assert.equal(request.params.width*request.params.height<=512*512,true);assert.equal(request.shared,true);assert.equal(request.r2,false);assert.equal(result.asset.url,'data:image/webp;base64,aGVsbG8=');assert.equal(calls.length,3);dom.window.close();
});
test('Provider rejection is reported instead of adding a simulated image',async()=>{
  const dom=await providerContext(async()=>({ok:false,status:403,json:async()=>({message:'Access denied'})}));
  await assert.rejects(()=>dom.window.UnesProviders.horde({prompt:'Test',type:'image',width:1080,height:1080,signal:new dom.window.AbortController().signal}),/Access denied/);dom.window.close();
});
test('A cancelled free job does not submit a new API request',async()=>{
  let count=0;const dom=await providerContext(async()=>{count++;throw Error('Unexpected request')});const controller=new dom.window.AbortController();controller.abort();
  await assert.rejects(()=>dom.window.UnesProviders.horde({prompt:'Test',type:'image',width:512,height:512,signal:controller.signal}),error=>error.name==='AbortError');assert.equal(count,0);dom.window.close();
});
test('Background color reaches a covering template background, keeping its geometry lock',async()=>{
  const seed=project();seed.layers.unshift({id:'bg',type:'rect',name:'Fondo azul',x:0,y:0,w:1920,h:1080,color:'#0d2b5e',gradient:'#184cba',opacity:1,visible:true,locked:true});const e=await editor(seed);
  e.change('#backgroundColor','#ff6600');await settle();assert.equal(e.latest().background,'#ff6600');assert.equal(e.latest().layers[0].color,'#ff6600');assert.equal(e.latest().layers[0].gradient,undefined);assert.equal(e.latest().layers[0].locked,true);assert.equal(e.w.document.querySelector('.design-layer[data-id="bg"]').style.background,'rgb(255, 102, 0)');e.dom.window.close();
});
function transfer(files=[]){const data=new Map();return{files,effectAllowed:'',dropEffect:'',protected:false,setData:(k,v)=>data.set(k,v),getData(k){return this.protected?'':data.get(k)||''}}}
function dragEvent(w,node,type,data,x=0,y=0){const event=new w.Event(type,{bubbles:true,cancelable:true});Object.assign(event,{dataTransfer:data,clientX:x,clientY:y,relatedTarget:null});node.dispatchEvent(event);return event}
function stagePoint(e,x=.5,y=.5){const board=e.w.document.querySelector('#artboard'),width=parseFloat(board.style.width),height=parseFloat(board.style.height);board.getBoundingClientRect=()=>({left:20,top:30,width,height,right:20+width,bottom:30+height});return{x:20+width*x,y:30+height*y}}

test('Icons can be kept outside the page, reopened and moved onto the canvas',async t=>{
 const e=await editor(),w=e.w,E=w.UnesEditor;t.after(()=>w.close());
 E.addAsset({type:'image',url:asset,name:'Icono en espera'},{outsidePage:true});
 await settle();
 const saved=e.latest(),first=saved.layers.at(-1);
 assert.ok(first.x>saved.width);
 assert.equal(Core.validProject(saved),true);
 assert.equal(w.document.querySelector('.editor-version').textContent,'v1.6.1');
 assert.equal(w.document.querySelector('#stageWrap .stage-footer'),null);
 E.replace(saved);
 assert.ok(w.document.querySelector('.design-layer[data-id="'+first.id+'"]'));
 const stage=w.document.querySelector('#stageWrap'),inside=stagePoint(e),move=transfer();
 move.setData('application/x-tecmi-designer',JSON.stringify({kind:'layer',id:first.id}));
 dragEvent(w,stage,'drop',move,inside.x,inside.y);await settle();
 const placed=e.latest().layers.find(layer=>layer.id===first.id);
 assert.ok(placed.x>=0&&placed.x+placed.w<=saved.width);
 assert.equal(placed.src,first.src);assert.equal(e.latest().layers.length,saved.layers.length);
 E.undo();await settle();assert.equal(e.latest().layers.at(-1).x,first.x);

 w.fetch=async()=>({ok:true,blob:async()=>new w.File(['icon'],'icon.png',{type:'image/png'})});
 const icon=transfer(),outside=stagePoint(e,-.08,.6);
 icon.setData('application/x-tecmi-designer',JSON.stringify({kind:'resource',asset:{type:'image',url:'/icons/libro.png',name:'Icono a la izquierda'}}));
 dragEvent(w,stage,'drop',icon,outside.x,outside.y);
 for(let n=0;n<50&&e.latest().layers.length===saved.layers.length;n++)await new Promise(r=>setTimeout(r,10));
 const dropped=e.latest().layers.at(-1);
 assert.equal(dropped.name,'Icono a la izquierda');
 assert.ok(dropped.x+dropped.w<0);
 assert.ok(dropped.src.startsWith('data:image/png;base64,'));
});

test('Library and AI results drop onto the canvas as undoable native assets, text and editable groups',async()=>{
  const e=await editor();e.w.UnesStudio=require('../dist/studio-core.js');const stage=e.w.document.querySelector('#stageWrap'),point=stagePoint(e);
  const drop=payload=>{const data=transfer();data.setData('application/x-tecmi-designer',JSON.stringify(payload));dragEvent(e.w,stage,'drop',data,point.x,point.y)};
  drop({kind:'resource',asset:{type:'image',url:asset,name:'Recurso'}});await settle();assert.equal(e.latest().layers.at(-1).src,asset);e.click('#undoBtn');await settle();assert.equal(e.latest().layers.length,3);
  drop({kind:'resource-text',text:'Texto editable de IA'});await settle();assert.equal(e.latest().layers.at(-1).text,'Texto editable de IA');e.click('#undoBtn');await settle();
  const source=require('../dist/flyers.js').compile({title:'Campaña IA'});drop({kind:'composition',document:source});await settle();assert.equal(e.latest().layers.length,source.layers.length+4);assert.ok(e.latest().layers.at(-1).groupId);
  e.click('#undoBtn');await settle();assert.equal(e.latest().layers.length,3);
  drop({kind:'resource',role:'background',asset:{type:'image',url:asset,name:'Jardín'}});await settle();assert.equal(e.latest().layers[0].name,'Jardín');assert.equal(e.latest().layers[0].fit,'cover');assert.equal(e.latest().layers[0].w,1920);e.click('#undoBtn');await settle();
  drop({kind:'resource',role:'subject',asset:{type:'image',url:asset,name:'Pato'},originalAsset:{type:'image',url:asset}});await settle();assert.equal(e.latest().layers.at(-1).originalSrc,asset);assert.equal(e.latest().layers.at(-1).groupId,undefined);e.click('#undoBtn');await settle();
  drop({kind:'resource',asset:{type:'image',url:'javascript:alert(1)',name:'No válido'}});await settle();assert.equal(e.latest().layers.length,3);e.dom.window.close();
});
test('An element can be dragged from the panel and dropped at the chosen canvas position',async()=>{
  const e=await editor(),data=transfer(),point=stagePoint(e,.6,.6);dragEvent(e.w,e.w.document.querySelector('[data-add="rect"]'),'dragstart',data);
  data.protected=true;const over=dragEvent(e.w,e.w.document.querySelector('#stageWrap'),'dragover',data,point.x,point.y);assert.equal(over.defaultPrevented,true);assert.equal(data.dropEffect,'copy');data.protected=false;
  dragEvent(e.w,e.w.document.querySelector('#stageWrap'),'drop',data,point.x,point.y);await settle();const created=e.latest().layers.at(-1);assert.equal(created.type,'rect');assert.equal(created.x,864);assert.equal(created.y,513);e.dom.window.close();
});

test('Dragging a bundled template photo embeds it so the project can be saved on the server',async()=>{
 const e=await editor(),point=stagePoint(e),data=transfer();
 e.w.fetch=async()=>({ok:true,blob:async()=>new e.w.File(['photo'],'photo.png',{type:'image/png'})});
 data.setData('application/x-tecmi-designer',JSON.stringify({kind:'resource',asset:{type:'image',name:'Sistemas',url:'/template-gallery/assets/carrera-sistemas.png'}}));
 dragEvent(e.w,e.w.document.querySelector('#stageWrap'),'drop',data,point.x,point.y);for(let n=0;n<100&&!e.latest()?.layers.at(-1)?.src?.startsWith('data:image/png;base64,');n++)await new Promise(r=>setTimeout(r,10));
 assert.ok(e.latest().layers.at(-1).src.startsWith('data:image/png;base64,'));assert.equal(e.latest().layers.at(-1).name,'Sistemas');
 e.click('#undoBtn');await settle();assert.equal(e.latest().layers.length,3);e.w.close();
});
test('Dragging an uploaded asset creates a copy with the original resource',async()=>{
  const e=await editor(),data=transfer(),point=stagePoint(e,.5,.5);dragEvent(e.w,e.w.document.querySelector('#assetList button'),'dragstart',data);dragEvent(e.w,e.w.document.querySelector('#stageWrap'),'drop',data,point.x,point.y);await settle();
  const created=e.latest().layers.at(-1);assert.notEqual(created.id,'image1');assert.equal(created.src,asset);assert.equal(e.latest().layers.length,4);e.dom.window.close();
});
test('Dropping several files imports every supported file as a layer',async()=>{
  const e=await editor();assert.equal(e.w.document.querySelector('#assetInput').multiple,true);const files=[new e.w.File(['one'],'one.png',{type:'image/png'}),new e.w.File(['two'],'two.jpg',{type:'image/jpeg'})];const point=stagePoint(e),data=transfer(files);dragEvent(e.w,e.w.document.querySelector('#stageWrap'),'drop',data,point.x,point.y);
  for(let n=0;n<50&&e.latest()?.layers.length!==5;n++)await new Promise(r=>setTimeout(r,5));assert.equal(e.latest().layers.length,5);assert.deepEqual(e.latest().layers.slice(-2).map(l=>l.name),['one.png','two.jpg']);e.dom.window.close();
});
function clipboardPaste(w,target,{files=[],items=[],text=''}={}) {
 const event=new w.Event('paste',{bubbles:true,cancelable:true});
 Object.defineProperty(event,'clipboardData',{value:{files,items,getData:type=>type==='text/plain'?text:''}});
 target.dispatchEvent(event);return event;
}
function clipboardItem(file){return {kind:'file',type:file.type,getAsFile:()=>file};}
async function waitForLayers(e,count){for(let n=0;n<100&&e.w.UnesEditor.document().layers.length!==count;n++)await new Promise(r=>setTimeout(r,5));}
test('Pasting a clipboard image adds one centered native layer and can be undone',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());
 const before=JSON.stringify(w.UnesEditor.document()),file=new w.File(['pixels'],'captura.png',{type:'image/png'});
 const event=clipboardPaste(w,d.querySelector('#stageWrap'),{files:[file],items:[clipboardItem(file)]});
 assert.equal(event.defaultPrevented,true);await waitForLayers(e,4);
 const layer=w.UnesEditor.document().layers.at(-1);assert.equal(w.UnesEditor.document().layers.length,4);
 assert.equal(layer.type,'image');assert.equal(layer.name,'captura.png');assert.match(layer.src,/^data:image\/png;base64,/);
 assert.equal(layer.w/layer.h,2);assert.ok(layer.x>=0&&layer.y>=0);
 e.click('#undoBtn');await settle();assert.equal(JSON.stringify(w.UnesEditor.document()),before);
});
test('Pasting multiple image items creates each once even when files also lists them',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());
 const one=new w.File(['one'],'uno.png',{type:'image/png'}),two=new w.File(['two'],'dos.jpg',{type:'image/jpeg'});
 const event=clipboardPaste(w,d.querySelector('#stageWrap'),{files:[one,two],items:[clipboardItem(one),clipboardItem(two)]});
 assert.equal(event.defaultPrevented,true);await waitForLayers(e,5);
 assert.deepEqual(Array.from(w.UnesEditor.document().layers.slice(-2),l=>l.name),['uno.png','dos.jpg']);
});
test('Clipboard images work when the browser exposes only items or only files',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());const stage=d.querySelector('#stageWrap');
 const image=new w.File(['pixels'],'captura.png',{type:'image/png'});
 assert.equal(clipboardPaste(w,stage,{items:[clipboardItem(image)]}).defaultPrevented,true);await waitForLayers(e,4);
 assert.equal(clipboardPaste(w,stage,{files:[image]}).defaultPrevented,true);await waitForLayers(e,5);
 assert.equal(w.UnesEditor.document().layers.length,5);
});
test('Clipboard handling leaves text inputs, inline text, modal dialogs and Home untouched',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());
 const file=new w.File(['pixels'],'captura.png',{type:'image/png'}),payload={files:[file],items:[clipboardItem(file)]};
 const before=JSON.stringify(w.UnesEditor.document()),input=d.querySelector('#projectName');input.focus();
 assert.equal(clipboardPaste(w,input,payload).defaultPrevented,false);
 e.click('[data-id="text1"].layer-row');const textarea=d.querySelector('.properties textarea');textarea.focus();
 assert.equal(clipboardPaste(w,textarea,payload).defaultPrevented,false);
 const node=d.querySelector('.design-layer[data-id="text1"]');node.dispatchEvent(new w.MouseEvent('dblclick',{bubbles:true}));
 const inline=node.querySelector('[contenteditable="true"]');assert.ok(inline);inline.focus();
 clipboardPaste(w,inline,{...payload,text:'texto'});await settle();assert.equal(w.UnesEditor.document().layers.length,3);
 inline.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 const stage=d.querySelector('#stageWrap');stage.tabIndex=0;stage.focus();assert.equal(d.activeElement,stage);d.querySelector('#modalBackdrop').hidden=false;
 assert.equal(clipboardPaste(w,stage,payload).defaultPrevented,false);d.querySelector('#modalBackdrop').hidden=true;
 d.querySelector('.app').hidden=true;assert.equal(clipboardPaste(w,stage,payload).defaultPrevented,false);
 await settle();assert.equal(JSON.stringify(w.UnesEditor.document()),before);
});
test('Text-only and unsupported clipboard data do not create image layers',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());const before=JSON.stringify(w.UnesEditor.document());
 const text=clipboardPaste(w,d.querySelector('#stageWrap'),{text:'Hola'});assert.equal(text.defaultPrevented,false);
 const unsupported=new w.File(['gif'],'an.gif',{type:'image/gif'});
 clipboardPaste(w,d.querySelector('#stageWrap'),{files:[unsupported],items:[clipboardItem(unsupported)]});
 await settle();assert.equal(JSON.stringify(w.UnesEditor.document()),before);
});
test('Oversized clipboard image is rejected before creating a layer',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());const before=JSON.stringify(w.UnesEditor.document());
 const image=new w.File(['pixels'],'grande.png',{type:'image/png'});Object.defineProperty(image,'size',{value:15*1024*1024+1});
 const event=clipboardPaste(w,d.querySelector('#stageWrap'),{files:[image],items:[clipboardItem(image)]});assert.equal(event.defaultPrevented,true);
 await settle();assert.equal(JSON.stringify(w.UnesEditor.document()),before);assert.match(d.querySelector('#toast').textContent,/15 MB/i);
});
test('Images still decoding do not enter a different project opened while pasting',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());let finishDecode;
 let count=0;w.Image=class{naturalWidth=1000;naturalHeight=500;set src(value){if(++count===1)finishDecode=()=>this.onload();else queueMicrotask(()=>this.onload());}};
 const one=new w.File(['pixels'],'lenta.png',{type:'image/png'}),two=new w.File(['pixels2'],'segunda.png',{type:'image/png'});
 clipboardPaste(w,d.querySelector('#stageWrap'),{files:[one,two],items:[clipboardItem(one),clipboardItem(two)]});
 for(let n=0;n<100&&!finishDecode;n++)await new Promise(r=>setTimeout(r,5));assert.ok(finishDecode);
 const other=project();other.name='Otro proyecto';w.UnesEditor.applyDocument(other);finishDecode();await new Promise(r=>setTimeout(r,80));
 assert.equal(w.UnesEditor.document().name,'Otro proyecto');assert.equal(w.UnesEditor.document().layers.length,3);
});
test('Native layer reordering works when dragover data is protected',async()=>{
  const e=await editor(),data=transfer(),source=e.w.document.querySelector('.layer-row[data-id="text1"]'),target=e.w.document.querySelector('.layer-row[data-id="image1"]');target.getBoundingClientRect=()=>({top:0,height:40});dragEvent(e.w,source,'dragstart',data);data.protected=true;const over=dragEvent(e.w,target,'dragover',data,0,5);assert.equal(over.defaultPrevented,true);assert.equal(data.dropEffect,'move');data.protected=false;dragEvent(e.w,target,'drop',data,0,5);await settle();assert.deepEqual(e.latest().layers.map(l=>l.id),['image1','text1','locked']);e.dom.window.close();
});
test('Blocks can be inserted from the catalog and reordered by dragging their header',async()=>{
  const e=await editor(),data=transfer(),target=e.w.document.querySelector('.flow-card');target.getBoundingClientRect=()=>({left:0,width:200});dragEvent(e.w,e.w.document.querySelector('[data-block="video"]'),'dragstart',data);dragEvent(e.w,target,'drop',data,5,0);await settle();assert.equal(e.latest().flow[0].type,'video');
  const cards=[...e.w.document.querySelectorAll('.flow-card')],source=cards.find(c=>c.textContent.includes('Idea / prompt')),last=cards.find(c=>c.textContent.includes('Componer'));last.getBoundingClientRect=()=>({left:300,width:200});const moving=transfer();dragEvent(e.w,source.querySelector('.flow-card-head'),'dragstart',moving);moving.protected=true;assert.equal(dragEvent(e.w,last,'dragover',moving,480,0).defaultPrevented,true);moving.protected=false;dragEvent(e.w,last,'drop',moving,480,0);await settle();assert.equal(e.latest().flow.at(-1).id,'p');e.dom.window.close();
});
test('A dragged template creates editable layers and can be undone',async()=>{
  const e=await editor(),data=transfer(),point=stagePoint(e);dragEvent(e.w,e.w.document.querySelector('[data-template="social"]'),'dragstart',data);dragEvent(e.w,e.w.document.querySelector('#stageWrap'),'drop',data,point.x,point.y);await settle();assert.equal(e.latest().width,1080);assert.equal(e.latest().height,1080);assert.equal(e.latest().layers.some(l=>l.type==='text'),true);e.click('#undoBtn');await settle();assert.equal(e.latest().name,'Prueba');e.dom.window.close();
});

test('Toolbar font and opacity persist; position lock blocks movement but keeps text editable',async()=>{
  const e=await editor();e.click('[data-id="text1"].layer-row');
  e.change('#quickFamily','Georgia');e.change('#quickOpacity','45');await settle();
  assert.equal(e.latest().layers[0].fontFamily,'Georgia');assert.equal(e.latest().layers[0].opacity,.45);
  assert.equal(e.w.document.querySelector('.design-layer[data-id="text1"] .text-content').style.fontFamily,'Georgia');
  e.click('#quickPositionLock');await settle();assert.equal(e.latest().layers[0].positionLocked,true);
  assert.equal(e.w.document.querySelector('[aria-label="POSICIÓN X"]').disabled,true);
  assert.equal(e.w.document.querySelector('.resize-handle'),null);
  e.w.document.dispatchEvent(new e.w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
  e.pointer(e.w.document.querySelector('.design-layer[data-id="text1"]'),'pointerdown',100,100);
  e.pointer(e.w.document.querySelector('#layerSurface'),'pointermove',200,200);
  e.pointer(e.w.document.querySelector('#layerSurface'),'pointerup',200,200);
  e.change('.properties textarea','Sigue siendo editable');await settle();
  assert.equal(e.latest().layers[0].x,100);assert.equal(e.latest().layers[0].y,100);
  assert.equal(e.latest().layers[0].text,'Sigue siendo editable');
  e.click('#quickPositionLock');await settle();assert.equal(e.latest().layers[0].positionLocked,false);
  assert.equal(Core.validProject(e.latest()),true);
  const {preview}=require('../server/preview.cjs');
  assert.match(preview(e.latest(),()=>''),/font-family="Georgia,Arial,sans-serif"/);
  e.dom.window.close();
});

test('Inline text editing commits once, supports undo and Escape cancellation',async()=>{
  const e=await editor();const node=()=>e.w.document.querySelector('.design-layer[data-id="text1"]');
  node().dispatchEvent(new e.w.MouseEvent('dblclick',{bubbles:true}));
  let field=node().querySelector('[contenteditable="true"]');assert.ok(field);field.textContent='Texto desde el lienzo';field.dispatchEvent(new e.w.FocusEvent('blur'));await settle();
  assert.equal(e.latest().layers[0].text,'Texto desde el lienzo');e.click('#undoBtn');await settle();assert.equal(e.latest().layers[0].text,'Texto inicial');
  node().dispatchEvent(new e.w.MouseEvent('dblclick',{bubbles:true}));field=node().querySelector('[contenteditable="true"]');field.textContent='Cancelar';field.dispatchEvent(new e.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(node().textContent,'Texto inicial');e.dom.window.close();
});
test('Groups select together, move together and duplicate into an independent group',async()=>{
  const e=await editor();e.click('[data-id="text1"].layer-row');e.w.document.querySelector('[data-id="image1"].layer-row').dispatchEvent(new e.w.MouseEvent('click',{bubbles:true,shiftKey:true}));
  e.click('#groupBtn');await settle();const group=e.latest().layers[0].groupId;assert.ok(group);assert.equal(e.latest().layers[1].groupId,group);
  e.click('[data-id="text1"].layer-row');assert.equal(e.w.document.querySelectorAll('.design-layer.selected').length,2);
  e.w.dispatchEvent(new e.w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));await settle();assert.equal(e.latest().layers[0].x,101);assert.equal(e.latest().layers[1].x,901);
  e.click('#duplicateBtn');await settle();const copies=e.latest().layers.slice(-2);assert.equal(copies[0].groupId,copies[1].groupId);assert.notEqual(copies[0].groupId,group);
  e.click('#ungroupBtn');await settle();assert.equal(e.latest().layers.at(-1).groupId,undefined);assert.equal(e.latest().layers[0].groupId,group);e.dom.window.close();
});

test('Selection scale changes text, geometry and group spacing together and supports undo',async()=>{
  const e=await editor();e.click('[data-id="text1"].layer-row');e.w.document.querySelector('[data-id="image1"].layer-row').dispatchEvent(new e.w.MouseEvent('click',{bubbles:true,shiftKey:true}));e.click('#groupBtn');
  e.change('#selectionScale','150');e.click('#applyScale');await settle();const [text,image]=e.latest().layers;
  assert.equal(text.w,1200);assert.equal(text.fontSize,105);assert.equal(image.x,1300);assert.equal(image.w,450);
  e.click('#undoBtn');await settle();assert.equal(e.latest().layers[0].fontSize,70);assert.equal(e.latest().layers[1].x,900);
  e.click('#quickPositionLock');assert.equal(e.w.document.querySelector('#applyScale').disabled,true);assert.equal(e.w.document.querySelector('.resize-handle'),null);e.dom.window.close();
});
test('Side handle stretches width while corner handle scales text proportionally',async()=>{
  const e=await editor();e.click('[data-id="text1"].layer-row');const scale=parseFloat(e.w.document.querySelector('#artboard').style.width)/1920;
  const surface=e.w.document.querySelector('#layerSurface');
  e.pointer(e.w.document.querySelector('.resize-e'),'pointerdown',100,100);e.pointer(surface,'pointermove',100+80*scale,100);e.pointer(surface,'pointerup',100+80*scale,100);await settle();
  assert.ok(Math.abs(e.latest().layers[0].w-880)<.001);assert.equal(e.latest().layers[0].h,300);assert.equal(e.latest().layers[0].fontSize,70);
  e.pointer(e.w.document.querySelector('.resize-se'),'pointerdown',100,100);e.pointer(surface,'pointermove',100+88*scale,100);e.pointer(surface,'pointerup',100+88*scale,100);await settle();
  assert.ok(Math.abs(e.latest().layers[0].fontSize-77)<.001);assert.ok(Math.abs(e.latest().layers[0].h-330)<.001);assert.equal(Core.validProject(e.latest()),true);e.dom.window.close();
});
test('Scaling bounds prevents invalid text sizes and blocks any locked group member',()=>{
  const layers=project().layers.slice(0,2);const scaled=Core.resizeSelection(layers,100,100);assert.ok(scaled[0].fontSize<=600);assert.equal(Core.validProject({...project(),layers:scaled}),true);
  layers[1].positionLocked=true;assert.deepEqual(Core.resizeSelection(layers,2,2),layers);
});

test('Rotating a group preserves distances, dimensions and relative angles',()=>{
  const layers=project().layers.slice(0,2);layers[0].rotation=15;const b=Core.selectionBounds(layers),center={x:b.x+b.w/2,y:b.y+b.h/2};const rotated=Core.rotateSelection(layers,90,center);
  const distance=ls=>Math.hypot(ls[0].x+ls[0].w/2-ls[1].x-ls[1].w/2,ls[0].y+ls[0].h/2-ls[1].y-ls[1].h/2);
  assert.ok(Math.abs(distance(rotated)-distance(layers))<1e-8);assert.equal(rotated[0].rotation,105);assert.equal(rotated[1].rotation,90);assert.equal(rotated[0].w,800);
  layers[1].positionLocked=true;assert.deepEqual(Core.rotateSelection(layers,40),layers);
});
test('Alignment respects rotated bounds and treats groups as a single unit',()=>{
  const layers=project().layers.slice(0,2);layers[0].rotation=90;
  const aligned=Core.arrangeSelection(layers,'left',1920,1080,'canvas');assert.ok(Math.abs(Core.visualBounds([aligned[0]]).x)<1e-8);assert.equal(aligned[1].x,0);
  layers.forEach(l=>l.groupId='g');const grouped=Core.arrangeSelection(layers,'center',1920,1080,'canvas');assert.equal(grouped[1].x-grouped[0].x,800);assert.equal(Core.visualBounds(grouped).x+Core.visualBounds(grouped).w/2,960);
});
test('Distribution equalizes gaps and keeps the outer edges fixed',()=>{
  const make=(id,x,w)=>({...project().layers[1],id,x,w});const layers=[make('a',20,50),make('b',95,80),make('c',400,120)];
  const out=Core.arrangeSelection(layers,'horizontal',1920,1080);assert.equal(out[0].x,20);assert.equal(out[2].x,400);assert.equal(out[1].x-out[0].x-out[0].w,out[2].x-out[1].x-out[1].w);
});
test('Canvas rotation handle saves one undoable change and alignment controls honor locks',async()=>{
  const e=await editor();e.click('[data-id="text1"].layer-row');const s=parseFloat(e.w.document.querySelector('#artboard').style.width)/1920;
  const cx=500*s,cy=250*s,surface=e.w.document.querySelector('#layerSurface');e.pointer(e.w.document.querySelector('.resize-rotate'),'pointerdown',cx,cy-50);e.pointer(surface,'pointermove',cx+50,cy);e.pointer(surface,'pointerup',cx+50,cy);await settle();
  assert.ok(Math.abs(e.latest().layers[0].rotation-90)<.001);e.click('#undoBtn');await settle();assert.equal(e.latest().layers[0].rotation,undefined);
  e.click('[data-id="text1"].layer-row');e.change('#arrangeReference','canvas');e.change('#arrangeAction','right');e.click('#applyArrange');await settle();assert.equal(e.latest().layers[0].x,1120);
  e.click('#quickPositionLock');await settle();assert.equal(e.w.document.querySelector('#applyArrange').disabled,true);assert.equal(e.w.document.querySelector('.resize-rotate'),null);e.dom.window.close();
});

test('Smart guides snap rotated selections and groups without changing internal offsets',()=>{
  const moving=[{...project().layers[1],id:'m',x:300,y:400,w:100,h:100}];
  const result=Core.smartMove(moving,[],148,47,1000,1000,7);assert.equal(result.dx,150);assert.equal(result.dy,50);assert.equal(result.guides.length,2);
  const group=[moving[0],{...moving[0],id:'n',x:450}];const snapped=Core.smartMove(group,[],72,0,1000,1000,7);assert.equal(snapped.dx,75);
  const rotated=[{...moving[0],rotation:90,w:200,h:100}];const r=Core.smartMove(rotated,[],98,0,1000,1000,7);assert.equal(r.dx,100);
});
test('Smart guides target other visible elements, exclude moving members and report true gaps',()=>{
  const m={...project().layers[1],id:'m',x:200,y:200,w:100,h:100};const ref={...m,id:'ref',x:500,y:200};
  const result=Core.smartMove([m],[m,ref],198,0,1000,1000,7);assert.equal(result.dx,200);assert.ok(result.guides.some(g=>g.at===500));
  const gaps=Core.smartMove([m],[ref],0,0,1000,1000,0);assert.ok(gaps.distances.some(d=>d.axis==='x'&&d.value===200&&d.from===300));
  const hidden=Core.smartMove([m],[{...ref,visible:false}],198,0,1000,1000,1);assert.equal(hidden.dx,198);
});
test('Dragging shows guides, disables snapping with Alt and clears overlays on release',async()=>{
  const seed=project();seed.layers=seed.layers.slice(0,1);seed.layers[0].x=400;seed.layers[0].y=200;const e=await editor(seed);e.click('[data-id="text1"].layer-row');const s=parseFloat(e.w.document.querySelector('#artboard').style.width)/1920,surface=e.w.document.querySelector('#layerSurface');
  e.pointer(e.w.document.querySelector('.design-layer'),'pointerdown',100,100);e.pointer(surface,'pointermove',100+157*s,100+187*s);assert.ok(e.w.document.querySelector('#smartGuides'));assert.ok(e.w.document.querySelector('.smart-line span').textContent.includes('px'));
  const alt=new e.w.Event('pointermove',{bubbles:true});Object.assign(alt,{clientX:100+157*s,clientY:100+187*s,altKey:true,pointerId:1});surface.dispatchEvent(alt);assert.equal(e.w.document.querySelector('#smartGuides'),null);
  e.pointer(surface,'pointerup',100+157*s,100+187*s);await settle();assert.equal(e.latest().layers[0].x,557);assert.equal(e.w.document.querySelector('#smartGuides'),null);e.dom.window.close();
});

test('Shadow effects persist, undo and respect locked layers',async()=>{
  const e=await editor();e.click('[data-id="text1"].layer-row');
  e.w.document.querySelector('#shadowEnabled').checked=true;e.change('#shadowBlur','24');e.change('#shadowX','12');e.click('#applyShadow');await settle();
  assert.equal(e.latest().layers[0].shadow.blur,24);assert.equal(e.latest().layers[0].shadow.x,12);assert.match(e.w.document.querySelector('.design-layer[data-id="text1"]').style.filter,/drop-shadow/);
  e.click('#undoBtn');await settle();assert.equal(e.latest().layers[0].shadow,undefined);
  e.click('[data-id="locked"].layer-row');assert.equal(e.w.document.querySelector('#applyShadow').disabled,true);
  const invalid=project();invalid.layers[0].shadow={enabled:true,color:'red',opacity:1,x:0,y:0,blur:20};assert.equal(Core.validProject(invalid),false);e.dom.window.close();
});
test('PDF and JPEG disable transparency while PNG allows it',async()=>{
  const e=await editor();e.change('#exportFormat','pdf');assert.equal(e.w.document.querySelector('#transparentExport').disabled,true);
  e.change('#exportFormat','jpeg');assert.equal(e.w.document.querySelector('#transparentExport').disabled,true);
  e.change('#exportFormat','png');assert.equal(e.w.document.querySelector('#transparentExport').disabled,false);e.dom.window.close();
});

 test('PDF export composites shadow layers before building the downloadable file',async()=>{
 const seed=project();seed.layers[0].shadow={enabled:true,color:'#000000',opacity:.4,blur:20,x:8,y:8};const e=await editor(seed);e.change('#exportFormat','pdf');e.click('#downloadExport');await settle();await settle();
 assert.equal(e.exports.length,1);assert.equal(e.exports[0].type,'application/pdf');assert.ok((await e.exports[0].text()).startsWith('%PDF-1.4'));assert.ok(e.draws.some(args=>args.length===3));e.dom.window.close();
 });

test('Social format control resizes the document and restores original dimensions with undo',async()=>{
 const e=await editor();e.w.eval(readFileSync(join(base,'canvas-formats.js'),'utf8'));e.w.HTMLDialogElement.prototype.showModal=function(){this.open=true};e.w.HTMLDialogElement.prototype.close=function(){this.open=false};e.w.eval(readFileSync(join(base,'canvas-format-ui.js'),'utf8'));await settle();e.click('#openCanvasFormats');e.change('#canvasPreset','story');assert.equal(e.w.document.querySelector('#canvasWidth').value,'1080');e.click('#applyCanvasFormat');await settle();await settle();assert.equal(e.latest().height,1920);assert.equal(e.latest().width,1080);assert.equal(e.latest().layers[0].w/e.latest().layers[0].h,800/300);e.click('#undoBtn');await settle();assert.equal(e.latest().width,1920);assert.equal(e.latest().height,1080);e.dom.window.close();
});

test('Professional toolbar edits typography, gradient and crop with undo and locked-layer protection',async()=>{
 const e=await editor();e.w.eval(readFileSync(join(base,'pro-tools.js'),'utf8'));await settle();
 e.click('[data-id="text1"].layer-row');e.change('#proLine','1.8');e.change('#proSpacing','4');e.w.document.querySelector('#proItalic').checked=true;e.change('#proItalic','on');await settle();
 assert.equal(e.latest().layers[0].lineHeight,1.8);assert.equal(e.latest().layers[0].letterSpacing,4);assert.equal(e.w.document.querySelector('.text-content').style.fontStyle,'italic');
 e.click('#undoBtn');assert.equal(e.latest().layers[0].italic,undefined);
 e.click('[data-id="locked"].layer-row');assert.ok(e.w.document.querySelector('#proFade').disabled);
 e.w.UnesEditor.addLayer({type:'rect',name:'Overlay',x:0,y:0,w:400,h:400,color:'#000000'});e.click('#proFade');assert.equal(e.latest().layers.at(-1).gradientOptions.endOpacity,0);assert.match(e.w.document.querySelector('.design-layer.selected').style.background,/gradient/);
 e.click('[data-id="image1"].layer-row');e.w.UnesEditor.updateLayer('image1',{crop:{x:1,y:0,zoom:2,sourceWidth:1000,sourceHeight:500}});e.change('#proZoom','3');await settle();assert.equal(e.latest().layers[1].crop.zoom,3);
 e.click('#downloadExport');await settle();await settle();const draw=e.draws.find(args=>args.length===9);assert.ok(draw[1]>800);assert.equal(draw[5],0);assert.equal(draw[7],300);
 e.click('#proCropReset');assert.equal(e.latest().layers[1].crop,undefined);e.click('#undoBtn');assert.equal(e.latest().layers[1].crop.zoom,3);await settle();e.dom.window.close();
});

test('QR UI creates editable metadata, updates same layer, rejects unsafe URLs and keeps square resize',async()=>{
 const e=await editor();e.w.HTMLDialogElement.prototype.showModal=function(){this.open=true};e.w.HTMLDialogElement.prototype.close=function(){this.open=false};e.w.HTMLCanvasElement.prototype.toDataURL=()=>asset;
 for(const f of ['vendor/qrcode.js','vendor/qrcode_UTF8.js','pro-tools.js'])e.w.eval(readFileSync(join(base,f),'utf8'));await settle();e.click('#addQr');e.change('#qrValue','javascript:alert(1)');e.click('#applyQr');assert.equal(e.w.UnesEditor.document().layers.length,3);
 e.change('#qrValue','https://example.org');e.click('#applyQr');let qr=e.latest().layers.at(-1);assert.equal(qr.qr.value,'https://example.org');assert.equal(qr.w,qr.h);const id=qr.id;
 e.click('#proEditQr');e.change('#qrValue','https://example.org/nuevo');e.click('#applyQr');assert.equal(e.latest().layers.length,4);assert.equal(e.latest().layers.at(-1).id,id);
 e.click('#undoBtn');assert.equal(e.latest().layers.at(-1).qr.value,'https://example.org');const resized=Core.resizeSelection([qr],2,1,false)[0];assert.equal(resized.w,resized.h);await settle();e.dom.window.close();
});

test('Photo adjustments preview, export, undo and restore without changing original bytes',async()=>{
 const e=await editor();e.w.eval(readFileSync(join(base,'photo-tools.js'),'utf8'));await settle();e.click('[data-id="image1"].layer-row');e.change('#photoBrightness','120');e.change('#photoContrast','80');e.change('#photoSaturation','0');await settle();
 assert.equal(e.latest().layers[1].src,asset);assert.equal(e.latest().layers[1].adjustments.saturation,0);assert.match(e.w.document.querySelector('.design-layer.selected img').style.filter,/saturate\(0%\)/);
 e.click('#downloadExport');await settle();await settle();assert.equal(e.ctx.filter,'brightness(120%) contrast(80%) saturate(0%)');e.click('#undoBtn');assert.equal(e.latest().layers[1].adjustments.saturation,100);
 e.click('[data-id="image1"].layer-row');e.click('#resetPhotoAdjustments');assert.equal(e.latest().layers[1].adjustments,undefined);e.w.UnesEditor.updateLayer('image1',{originalSrc:asset,adjustments:{brightness:50,contrast:150,saturation:0},crop:{x:.2,y:.4,zoom:2,sourceWidth:100,sourceHeight:100}});e.click('#restoreOriginalPhoto');assert.equal(e.latest().layers[1].src,asset);for(const key of ['originalSrc','adjustments','crop'])assert.equal(e.latest().layers[1][key],undefined);assert.ok(e.w.document.querySelector('#panel-tools #photoTools'));e.w.UnesEditor.updateLayer('image1',{locked:true});assert.ok(e.w.document.querySelector('#removePhotoBackground').disabled);await settle();e.dom.window.close();
});

test('Background cutout retains source, can restore and discards stale results',async()=>{
 const e=await editor(),cutout='data:image/png;base64,Y3V0b3V0';let resolve;e.w.UnesBackend={available:true,providers:[],request:()=>new Promise(r=>resolve=r)};e.w.eval(readFileSync(join(base,'photo-tools.js'),'utf8'));await settle();e.click('[data-id="image1"].layer-row');e.click('#removePhotoBackground');assert.ok(e.w.document.querySelector('#removePhotoBackground').disabled);resolve({src:cutout});await settle();assert.equal(e.latest().layers[1].src,cutout);assert.equal(e.latest().layers[1].originalSrc,asset);
 e.click('#restorePhotoBackground');assert.equal(e.latest().layers[1].src,asset);e.click('#undoBtn');assert.equal(e.latest().layers[1].src,cutout);
 e.click('[data-id="image1"].layer-row');e.click('#removePhotoBackground');e.click('[data-id="text1"].layer-row');resolve({src:asset});await settle();assert.equal(e.w.UnesEditor.document().layers[1].src,cutout);e.dom.window.close();
});

test('Manual photo brush saves one undo step per stroke, cancels unfinished strokes and protects originals',async()=>{
 const e=await editor();Object.assign(e.ctx,{canvas:{width:1000,height:500},getImageData(x,y,w,h){return{data:new Uint8ClampedArray(w*h*4),width:w,height:h}},putImageData(){},clearRect(){},moveTo(){},lineTo(){},closePath(){},arc(){}});let version=0;e.w.HTMLCanvasElement.prototype.toDataURL=()=> 'data:image/png;base64,'+Buffer.from('stroke'+(++version)).toString('base64');
 e.w.eval(readFileSync(join(base,'brush-core.js'),'utf8'));e.w.eval(readFileSync(join(base,'photo-brush.js'),'utf8'));await settle();e.click('[data-id="image1"].layer-row');e.change('#brushSoftness','80');e.change('#brushOpacity','30');e.click('#brushStart');await settle();await settle();assert.ok(e.w.document.querySelector('.photo-brush-preview'));assert.equal(e.w.document.querySelector('#brushSoftness').value,'80');assert.equal(e.w.document.querySelector('#brushOpacity').value,'30');
 const surface=e.w.document.querySelector('#layerSurface'),node=e.w.document.querySelector('.design-layer.selected');node.getBoundingClientRect=()=>({left:0,top:0,width:300,height:300});node.style.width='300px';
 e.pointer(surface,'pointerdown',150,150);e.pointer(surface,'pointermove',170,150);e.pointer(surface,'pointerup',170,150);await settle();assert.equal(e.latest().layers[1].originalSrc,asset);assert.notEqual(e.latest().layers[1].src,asset);assert.equal(e.latest().layers[1].x,900);assert.ok(e.w.document.querySelector('.photo-brush-preview'));
 const saved=e.latest().layers[1].src;e.pointer(surface,'pointerdown',150,150);e.pointer(surface,'pointercancel',150,150);assert.equal(e.latest().layers[1].src,saved);
 e.click('#undoBtn');assert.equal(e.latest().layers[1].src,asset);assert.equal(e.w.document.querySelector('.photo-brush-preview'),null);
 e.click('[data-id="image1"].layer-row');e.w.UnesEditor.updateLayer('image1',{locked:true});assert.ok(e.w.document.querySelector('#brushStart').disabled);await settle();e.dom.window.close();
});

test('Compact tools show contextual guidance and keep one editor open without losing slider focus',async()=>{
 const e=await editor();for(const file of ['pro-tools.js','photo-tools.js','brush-core.js','photo-brush.js','compact-ui.js'])e.w.eval(readFileSync(join(base,file),'utf8'));await settle();
 e.click('[data-id="image1"].layer-row');await settle();const d=e.w.document;assert.match(d.querySelector('#toolsSelectionHint').textContent,/Foto seleccionada/);assert.equal(d.querySelector('#photoTools').open,true);
 d.querySelector('#photoBrush').open=true;await new Promise(r=>setTimeout(r,10));assert.equal(d.querySelector('#photoTools').open,false);
 const softness=d.querySelector('#brushSoftness');softness.focus();softness.value='75';softness.dispatchEvent(new e.w.Event('input',{bubbles:true}));assert.equal(d.activeElement,softness);assert.equal(d.querySelector('#photoBrush').open,true);assert.equal(d.querySelector('#brushSoftnessValue').textContent,'75%');
 e.click('[data-id="text1"].layer-row');await settle();assert.match(d.querySelector('#toolsSelectionHint').textContent,/Texto seleccionado/);assert.equal(d.querySelector('#proType').open,true);assert.equal(d.querySelector('#photoBrush').hidden,true);await settle();e.dom.window.close();
});

test('Categorized tools retain contextual availability and locked typography after moving controls',async()=>{
 const e=await editor();for(const file of ['pro-tools.js','photo-tools.js','brush-core.js','photo-brush.js','compact-ui.js','tool-browser.js'])e.w.eval(readFileSync(join(base,file),'utf8'));await settle();const d=e.w.document;
 let galleryOpens=0;e.w.UnesGallery={open:()=>galleryOpens++};[...d.querySelectorAll('#toolCategories button')].find(b=>b.textContent==='Generales').click();assert.equal(d.querySelectorAll('.tool-group:not([hidden])').length,1);e.click('#toolsGallery');assert.equal(galleryOpens,1);assert.ok(d.querySelector('#toolsGallery svg'));
 e.click('[data-id="image1"].layer-row');[...d.querySelectorAll('#toolCategories button')].find(b=>b.textContent==='Foto').click();assert.equal(d.querySelectorAll('.tool-group:not([hidden])').length,1);assert.equal(d.querySelector('#photoTools').hidden,false);
 e.click('[data-id="text1"].layer-row');assert.equal(d.querySelector('#photoTools').hidden,true);assert.equal(d.querySelector('#photoTools').parentElement.querySelector('.tool-unavailable').hidden,false);
 [...d.querySelectorAll('#toolCategories button')].find(b=>b.textContent==='Texto').click();assert.equal(d.querySelector('#proType').hidden,false);e.w.UnesEditor.updateLayer('text1',{locked:true});assert.equal(d.querySelector('#proType').hidden,true);assert.equal(d.querySelector('#proLine').disabled,true);
 [...d.querySelectorAll('#toolCategories button')].find(b=>b.textContent==='Generales').click();assert.equal(d.querySelector('#toolsGallery').hidden,false);e.click('#toolsGallery');assert.equal(galleryOpens,2);
 [...d.querySelectorAll('#toolCategories button')].find(b=>b.textContent==='Todas').click();d.querySelector('#toolSearch').value='whatsapp';d.querySelector('#toolSearch').dispatchEvent(new e.w.Event('input'));assert.match(d.querySelector('#toolResults').textContent,/2 herramientas/);await settle();e.dom.window.close();
});

test('Element catalog backgrounds insert behind existing layers with one undo step',async()=>{
 const e=await editor();e.w.eval(readFileSync(join(base,'icon-library.js'),'utf8'));await settle();const count=e.w.UnesEditor.document().layers.length;e.click('[data-type="background"]');e.click('[data-insert="bg-blue"]');assert.equal(e.latest().layers.length,count+1);assert.equal(e.latest().layers[0].name,'Fondo · Azul Crystal');assert.equal(e.latest().layers[1].id,'text1');e.click('#undoBtn');assert.equal(e.latest().layers.length,count);await settle();e.dom.window.close();
});


test('Lasso and rectangular tools select independent layers without editing or moving artwork',async()=>{
 const e=await editor(),w=e.w,E=w.UnesEditor,d=w.document;
 w.eval(readFileSync(join(base,'studio-shell.js'),'utf8'));await settle();
 w.eval(readFileSync(join(base,'selection-core.js'),'utf8'));w.eval(readFileSync(join(base,'design-tools.js'),'utf8'));await settle();
 const board=d.querySelector('#artboard'),surface=d.querySelector('#layerSurface');board.getBoundingClientRect=()=>({left:0,top:0,width:1920,height:1080});
 const before=JSON.stringify(E.document());e.click('#selectMarquee');
 e.pointer(surface,'pointerdown',90,90);e.pointer(surface,'pointermove',1250,450);e.pointer(surface,'pointerup',1250,450);
 assert.deepEqual(E.selection().map(l=>l.id).sort(),['image1','text1']);assert.equal(JSON.stringify(E.document()),before);assert.equal(e.saved.length,0);assert.equal(d.querySelector('.lasso-overlay'),null);
 e.click('#selectLasso');e.pointer(surface,'pointerdown',80,80);e.pointer(surface,'pointermove',800,80);e.pointer(surface,'pointermove',800,450);e.pointer(surface,'pointermove',80,450);e.pointer(surface,'pointerup',80,80);
 assert.equal(E.selection().length,1);assert.equal(E.selected().id,'text1');assert.equal(JSON.stringify(E.document()),before);
 w.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(surface.classList.contains('selection-tool-active'),false);assert.equal(E.selected().id,'text1');w.close();
});

test('Style copy and paste preserves geometry, creates one undo step and skips incompatible or locked layers',async()=>{
 const e=await editor(),w=e.w,E=w.UnesEditor;
 w.eval(readFileSync(join(base,'studio-shell.js'),'utf8'));await settle();w.eval(readFileSync(join(base,'design-tools.js'),'utf8'));await settle();
 E.addLayer({id:'second',type:'text',name:'Segundo',x:30,y:40,w:300,h:100,text:'Otro',color:'#ff0000',fontSize:30,weight:400});
 E.selectLayers(['text1']);e.click('#copyLayerStyle');E.selectLayers(['second','image1']);const before=E.document();e.click('#pasteLayerStyle');await settle();
 const after=E.document();assert.equal(after.layers.find(l=>l.id==='second').fontSize,70);assert.equal(after.layers.find(l=>l.id==='second').color,'#172b4c');assert.equal(after.layers.find(l=>l.id==='second').x,30);assert.equal(after.layers.find(l=>l.id==='second').text,'Otro');assert.deepEqual(after.layers.find(l=>l.id==='image1'),before.layers.find(l=>l.id==='image1'));
 e.click('#undoBtn');assert.deepEqual(E.document(),before);assert.throws(()=>E.updateLayers([{id:'locked',patch:{color:'#ffffff'}}]),/desbloqueadas/);await settle();w.close();
});

test('Appearance preferences persist across reload without changing artwork or brand',async()=>{
 const e=await editor(),w=e.w,E=w.UnesEditor,before=JSON.stringify(E.document()),logo=w.document.querySelector('.tecmi-brand-lockup').outerHTML;
 const homeHeader=w.document.createElement('header');homeHeader.className='home-header';w.document.body.append(homeHeader);
 w.eval(readFileSync(join(base,'appearance.js'),'utf8'));
 assert.equal(w.document.documentElement.dataset.smooth,'true');assert.equal(homeHeader.querySelector('[data-ui-smooth]'),null);
 const themeMenu=homeHeader.querySelector('.appearance-theme-menu'),summary=themeMenu.querySelector('summary');
 const select=w.document.querySelector('[data-ui-theme]');
 assert.equal(homeHeader.querySelector('select[data-ui-theme]'),null);
 assert.equal(themeMenu.querySelector('[aria-pressed="true"]').dataset.homeTheme,'light');
 summary.click();assert.equal(themeMenu.open,true);
 const dark=themeMenu.querySelector('[data-home-theme="dark"]');dark.click();e.click('[data-ui-smooth]');
 assert.equal(themeMenu.open,false);assert.equal(w.document.activeElement,summary);assert.equal(select.value,'dark');
 assert.equal(w.document.documentElement.dataset.theme,'dark');assert.equal(w.localStorage.getItem('tecmi-ui-theme'),'dark');assert.equal(w.document.documentElement.dataset.smooth,'false');assert.equal(w.localStorage.getItem('tecmi-ui-smooth'),'false');assert.equal(JSON.stringify(E.document()),before);assert.equal(w.document.querySelector('.tecmi-brand-lockup').outerHTML,logo);assert.equal(e.saved.length,0);
 select.value='graphite';select.dispatchEvent(new w.Event('change'));assert.equal(w.document.documentElement.dataset.theme,'dark');assert.equal(w.document.documentElement.dataset.palette,'graphite');assert.equal(w.document.documentElement.style.colorScheme,'dark');assert.equal(w.localStorage.getItem('tecmi-ui-theme'),'graphite');assert.equal(JSON.stringify(E.document()),before);assert.equal(w.document.querySelector('.tecmi-brand-lockup').outerHTML,logo);assert.equal(e.saved.length,0);
 assert.equal(themeMenu.querySelector('[aria-pressed="true"]').dataset.homeTheme,'graphite');assert.match(summary.textContent,/Grafito/);
 summary.click();
 dark.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(themeMenu.open,false);assert.equal(w.document.activeElement,summary);
 summary.click();
 w.document.body.dispatchEvent(new w.Event('pointerdown',{bubbles:true}));assert.equal(themeMenu.open,false);
 const view=()=>w.document.documentElement;
 E.setZoom(1.4);
 for(const [selector,value,key,prop] of [['[data-ui-text-size]','130','text','uiText'],['[data-ui-zoom-size]','125','zoom','uiZoom']]){
   const preference=homeHeader.querySelector(selector);preference.value=value;preference.dispatchEvent(new w.Event('change'));
   assert.equal(view().dataset[prop],value);assert.equal(w.localStorage.getItem('tecmi-ui-'+key),value);
   assert.equal(w.document.querySelector('.top-actions '+selector).value,value);
 }
 assert.equal(w.document.querySelector('#zoomLabel').textContent,'140%');assert.equal(JSON.stringify(E.document()),before);assert.equal(e.saved.length,0);
 Object.assign(view().dataset,{theme:'light',palette:'default',uiText:'100',uiZoom:'100',smooth:'true'});
 w.eval(readFileSync(join(base,'appearance.js'),'utf8'));
 assert.equal(view().dataset.theme,'dark');assert.equal(view().dataset.palette,'graphite');
 assert.equal(view().dataset.uiText,'130');assert.equal(view().dataset.uiZoom,'125');assert.equal(view().dataset.smooth,'false');
 select.value='light';select.dispatchEvent(new w.Event('change'));assert.equal(view().dataset.palette,'default');assert.equal(view().dataset.theme,'light');assert.equal(JSON.stringify(E.document()),before);w.close();
});

test('Drag coalesces pointer frames and flushes the final position before saving',async()=>{
 const e=await editor(),w=e.w,E=w.UnesEditor;let frame=null,scheduled=0;
 w.requestAnimationFrame=fn=>{scheduled++;frame=fn;return scheduled};w.cancelAnimationFrame=()=>{frame=null};
 const node=w.document.querySelector('.design-layer[data-id="text1"]');e.pointer(node,'pointerdown',0,0);const start=E.document().layers[0].x;
 e.pointer(node,'pointermove',10,10);e.pointer(node,'pointermove',20,20);assert.equal(scheduled,1);assert.equal(E.document().layers[0].x,start);
 e.pointer(node,'pointerup',20,20);await settle();assert.notEqual(E.document().layers[0].x,start);const moved=E.document().layers[0].x;assert.equal(e.latest().layers[0].x,moved);assert.equal(frame,null);
 e.click('#undoBtn');assert.equal(E.document().layers[0].x,start);await settle();w.close();
});


test('Tool icon gallery exposes background removal and QR first and opens the original photo controls',async()=>{
 const e=await editor(),w=e.w,d=w.document,E=w.UnesEditor,cutout='data:image/png;base64,Y3V0b3V0';let calls=0;
 w.UnesBackend={available:true,request:async(path)=>{assert.equal(path,'/images/remove-background');calls++;return{src:cutout}}};
 for(const f of ['pro-tools.js','photo-tools.js','brush-core.js','photo-brush.js','compact-ui.js','tool-browser.js'])w.eval(readFileSync(join(base,f),'utf8'));await settle();
 const tiles=[...d.querySelectorAll('#toolGallery .tool-tile')];assert.equal(tiles[0].getAttribute('aria-label'),'Abrir herramienta Quitar fondo');assert.equal(tiles[1].getAttribute('aria-label'),'Abrir herramienta Crear código QR');assert.ok(tiles.every(t=>t.querySelector('svg path')?.getAttribute('d')));
 E.selectLayers(['text1']);e.click('[data-tool="backgroundTools"]');assert.equal(d.querySelector('#toolPhotoPicker').hidden,false);assert.equal(calls,0);
 e.click('#toolPhotoPicker button[aria-label="Usar foto Foto"]');assert.equal(E.selected().id,'image1');assert.equal(d.querySelector('#backgroundTools').open,true);assert.equal(d.querySelector('#backgroundTools').closest('.tool-item').classList.contains('is-open'),true);assert.equal(d.querySelector('#toolPhotoPicker').hidden,true);
 e.click('#removePhotoBackground');await settle();assert.equal(calls,1);assert.equal(E.document().layers[1].src,cutout);assert.equal(E.document().layers[1].originalSrc,asset);e.click('#restorePhotoBackground');await settle();assert.equal(E.document().layers[1].src,asset);
 d.querySelector('#backgroundTools').closest('.tool-item').querySelector('.tool-gallery-back').click();
 await settle();w.close();
});

test('QR gallery card opens the generator and inserts an editable square code without a provider',async()=>{
 const e=await editor(),w=e.w,d=w.document;w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.HTMLCanvasElement.prototype.toDataURL=()=>asset;
 for(const f of ['vendor/qrcode.js','vendor/qrcode_UTF8.js','pro-tools.js','photo-tools.js','tool-browser.js'])w.eval(readFileSync(join(base,f),'utf8'));await settle();
 e.click('[data-tool="addQr"]');assert.equal(d.querySelector('#qrValue').closest('dialog').open,true);e.change('#qrValue','https://unes.edu.mx');e.click('#applyQr');await settle();const qr=e.latest().layers.at(-1);assert.equal(qr.qr.value,'https://unes.edu.mx');assert.equal(qr.w,qr.h);assert.equal(qr.type,'image');w.close();
});

test('Selection commands register separate gallery icons and category and word filters preserve the canvas',async()=>{
 const e=await editor(),w=e.w,d=w.document,E=w.UnesEditor;w.eval(readFileSync(join(base,'studio-shell.js'),'utf8'));await settle();w.eval(readFileSync(join(base,'pro-tools.js'),'utf8'));w.eval(readFileSync(join(base,'photo-tools.js'),'utf8'));await settle();w.eval(readFileSync(join(base,'tool-browser.js'),'utf8'));w.eval(readFileSync(join(base,'selection-core.js'),'utf8'));w.eval(readFileSync(join(base,'design-tools.js'),'utf8'));await settle();const before=JSON.stringify(E.document());
 const lazo=d.querySelector('[aria-label="Abrir herramienta Lazo"]');assert.ok(lazo.querySelector('svg'));lazo.click();assert.equal(d.querySelector('#selectLasso').getAttribute('aria-pressed'),'true');assert.equal(lazo.getAttribute('aria-pressed'),'true');
 [...d.querySelectorAll('#toolCategories button')].find(b=>b.textContent==='Selección').click();assert.equal(d.querySelectorAll('#toolGallery .tool-tile:not([hidden])').length,7);assert.equal(d.querySelector('[data-tool="backgroundTools"]').hidden,true);
 d.querySelector('#toolSearch').value='cuentagotas';d.querySelector('#toolSearch').dispatchEvent(new w.Event('input'));assert.equal(d.querySelectorAll('#toolGallery .tool-tile:not([hidden])').length,1);assert.equal(JSON.stringify(E.document()),before);assert.equal(e.saved.length,0);w.close();
});


test('Effects panel sits below Tools and applies outlines and shadows to a selection with undo',async()=>{
 const e=await editor(),w=e.w,d=w.document,E=w.UnesEditor;
 w.eval(readFileSync(join(base,'effects.js'),'utf8'));await settle();assert.equal(d.querySelector('[data-panel=tools]').nextElementSibling.dataset.panel,'effects');
 e.click('[data-panel=effects]');assert.ok(d.querySelector('#panel-effects').classList.contains('active'));assert.equal(d.querySelector('#outlineFields').disabled,true);
 E.selectLayers(['text1','image1','locked']);const before=E.document();d.querySelector('#effectOutlineEnabled').checked=true;e.change('#effectOutlineWidth','7');e.change('#effectOutlineColor','#ffffff');e.click('#effectApplyOutline');await settle();
 assert.equal(E.document().layers[0].outline.width,7);assert.equal(E.document().layers[1].outline.width,7);assert.equal(E.document().layers[2].outline,undefined);assert.equal(E.document().layers[0].x,before.layers[0].x);assert.equal(d.querySelector('.design-layer[data-id="image1"] .layer-outline'),null);assert.ok(d.querySelector('.design-layer[data-id="image1"] .image-silhouette'));const textNode=d.querySelector('.design-layer[data-id="text1"]');assert.ok(Math.abs(parseFloat(textNode.querySelector('.text-content').style.webkitTextStroke)-14*parseFloat(textNode.style.width)/before.layers[0].w)<.0001);
 e.click('[data-shadow-preset=soft]');await settle();assert.equal(E.document().layers[0].shadow.enabled,true);assert.equal(E.document().layers[0].outline.width,7);e.click('#undoBtn');await settle();assert.equal(E.document().layers[0].shadow,undefined);assert.equal(E.document().layers[0].outline.width,7);E.selectLayers(['text1','image1']);e.click('#effectRemoveOutline');await settle();assert.equal(E.document().layers[0].outline,undefined);w.close();
});

test('Outlines validate at the project boundary and render in PNG, JPEG, PDF and server previews',async()=>{
 const seed=project();seed.layers[0].outline={enabled:true,color:'#ff0000',width:4,opacity:.5};seed.layers[1].outline={enabled:true,color:'#ffffff',width:5,opacity:1};assert.ok(Core.validProject(seed));const bad=structuredClone(seed);bad.layers[0].outline.width=-1;assert.equal(Core.validProject(bad),false);bad.layers[0].outline.width=51;assert.equal(Core.validProject(bad),false);bad.layers[0].outline.width=1;bad.layers[0].outline.color='red';assert.equal(Core.validProject(bad),false);
 const e=await editor(seed),strokes=[],text=[];e.ctx.stroke=()=>strokes.push({width:e.ctx.lineWidth,color:e.ctx.strokeStyle});e.ctx.strokeText=(line)=>text.push({line,width:e.ctx.lineWidth,color:e.ctx.strokeStyle});
 for(const format of ['png','jpeg','pdf']){e.change('#exportFormat',format);e.click('#downloadExport');await settle();await settle();await settle();}
 assert.equal(strokes.length,0);const outlines=e.exports.filter(blob=>blob.type==='image/svg+xml');assert.equal(outlines.length,3);assert.match(await outlines[0].text(),/feMorphology/);assert.equal(text.length,3);assert.equal(text[0].width,8);assert.equal(e.exports.filter(blob=>blob.type!=='image/svg+xml').length,3);
 const svg=require('../server/preview.cjs').preview(seed,()=>null);assert.match(svg,/paint-order="stroke fill"/);assert.match(svg,/stroke="#ff0000"/);assert.match(svg,/operator="dilate" radius="5"/);assert.match(svg,/stroke-opacity="0.5"/);e.w.close();
});


test('Transparent image outlines follow alpha, preserve source bytes and keep crop and photo tools accessible',async()=>{
 const seed=project();seed.layers[1].outline={enabled:true,color:'#ff0000',width:10,opacity:.6};seed.layers[1].crop={x:.7,y:.2,zoom:2,sourceWidth:1000,sourceHeight:500};seed.layers[1].rotation=25;
 const e=await editor(seed),w=e.w,d=w.document,before=JSON.stringify(w.UnesEditor.document());const layer=d.querySelector('.design-layer[data-id="image1"]');assert.ok(layer.querySelector('img'));assert.equal(layer.querySelector('img').getAttribute('src'),asset);assert.ok(layer.querySelector('.image-silhouette svg')===null);assert.ok(layer.querySelector('feMorphology'));assert.equal(layer.querySelector('.layer-outline'),null);assert.equal(layer.style.overflow,'visible');assert.equal(JSON.stringify(w.UnesEditor.document()),before);
 const P=require('../dist/pro-core.js'),l=seed.layers[1],svg=P.silhouetteSvg(l,asset),bounds=Core.mediaRect(1000,500,l.w,l.h,'cover',l.crop);assert.match(svg,new RegExp('x="'+(-bounds.sx*l.w/bounds.sw)+'"'));assert.match(svg,/operator="out" result="edge"/);assert.match(svg,/flood-opacity="0.6"/);assert.ok(svg.includes(asset));const qr={...l,qr:{}};assert.equal(P.silhouetteImage(qr),false);w.close();
});


test('Effect sliders preview without saving, retain focus and commit one undoable change per drag',async()=>{
 const e=await editor(),w=e.w,d=w.document,E=w.UnesEditor;w.eval(readFileSync(join(base,'effects.js'),'utf8'));await settle();E.selectLayers(['text1']);const before=JSON.stringify(E.document()),range=d.querySelector('#effectOutlineWidthRange');range.focus();
 for(const value of ['6','12','20']){range.value=value;range.dispatchEvent(new w.Event('input',{bubbles:true}));assert.equal(JSON.stringify(E.document()),before);assert.equal(e.saved.length,0);assert.equal(d.activeElement,range)}
 assert.equal(d.querySelector('#effectOutlineWidth').value,'20');assert.ok(d.querySelector('.design-layer[data-id="text1"] .text-content').style.webkitTextStroke);range.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();assert.equal(E.document().layers[0].outline.width,20);assert.equal(e.saved.length,1);
 e.click('#undoBtn');await settle();assert.equal(JSON.stringify(E.document()),before);assert.equal(d.querySelector('#undoBtn').disabled,true);w.close();
});

test('Effect slider cancellation and selection changes restore the original preview without modifying photographs',async()=>{
 const seed=project();seed.layers[1].outline={enabled:true,color:'#ffffff',width:6,opacity:1};const e=await editor(seed),w=e.w,d=w.document,E=w.UnesEditor;w.eval(readFileSync(join(base,'effects.js'),'utf8'));await settle();E.selectLayers(['image1']);const before=JSON.stringify(E.document()),range=d.querySelector('#effectOutlineWidthRange'),image=d.querySelector('.design-layer[data-id="image1"] img');range.value='25';range.dispatchEvent(new w.Event('input',{bubbles:true}));assert.equal(d.querySelector('.design-layer[data-id="image1"] img'),image);assert.equal(JSON.stringify(E.document()),before);
 range.dispatchEvent(new w.Event('pointercancel',{bubbles:true}));assert.equal(range.value,'6');assert.equal(e.saved.length,0);assert.equal(JSON.stringify(E.document()),before);
 range.value='35';range.dispatchEvent(new w.Event('input',{bubbles:true}));w.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(range.value,'6');assert.equal(E.selected().id,'image1');assert.equal(JSON.stringify(E.document()),before);
 range.value='40';range.dispatchEvent(new w.Event('input',{bubbles:true}));E.selectLayers(['text1']);range.dispatchEvent(new w.Event('change',{bubbles:true}));assert.equal(JSON.stringify(E.document()),before);assert.equal(e.saved.length,0);w.close();
});


async function selectionTools(e){e.w.eval(readFileSync(join(base,'studio-shell.js'),'utf8'));await settle();for(const f of ['selection-core.js','design-tools.js'])e.w.eval(readFileSync(join(base,f),'utf8'));await settle();e.w.document.querySelector('#artboard').getBoundingClientRect=()=>({left:0,top:0,width:1920,height:1080});}

test('Default mouse drag draws a selection rectangle over empty space and the page background',async()=>{
 const seed=project();seed.layers.unshift({id:'page',type:'rect',name:'Fondo azul',isBackground:true,x:1e-12,y:-1e-12,w:1920,h:1080,color:'#2563eb',visible:true,locked:false,opacity:1});const e=await editor(seed),w=e.w,E=w.UnesEditor,d=w.document;await selectionTools(e);const before=JSON.stringify(E.document()),bg=d.querySelector('.design-layer[data-id="page"]');
 e.pointer(bg,'pointerdown',70,70);e.pointer(bg,'pointermove',1250,500);assert.ok(d.querySelector('#stageWrap > .lasso-overlay polygon').getAttribute('points'));e.pointer(bg,'pointerup',1250,500);assert.deepEqual(E.selection().map(l=>l.id).sort(),['image1','text1']);assert.equal(JSON.stringify(E.document()),before);assert.equal(e.saved.length,0);assert.equal(d.querySelector('#selectMove').getAttribute('aria-pressed'),'true');assert.equal(d.querySelector('.lasso-overlay'),null);w.close();
});

test('Default selection can begin outside the artboard, cancel safely and add or subtract with modifiers',async()=>{
 const e=await editor(),w=e.w,E=w.UnesEditor,d=w.document;await selectionTools(e);const stage=d.querySelector('#stageWrap'),before=JSON.stringify(E.document());
 const pointer=(type,x,y,extras={})=>{const event=new w.Event(type,{bubbles:true});Object.assign(event,{button:0,pointerId:5,clientX:x,clientY:y,...extras});stage.dispatchEvent(event)};
 E.selectLayers(['text1']);pointer('pointerdown',1250,90,{shiftKey:true});pointer('pointermove',905,450);pointer('pointerup',905,450);assert.deepEqual(E.selection().map(l=>l.id).sort(),['image1','text1']);
 pointer('pointerdown',1250,90,{altKey:true});pointer('pointermove',905,450);pointer('pointerup',905,450);assert.deepEqual(E.selection().map(l=>l.id),['text1']);
 pointer('pointerdown',-40,-40);pointer('pointermove',1250,500);pointer('pointercancel',1250,500);assert.deepEqual(E.selection().map(l=>l.id),['text1']);assert.equal(d.querySelector('.lasso-overlay'),null);
 pointer('pointerdown',-40,-40);pointer('pointermove',1250,500);d.querySelector('#projectName').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.deepEqual(E.selection().map(l=>l.id),['text1']);assert.equal(d.querySelector('.lasso-overlay'),null);
 pointer('pointerdown',1250,500);pointer('pointermove',-40,-40);pointer('pointerup',-40,-40);assert.deepEqual(E.selection().map(l=>l.id).sort(),['image1','text1']);assert.equal(JSON.stringify(E.document()),before);assert.equal(e.saved.length,0);w.close();
});

test('Default marquee keeps ordinary layer and multi-selection dragging intact',async()=>{
 const e=await editor(),w=e.w,E=w.UnesEditor,d=w.document;await selectionTools(e);E.selectLayers(['text1','image1']);const before=E.document(),node=d.querySelector('.design-layer[data-id="text1"]');e.pointer(node,'pointerdown',0,0);e.pointer(node,'pointermove',20,20);e.pointer(node,'pointerup',20,20);await settle();const after=E.document(),dx=after.layers[0].x-before.layers[0].x;assert.notEqual(dx,0);assert.ok(Math.abs(after.layers[1].x-before.layers[1].x-dx)<1e-8);assert.equal(d.querySelector('.lasso-overlay'),null);e.click('#undoBtn');await settle();assert.deepEqual(E.document(),before);w.close();
});

async function textStudio(e){e.w.structuredClone=structuredClone;e.w.eval(readFileSync(join(base,'effects.js'),'utf8'));e.w.eval(readFileSync(join(base,'text-studio.js'),'utf8'));await settle()}
test('Creative presets insert native editable text and finish changes preserve content, geometry and undo',async()=>{
 const e=await editor();await textStudio(e);const E=e.w.UnesEditor,d=e.w.document;
 assert.equal(d.querySelectorAll('#creativeTextPresets button').length,8);e.click('[aria-label="Insertar texto Pop 3D"]');await settle();let l=E.document().layers.at(-1);assert.equal(l.type,'text');assert.equal(l.text,'APRENDE');assert.equal(l.text3d.depth,12);assert.equal(l.gradient,'#fb923c');const id=l.id;
 const node=d.querySelector('.design-layer[data-id="'+id+'"]');assert.equal(node.querySelector('.text-depth').getAttribute('aria-hidden'),'true');assert.equal(node.querySelector('.text-content').style.webkitTextFillColor,'transparent');node.dispatchEvent(new e.w.MouseEvent('dblclick',{bubbles:true}));const edit=node.querySelector('.text-content');edit.textContent='MI UNIVERSIDAD';edit.dispatchEvent(new e.w.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true}));await settle();assert.equal(E.selected().text,'MI UNIVERSIDAD');
 const before=JSON.stringify(E.document());e.change('#textDepth','22');await settle();assert.equal(E.selected().text3d.depth,22);assert.equal(E.selected().text,'MI UNIVERSIDAD');assert.equal(E.selected().x,l.x);e.click('#undoBtn');await settle();assert.equal(JSON.stringify(E.document()),before);E.selectLayers([id]);
 e.change('#textStylePreset','ocean');e.click('#applyTextPreset');await settle();assert.equal(E.selected().text3d,undefined);assert.equal(E.selected().gradient,'#1d4ed8');assert.equal(E.selected().text,'MI UNIVERSIDAD');E.selectLayers(['image1']);assert.equal(d.querySelector('#creativeTextFields').disabled,true);e.w.close();
});
test('Text volume rejects invalid data and gradients and depth reach SVG and raster exports',async()=>{
 const seed=project(),P=require('../dist/pro-core.js');Object.assign(seed.layers[0],{gradient:'#ff0000',gradientOptions:{angle:90,startOpacity:.8,endOpacity:1},text3d:{enabled:true,color:'#123456',depth:5,angle:90,skew:-12}});assert.equal(Core.validProject(seed),true);
 for(const [key,value] of [['depth',41],['depth',NaN],['angle',181],['skew',31],['color','url(x)']]){const bad=structuredClone(seed);bad.layers[0].text3d[key]=value;assert.equal(Core.validProject(bad),false)}const nonText=structuredClone(seed);nonText.layers[1].text3d=seed.layers[0].text3d;assert.equal(Core.validProject(nonText),false);
 const svg=require('../server/preview.cjs').preview(seed,()=>asset);assert.match(svg,/linearGradient id="tg0"/);assert.match(svg,/skewX\(-12\)/);assert.match(svg,/fill="#123456"/);assert.equal(P.textSteps(seed.layers[0]).length,5);
 const e=await editor(seed),calls=[],gradients=[];e.ctx.transform=(...a)=>calls.push(['transform',...a]);e.ctx.fillText=(...a)=>calls.push(['text',e.ctx.fillStyle,...a]);e.ctx.createLinearGradient=(...points)=>({addColorStop:(...stop)=>gradients.push({points,stop})});e.click('#downloadExport');await settle();await settle();assert.ok(calls.some(c=>c[0]==='transform'));assert.ok(calls.some(c=>c[0]==='text'&&c[1]==='#123456'));assert.ok(gradients.length>=2);e.w.close();
});

test('Creative text catalog drags only one native layer to the drop point without adding a background',async()=>{
 const e=await editor();await textStudio(e);e.w.eval(readFileSync(join(base,'icon-library.js'),'utf8'));await settle();const E=e.w.UnesEditor,before=JSON.stringify(E.document()),data=transfer(),point=stagePoint(e,.6,.6);e.click('[data-type="text"]');dragEvent(e.w,e.w.document.querySelector('[data-insert="creative-crystal"]'),'dragstart',data);dragEvent(e.w,e.w.document.querySelector('#stageWrap'),'drop',data,point.x,point.y);await settle();const doc=E.document(),l=doc.layers.at(-1);assert.equal(doc.layers.length,4);assert.equal(l.type,'text');assert.equal(l.text,'EL FUTURO');assert.ok(Math.abs(l.x+l.w/2-doc.width*.6)<1e-6);assert.equal(l.gradientOptions.angle,90);e.click('#undoBtn');await settle();assert.equal(JSON.stringify(E.document()),before);e.w.close();
});

 test('Curved text schema and shared geometry support arcs, reversed curves, circles and graphemes',()=>{
 const P=require('../dist/pro-core.js'),seed=project(),l=seed.layers[0];l.text='UNES 💙';l.textCurve={mode:'arc',amount:65};assert.equal(Core.validProject(seed),true);const a=P.curveLayout(l),reversed=P.curveLayout({...l,textCurve:{mode:'arc',amount:-65}});assert.equal(a.glyphs.length,6);assert.equal(a.glyphs[0].rotation,-reversed.glyphs[0].rotation);assert.ok(a.glyphs.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));assert.ok(a.glyphs[0].y>a.glyphs[2].y);
 const circle=P.curveLayout({...l,textCurve:{mode:'circle',amount:100}});assert.ok(circle.glyphs.some(p=>p.rotation<0)&&circle.glyphs.some(p=>p.rotation>0));assert.equal(P.curved({...l,textCurve:{mode:'arc',amount:0}}),false);
 for(const bad of [{mode:'wave',amount:20},{mode:'arc',amount:101},{mode:'arc',amount:NaN}]){l.textCurve=bad;assert.equal(Core.validProject(seed),false)}delete l.textCurve;seed.layers[1].textCurve={mode:'arc',amount:50};assert.equal(Core.validProject(seed),false);
 });
 test('Canvas curve slider previews without saving, cancels and commits one undoable change while preserving text finishes',async()=>{
 const e=await editor();await textStudio(e);const E=e.w.UnesEditor,w=e.w,d=w.document;E.selectLayers(['text1']);e.change('#textCurveMode','arc');await settle();assert.equal(E.selected().textCurve.amount,50);assert.ok(d.querySelector('.curved-text-art'));const before=JSON.stringify(E.document()),saves=e.saved.length,range=d.querySelector('#textCurveAmount');
 range.value='80';range.dispatchEvent(new w.Event('input',{bubbles:true}));range.value='90';range.dispatchEvent(new w.Event('input',{bubbles:true}));assert.equal(JSON.stringify(E.document()),before);assert.equal(e.saved.length,saves);range.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(range.value,'50');assert.equal(JSON.stringify(E.document()),before);
 range.value='-75';range.dispatchEvent(new w.Event('input',{bubbles:true}));range.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();assert.equal(E.selected().textCurve.amount,-75);assert.equal(e.saved.length,saves+1);e.click('#undoBtn');await settle();assert.equal(JSON.stringify(E.document()),before);E.selectLayers(['text1']);
 E.updateLayer('text1',{gradient:'#ff0000',text3d:{enabled:true,color:'#123456',depth:5,angle:45,skew:8}});const node=d.querySelector('.design-layer[data-id="text1"]');assert.ok(node.querySelector('mask'));assert.ok(node.querySelector('use[fill="#123456"]'));node.dispatchEvent(new w.MouseEvent('dblclick',{bubbles:true}));const edit=node.querySelector('.text-content');assert.equal(edit.getAttribute('contenteditable'),'true');edit.textContent='Texto curvo editable';edit.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true}));await settle();assert.equal(E.selected().text,'Texto curvo editable');assert.equal(E.selected().gradient,'#ff0000');assert.equal(E.selected().text3d.depth,5);assert.ok(d.querySelector('.curved-text-art').textContent.includes('Texto curvo editable'));
 e.change('#textCurveMode','straight');await settle();assert.equal(E.selected().textCurve,undefined);assert.equal(d.querySelector('.curved-text-art'),null);assert.equal(E.selected().text3d.depth,5);w.close();
 });
 test('Curved text gradients, extrusion and outlines reach SVG and all raster export formats',async()=>{
 const seed=project(),l=seed.layers[0];Object.assign(l,{textCurve:{mode:'circle',amount:100},gradient:'#ff0000',text3d:{enabled:true,color:'#123456',depth:3,angle:45,skew:5},outline:{enabled:true,color:'#ffffff',width:2,opacity:1}});const svg=require('../server/preview.cjs').preview(seed,()=>asset);assert.match(svg,/curved0-glyphs/);assert.match(svg,/<mask/);assert.match(svg,/skewX\(5\)/);assert.match(svg,/fill="#123456"/);
 const e=await editor(seed),calls=[];e.ctx.transform=()=>{};e.ctx.strokeText=(...a)=>calls.push(['stroke',...a]);e.ctx.fillText=(...a)=>calls.push(['fill',...a]);for(const format of ['png','jpeg','pdf']){e.change('#exportFormat',format);e.click('#downloadExport');await settle();await settle();await settle()}assert.equal(e.exports.length,3);assert.ok(calls.some(c=>c[0]==='stroke'));assert.ok(calls.filter(c=>c[0]==='fill').length>=l.text.length*3*4);e.w.close();
 });

async function projectTools(e,factory=new IDBFactory()){const w=e.w;w.TextEncoder=TextEncoder;w.indexedDB=factory;w.UnesBackend={available:false};w.eval(readFileSync(join(base,'project-core.js'),'utf8'));w.eval(readFileSync(join(base,'archive.js'),'utf8'));for(const module of ['project-pages.js','project-tools.js','component-library.js'])w.eval(readFileSync(join(base,module),'utf8'));await settle();await settle();return factory}
async function until(check){for(let i=0;i<80;i++){if(check())return;await new Promise(r=>setTimeout(r,5))}assert.ok(check(),'Expected asynchronous UI state')}
test('Page strip preserves edits on both pages, duplicates independently and deletion can be undone',async()=>{
 const e=await editor();await projectTools(e);const E=e.w.UnesEditor,d=e.w.document,before=JSON.stringify(E.document());assert.equal(d.querySelectorAll('.project-page-tab').length,1);[...d.querySelectorAll('#pageCommands button')].find(b=>b.textContent==='Duplicar página').click();await settle();const second=E.document().pageId,id=E.document().layers[0].id;E.updateLayer(id,{text:'Página dos'});d.querySelector('[data-page-id="page-1"]').click();await settle();assert.equal(E.document().layers[0].text,'Texto inicial');E.updateLayer('text1',{text:'Portada editada'});d.querySelector('[data-page-id="'+second+'"]').click();await settle();assert.equal(E.document().layers[0].text,'Página dos');assert.equal(E.document().pages[0].layers[0].text,'Portada editada');e.click('#deletePage');await settle();assert.equal(Core.projectPages(E.document()).length,1);e.click('#undoBtn');await settle();assert.equal(Core.projectPages(E.document()).length,2);assert.notEqual(JSON.stringify(E.document()),before);e.w.close();
});
test('Frame controls keep original pixels and effects, replace photo inside same geometry and undo replacement',async()=>{
 const e=await editor();await projectTools(e);const E=e.w.UnesEditor,d=e.w.document;E.selectLayers(['image1']);e.change('#frameShape','circle');await settle();let l=E.selected();assert.equal(l.src,asset);assert.equal(l.mask.shape,'circle');assert.equal(l.fit,'cover');assert.ok(d.querySelector('.image-mask').style.clipPath.includes('ellipse'));E.updateLayer(l.id,{outline:{enabled:true,color:'#ffffff',width:5,opacity:1}});assert.ok(d.querySelector('.image-silhouette .image-mask'));
 const before=JSON.stringify(E.document()),photo='data:image/png;base64,YW5vdGhlcg==';await E.replaceFrameImage(l.id,{type:'image',url:photo});await settle();l=E.selected();assert.equal(l.src,photo);assert.equal(l.x,900);assert.equal(l.w,300);assert.equal(l.mask.shape,'circle');assert.equal(l.outline.width,5);e.click('#undoBtn');await settle();assert.equal(JSON.stringify(E.document()),before);E.selectLayers(['image1']);e.change('#frameShape','none');await settle();assert.equal(E.selected().mask,undefined);assert.equal(E.selected().src,asset);e.w.close();
});
test('Component library persists offline and inserts native independently editable groups without page background',async()=>{
 const factory=new IDBFactory(),e=await editor();await projectTools(e,factory);const E=e.w.UnesEditor,d=e.w.document;E.selectLayers(['text1','image1']);d.querySelector('#componentName').value='Mi contacto';e.click('#saveComponent');await until(()=>d.querySelector('#componentList strong')?.textContent==='Mi contacto');const firstCount=E.document().layers.length;d.querySelector('#componentList button').click();await until(()=>E.document().layers.length===firstCount+2);const added=E.document().layers.slice(-2);assert.ok(added.every(l=>l.groupId===added[0].groupId));assert.equal(added[0].type,'text');assert.equal(added[1].src,asset);E.updateLayer(added[0].id,{text:'Contacto editado'});assert.equal(E.document().layers[0].text,'Texto inicial');const e2=await editor();await projectTools(e2,factory);e2.click('#refreshComponents');await until(()=>e2.w.document.querySelector('#componentList strong')?.textContent==='Mi contacto');e.w.close();e2.w.close();
});
test('All-pages PDF and image ZIP export inactive pages in order without modifying the active project',async()=>{
 const P=require('../dist/project-core.js'),seed=P.addPage(project(),true);seed.layers[0].text='Segunda';const e=await editor(seed);await projectTools(e);const before=JSON.stringify(e.w.UnesEditor.document());e.change('#exportScope','all');e.change('#exportFormat','pdf');e.click('#downloadExport');await until(()=>e.exports.length===1);const pdf=await e.exports[0].text();assert.match(pdf,/\/Count 2/);assert.equal(JSON.stringify(e.w.UnesEditor.document()),before);e.change('#exportFormat','png');e.click('#downloadExport');await until(()=>e.exports.length===2);const zip=Buffer.from(await e.exports[1].arrayBuffer());assert.equal(e.exports[1].type,'application/zip');assert.equal(zip.readUInt16LE(zip.length-12),2);assert.equal(JSON.stringify(e.w.UnesEditor.document()),before);assert.equal(e.saved.length,0);await until(()=>!e.w.document.querySelector('#downloadExport').disabled);e.change('#exportFormat','jpeg');e.click('#downloadExport');await until(()=>e.exports.length===3);assert.equal(e.exports[2].type,'application/zip');assert.equal(JSON.stringify(e.w.UnesEditor.document()),before);e.w.close();
});

test('Dragging an internal photo onto a frame replaces it even when the browser also supplies a file',async()=>{
 const seed=project();seed.layers[1].mask={shape:'circle',roundness:20};const e=await editor(seed),w=e.w,d=w.document,data=transfer([new w.File(['image'],'photo.png',{type:'image/png'})]),src='data:image/png;base64,YW5vdGhlcg==';data.setData('application/x-tecmi-designer',JSON.stringify({kind:'resource',asset:{type:'image',name:'Nueva foto',url:src}}));const before=w.UnesEditor.document().layers.length,node=d.querySelector('.design-layer[data-id="image1"]');dragEvent(w,node,'drop',data,0,0);await settle();await settle();assert.equal(w.UnesEditor.document().layers.length,before);assert.equal(w.UnesEditor.document().layers[1].src,src);assert.equal(w.UnesEditor.document().layers[1].mask.shape,'circle');w.close();
});
const blockSeed=()=>{const d=project();d.layers[0].groupId=d.layers[1].groupId='group-a';return d};
test('Layer blocks search text content and select individual group members without changing the project',async t=>{
 const seed=blockSeed(),e=await editor(seed,async()=>seed,true),w=e.w;t.after(()=>w.close());const before=JSON.stringify(w.UnesEditor.document());
 assert.equal(w.document.querySelectorAll('.layer-group-block').length,1);assert.equal(w.document.querySelectorAll('.layer-block').length,1);
 e.click('.layer-group-pick');assert.equal(w.UnesEditor.selection().length,2);e.click('.layer-group-expand');assert.equal(w.document.querySelectorAll('.layer-block').length,3);
 e.click('.layer-block[data-id="text1"] .layer-block-pick');assert.deepEqual([...w.UnesEditor.selection()].map(l=>l.id),['text1']);
 const search=w.document.querySelector('#layerBlockSearch');search.value='texto inicial';search.dispatchEvent(new w.Event('input'));assert.equal(w.document.querySelectorAll('.layer-block').length,1);assert.equal(w.document.querySelector('.layer-block').dataset.id,'text1');assert.equal(JSON.stringify(w.UnesEditor.document()),before);assert.equal(e.saved.length,0);
 e.click('#layerBlockAll');assert.deepEqual([...w.UnesEditor.selection()].map(l=>l.id),['text1']);e.click('#layerBlockClear');assert.equal(w.UnesEditor.selection().length,0);
});
test('Layer blocks rename with undo, respect locks and edit grouped text directly without ungrouping',async t=>{
 const seed=blockSeed(),e=await editor(seed,async()=>seed,true),w=e.w;t.after(()=>w.close());
 e.click('.layer-group-expand');e.click('.layer-block[data-id="text1"] .layer-block-pick');e.click('#layerBlockRename');
 const name=w.document.querySelector('.layer-block-name');name.value='Nuevo título';name.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));await settle();assert.equal(w.UnesEditor.document().layers[0].name,'Nuevo título');e.click('#undoBtn');assert.equal(w.UnesEditor.document().layers[0].name,'Título');
 w.UnesEditor.selectLayers(['text1'],{individual:true});e.click('#layerBlockEdit');const input=w.document.querySelector('.layer-block-text-input');assert.ok(input);input.value='Contenido actualizado';e.click('.layer-block-text-save');await settle();
 assert.equal(w.UnesEditor.document().layers[0].text,'Contenido actualizado');assert.equal(w.UnesEditor.document().layers[0].groupId,'group-a');assert.deepEqual(JSON.parse(JSON.stringify(w.UnesEditor.document().layers[1])),seed.layers[1]);e.click('#undoBtn');assert.equal(w.UnesEditor.document().layers[0].text,'Texto inicial');
 e.click('.layer-block[data-id="locked"] .layer-block-pick');assert.equal(w.document.querySelector('#layerBlockRename').disabled,true);assert.equal(w.document.querySelector('#layerBlockEdit').disabled,true);e.click('.layer-block[data-id="locked"] .layer-block-lock');assert.equal(w.UnesEditor.document().layers.find(l=>l.id==='locked').locked,false);
});

test('Canvas Enter opens a text caret without stealing Enter from controls, dialogs or multi-selection',async t=>{
 const e=await editor(),w=e.w,d=w.document,E=w.UnesEditor;t.after(()=>w.close());
 const stage=d.querySelector('#stageWrap');stage.tabIndex=0;
 const enter=target=>target.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
 E.selectLayers(['text1']);d.querySelector('#projectName').focus();enter(d.querySelector('#projectName'));
 assert.equal(E.editing,false);
 stage.focus();E.selectLayers(['text1','image1']);enter(stage);assert.equal(E.editing,false);
 E.selectLayers(['text1']);stage.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true,cancelable:true}));assert.equal(E.editing,false);
 d.querySelector('#exportBackdrop').hidden=false;enter(stage);assert.equal(E.editing,false);
 d.querySelector('#exportBackdrop').hidden=true;
 const dialog=d.createElement('dialog');dialog.open=true;d.body.append(dialog);enter(stage);assert.equal(E.editing,false);dialog.remove();
 stage.focus();enter(stage);
 const field=d.querySelector('.design-layer[data-id="text1"] [contenteditable="true"]');assert.ok(field);assert.equal(d.activeElement,field);
 const before=E.document();field.textContent='Texto escrito en el lienzo';field.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true}));await settle();
 assert.equal(E.document().layers[0].text,'Texto escrito en el lienzo');e.click('#undoBtn');assert.deepEqual(E.document(),before);
});

test('Editing curved gradient text makes its caret visible and restores all finishes on cancel and undo',async t=>{
 const seed=project();Object.assign(seed.layers[0],{gradient:'#ff3355',textCurve:{mode:'arc',amount:50},text3d:{enabled:true,color:'#123456',depth:8,angle:45,skew:8}});
 const e=await editor(seed),w=e.w,d=w.document,E=w.UnesEditor;t.after(()=>w.close());
 const before=E.document(),node=()=>d.querySelector('.design-layer[data-id="text1"]');
 assert.ok(node().querySelector('.curved-text-art'));
 assert.equal(E.editText('text1'),true);
 let field=node().querySelector('[contenteditable="true"]');assert.ok(field);
 assert.notEqual(field.style.opacity,'0');assert.notEqual(field.style.webkitTextFillColor,'transparent');
 assert.equal(node().querySelector('.curved-text-art'),null);assert.equal(node().querySelector('.text-depth'),null);
 field.textContent='Cancelar este cambio';field.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 assert.deepEqual(E.document(),before);assert.ok(node().querySelector('.curved-text-art'));
 E.editText('text1');field=node().querySelector('[contenteditable="true"]');field.textContent='Título actualizado';field.dispatchEvent(new w.FocusEvent('blur'));await settle();
 const next=E.document();assert.equal(next.layers[0].text,'Título actualizado');
 for(const key of ['gradient','textCurve','text3d'])assert.deepEqual(next.layers[0][key],before.layers[0][key]);
 assert.ok(node().querySelector('.curved-text-art'));e.click('#undoBtn');assert.deepEqual(E.document(),before);
});

test('Canvas text paste stays plain text and IME confirmation does not prematurely finish editing',async t=>{
 const e=await editor(),w=e.w,d=w.document,E=w.UnesEditor;t.after(()=>w.close());const before=E.document();
 E.editText('text1');const field=d.querySelector('[contenteditable="true"]');
 const paste=new w.Event('paste',{bubbles:true,cancelable:true});Object.defineProperty(paste,'clipboardData',{value:{getData:type=>type==='text/plain'?'<b>Hola 👋</b>':'<b>HTML no permitido</b>'}});field.dispatchEvent(paste);
 assert.equal(paste.defaultPrevented,true);assert.equal(field.textContent,'<b>Hola 👋</b>');assert.equal(field.querySelector('b'),null);
 const nativeUndo=new w.KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true,cancelable:true});field.dispatchEvent(nativeUndo);assert.equal(nativeUndo.defaultPrevented,false);assert.deepEqual(E.document(),before);assert.equal(field.getAttribute('contenteditable'),'true');
 field.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,isComposing:true,bubbles:true,cancelable:true}));assert.equal(E.editing,true);
 field.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true}));await settle();
 assert.equal(E.document().layers[0].text,'<b>Hola 👋</b>');e.click('#undoBtn');assert.deepEqual(E.document(),before);
});

test('Direct text replacement preserves formatted words outside the change and Undo restores their ranges',async t=>{
 const seed=project();seed.layers[0].textRuns=[{start:0,end:5,color:'#ff0000'},{start:6,end:13,weight:900,italic:true}];
 const e=await editor(seed),w=e.w,d=w.document,E=w.UnesEditor;t.after(()=>w.close());const before=E.document();
 E.editText('text1');const field=d.querySelector('[contenteditable="true"]');field.textContent='Título largo inicial';field.dispatchEvent(new w.FocusEvent('blur'));await settle();
 const layer=E.document().layers[0];assert.equal(layer.text,'Título largo inicial');
 assert.deepEqual(JSON.parse(JSON.stringify(layer.textRuns)),[{color:'#ff0000',start:0,end:12},{weight:900,italic:true,start:13,end:20}]);
 assert.equal(Core.validProject(E.document()),true);e.click('#undoBtn');assert.deepEqual(E.document(),before);
});

test('Text can be replaced inside a grouped block, cancelled, and separately opened on the canvas',async t=>{
 const seed=blockSeed(),e=await editor(seed,async()=>seed,true),w=e.w,d=w.document,E=w.UnesEditor;t.after(()=>w.close());
 e.click('.layer-group-expand');const before=E.document(),other=JSON.stringify(before.layers[1]);
 const pick=d.querySelector('.layer-block[data-id="text1"] .layer-block-pick');pick.dispatchEvent(new w.MouseEvent('dblclick',{bubbles:true,cancelable:true}));
 let input=d.querySelector('.layer-block[data-id="text1"] .layer-block-text-input');assert.ok(input);assert.equal(input.value,'Texto inicial');
 input.value='Cambio cancelado';input.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 assert.deepEqual(E.document(),before);assert.equal(d.querySelector('.layer-block-text-input'),null);
 assert.equal(E.editBlockText('text1'),true);input=d.querySelector('.layer-block-text-input');input.value='Nuevo texto desde el bloque';
 const nativeUndo=new w.KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true,cancelable:true});input.dispatchEvent(nativeUndo);assert.equal(nativeUndo.defaultPrevented,false);assert.deepEqual(E.document(),before);assert.equal(d.querySelector('.layer-block-text-input'),input);
 input.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true}));await settle();
 assert.equal(E.document().layers[0].text,'Nuevo texto desde el bloque');assert.equal(E.document().layers[0].groupId,'group-a');assert.equal(JSON.stringify(E.document().layers[1]),other);
 e.click('#undoBtn');assert.deepEqual(E.document(),before);
 E.selectLayers(['text1'],{individual:true});e.click('#layerBlockCanvasEdit');assert.ok(d.querySelector('.design-layer[data-id="text1"] [contenteditable="true"]'));
 d.querySelector('[contenteditable="true"]').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 const locked=E.document();locked.layers[0].locked=true;E.applyDocument(locked);
 assert.equal(E.editBlockText('text1'),false);assert.equal(E.editText('text1'),false);assert.equal(d.querySelector('.layer-block-text-input'),null);
});

async function editorContextMenu(e) {
 const w=e.w;w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.eval(readFileSync(join(base,'editor-context-menu.js'),'utf8'));await w.UnesEditorContextMenuReady;await settle();
 const action=name=>w.document.querySelector('#editorContextMenu [data-context-action="'+name+'"]');
 const open=(selector,{x=120,y=100}={})=>{
  const node=typeof selector==='string'?w.document.querySelector(selector):selector;
  const pointer=new w.Event('pointerdown',{bubbles:true,cancelable:true});Object.assign(pointer,{button:2,pointerId:7,clientX:x,clientY:y});node.dispatchEvent(pointer);
  const event=new w.MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true,clientX:x,clientY:y});node.dispatchEvent(event);return event;
 };
 return{action,open,menu:()=>w.document.querySelector('#editorContextMenu')};
}

test('Right-click preserves a multi-selection and document history; Duplicate and Delete retain one-step undo',async t=>{
 const e=await editor(),w=e.w,d=w.document,E=w.UnesEditor;t.after(()=>w.close());const menu=await editorContextMenu(e);
 E.selectLayers(['text1','image1']);const before=E.document(),history=JSON.stringify(E.historyStats()),saves=e.saved.length;
 const event=menu.open('.design-layer[data-id="text1"]');assert.equal(event.defaultPrevented,true);
 assert.deepEqual([...E.selection()].map(l=>l.id),['text1','image1']);assert.deepEqual(E.document(),before);assert.equal(JSON.stringify(E.historyStats()),history);assert.equal(e.saved.length,saves);
 menu.action('duplicate').click();await settle();assert.equal(E.document().layers.length,before.layers.length+2);
 e.click('#undoBtn');assert.deepEqual(E.document(),before);
 E.selectLayers(['text1']);menu.open('.design-layer[data-id="text1"]');menu.action('delete').click();await settle();assert.equal(E.document().layers.some(l=>l.id==='text1'),false);
 e.click('#undoBtn');assert.deepEqual(E.document(),before);
});

test('Block context commands target the individual text and lock/unlock without discarding the selection',async t=>{
 const seed=blockSeed(),e=await editor(seed,async()=>seed,true),w=e.w,d=w.document,E=w.UnesEditor;t.after(()=>w.close());
 e.click('.layer-group-expand');const menu=await editorContextMenu(e),before=E.document();
 menu.open('.layer-block[data-id="text1"]');assert.deepEqual([...E.selection()].map(l=>l.id),['text1']);
 menu.action('edit-block').click();const input=d.querySelector('.layer-block[data-id="text1"] .layer-block-text-input');assert.ok(input);input.value='Este cambio se cancela';
 assert.equal(menu.open(input).defaultPrevented,false);assert.equal(menu.menu().hidden,true);assert.equal(d.querySelector('.layer-block-text-input'),input);
 d.querySelector('.layer-block-text-cancel').click();assert.deepEqual(E.document(),before);
 menu.open('.layer-block[data-id="text1"]');menu.action('lock').click();await settle();
 assert.equal(E.document().layers[0].locked,true);assert.deepEqual([...E.selection()].map(l=>l.id),['text1']);
 menu.open('.layer-block[data-id="text1"]');assert.equal(menu.action('edit-canvas').disabled,true);assert.equal(menu.action('edit-block').disabled,true);
 menu.action('unlock').click();await settle();assert.equal(E.document().layers[0].locked,false);assert.deepEqual([...E.selection()].map(l=>l.id),['text1']);
 e.click('#undoBtn');assert.equal(E.document().layers[0].locked,true);e.click('#undoBtn');assert.deepEqual(E.document(),before);
});

test('Context menu keyboard dismissal keeps the selection and native text context menus remain available',async t=>{
 const e=await editor(),w=e.w,d=w.document,E=w.UnesEditor;t.after(()=>w.close());const menu=await editorContextMenu(e);
 E.selectLayers(['text1']);const before=E.document();menu.open('.design-layer[data-id="text1"]');
 menu.menu().dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 assert.equal(menu.menu().hidden,true);assert.deepEqual([...E.selection()].map(l=>l.id),['text1']);assert.deepEqual(E.document(),before);
 const field=d.querySelector('#projectName');field.focus();const native=menu.open(field);assert.equal(native.defaultPrevented,false);assert.equal(menu.menu().hidden,true);
 const stage=d.querySelector('#stageWrap');stage.tabIndex=0;stage.focus();
 stage.dispatchEvent(new w.KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true,cancelable:true}));assert.equal(menu.menu().hidden,false);
 menu.menu().dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 E.editText('text1');const canvasText=d.querySelector('[contenteditable="true"]');assert.equal(menu.open(canvasText).defaultPrevented,false);assert.equal(menu.menu().hidden,true);
 canvasText.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 assert.deepEqual(E.document(),before);
});

test('Context menu navigation and unused shortcuts cannot move, delete or undo the selected artwork',async t=>{
 const e=await editor(),w=e.w,d=w.document,E=w.UnesEditor;t.after(()=>w.close());const menu=await editorContextMenu(e);
 E.updateLayer('text1',{x:140});await settle();E.selectLayers(['text1']);
 const before=E.document(),history=JSON.stringify(E.historyStats()),saves=e.saved.length;menu.open('.design-layer[data-id="text1"]');
 for(const [key,modifiers] of [['ArrowDown'],['ArrowUp'],['End'],['Home'],['ArrowLeft'],['ArrowRight'],['Delete'],['Backspace'],['d',{ctrlKey:true}],['z',{ctrlKey:true}],['y',{ctrlKey:true}],['a',{ctrlKey:true}]]){
  d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown',{key,...modifiers,bubbles:true,cancelable:true}));
  assert.deepEqual(E.document(),before,key+' must stay inside the menu');assert.equal(JSON.stringify(E.historyStats()),history,key+' must preserve history');assert.equal(e.saved.length,saves);
  assert.equal(menu.menu().hidden,false);assert.equal(menu.menu().contains(d.activeElement),true);assert.deepEqual([...E.selection()].map(layer=>layer.id),['text1']);
 }
 d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 assert.equal(menu.menu().hidden,true);assert.deepEqual(E.document(),before);assert.deepEqual([...E.selection()].map(layer=>layer.id),['text1']);assert.equal(JSON.stringify(E.historyStats()),history);
});

test('Context alignment and grouping are atomic while locked selections cannot be moved',async t=>{
 const e=await editor(),w=e.w,d=w.document,E=w.UnesEditor;t.after(()=>w.close());const menu=await editorContextMenu(e);
 E.selectLayers(['text1','image1']);const before=E.document();E.setZoom(1.5);
 menu.open('.design-layer[data-id="text1"]');menu.action('align-left').click();await settle();
 const aligned=E.document();assert.equal(Math.min(...aligned.layers.filter(l=>['text1','image1'].includes(l.id)).map(l=>l.x)),0);assert.equal(E.view().zoom,1.5);
 e.click('#undoBtn');assert.deepEqual(E.document(),before);
 E.selectLayers(['text1','image1']);menu.open('.design-layer[data-id="text1"]');menu.action('group').click();await settle();
 assert.ok(E.document().layers[0].groupId);assert.equal(E.document().layers[0].groupId,E.document().layers[1].groupId);
 e.click('#undoBtn');assert.deepEqual(E.document(),before);
 E.selectLayers(['text1','locked'],{individual:true,includeLocked:true});menu.open('.design-layer[data-id="text1"]');
 assert.equal(menu.action('align-left').disabled,true);assert.equal(menu.action('forward').disabled,true);
 assert.deepEqual(E.document(),before);
});

test('Context ordering moves a selected set in one undo step while preserving zoom and selection',async t=>{
 const e=await editor(),w=e.w,d=w.document,E=w.UnesEditor;t.after(()=>w.close());const menu=await editorContextMenu(e);
 E.selectLayers(['text1','image1']);E.setZoom(1.5);const before=E.document(),past=E.historyStats().past,saves=e.saved.length;
 menu.open('.design-layer[data-id="text1"]');menu.action('forward').click();await settle();
 assert.deepEqual([...E.document().layers].map(layer=>layer.id),['locked','text1','image1']);
 assert.deepEqual([...E.selection()].map(layer=>layer.id),['text1','image1']);assert.equal(E.view().zoom,1.5);
 assert.equal(E.historyStats().past,past+1);assert.equal(e.saved.length,saves+1);
 e.click('#undoBtn');assert.deepEqual(E.document(),before);
});
test('Layer block rows reuse thumbnails and drag handlers, support range selection and state filters',async t=>{
 const seed=project(),e=await editor(seed,async()=>seed,true),w=e.w;t.after(()=>w.close());const row=w.document.querySelector('.layer-block[data-id="image1"]'),img=row.querySelector('img');
 e.click('.layer-block[data-id="text1"] .layer-block-pick');row.querySelector('.layer-block-pick').dispatchEvent(new w.MouseEvent('click',{bubbles:true,shiftKey:true}));assert.equal(w.UnesEditor.selection().length,2);
 for(let i=0;i<8;i++)w.UnesEditor.selectLayers(['image1']);assert.equal(w.document.querySelector('.layer-block[data-id="image1"]'),row);assert.equal(row.querySelector('img'),img);
 let writes=0;const event=new w.Event('dragstart',{bubbles:true});Object.assign(event,{dataTransfer:{setData(){writes++}}});row.dispatchEvent(event);assert.equal(writes,2,'Only one drag handler is registered');
 e.click('.layer-block[data-id="image1"] .layer-block-eye');e.change('#layerBlockState','hidden');assert.equal(w.document.querySelectorAll('.layer-block').length,1);assert.equal(w.document.querySelector('.layer-block').dataset.id,'image1');e.click('.layer-block-eye');assert.equal(w.document.querySelectorAll('.layer-block').length,0);
});

async function contextualToolbar(e) {
 const w=e.w,d=w.document;
 await canvasWorkspace(e);
 const controls={color:d.querySelector('#quickColor'),family:d.querySelector('#quickFamily'),font:d.querySelector('#quickFont'),opacity:d.querySelector('#quickOpacity'),position:d.querySelector('#canvasPositionMenu')};
 w.eval(readFileSync(join(base,'context-toolbar.js'),'utf8'));
 await w.UnesContextToolbarReady;
 await settle();
 return controls;
}

test('Canva-style context bar reuses native inputs without changing document or undo history',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());
 const before=JSON.stringify(w.UnesEditor.document()),history=JSON.stringify(w.UnesEditor.historyStats()),saves=e.saved.length;
 const controls=await contextualToolbar(e);
 assert.ok(d.querySelector('.canvas-context.context-floating-bar'));
 assert.equal(d.querySelector('#contextOpacityMenu #quickOpacity'),controls.opacity);
 const paletteColors=()=>[...d.querySelectorAll('.context-palette-swatch')].map(button=>button.dataset.color);
 assert.deepEqual(paletteColors(),['#064d38','#91dc47','#90dbc8','#f8f4e8','#ffffff']);
 const activeBrand=['#244831','#f1edcd'];
 w.dispatchEvent(new w.CustomEvent('unes:brand',{detail:{colors:activeBrand}}));
 assert.deepEqual(paletteColors(),activeBrand);
 for(const [key,id] of [['color','quickColor'],['family','quickFamily'],['font','quickFont'],['opacity','quickOpacity'],['position','canvasPositionMenu']]){
  assert.equal(d.querySelectorAll('#'+id).length,1,'Native control remains unique: '+id);
  assert.equal(d.getElementById(id),controls[key],'Native handler and input remain mounted: '+id);
 }
 assert.equal(JSON.stringify(w.UnesEditor.document()),before);
 assert.equal(JSON.stringify(w.UnesEditor.historyStats()),history);
 assert.equal(e.saved.length,saves);
});

test('Visible typography and color retain native updates, one-step undo and contextual selection',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());await contextualToolbar(e);
 w.UnesEditor.selectLayers(['text1']);
 assert.equal(d.querySelector('#quickFamilyWrap').hidden,false);
 assert.equal(d.querySelector('#quickFontWrap').hidden,false);
 const before=w.UnesEditor.document();
 e.change('#quickFont','88');await settle();assert.equal(w.UnesEditor.document().layers[0].fontSize,88);
 e.click('#undoBtn');assert.deepEqual(w.UnesEditor.document(),before);
 w.UnesEditor.selectLayers(['text1']);e.change('#quickColor','#ff3355');await settle();assert.equal(w.UnesEditor.document().layers[0].color,'#ff3355');
 e.click('#undoBtn');assert.deepEqual(w.UnesEditor.document(),before);
 w.UnesEditor.selectLayers(['image1']);assert.equal(d.querySelector('#quickFamilyWrap').hidden,true);assert.equal(d.querySelector('#quickFontWrap').hidden,true);
 w.UnesEditor.selectLayers(['text1','image1']);assert.equal(d.querySelector('#quickFamilyWrap').hidden,true);assert.equal(d.querySelector('#groupBtn').hidden,false);
 assert.deepEqual(w.UnesEditor.document(),before);
});

test('Context bar preserves locked-layer protection and native opacity undo',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());await contextualToolbar(e);
 w.UnesEditor.selectLayers(['locked'],{includeLocked:true});
 assert.equal(d.querySelector('#quickColor').disabled,true);
 assert.equal(d.querySelector('#quickOpacity').disabled,true);
 const before=w.UnesEditor.document();
 w.UnesEditor.selectLayers(['text1']);e.change('#quickOpacity','65');await settle();assert.equal(w.UnesEditor.document().layers[0].opacity,.65);
 e.click('#undoBtn');assert.deepEqual(w.UnesEditor.document(),before);
});

test('Direct text style buttons use undo and cannot modify a locked title',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());await contextualToolbar(e);
 w.UnesEditor.selectLayers(['text1']);const before=w.UnesEditor.document();
 e.click('#contextBold');assert.equal(w.UnesEditor.document().layers[0].weight,400);e.click('#undoBtn');assert.deepEqual(w.UnesEditor.document(),before);
 w.UnesEditor.selectLayers(['text1']);e.click('#contextItalic');assert.equal(w.UnesEditor.document().layers[0].italic,true);e.click('#undoBtn');assert.deepEqual(w.UnesEditor.document(),before);
 w.UnesEditor.selectLayers(['text1']);e.click('#contextUnderline');assert.equal(w.UnesEditor.document().layers[0].underline,true);e.click('#undoBtn');assert.deepEqual(w.UnesEditor.document(),before);
 const locked=w.UnesEditor.document();locked.layers[0].locked=true;w.UnesEditor.applyDocument(locked);w.UnesEditor.selectLayers(['text1'],{includeLocked:true});
 for(const id of ['contextBold','contextItalic','contextUnderline'])assert.equal(d.getElementById(id).disabled,true);
 const guarded=JSON.stringify(w.UnesEditor.document());e.click('#contextBold');e.click('#contextItalic');e.click('#contextUnderline');assert.equal(JSON.stringify(w.UnesEditor.document()),guarded);
});

test('Context transparency menu closes with Escape without losing selection or editing the design',async t=>{
 const e=await editor(),w=e.w,d=w.document;t.after(()=>w.close());await contextualToolbar(e);
 w.UnesEditor.selectLayers(['image1']);const before=JSON.stringify(w.UnesEditor.document()),selected=w.UnesEditor.selection().map(l=>l.id),saves=e.saved.length;
 const menu=d.querySelector('#contextOpacityMenu');menu.open=true;
 menu.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 assert.equal(menu.open,false);assert.deepEqual(w.UnesEditor.selection().map(l=>l.id),selected);
 menu.open=true;
 const style=d.querySelector('#canvasStyleMenu');style.open=true;style.dispatchEvent(new w.Event('toggle'));
 assert.equal(menu.open,false,'Opening another menu with the keyboard closes transparency');
 assert.equal(JSON.stringify(w.UnesEditor.document()),before);assert.equal(e.saved.length,saves);
});
