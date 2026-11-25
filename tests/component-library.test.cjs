const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {JSDOM}=require('jsdom');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('Component search reuses loaded definitions and explicit refresh invalidates the cache',async t=>{
 const dom=new JSDOM('<section id="panel-elements"><div class="panel-heading"></div></section>',{runScripts:'outside-only'}),w=dom.window;t.after(()=>w.close());
 let loads=0;w.UnesEditor={ready:Promise.resolve(),toast(){}};w.UnesPreviews={document(){}};
 w.UnesBackend={available:true,request:async path=>path==='/components'?{items:[{id:'one',name:'UNES título'},{id:'two',name:'UNES contacto'}]}:(loads++,{document:{name:'Componente',layers:[]}})};
 w.eval(readFileSync(join(__dirname,'../dist/component-library.js'),'utf8'));await settle();
 w.document.querySelector('#refreshComponents').click();await settle();await settle();assert.equal(loads,2);
 const search=w.document.querySelector('#componentSearch');for(const q of ['U','UN','UNES','UNES título','']){search.value=q;search.dispatchEvent(new w.Event('input'));await settle()}
 assert.equal(loads,2,'Typing must not re-request every component');
 w.document.querySelector('#refreshComponents').click();await settle();await settle();assert.equal(loads,4,'Refresh must fetch definitions again');
});
