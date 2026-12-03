const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const {JSDOM}=require('jsdom');
test('Icon library filters accents and categories and inserts a portable resource',{timeout:10000},async()=>{
 const dom=new JSDOM('<div id="panel-elements"><div class="element-grid"></div></div>',{runScripts:'outside-only'});const w=dom.window;let added,placement,resolveAdded;const inserted=new Promise(resolve=>{resolveAdded=resolve});
 const catalog=JSON.parse(fs.readFileSync('dist/icons/catalog.json','utf8'));
 assert.equal(new Set(catalog.map(x=>x.id)).size,catalog.length);
 const collections=catalog.filter(item=>item.collection);
 assert.equal(collections.length,204);assert.equal(new Set(collections.map(item=>item.collection)).size,13);
 w.UnesEditor={ready:Promise.resolve(),addAsset:(a,options)=>{added=a;placement=options;resolveAdded()},toast:()=>{}};
 w.fetch=async url=>url.endsWith('.json')?{ok:true,json:async()=>catalog}:{ok:true,blob:async()=>new w.Blob(['icon'],{type:'image/png'})};
 w.eval(fs.readFileSync('dist/icon-library.js','utf8'));await new Promise(r=>setImmediate(r));
 const input=w.document.querySelector('#iconSearch');input.value='lapiz';input.dispatchEvent(new w.Event('input'));assert.ok(w.document.querySelector('[data-insert="icon-lapiz"]'));assert.ok(w.document.querySelector('[data-insert="icon-lapiz-optico"]'));
 input.value='';input.dispatchEvent(new w.Event('input'));[...w.document.querySelectorAll('#iconCategories button')].find(b=>b.textContent==='Ciencia').click();assert.equal(w.document.querySelectorAll('#iconGrid button[data-insert]').length,5);
 w.document.querySelector('[data-type=collection]').click();
 assert.equal(w.document.querySelectorAll('#iconGrid [data-icon-family]').length,new Set(collections.map(item=>item.category)).size);
 for(const theme of ['Finanzas','Negocios']){
  w.document.querySelector('[data-icon-family="'+theme+'"]').click();
  const family=w.document.querySelector('[data-icon-theme="'+theme+'"]');
  assert.equal(family.querySelectorAll('[data-insert]').length,collections.filter(item=>item.category===theme).length);
  assert.deepEqual([...family.querySelectorAll('h4')].map(item=>item.textContent),['Contorno verde','Ilustración editorial','Verde y dorado']);
  w.document.querySelector('#elementBack').click();
 }
 input.value='brujula dorada';input.dispatchEvent(new w.Event('input'));
 assert.equal(w.document.querySelectorAll('#iconGrid [data-insert]').length,1);
 w.document.querySelector('#parkCatalogIcons').click();
 w.document.querySelector('#iconGrid button[data-insert]').click();await inserted;assert.equal(added.name,'Brújula dorada');assert.equal(added.type,'image');assert.equal(placement.outsidePage,true);assert.ok(added.url.startsWith('data:image/png;base64,'));dom.window.close();
});
test('Project thumbnail renders the persisted shadow effect',()=>{
 const {preview}=require('../server/preview.cjs');const svg=preview({width:500,height:500,background:'#ffffff',layers:[{id:'a',type:'rect',x:50,y:50,w:100,h:100,color:'#123456',opacity:1,visible:true,shadow:{enabled:true,color:'#000000',opacity:.3,x:10,y:15,blur:20}}]},()=>null);
 assert.match(svg,/<feDropShadow dx="10" dy="15" stdDeviation="10"/);assert.match(svg,/filter="url\(#s0\)"/);
});
test('Every catalog icon has a bundled PNG file',()=>{
 const items=JSON.parse(fs.readFileSync('dist/icons/catalog.json','utf8'));
 for(const item of items){const bytes=fs.readFileSync('dist'+item.url);assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',item.id)}
});

test('A failed graphics request remains visible after a library refresh and retries without duplicate elements',async t=>{
 const dom=new JSDOM('<div id="panel-elements"><div class="panel-heading"></div></div>',{url:'http://localhost',runScripts:'outside-only'}),w=dom.window;t.after(()=>w.close());let failing=true;
 w.UnesEditor={ready:Promise.resolve(),toast(){},document:()=>({width:1080,height:1080})};w.UnesBackend={available:true,request:async()=>({items:[]})};
 w.fetch=async url=>({ok:!(failing&&url==='/icons/catalog.json'),json:async()=>JSON.parse(fs.readFileSync('dist'+url))});w.eval(fs.readFileSync('dist/icon-library.js','utf8'));
 const $=s=>w.document.querySelector(s),wait=async fn=>{for(let n=0;n<100;n++){if(fn())return;await new Promise(r=>setTimeout(r,10))}assert.fail('El catálogo no terminó de cargar')};
 await wait(()=>$('#iconCount')?.textContent.includes('Gráficos no disponibles')&&!$('#reloadElementAssets').disabled);
 w.dispatchEvent(new w.Event('unes:assets'));await wait(()=>!$('#reloadElementAssets').disabled);assert.match($('#iconCount').textContent,/Gráficos no disponibles/);
 failing=false;$('#reloadElementAssets').click();await wait(()=>!$('#iconCount').textContent.includes('no disponibles')&&!$('#reloadElementAssets').disabled);
 const total=JSON.parse(fs.readFileSync('dist/icons/catalog.json')).length;
 $('#elementTypes [data-type=icon]').click();assert.match($('#iconCount').textContent,new RegExp('^'+total+' iconos'));
 $('#reloadElementAssets').click();await wait(()=>!$('#reloadElementAssets').disabled);assert.match($('#iconCount').textContent,new RegExp('^'+total+' iconos'));
 $('#elementTypes [data-type=image]').click();assert.equal(w.document.querySelectorAll('#iconGrid [data-insert]').length,JSON.parse(fs.readFileSync('dist/template-gallery/resources.json')).length);
});

test('All bundled template photos are categorized, searchable and insert as independent resources',async()=>{
 const resources=JSON.parse(fs.readFileSync('dist/template-gallery/resources.json'));
 const expected=fs.readdirSync('dist/template-gallery/assets').filter(n=>n.endsWith('.png')).map(n=>'/template-gallery/assets/'+n).sort();
 assert.deepEqual(resources.map(r=>r.url).sort(),expected);assert.equal(new Set(resources.map(r=>r.id)).size,expected.length);
 const dom=new JSDOM('<button data-panel="templates"></button><div id="panel-elements"><div class="panel-heading"></div></div>',{url:'http://localhost',runScripts:'outside-only'}),w=dom.window;let inserted,opened=0;
 w.document.querySelector('[data-panel=templates]').onclick=()=>opened++;w.UnesEditor={ready:Promise.resolve(),addAsset:a=>inserted=a,document:()=>({width:1080,height:1080}),toast(){},bindDrag:(node,payload)=>node.dataset.payload=JSON.stringify(payload)};
 w.fetch=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync('dist'+url)),blob:async()=>new w.Blob(['photo'],{type:'image/png'})});w.eval(fs.readFileSync('dist/icon-library.js','utf8'));await new Promise(r=>setImmediate(r));
 const $=s=>w.document.querySelector(s);$('#elementTypes [data-type=image]').click();$('#iconSearch').value='hamburguesa';$('#iconSearch').dispatchEvent(new w.Event('input'));
 assert.equal(w.document.querySelectorAll('#iconGrid [data-insert]').length,1);const card=$('#iconGrid [data-insert]');assert.equal(JSON.parse(card.dataset.payload).kind,'resource');card.click();for(let n=0;n<100&&!inserted;n++)await new Promise(r=>setTimeout(r,10));assert.ok(inserted,'La foto debe terminar de leerse antes de insertarla');assert.ok(inserted.url.startsWith('data:image/png;base64,'));assert.equal(inserted.name,'Hamburguesa');
 $('#elementTemplates').click();assert.equal(opened,1);dom.window.close();
});

test('Element browser combines type, words, themes and uploaded media without mixing result types',async()=>{
 const dom=new JSDOM('<div id="panel-elements"><div class="panel-heading"></div><div class="element-grid"><button data-add="rect"></button><button data-add="circle"></button><button data-add="image"></button></div><button data-text-preset="title"></button><button data-text-preset="subtitle"></button><button data-text-preset="body"></button></div>',{url:'http://localhost',runScripts:'outside-only'}),w=dom.window;let added;
 w.UnesEditor={ready:Promise.resolve(),addAsset:a=>added=a,document:()=>({width:1080,height:1080}),addLayer:l=>added=l,toast(){}};
 w.UnesBackend={available:true,request:async()=>({items:[{id:'photo',type:'image',name:'Fotografía de ciencias',url:'/api/assets/photo/content'},{id:'clip',type:'video',name:'Clase de ciencias',url:'/api/assets/clip/content'}]})};
 w.fetch=async()=>({ok:true,json:async()=>JSON.parse(fs.readFileSync('dist/icons/catalog.json'))});w.eval(fs.readFileSync('dist/icon-library.js','utf8'));await new Promise(r=>setTimeout(r,20));const $=s=>w.document.querySelector(s);
 $('#elementTypes [data-type=image]').click();$('#iconSearch').value='fotografia ciencias';$('#iconSearch').dispatchEvent(new w.Event('input'));assert.equal(w.document.querySelectorAll('#iconGrid [data-insert]').length,1);$('#iconGrid [data-insert]').click();await new Promise(r=>setImmediate(r));assert.equal(added.type,'image');
 $('#clearElementFilters').click();$('#elementTypes [data-type=video]').click();assert.equal(w.document.querySelectorAll('#iconGrid [data-insert]').length,1);$('#iconGrid [data-insert]').click();await new Promise(r=>setImmediate(r));assert.equal(added.type,'video');
 $('#clearElementFilters').click();$('#elementTypes [data-type=shape]').click();$('#iconSearch').value='linea';$('#iconSearch').dispatchEvent(new w.Event('input'));$('#iconGrid [data-insert]').click();await new Promise(r=>setImmediate(r));assert.equal(added.type,'rect');assert.equal(added.h,6);
 $('#iconSearch').value='arco menta';$('#iconSearch').dispatchEvent(new w.Event('input'));
 assert.equal(w.document.querySelectorAll('#iconGrid [data-insert]').length,1);
 $('#iconGrid [data-insert="arc-menta"]').click();await new Promise(r=>setImmediate(r));assert.equal(added.name,'Arco');assert.ok(added.vector);
 $('#clearElementFilters').click();$('#elementTypes [data-type=recent]').click();assert.equal(w.document.querySelectorAll('#iconGrid [data-insert]').length,4);dom.window.close();
});
