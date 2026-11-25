'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const Core=require('../dist/core.js'),{validate}=require('../server/content-packs.cjs');
test('Creative templates retain editable typography, portable fonts and separate photographic layers',()=>{
 const pack=JSON.parse(fs.readFileSync('dist/packs/creative-editorial.json'));validate(pack);assert.equal(pack.items.length,5);
 for(const item of pack.items){assert.ok(Core.validProject(item.document));assert.ok(item.document.layers.filter(l=>l.type==='text').length>=4);assert.ok(item.document.layers.some(l=>l.type==='image'));for(const l of item.document.layers){assert.equal(l.locked,false);if(l.src)assert.ok(l.src.startsWith('data:image/png;base64,'));if(Core.customFont(l.fontFamily))assert.ok(l.fontSource.startsWith('data:font/ttf;base64,'));}}
 const nature=pack.items.find(i=>i.id==='naturaleza-profunda').document.layers;
 assert.ok(nature.findIndex(l=>l.name.startsWith('Paisaje'))>nature.findIndex(l=>l.text==='NATURALEZA'),'Landscape overlaps editable headline');
 const collage=pack.items.find(i=>i.id==='tradicion-collage').document.layers;assert.equal(collage.filter(l=>l.name.startsWith('Papel de letra')).length,9);
});
test('Gallery resolves new local visual assets when opening a portable template and rejects unrelated paths',async t=>{
 const dom=new JSDOM('<div class="app"><div id="panel-templates"></div></div><div id="homeView"></div>',{runScripts:'outside-only'}),w=dom.window;t.after(()=>w.close());let created,reads=0;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.UnesCore=Core;w.UnesBackend={available:true};w.UnesEditor={ready:Promise.resolve(),save:async()=>{},replace(){},refresh(){},toast(){}};w.UnesStore={flush:async()=>true,create:async d=>{created=d;return d}};
 w.fetch=async url=>({ok:true,json:async()=>[],blob:async()=>{reads++;return new w.Blob([fs.readFileSync(path.join('dist',url))],{type:'image/png'})}});
 w.eval(fs.readFileSync('dist/template-gallery.js','utf8'));await new Promise(resolve=>setImmediate(resolve));await w.UnesGallery.ready;
 const source=JSON.parse(fs.readFileSync('dist/template-gallery/creative-naturaleza-profunda.json'));await w.UnesGallery.useDocument(source);assert.equal(reads,2);assert.ok(created.layers.filter(l=>l.src).every(l=>l.src.startsWith('data:image/')));assert.ok(source.layers.some(l=>l.src?.startsWith('/template-gallery/visual-assets/')));
 const invalid=structuredClone(source);invalid.layers.find(l=>l.src).src='/private/photo.png';await assert.rejects(w.UnesGallery.useDocument(invalid),/recurso externo/);
});
