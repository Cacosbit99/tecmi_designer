const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),Core=require('../dist/core.js'),{validate}=require('../server/content-packs.cjs'),{PNG}=require('pngjs');
const pack=JSON.parse(fs.readFileSync('dist/packs/miniatura-youtube.json'));
test('YouTube family has seven portable 16:9 templates with independent editable text and photos',()=>{
 assert.equal(validate(pack),pack);assert.equal(pack.name,'Miniatura de YouTube');assert.equal(pack.items.length,7);assert.ok(Buffer.byteLength(JSON.stringify(pack))<=32*1024*1024);
 for(const item of pack.items){assert.equal(item.type,'template');assert.equal(item.category,pack.name);assert.equal(item.family,pack.name);const d=item.document;assert.ok(Core.validProject(d));assert.equal(d.width,1280);assert.equal(d.height,720);assert.ok(d.layers.filter(l=>l.type==='text').length>=3);assert.ok(d.layers.some(l=>l.type==='image'&&l.name.startsWith('Retrato reemplazable')));assert.ok(d.layers.every(l=>!l.locked));assert.ok(d.layers.filter(l=>l.src).every(l=>l.src.startsWith('data:image/png;base64,')));assert.equal(new Set(d.layers.map(l=>l.id)).size,d.layers.length);}
});
test('YouTube templates are registered once in the home/gallery category and carry real PNG previews',()=>{
 const catalog=JSON.parse(fs.readFileSync('dist/template-gallery/catalog.json')),items=catalog.filter(i=>i.category===pack.name);assert.equal(items.length,12);
 for(const item of items){assert.equal(catalog.filter(v=>v.id===item.id).length,1);const d=JSON.parse(fs.readFileSync('dist'+item.url));assert.ok(Core.validProject(d));assert.equal(d.layers.length,item.layers);const p=PNG.sync.read(fs.readFileSync('dist'+item.preview));assert.equal(p.width,1280);assert.equal(p.height,720);}
});
test('AI presenters retain real alpha and typography is embedded for portable editable titles',()=>{
 for(const name of ['presentador-negocios','presentador-creador','presentadora-ideas']){const p=PNG.sync.read(fs.readFileSync('dist/template-gallery/assets/youtube-'+name+'.png'));let clear=0,visible=0;for(let i=3;i<p.data.length;i+=4){if(p.data[i]===0)clear++;else visible++;}assert.ok(clear>p.width*p.height*.15);assert.ok(visible>p.width*p.height*.35);}
 for(const item of pack.items){const titles=item.document.layers.filter(l=>Core.customFont(l.fontFamily));assert.ok(titles.length>=2);assert.ok(titles.every(l=>Core.validFontSource(l.fontSource)));}
});
