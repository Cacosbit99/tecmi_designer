'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {JSDOM}=require('jsdom');
const aids=require('../dist/design-aids.js');

test('Safe margins use page dimensions, remain bounded and reject invalid geometry',()=>{
 assert.deepEqual(aids.margins(1920,1080,5,8),{x:96,y:86.4,width:1728,height:907.2});
 assert.deepEqual(aids.margins(1080,1920,5,8),{x:54,y:153.6,width:972,height:1612.8});
 assert.deepEqual(aids.margins(100,100,-5,50),{x:0,y:25,width:100,height:50});
 assert.equal(aids.percent(Infinity),5);assert.equal(aids.percent('nada'),5);
 for(const [width,height] of [[0,100],[100,-1],[NaN,100],[100,Infinity]])assert.throws(()=>aids.margins(width,height));
});

test('Safe area changes are view-only and adapt to pages and zoom without re-rendering layers',async t=>{
 const dom=new JSDOM('<div class="editor-toolbar"><div></div><div></div></div><div id="artboard" style="width:960px;height:540px"><div id="layerSurface"><div data-id="keep">Texto editable</div></div></div>');
 const w=dom.window;t.after(()=>w.close());
 let current={version:1,width:1920,height:1080,layers:[{id:'keep',text:'Texto editable'}],flow:[]},reads=0;
 w.UnesEditor={ready:Promise.resolve(),document:()=>{reads++;return JSON.parse(JSON.stringify(current));}};
 const calls=[];w.UnesTools={add:(...args)=>calls.push(args)};
 const view=await aids.mount(w),document=w.document,layer=document.querySelector('[data-id=keep]'),before=JSON.stringify(current),q=s=>document.querySelector(s);
 const change=(s,value)=>{const n=q(s);n.value=value;n.dispatchEvent(new w.Event('input'));};
 assert.equal(q('#safeAreaOverlay').hidden,true);assert.equal(q('#safeAreaOverlay').parentElement.id,'artboard');assert.equal(q('#safeAreaOverlay').closest('#layerSurface'),null);
 q('#safeAreaEnabled').click();change('#safeAreaHorizontal','10');change('#safeAreaVertical','15');q('#safeAreaCenters').click();
 assert.deepEqual(view.state(),{enabled:true,horizontal:10,vertical:15,centers:true});
 assert.equal(q('.safe-area-boundary').style.left,'10%');assert.equal(q('.safe-area-boundary').style.top,'15%');assert.equal(q('.safe-area-center').hidden,false);
 assert.match(q('#safeAreaDimensions').value,/192 px laterales.*162 px verticales/);assert.equal(JSON.stringify(current),before);assert.equal(q('[data-id=keep]'),layer);
 const readsBeforeZoom=reads;q('#artboard').style.width='1920px';w.dispatchEvent(new w.Event('unes:view'));assert.equal(reads,readsBeforeZoom);assert.equal(q('.safe-area-boundary').style.left,'10%');
 current={...current,width:1080,height:1920};w.dispatchEvent(new w.Event('unes:document'));assert.match(q('#safeAreaDimensions').value,/108 px laterales.*288 px verticales/);assert.equal(q('[data-id=keep]'),layer);
 assert.equal(calls.length,1);assert.equal(calls[0][0],'Lienzo');calls[0][3].click();assert.equal(q('#safeAreaTool').open,true);
 q('#safeAreaTool summary').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(q('#safeAreaTool').open,false);
 const totalChildren=q('#artboard').children.length;await aids.mount(w);assert.equal(q('#artboard').children.length,totalChildren);
});

test('Presets, hiding and outside-click closing do not modify document content',async t=>{
 const dom=new JSDOM('<div class="editor-toolbar"><div></div><div></div></div><div id="artboard"><div id="layerSurface"></div></div><button id="outside">Otro control</button>');
 const w=dom.window;t.after(()=>w.close());let reads=0;w.UnesEditor={ready:Promise.resolve(),document:()=>{reads++;return {width:1000,height:500};}};
 await aids.mount(w);const q=s=>w.document.querySelector(s),preset=q('#safeAreaPreset');
 preset.value='8';preset.dispatchEvent(new w.Event('change'));assert.equal(q('#safeAreaHorizontal').value,'8');assert.equal(q('#safeAreaVertical').value,'8');assert.match(q('#safeAreaDimensions').value,/80 px laterales.*40 px verticales/);
 q('#safeAreaEnabled').click();q('#safeAreaTool').open=true;q('#outside').dispatchEvent(new w.Event('pointerdown',{bubbles:true}));assert.equal(q('#safeAreaTool').open,false);
 q('#safeAreaEnabled').click();assert.equal(q('#safeAreaOverlay').hidden,true);const previous=reads;w.dispatchEvent(new w.Event('unes:view'));assert.equal(reads,previous);
 const css=readFileSync(join(__dirname,'../dist/design-aids.css'),'utf8');assert.match(css,/pointer-events:none/);assert.match(css,/@media print/);assert.match(css,/html\[data-theme=dark\]/);
});
