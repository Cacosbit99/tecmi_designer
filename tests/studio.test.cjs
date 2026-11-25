const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const Studio=require('../dist/studio-core.js'),Core=require('../dist/core.js'),Flyers=require('../dist/flyers.js');
const tick=()=>new Promise(r=>setImmediate(r));
const wait=async fn=>{for(let n=0;n<100;n++){if(fn())return;await new Promise(r=>setTimeout(r,10))}throw Error('La interfaz no terminó la operación')};
test('Independent prompt batches run concurrently, bound concurrency and isolate provider failures',async()=>{
  let active=0,peak=0;const visited=[];
  const results=await Studio.batch([1,2,3,4,5,6],async n=>{active++;peak=Math.max(peak,active);visited.push(n);await tick();active--;if(n===2)throw Error('503');return n*2},3);
  assert.equal(peak,3);assert.equal(active,0);assert.deepEqual(visited,[1,2,3,4,5,6]);assert.equal(results[1].status,'rejected');assert.equal(results[5].value,12);
});
test('Compositions append editable grouped layers with fresh ids, proportional text and intact originals',()=>{
  const target=Flyers.compile({title:'Original'}),source=Flyers.compile({title:'Campaña nueva'}),snapshot=JSON.stringify(target);
  target.width=540;target.height=675;const before=JSON.stringify(target);
  const first=Studio.append(target,source),second=Studio.append(first,source,{x:270,y:300});
  assert.equal(JSON.stringify(target),before);assert.equal(first.layers.length,target.layers.length+source.layers.length+1);
  assert.equal(new Set(second.layers.map(l=>l.id)).size,second.layers.length);assert.ok(Core.validProject(second));
  const title=first.layers.slice(target.layers.length).find(l=>l.name==='Titular');assert.equal(title.text,'Campaña nueva');assert.equal(title.fontSize,source.layers.find(l=>l.name==='Titular').fontSize/2);
  assert.notEqual(first.layers.at(-1).groupId,second.layers.at(-1).groupId);assert.ok(snapshot.includes('Original'));
  assert.throws(()=>Studio.append(target,{...source,layers:[{type:'image',src:'javascript:alert(1)'}]}),/válida/);
  assert.throws(()=>Studio.append({...target,layers:Array.from({length:499},(_,i)=>({...target.layers[0],id:'x'+i}))},source),/500 capas/);
});
test('The shared queue also bounds overlapping manual and batch starts',async()=>{
  const schedule=Studio.createQueue(3);let active=0,peak=0;
  const worker=async()=>{active++;peak=Math.max(peak,active);await tick();active--};
  const manual=schedule(worker),batch=Promise.all(Array.from({length:7},()=>schedule(worker)));
  await Promise.all([manual,batch]);assert.equal(peak,3);assert.equal(active,0);
});
async function setup(t,stored){
  const dom=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'http://localhost',runScripts:'outside-only'}),w=dom.window;t.after(()=>w.close());
  if(stored)w.localStorage.setItem('unes_ai_cards_v1',stored);
  let doc=Flyers.compile({title:'Proyecto del usuario'}),resolveReady;const ready=new Promise(r=>resolveReady=r),added=[],calls=[],pending=[],cutouts=[];
  const assets=[{id:'a',name:'Logo.png',type:'image',url:'/api/assets/a/content',folder:null},{id:'b',name:'Video.mp4',type:'video',url:'/api/assets/b/content',folder:'f'}],folders=[{id:'f',name:'Marca'}];
  w.UnesCore=Core;w.UnesFlyers=Flyers;w.UnesStudio=Studio;
  w.UnesEditor={ready,running:false,document:()=>structuredClone(doc),template:key=>Flyers.compile({name:key,title:key}),replace:d=>doc=d,applyDocument:d=>{assert.ok(Core.validProject(d));doc=d},addLayer:l=>{doc.layers.push(l);assert.ok(Core.validProject(doc))},addAsset:a=>added.push(a),save:async()=>{},toast(){},bindDrag:(node,payload)=>{node.draggable=true;node.dataset.payload=JSON.stringify(payload)}};
  w.UnesStore={current:{id:'p'},preservePending:async()=>null,flush:async()=>true,create:async d=>structuredClone(d)};
  w.fetch=async()=>({ok:true,blob:async()=>new w.Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=','base64')],{type:'image/png'})});
  w.UnesBackend={ready:Promise.resolve(true),available:true,providers:[{id:'aihorde',name:'AI Horde',configured:true,models:[{id:'stable_diffusion',name:'SD',types:['image','edit']}]},{id:'google',name:'Google',configured:true,models:[{id:'test-text',name:'Texto de prueba',types:['prompt']}]}],
    generate:(input,signal)=>new Promise((resolve,reject)=>{assert.equal(input.document?.width,512);assert.equal(input.document?.height,512);calls.push(input);pending.push({resolve,reject,input});signal.addEventListener('abort',()=>reject(Error('Cancelado')),{once:true})}),
    request:async(path,method,data)=>{
      if(path==='/images/remove-background'){cutouts.push(data.src);if(w.failCutout)throw Error('Motor local no disponible');return{src:'data:image/png;base64,aGVsbG8='}}
      if(path==='/templates')return{items:[]};if(path==='/folders')return{items:folders};
      if(path==='/assets'&&method==='POST'){const asset={id:'new-'+assets.length,name:data.name,type:'image',url:'/api/assets/new-'+assets.length+'/content',folder:null};assets.unshift(asset);return asset}
      if(path==='/assets')return{items:structuredClone(assets)};
      if(path.startsWith('/assets/')&&method==='PATCH'){const item=assets.find(a=>path.endsWith(a.id));Object.assign(item,data);return item}throw Error(path)
    }};
  const catalog=JSON.parse(fs.readFileSync('dist/template-gallery/catalog.json'));
  const used=[];w.UnesGallery={ready:Promise.resolve(),items:()=>catalog,use:async id=>used.push(id),useDocument:async doc=>used.push(structuredClone(doc)),open(){}};
  w.eval(fs.readFileSync('dist/studio-panels.js','utf8'));w.eval(fs.readFileSync('dist/ai-cards.js','utf8'));
  assert.equal(w.document.querySelector('#aiWorkbench'),null);resolveReady();await w.UnesPanelsReady;await wait(()=>w.document.querySelectorAll('.ai-card').length===(stored?JSON.parse(stored).length:3));
  const $=s=>w.document.querySelector(s),change=(node,value)=>{node.value=value;node.dispatchEvent(new w.Event('change'))};
  return{w,$,change,added,assets,calls,pending,cutouts,used,document:()=>doc};
}
test('Studio UI shows categorized thumbnail templates and a searchable folder library without altering the canvas',async t=>{
  const e=await setup(t),{$,w,change}=e,original=JSON.stringify(e.document());
  assert.equal(w.document.querySelectorAll('#inlineTemplateGrid article').length,JSON.parse(fs.readFileSync('dist/template-gallery/catalog.json')).length+7);
  change($('#inlineTemplates select'),'Publicidad de comida');assert.equal(w.document.querySelectorAll('#inlineTemplateGrid article').length,5);
  $('#inlineTemplateGrid button').click();await tick();assert.equal(e.used.length,1);
  change($('#libraryBrowser select[aria-label="Tipo de recurso"]'),'video');assert.equal(w.document.querySelectorAll('#libraryGrid article').length,1);
  $('#libraryGrid .studio-thumb').click();assert.equal(e.added[0].name,'Video.mp4');assert.equal(JSON.stringify(e.document()),original);
  change($('#libraryBrowser select[aria-label="Tipo de recurso"]'),'image');const move=$('#libraryGrid article select');change(move,'f');await wait(()=>e.assets[0].folder==='f');
  const input=$('#libraryFiles');Object.defineProperty(input,'files',{configurable:true,value:[new w.File(['png'],'Nueva.png',{type:'image/png'})]});input.dispatchEvent(new w.Event('change'));await wait(()=>e.assets.some(a=>a.name==='Nueva.png'));
  assert.equal(e.added.length,1);assert.equal(JSON.stringify(e.document()),original);
});

test('Original basic templates and flyer styles remain searchable and open through the safe gallery importer',async t=>{
 const e=await setup(t),{$,w,change}=e,before=JSON.stringify(e.document());
 change($('#inlineTemplates select'),'basics');assert.equal(w.document.querySelectorAll('#inlineTemplateGrid article').length,7);
 const search=$('#inlineTemplates input');search.value='promocion';search.dispatchEvent(new w.Event('input'));assert.equal(w.document.querySelectorAll('#inlineTemplateGrid article').length,1);
 $('#inlineTemplateGrid button').click();await tick();assert.ok(Core.validProject(e.used[0]));assert.equal(JSON.stringify(e.document()),before);
 let opens=0;w.document.querySelector('[data-panel=elements]').onclick=()=>opens++;w.document.querySelectorAll('#inlineTemplates .studio-actions button')[1].click();assert.equal(opens,1);
});
test('AI cards generate prompts concurrently, retain independent results and insert editable layers only on request',async t=>{
  const e=await setup(t),{$,w,change}=e,initial=e.document().layers.length;
  const cards=[...w.document.querySelectorAll('.ai-card')];
  cards[0].querySelector('textarea').value='Un libro flotante';cards[1].querySelector('textarea').value='Titular educativo';cards[2].querySelector('textarea').value='Inscripciones abiertas';
  change(cards[1].querySelector('[data-type]'),'text');change(cards[2].querySelector('[data-type]'),'design');change(cards[1].querySelector('[data-model]'),'google|test-text');$('#generateAiCards').click();
  await wait(()=>e.calls.length===2);assert.equal(e.document().layers.length,initial);assert.equal(e.calls[0].provider,'aihorde');assert.equal(e.calls[1].provider,'google');
  e.pending[0].resolve({asset:{name:'Libro',type:'image',url:'/api/assets/book/content'}});e.pending[1].resolve({text:'Aprende sin límites'});
  await wait(()=>!$('#generateAiCards').disabled);
  assert.ok(cards.every(c=>c.dataset.status==='completed'));assert.equal(e.document().layers.length,initial);
  cards[0].querySelector('[data-add]').click();cards[1].querySelector('[data-add]').click();cards[2].querySelector('[data-add]').click();await tick();
  assert.ok(e.document().layers.some(l=>l.type==='image'&&l.name==='Capa 1'));assert.ok(e.document().layers.some(l=>l.type==='text'&&l.text==='Aprende sin límites'));
  assert.ok(e.document().layers.filter(l=>l.groupId).length>10);assert.ok(Core.validProject(e.document()));
  assert.equal(JSON.parse(cards[2].querySelector('.ai-result').dataset.payload).kind,'composition');
  const restored=await setup(t,w.localStorage.getItem('unes_ai_cards_v1'));assert.equal(restored.w.document.querySelectorAll('.ai-card[data-status=completed]').length,3);assert.equal(restored.calls.length,0);assert.equal(restored.document().layers.length,initial);
  // One failed provider never removes a completed sibling or its available result.
  cards[0].querySelector('[data-generate]').click();await wait(()=>e.pending.length===3);e.pending[2].reject(Error('Proveedor HTTP 503'));await wait(()=>cards[0].dataset.status==='failed');assert.equal(cards[1].dataset.status,'completed');assert.equal(cards[2].querySelector('[data-add]').hidden,false);
});
test('Cancelling a queued AI card prevents submission while sibling cards finish',async t=>{
  const e=await setup(t),{$,w,change}=e;$('#addAiCard').click();$('#addAiCard').click();
  const cards=[...w.document.querySelectorAll('.ai-card')];cards.forEach((c,i)=>{change(c.querySelector('[data-type]'),'image');c.querySelector('textarea').value='Elemento '+i});
  $('#generateAiCards').click();await wait(()=>e.calls.length===3);cards[4].querySelector('[data-cancel]').click();
  for(const item of e.pending.slice(0,3))item.resolve({asset:{name:'Resultado',type:'image',url:'/api/assets/example/content'}});
  await wait(()=>e.calls.length===4);e.pending[3].resolve({asset:{name:'Resultado',type:'image',url:'/api/assets/example/content'}});await wait(()=>!$('#generateAiCards').disabled);
  assert.equal(e.calls.length,4);assert.equal(cards[4].dataset.status,'cancelled');assert.ok(cards.slice(0,4).every(c=>c.dataset.status==='completed'));
});

test('Local scene planning separates subjects and environment without inventing automatic image segmentation',()=>{
 const plan=Studio.planScene('un pato en un jardín');assert.equal(plan.layers.length,2);assert.equal(plan.layers[0].name,'jardín');assert.equal(plan.layers[1].name,'pato');assert.equal(plan.layers[0].role,'background');assert.equal(plan.layers[1].cutout,true);
 assert.match(plan.layers[0].prompt,/Exclude these subjects: pato/);assert.match(plan.layers[1].prompt,/Do not draw the environment/);
 const multi=Studio.planScene('un pato y una mariposa en un jardín');assert.equal(multi.layers.length,3);assert.ok(multi.layers.slice(1).every(l=>l.role==='subject'));
 assert.throws(()=>Studio.planScene('pato'),/sujeto y entorno/);
 const doc=Flyers.compile(),layer=Studio.imageLayer(doc,{type:'image',name:'Foto',url:'/api/assets/image/content'},{role:'background'});assert.equal(layer.w,doc.width);assert.equal(layer.fit,'cover');assert.equal(layer.groupId,undefined);
 assert.throws(()=>Studio.imageLayer(doc,{type:'image',url:'javascript:alert(1)'}),/válida/);
});
test('Scene blocks generate separately, cut out only the subject, preserve originals and compose independent canvas layers',async t=>{
 const e=await setup(t),{$,w}=e,before=JSON.stringify(e.document());
 $('#aiSceneBrief').value='un pato en un jardín';$('#planAiScene').click();assert.equal(e.calls.length,0);
 const blocks=[...w.document.querySelectorAll('.ai-card')].slice(3);assert.equal(blocks.length,2);assert.equal(blocks[0].querySelector('[data-name]').value,'jardín');assert.equal(blocks[1].querySelector('[data-role]').value,'subject');
 blocks[1].querySelector('[data-name]').value='Pato protagonista';blocks[1].querySelector('[data-name]').dispatchEvent(new w.Event('input'));$('#generateAiCards').click();await wait(()=>e.calls.length===2);
 e.pending[0].resolve({asset:{type:'image',name:'Fondo',url:'/api/assets/garden/content'}});e.pending[1].resolve({asset:{type:'image',name:'Pato original',url:'/api/assets/duck/content'}});await wait(()=>!$('#generateAiCards').disabled);
 assert.deepEqual(e.cutouts,['/api/assets/duck/content']);assert.equal(JSON.stringify(e.document()),before);
 $('#composeAiScene').click();await wait(()=>e.document().layers.length===JSON.parse(before).layers.length+2);
 const doc=e.document();assert.equal(doc.layers[0].name,'jardín');assert.equal(doc.layers[0].w,doc.width);assert.equal(doc.layers.at(-1).name,'Pato protagonista');assert.ok(doc.layers.at(-1).originalSrc.startsWith('data:image/png;base64,'));assert.equal(doc.layers.at(-1).groupId,undefined);assert.equal(doc.layers[1].id,JSON.parse(before).layers[0].id);assert.ok(Core.validProject(doc));
 const restored=await setup(t,w.localStorage.getItem('unes_ai_cards_v1'));restored.$('#composeAiScene').click();await wait(()=>restored.document().layers.length===doc.layers.length);assert.ok(restored.document().layers.at(-1).originalSrc);assert.equal(restored.calls.length,0);
});
test('Uploaded references route through edit models and layer names reach the canvas',async t=>{
 const e=await setup(t),{$,w}=e,card=$('.ai-card');card.querySelector('[data-name]').value='Mi personaje';
 const input=card.querySelector('[data-file]');Object.defineProperty(input,'files',{configurable:true,value:[new w.File(['png'],'Referencia.png',{type:'image/png'})]});input.dispatchEvent(new w.Event('change'));await wait(()=>!!card.querySelector('.ai-reference img'));
 card.querySelector('textarea').value='Convierte la referencia en un personaje';card.querySelector('[data-generate]').click();await wait(()=>e.calls.length===1);assert.equal(e.calls[0].type,'edit');assert.ok(e.calls[0].source.src.startsWith('/api/assets/new-'));
 e.pending[0].resolve({asset:{type:'image',name:'Resultado',url:'/api/assets/result/content'}});await wait(()=>card.dataset.status==='completed');card.querySelector('[data-add]').click();await wait(()=>e.document().layers.at(-1).name==='Mi personaje');assert.ok(Core.validProject(e.document()));
});
test('IA Studio expands the same blocks and closing it does not cancel an active generation',async t=>{
 const e=await setup(t),{$,w}=e;$('.ai-card textarea').value='Una imagen';$('.ai-card [data-generate]').click();await wait(()=>e.calls.length===1);
 $('#openAiStudio').click();assert.ok($('#aiWorkbench').classList.contains('is-studio'));assert.equal($('#aiWorkbench').getAttribute('aria-modal'),'true');
 const escape=new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true});w.document.dispatchEvent(escape);assert.equal(escape.defaultPrevented,true);assert.equal($('#aiWorkbench').classList.contains('is-studio'),false);
 e.pending[0].resolve({asset:{type:'image',name:'Imagen',url:'/api/assets/result/content'}});await wait(()=>$('.ai-card').dataset.status==='completed');assert.equal(e.calls.length,1);
});

test('The former bottom workflow lives in advanced AI and the new canvas shortcut opens the same studio',async t=>{
 const e=await setup(t),{$,w}=e,before=JSON.stringify(e.document());
 assert.ok($('#panel-ai .ai-advanced #flowCards'));assert.equal($('.editor .flow-area'),null);
 w.UnesEditor.selection=()=>[];w.eval(fs.readFileSync('dist/studio-shell.js','utf8'));await tick();
 const cards=[...w.document.querySelectorAll('.ai-card')];$('#studioAiShortcut').click();assert.ok($('#aiWorkbench').classList.contains('is-studio'));$('#closeAiStudio').click();
 assert.equal(w.document.querySelectorAll('.ai-card').length,3);assert.ok(cards.every(c=>c.isConnected));assert.equal(JSON.stringify(e.document()),before);assert.equal(e.calls.length,0);
});
test('A failed local cutout keeps the generated image and can retry without billing another generation',async t=>{
 const e=await setup(t),{$,w}=e;w.failCutout=true;$('#aiSceneBrief').value='un pato en un jardín';$('#planAiScene').click();$('#generateAiCards').click();await wait(()=>e.calls.length===2);
 e.pending[0].resolve({asset:{type:'image',name:'Fondo',url:'/api/assets/garden/content'}});e.pending[1].resolve({asset:{type:'image',name:'Pato',url:'/api/assets/duck/content'}});await wait(()=>!$('#generateAiCards').disabled);
 const initial=e.document().layers.length;$('#composeAiScene').click();await tick();assert.equal(e.document().layers.length,initial);assert.match($('#aiBatchStatus').textContent,/Falta quitar el fondo/);
 w.failCutout=false;const subject=w.document.querySelectorAll('.ai-card')[4];subject.querySelector('[data-retry-cutout]').click();await wait(()=>subject.querySelector('[data-state]').textContent.includes('Original conservado'));assert.equal(e.calls.length,2);$('#composeAiScene').click();await wait(()=>e.document().layers.length===initial+2);
});
test('Editing a completed prompt queues a fresh result instead of reusing a stale image',async t=>{
 const e=await setup(t),{$,w}=e,card=$('.ai-card');card.querySelector('textarea').value='Libro';card.querySelector('[data-generate]').click();await wait(()=>e.calls.length===1);e.pending[0].resolve({asset:{type:'image',name:'Libro',url:'/api/assets/book/content'}});await wait(()=>card.dataset.status==='completed');
 const input=card.querySelector('textarea');input.value='Pato';input.dispatchEvent(new w.Event('input'));assert.equal(card.dataset.status,'idle');assert.equal(card.querySelector('[data-add]').disabled,true);assert.equal(card.querySelector('.ai-result').draggable,false);
 $('#generateAiCards').click();await wait(()=>e.calls.length===2);assert.equal(e.calls[1].prompt,'Pato');e.pending[1].resolve({asset:{type:'image',name:'Pato',url:'/api/assets/duck/content'}});await wait(()=>card.dataset.status==='completed');assert.equal(card.querySelector('.ai-result img').getAttribute('src'),'/api/assets/duck/content');
});
test('Generating the current scene excludes unrelated pending prompts and new blocks join that scene',async t=>{
 const e=await setup(t),{$,w}=e;$('.ai-card textarea').value='No generar este bloque';$('#aiSceneBrief').value='un pato en un jardín';$('#planAiScene').click();$('#generateAiCards').click();await wait(()=>e.calls.length===2);assert.ok(e.calls.every(c=>c.prompt!=='No generar este bloque'));
 e.pending.forEach((p,i)=>p.resolve({asset:{type:'image',name:'Escena',url:'/api/assets/layer'+i+'/content'}}));await wait(()=>!$('#generateAiCards').disabled);
 $('#addAiCard').click();const latest=w.document.querySelectorAll('.ai-card')[5];assert.equal(latest.hidden,false);assert.equal(latest.querySelector('[data-role]').value,'detail');
});


test('Three complete blocks are the fresh default; extra blocks and legacy saved work remain available',async t=>{
 const e=await setup(t),{$,w}=e;
 assert.equal(w.document.querySelectorAll('.ai-card').length,3);
 for(const c of w.document.querySelectorAll('.ai-card')){
  assert.equal(c.querySelector('[data-result-mode]').value,'complete');
  assert.deepEqual([...c.querySelector('[data-result-mode]').options].map(o=>o.textContent),['Completo','Por capas']);
  assert.equal(c.querySelector('[data-type]').value,'image');
 }
 $('#addAiCard').click();assert.equal(w.document.querySelectorAll('.ai-card').length,4);
 const saved=JSON.parse(w.localStorage.getItem('unes_ai_cards_v1'));delete saved[0].mode;saved[0].type='text';saved[0].prompt='Mi texto guardado';
 const restored=await setup(t,JSON.stringify(saved));assert.equal(restored.w.document.querySelectorAll('.ai-card').length,4);
 assert.equal(restored.$('.ai-card [data-type]').value,'text');assert.equal(restored.$('.ai-card [data-prompt]').value,'Mi texto guardado');assert.equal(restored.$('.ai-card [data-result-mode]').value,'complete');
});

test('Por capas prepares separate scene blocks for review, persists the plan and never submits the whole scene as an image',async t=>{
 const e=await setup(t),{$,w,change}=e,card=$('.ai-card'),before=JSON.stringify(e.document());
 change(card.querySelector('[data-result-mode]'),'layers');card.querySelector('[data-prompt]').value='un pato en un jardín';
 assert.equal(card.querySelector('[data-generate]').textContent,'Preparar capas');card.querySelector('[data-generate]').click();await tick();
 assert.equal(card.dataset.status,'planned');assert.equal(e.calls.length,0);assert.equal(JSON.stringify(e.document()),before);
 const children=[...w.document.querySelectorAll('.ai-card')].slice(3);assert.equal(children.length,2);assert.equal(children[0].querySelector('[data-name]').value,'jardín');assert.equal(children[1].querySelector('[data-name]').value,'pato');
 const restored=await setup(t,w.localStorage.getItem('unes_ai_cards_v1'));assert.equal(restored.$('.ai-card [data-result-mode]').value,'layers');assert.equal(restored.$('.ai-card').dataset.status,'planned');
 $('#generateAiCards').click();await wait(()=>e.calls.length===2);assert.ok(e.calls.every(c=>c.prompt!=='un pato en un jardín'));
 e.pending.forEach((p,i)=>p.resolve({asset:{type:'image',name:'Capa',url:'/api/assets/planned'+i+'/content'}}));await wait(()=>!$('#generateAiCards').disabled);
 $('#composeAiScene').click();await wait(()=>e.document().layers.length===JSON.parse(before).layers.length+2);assert.equal(e.document().layers[0].name,'jardín');assert.equal(e.document().layers.at(-1).name,'pato');
});

test('An ambiguous layered prompt reports a useful error and can switch back to one complete result',async t=>{
 const e=await setup(t),{$,change}=e,card=$('.ai-card');change(card.querySelector('[data-result-mode]'),'layers');card.querySelector('[data-prompt]').value='pato';card.querySelector('[data-generate]').click();await tick();
 assert.equal(e.calls.length,0);assert.equal(card.dataset.status,'failed');assert.match(card.querySelector('[data-state]').textContent,/sujeto y entorno/);
 change(card.querySelector('[data-result-mode]'),'complete');card.querySelector('[data-generate]').click();await wait(()=>e.calls.length===1);assert.equal(e.calls[0].prompt,'pato');e.pending[0].resolve({asset:{type:'image',name:'Pato',url:'/api/assets/single/content'}});await wait(()=>card.dataset.status==='completed');
});
