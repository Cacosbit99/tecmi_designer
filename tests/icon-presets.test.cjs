'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom'),Core=require('../dist/core.js'),Project=require('../dist/project-core.js');
const {validate}=require('../server/content-packs.cjs'),{build,FAMILIES}=require('../scripts/build-icon-presets.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const pack=()=>JSON.parse(read('packs/icon-presets.json'));
const blank=()=>({version:1,name:'Mi proyecto',width:1080,height:1080,background:'#ffffff',layers:[{id:'existing',type:'rect',name:'Contenido existente',x:20,y:20,w:40,h:40,color:'#123456',visible:true,locked:false,opacity:1}],flow:[]});
const settle=()=>new Promise(r=>setImmediate(r));
const wait=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,10))}assert.fail('UI timeout')};

test('84 original icon presets are valid native vectors with seven complete, distinct families',()=>{
 const source=pack();validate(source);assert.equal(source.items.length,84);assert.deepEqual(source,build({write:false}));
 assert.equal(new Set(source.items.map(i=>i.id)).size,84);assert.equal(new Set(source.items.map(i=>JSON.stringify(i.document.layers.map(l=>l.vector.d)))).size,84);
 for(const [family]of FAMILIES)assert.equal(source.items.filter(i=>i.category===family).length,12);
 for(const item of source.items){assert.ok(item.document.layers.length>=2&&item.document.layers.length<=3);assert.ok(item.document.layers.every(l=>l.type==='rect'&&l.vector&&!l.src&&!l.fontSource));assert.ok(item.document.layers.some(l=>l.color===item.palette[0]));assert.equal(item.configurable.color,true);assert.equal(item.configurable.size,true);
  const original=JSON.stringify(item.document),first=Project.insertComponent(blank(),item.document),second=Project.insertComponent(first.document,item.document);
  assert.ok(Core.validProject(second.document));assert.equal(second.document.layers[0].id,'existing');assert.equal(new Set(second.document.layers.map(l=>l.id)).size,second.document.layers.length);assert.notEqual(first.document.layers.at(-1).groupId,second.document.layers.at(-1).groupId);assert.equal(JSON.stringify(item.document),original);
 }
});

async function fixture(t){
 const sources=[pack(),JSON.parse(read('packs/extended-families.json'))],all=sources.flatMap(p=>p.items.map(i=>({...i,pack:p.id,version:p.version})));
 const dom=new JSDOM('<div id="panel-elements"><div class="panel-heading"></div><div class="element-grid"></div></div><div id="panel-templates"><div class="panel-heading"></div></div><dialog id="projectFilesDialog"><div class="file-heading"></div></dialog>',{url:'http://localhost',runScripts:'outside-only'}),w=dom.window;
 t.after(()=>w.close());let current=blank(),selected=[],loads=0;w.structuredClone=structuredClone;w.UnesCore=Core;w.UnesProject=Project;w.URL.createObjectURL=()=> 'blob:preview';w.URL.revokeObjectURL=()=>{};
 w.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};
 w.UnesEditor={ready:Promise.resolve(),document:()=>structuredClone(current),applyDocument:doc=>{current=doc},selectLayers:ids=>{selected=ids},toast(){},thumbnail:async()=>new w.Blob(['thumbnail'])};
 w.UnesBackend={available:true,ready:Promise.resolve(true),request:async url=>{
  if(url==='/assets')return{items:[]};
  if(url==='/content-packs')return{directory:'test',errors:[],items:sources.map(p=>({...p,items:p.items.map(({document,...i})=>({...i,width:240,height:240,layers:document.layers.length}))}))};
  const m=/^\/content-packs\/([^/]+)\/items\/([^/]+)$/.exec(url);if(m){loads++;return{document:structuredClone(all.find(i=>i.pack===m[1]&&i.id===m[2]).document)}}throw Error(url);
 }};
 w.fetch=async url=>({ok:true,json:async()=>url==='/icons/catalog.json'?JSON.parse(read('icons/catalog.json')):[]});
 w.eval(read('icon-library.js'));await settle();w.eval(read('content-packs-ui.js'));await settle();await w.UnesContent.ready;
 return{w,$:s=>w.document.querySelector(s),click:s=>w.document.querySelector(s).click(),current:()=>current,selected:()=>selected,loads:()=>loads,source:all};
}

test('Icon tab exposes all seven families, searches accents and tags, and preserves the other collections',async t=>{
 const f=await fixture(t),w=f.w;
 assert.equal(f.$('#browseIconPresets').hidden,false);assert.equal(f.loads(),0,'No eager source or thumbnail downloads');
 f.click('#browseIconPresets');assert.equal(f.$('#elementTypes [data-type=preset]').getAttribute('aria-pressed'),'true');assert.equal(f.$('#iconPresetFamilies').hidden,false);
 assert.equal(w.document.querySelectorAll('#iconPresetFamilies button').length,8);assert.equal(w.document.querySelectorAll('#packFamilies .pack-tile').length,84);assert.match(f.$('#iconCount').textContent,/84 resultados/);
 for(const [family]of FAMILIES){[...w.document.querySelectorAll('[data-icon-family]')].find(b=>b.dataset.iconFamily===family).click();assert.equal(w.document.querySelectorAll('#packFamilies .pack-tile').length,12);assert.equal(w.document.querySelectorAll('#packFamilies .pack-category').length,1)}
 f.$('#iconPresetFamily').value='Educación';f.$('#iconPresetFamily').dispatchEvent(new w.Event('change'));assert.equal(f.$('#packFamilies .pack-category summary').textContent,'Educación · 12');assert.equal(f.$('#iconPresetFamily').options.length,8);
 f.click('[data-icon-family=Todos]');const search=f.$('#iconSearch');search.value='atomo';search.dispatchEvent(new w.Event('input'));assert.equal(w.document.querySelectorAll('#packFamilies .pack-tile').length,1);assert.equal(f.$('#packFamilies .pack-tile').dataset.item,'atomo');
 search.value='inteligencia artificial';search.dispatchEvent(new w.Event('input'));assert.equal(f.$('#packFamilies .pack-tile').dataset.item,'robot');
 search.value='zzzz';search.dispatchEvent(new w.Event('input'));assert.equal(w.document.querySelectorAll('#packFamilies .pack-tile').length,0);assert.match(f.$('#packFamilies').textContent,/No hay familias/);
 search.value='';search.dispatchEvent(new w.Event('input'));f.click('#elementTypes [data-type=component]');assert.equal(w.document.querySelectorAll('#packFamilies .pack-tile').length,108);assert.equal(f.$('#iconPresetFamilies').hidden,true);
 f.click('#elementTypes [data-type=image]');assert.equal(f.$('.local-packs').hidden,true);
});

test('A preset inserts through its real tile with accent and size, retains existing content, and joins Recents',async t=>{
 const f=await fixture(t),w=f.w,source=JSON.stringify(f.source);
 f.click('#browseIconPresets');f.click('[data-icon-family=Ciencia]');
 f.$('#packSize').value='480';f.$('#packSize').dispatchEvent(new w.Event('change'));f.$('#packAccent').value='#ff3355';f.$('#packUseAccent').checked=true;f.$('#packUseAccent').dispatchEvent(new w.Event('change'));
 f.click('#packFamilies [data-item=atomo]');await wait(()=>f.current().layers.length>1);
 assert.equal(f.current().layers[0].name,'Contenido existente');const added=f.current().layers.slice(1);assert.ok(added.every(l=>l.w===480&&l.h===480));assert.ok(added.some(l=>l.color==='#ff3355'));assert.ok(added.some(l=>l.color==='#263952'));assert.equal(f.selected().length,added.length);assert.equal(new Set(added.map(l=>l.groupId)).size,1);assert.ok(Core.validProject(f.current()));assert.equal(JSON.stringify(f.source),source);
 await wait(()=>!f.$('#projectFilesDialog').hasAttribute('aria-busy'));f.click('#elementTypes [data-type=recent]');assert.equal(f.$('#packFamilies .pack-tile').dataset.item,'atomo');assert.match(w.localStorage.getItem('unes_family_recents_v1'),/icon-presets\/atomo/);
});
