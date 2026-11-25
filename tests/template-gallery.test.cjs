const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const {JSDOM}=require('jsdom');const Core=require('../dist/core.js');
test('Bundled gallery contains 69 valid editable documents without installation-specific asset ids',()=>{
 const catalog=JSON.parse(fs.readFileSync('dist/template-gallery/catalog.json'));assert.equal(catalog.length,69);
 assert.equal(catalog.filter(item=>item.featured).length,4);
 assert.equal(catalog.filter(item=>item.category==='Miniatura de YouTube').length,12);
 assert.equal(catalog.filter(item=>item.category==='Publicidad de carreras').length,5);
 for(const item of catalog){const doc=JSON.parse(fs.readFileSync('dist'+item.url));assert.ok(Core.validProject(doc),item.id);assert.ok(doc.layers.some(l=>l.type==='text'));assert.ok(!doc.layers.some(l=>l.src?.startsWith('/api/assets/')));assert.ok(fs.statSync('dist'+item.preview).size>0)}
});
test('Gallery filters themes and imports a portable new project after saving current work',async()=>{
 const dom=new JSDOM('<div class="app"><div id="panel-templates"></div></div><div id="homeView"><nav></nav></div>',{runScripts:'outside-only'});const w=dom.window;let saved=false,created,replaced;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.UnesCore=Core;w.UnesBackend={available:true};
 w.UnesEditor={ready:Promise.resolve(),running:false,save:async()=>{saved=true;return{}},replace:d=>replaced=d,refresh(){},toast(){}};
 w.UnesStore={flush:async()=>true,create:async d=>{assert.ok(saved);created=d;return d}};
 w.fetch=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync('dist'+url)),blob:async()=>new w.Blob([fs.readFileSync('dist'+url)],{type:'image/png'})});
 w.eval(fs.readFileSync('dist/template-gallery.js','utf8'));await new Promise(r=>setTimeout(r,20));
 const theme=w.document.querySelector('#templateTheme');theme.value='Tecnología';theme.dispatchEvent(new w.Event('change'));assert.equal(w.document.querySelectorAll('#templateGalleryGrid article').length,3);
 theme.value='';theme.dispatchEvent(new w.Event('change'));await w.UnesGallery.use(w.UnesGallery.items()[0].id);assert.ok(created);assert.equal(created,replaced);assert.ok(created.layers.filter(l=>l.src).every(l=>l.src.startsWith('data:image/')));dom.window.close();
});

test('Importing a multipage template embeds images from inactive pages without modifying its source',async()=>{
 const dom=new JSDOM('<div class="app"><div id="panel-templates"></div></div><div id="homeView"></div>',{runScripts:'outside-only'}),w=dom.window;let created;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.UnesCore=Core;w.UnesBackend={available:true};w.UnesEditor={ready:Promise.resolve(),save:async()=>{},replace(){},refresh(){},toast(){}};w.UnesStore={flush:async()=>true,create:async d=>{created=d;return d}};w.fetch=async()=>({ok:true,json:async()=>[],blob:async()=>new w.Blob(['png'],{type:'image/png'})});
 const source={version:1,name:'Carrusel',width:1080,height:1080,background:'#ffffff',layers:[{id:'photo',type:'image',name:'Logo',src:'/assets/unes-desing-logo.png',x:0,y:0,w:200,h:200,visible:true,locked:false,opacity:1}],flow:[]},multi=require('../dist/project-core.js').addPage(source);const before=JSON.stringify(multi);w.eval(fs.readFileSync('dist/template-gallery.js','utf8'));await new Promise(r=>setImmediate(r));await w.UnesGallery.useDocument(multi);assert.ok(created.pages[0].layers[0].src.startsWith('data:image/png;'));assert.equal(created.layers.length,0);assert.equal(JSON.stringify(multi),before);dom.window.close();
});
