'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Core=require('../dist/core.js'),Project=require('../dist/project-core.js'),{validate}=require('../server/content-packs.cjs');
const pack=JSON.parse(fs.readFileSync('dist/packs/design-styles.json')),catalog=JSON.parse(fs.readFileSync('dist/template-gallery/catalog.json')).filter(i=>i.id.startsWith('style-'));
test('Original style collection includes twelve editable templates and seventeen pages across seven categories',()=>{
 validate(pack);assert.equal(catalog.length,12);assert.equal(pack.items.length,12);assert.equal(new Set(pack.items.map(i=>i.category)).size,7);assert.equal(pack.items.reduce((n,i)=>n+Core.projectPages(i.document).length,0),17);
 for(const item of catalog){const doc=JSON.parse(fs.readFileSync(path.join('dist',item.url)));assert.ok(Core.validProject(doc),item.id);assert.ok(doc.layers.some(l=>l.type==='text'));assert.ok(doc.layers.filter(l=>l.type!=='image').length>=5);const image=fs.readFileSync(path.join('dist',item.preview));assert.equal(image.subarray(0,8).toString('hex'),'89504e470d0a1a0a');const portable=pack.items.find(i=>'style-'+i.id===item.id).document;for(const l of Core.projectPages(portable).flatMap(p=>p.layers))if(l.src)assert.ok(l.src.startsWith('data:image/'));}
});
test('Carousel and presentation pages switch independently and retain editable text in every page',()=>{
 for(const [id,count]of [['carrusel-marca',4],['presentacion-estudio',3]]){const original=pack.items.find(i=>i.id===id).document,before=JSON.stringify(original);for(const page of Core.projectPages(original)){const switched=Project.switchPage(original,page.id);assert.equal(switched.pageId,page.id);assert.equal(Core.projectPages(switched).length,count);assert.ok(switched.layers.some(l=>l.type==='text'));assert.ok(Core.validProject(switched));}assert.equal(JSON.stringify(original),before);}
});
