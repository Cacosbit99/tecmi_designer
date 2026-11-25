const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const source=readFileSync(join(__dirname,'../dist/fonts.js'),'utf8'),tick=()=>new Promise(r=>setImmediate(r));
function setup(){
 const dom=new JSDOM('',{url:'http://127.0.0.1:8765',runScripts:'outside-only'}),w=dom.window,loaded=[],faces=new Set();let available=false,requests=0,reconnections=0;
 w.FontFace=class{constructor(family){this.family=family;}async load(){loaded.push(this.family);return this;}};
 Object.defineProperty(w.document,'fonts',{value:{add:face=>faces.add(face)}});
 const library={family:'unesfont-library',name:'Biblioteca',source:'data:font/ttf;base64,YQ=='};
 w.UnesBackend={ready:Promise.resolve(false),get available(){return available;},reconnect:async()=>{reconnections++;available=true;return true;},request:async(path,method,input)=>{
  requests++;if(method==='POST')return{family:'unesfont-upload',name:input.name,source:input.source};return{items:[library]};
 }};
 w.UnesCore={customFont:family=>family?.startsWith('unesfont-')};w.eval(source);
 return{w,loaded,faces,connect(){available=true;w.dispatchEvent(new w.CustomEvent('unes:connection',{detail:{available:true,state:'connected'}}));},get requests(){return requests;},get reconnections(){return reconnections;},close(){w.close();}};
}
test('Custom font library recovers after an offline launch and concurrent connection events do not duplicate faces',async()=>{
 const b=setup();await b.w.UnesFonts.ready;assert.equal(b.requests,0);b.connect();b.connect();await tick();
 assert.equal(b.requests,1);assert.equal(b.faces.size,1);assert.deepEqual(b.loaded,['unesfont-library']);assert.equal(b.w.UnesFonts.entries.size,1);
 b.connect();await tick();assert.equal(b.faces.size,1);assert.equal(b.loaded.length,1);b.close();
});
test('Font uploads use recovered availability and can reconnect despite a permanently false initial ready result',async()=>{
 const b=setup();await b.w.UnesFonts.ready;const file=new b.w.File(['font data'],'Mi fuente.ttf',{type:'font/ttf'});
 const font=await b.w.UnesFonts.upload(file);assert.equal(b.reconnections,1);assert.equal(font.name,'Mi fuente');assert.equal(b.w.UnesFonts.entries.get(font.family).name,'Mi fuente');
 await b.w.UnesFonts.upload(file);assert.equal(b.reconnections,1);assert.equal(b.w.UnesFonts.entries.size,1);b.close();
});
