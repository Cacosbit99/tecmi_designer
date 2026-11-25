const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),Core=require('../dist/core.js'),{validate}=require('../server/content-packs.cjs');
const pack=JSON.parse(fs.readFileSync('dist/packs/miniatura-youtube-editorial.json')),find=id=>pack.items.find(i=>i.id===id).document;
test('Editorial YouTube collection adds five portable templates without replacing the first seven',()=>{
 assert.equal(validate(pack),pack);assert.equal(pack.items.length,5);assert.ok(Buffer.byteLength(JSON.stringify(pack))<=32*1024*1024);assert.equal(JSON.parse(fs.readFileSync('dist/packs/miniatura-youtube.json')).items.length,7);
 for(const item of pack.items){assert.equal(item.category,'Miniatura de YouTube');assert.equal(item.family,item.category);assert.equal(item.type,'template');assert.ok(Core.validProject(item.document));assert.equal(item.document.width,1280);assert.equal(item.document.height,720);assert.ok(item.document.layers.every(l=>!l.locked));assert.ok(item.document.layers.filter(l=>l.src).every(l=>l.src.startsWith('data:image/png;base64,')));assert.ok(item.document.layers.filter(l=>l.type==='text').length>=3);}
 const catalog=JSON.parse(fs.readFileSync('dist/template-gallery/catalog.json'));assert.equal(catalog.filter(i=>i.category==='Miniatura de YouTube').length,12);for(const i of pack.items)assert.equal(catalog.filter(v=>v.id===i.id).length,1);
});
test('Before and after retain identical original photos with adjoining independent editable crops and adjustments',()=>{
 const [left,right]=find('youtube-retoque').layers.filter(l=>l.type==='image');assert.equal(left.src,right.src);assert.equal(left.x+left.w,right.x);assert.equal(left.crop.x,0);assert.equal(right.crop.x,1);assert.notDeepEqual(left.adjustments,right.adjustments);
 const a=Core.mediaRect(left.crop.sourceWidth,left.crop.sourceHeight,left.w,left.h,left.fit,left.crop),b=Core.mediaRect(right.crop.sourceWidth,right.crop.sourceHeight,right.w,right.h,right.fit,right.crop);assert.ok(Math.abs(a.sx+a.sw-b.sx)<.001);
});
test('Travel silhouette, journaling typography and independent stadium/athlete remain editable native properties',()=>{
 const traveler=find('youtube-viajes').layers.find(l=>l.type==='image');assert.equal(traveler.outline.enabled,true);assert.equal(traveler.outline.color,'#ffffff');assert.equal(traveler.outline.width,14);
 const journal=find('youtube-journaling').layers.filter(l=>l.type==='text');assert.ok(journal.some(l=>l.fontFamily==='Georgia'));assert.ok(journal.some(l=>l.fontLabel==='Allura'&&Core.validFontSource(l.fontSource)));for(const l of journal)assert.ok(l.h>=l.fontSize*l.text.split('\n').length*(l.lineHeight||1.05));
 const sport=find('youtube-futbol').layers.filter(l=>l.type==='image');assert.equal(sport.length,2);assert.notEqual(sport[0].src,sport[1].src);
});
