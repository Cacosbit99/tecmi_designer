const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const Core=require('../dist/core.js');
const Pro=require('../dist/pro-core.js');
const Media=require('../dist/media-cache.js');
const Layers=require('../dist/layer-renderer.js');
const Canvas=require('../dist/canvas-renderer.js');

const photo=(id='photo',src='data:image/png;base64,dGVzdA==')=>({id,type:'image',name:id,src,x:20,y:20,w:300,h:250,visible:true,opacity:1,locked:false});
function imageEnvironment(dimensions={}){
  const requests=[];
  const env={setTimeout,clearTimeout,Image:class{
    set src(src){requests.push(src);const [w,h]=dimensions[src]||[100,50];this.naturalWidth=w;this.naturalHeight=h;queueMicrotask(()=>src==='failure'&&!env.retry?this.onerror():this.onload())}
  }};
  return {env,requests};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('Gallery thumbnails use bounded canvases and scaled shadow buffers without mutating the source',async()=>{
  const canvases=[],calls=[];const context=()=>new Proxy({scale:(...args)=>calls.push(args),measureText:()=>({width:10})},{get:(target,key)=>key in target?target[key]:()=>{}});
  const env={document:{fonts:{ready:Promise.resolve()},createElement:()=>{const canvas={width:0,height:0,getContext:()=>context(),toBlob:callback=>callback(new Blob(['thumbnail']))};canvases.push(canvas);return canvas;}}};
  const renderer=Canvas.create({env,Core,Pro,media:{}}),page={version:1,name:'Grande',width:8192,height:4096,background:'#ffffff',layers:[{id:'r',type:'rect',name:'Forma',x:10,y:10,w:400,h:200,visible:true,opacity:1,color:'#112233',shadow:{enabled:true,color:'#000000',opacity:.3,blur:10,x:8,y:8}}],flow:[]},before=JSON.stringify(page);
  await renderer.render(page,{format:'jpeg',maxDimension:320});assert.equal(canvases.length,2);for(const canvas of canvases){assert.equal(canvas.width,320);assert.equal(canvas.height,160);}assert.equal(calls.length,2);assert.equal(JSON.stringify(page),before);
});

test('Media cache deduplicates pending and repeated images, retries failures and bounds decoded pixels',async()=>{
  const {env,requests}=imageEnvironment({large:[200,200]});
  const media=Media.create(env,{maxEntries:2,maxPixels:20000});
  const first=media.load(photo('a','first')),same=media.load(photo('b','first'));
  assert.strictEqual(first,same);await first;
  for(let i=0;i<20;i++)await media.load(photo('a','first'));
  assert.equal(requests.filter(src=>src==='first').length,1);
  await media.load(photo('a','second'));await media.load(photo('a','third'));
  assert.equal(media.stats().entries,2);await media.load(photo('a','first'));
  assert.equal(requests.filter(src=>src==='first').length,2);
  await media.load(photo('a','large'));assert.ok(media.stats().pixels<=20000);
  await assert.rejects(media.load(photo('a','failure')),/cargar/);env.retry=true;
  await media.load(photo('a','failure'));assert.equal(requests.filter(src=>src==='failure').length,2);
  media.clear();assert.equal(media.stats().entries,0);assert.equal(media.stats().pixels,0);
});

test('Outlined temporary SVG URLs are revoked and do not pollute the reusable image cache',async()=>{
  const {env}=imageEnvironment();let created=0;const revoked=[];
  env.Blob=Blob;env.URL={createObjectURL(){return 'blob:outline-'+(++created)},revokeObjectURL(src){revoked.push(src)}};
  const media=Media.create(env);const layer={...photo(),outline:{enabled:true,width:5,color:'#ffffff',opacity:1},mask:{shape:'circle',roundness:20}};
  await media.outlined(layer,Pro);await media.outlined(layer,Pro);
  assert.deepEqual(revoked,['blob:outline-1','blob:outline-2']);assert.equal(media.stats().entries,0);
});

test('Keyed canvas layers reuse 100 elements across 50 selection and movement redraws',async t=>{
  const dom=new JSDOM('<main></main>'),env=dom.window;t.after(()=>env.close());
  const surface=env.document.querySelector('main'),renderer=Layers.create({env,Core,Pro});
  let plays=0;env.HTMLMediaElement.prototype.play=()=>{plays++;return Promise.resolve()};
  const layers=Array.from({length:100},(_,i)=>({...photo('image-'+i),...(i===0?{type:'video',src:'/video.mp4'}:{})}));
  renderer.render(surface,layers,1);const nodes=[...surface.children],images=nodes.map(n=>n.firstChild);
  for(let i=0;i<50;i++){
    layers[1].x++;layers[1].rotation++;renderer.render(surface,layers,1,new Set(['image-'+i]));
  }
  assert.deepEqual(renderer.stats(),{created:100,reused:5000,entries:100});
  assert.equal(plays,1);
  nodes.forEach((node,i)=>{assert.strictEqual(surface.children[i],node);assert.strictEqual(node.firstChild,images[i])});
  assert.equal(surface.children[1].style.left,'70px');assert.equal(surface.querySelectorAll('.selected').length,1);
});

test('Layer reconciliation keeps order and detects nested effects, mask and crop edits',t=>{
  const dom=new JSDOM('<main></main>'),env=dom.window;t.after(()=>env.close());
  const surface=env.document.querySelector('main'),renderer=Layers.create({env,Core,Pro});
  const a=photo('a'),b={...photo('b'),mask:{shape:'circle',roundness:20},crop:{zoom:1,x:.5,y:.5,sourceWidth:1000,sourceHeight:500}};
  renderer.render(surface,[a,b],1);const originalA=surface.firstChild,originalB=surface.lastChild;
  renderer.render(surface,[b,a],1);assert.strictEqual(surface.firstChild,originalB);assert.strictEqual(surface.lastChild,originalA);
  b.mask.shape='diamond';renderer.render(surface,[b,a],1);
  assert.notStrictEqual(surface.firstChild,originalB);assert.match(surface.firstChild.querySelector('.image-mask').style.clipPath,/polygon/);
  b.crop.zoom=2;renderer.render(surface,[b,a],1);assert.equal(surface.children.length,2);
  a.visible=false;renderer.render(surface,[b,a],1);assert.equal(surface.children.length,1);
  a.visible=true;renderer.render(surface,[b,a],1);assert.equal(surface.children.length,2);
  const stale=surface.lastChild;renderer.invalidate(a.id);renderer.render(surface,[b,a],1);assert.notStrictEqual(surface.lastChild,stale);
  renderer.clear();assert.equal(surface.children.length,0);
});

test('Layer font loading is scoped to visible editor page and retried only after failure or source change',async t=>{
  const dom=new JSDOM('<main></main>'),env=dom.window;t.after(()=>env.close());
  const calls=[];let fail=true;env.UnesFonts={ensure:async layers=>{calls.push(layers);if(fail)throw Error('temporarily unavailable')}};
  const renderer=Layers.create({env,Core,Pro}),surface=env.document.querySelector('main');
  const text={...photo('text'),type:'text',text:'UNES',fontSize:30,fontFamily:'UnesFont_'+'a'.repeat(64),fontSource:'data:font/woff2;base64,dGVzdA=='};
  renderer.render(surface,[text],1);await settle();fail=false;
  renderer.render(surface,[text],1);await settle();
  for(let i=0;i<25;i++)renderer.render(surface,[text],1,new Set([text.id]));
  assert.equal(calls.length,2);assert.equal(calls[1].length,1);
  text.fontSource='data:font/woff2;base64,bmV3';renderer.render(surface,[text],1);await settle();assert.equal(calls.length,3);
});

test('Shared raster renderer reuses one decoded image across pages and leaves editable data untouched',async t=>{
  const dom=new JSDOM('<main></main>'),env=dom.window;t.after(()=>env.close());
  const images=imageEnvironment();env.Image=images.env.Image;
  const draws=[],ctx={save(){},restore(){},translate(){},rotate(){},beginPath(){},rect(){},clip(){},fillRect(){},drawImage(image){draws.push(image)}};
  env.HTMLCanvasElement.prototype.getContext=()=>ctx;env.HTMLCanvasElement.prototype.toBlob=callback=>callback(new Blob(['png']));
  Object.defineProperty(env.document,'fonts',{value:{ready:Promise.resolve()}});
  const media=Media.create(env),renderer=Canvas.create({env,Core,Pro,media});
  const page={version:1,name:'Página',width:1000,height:1000,background:'#ffffff',layers:[photo()],flow:[]},before=JSON.stringify(page);
  for(let i=0;i<10;i++)await renderer.render(page);
  assert.equal(images.requests.length,1);assert.equal(draws.length,10);assert.ok(draws.every(image=>image===draws[0]));
  assert.equal(JSON.stringify(page),before);assert.equal(media.stats().hits,9);
});

async function editorForPreview(){
  const base=join(__dirname,'../dist'),dom=new JSDOM(readFileSync(join(base,'index.html'),'utf8'),{url:'https://example.test',runScripts:'outside-only'}),w=dom.window,saves=[];
  const page={version:1,name:'Previews',width:1000,height:1000,background:'#ffffff',layers:[{...photo(),crop:{x:.5,y:.5,zoom:2,sourceWidth:1000,sourceHeight:500}}],flow:[]};
  w.UnesStore={read:async()=>page,save:async value=>{saves.push(JSON.stringify(value))}};
  w.ResizeObserver=class{observe(){}};w.HTMLElement.prototype.setPointerCapture=()=>{};
  w.HTMLMediaElement.prototype.play=()=>Promise.resolve();w.confirm=()=>true;
  Object.defineProperty(w.document,'fonts',{value:{ready:Promise.resolve()}});
  w.Image=imageEnvironment().env.Image;
  for(const file of ['core.js','pro-core.js','providers.js','media-cache.js','canvas-renderer.js','layer-renderer.js','history-core.js','app.js','pro-tools.js','photo-tools.js'])w.eval(readFileSync(join(base,file),'utf8'));
  await settle();await settle();w.UnesEditor.selectLayers(['photo']);
  function pointer(target,type,x=100,y=100){const event=new w.Event(type,{bubbles:true,cancelable:true});Object.assign(event,{button:0,pointerId:1,clientX:x,clientY:y});target.dispatchEvent(event)}
  return {w,saves,dom,pointer};
}

test('Crop drag cancellation with Escape and pointercancel restores saved framing and history',async t=>{
  for(const cancel of ['Escape','pointercancel'])await t.test(cancel,async()=>{
    const {w,saves,pointer}=await editorForPreview();try{
      const E=w.UnesEditor,d=w.document,surface=d.querySelector('#layerSurface'),before=JSON.stringify(E.document()),count=saves.length;
      d.querySelector('#proCropDrag').click();await settle();
      const image=d.querySelector('.design-layer img'),left=image.style.left,top=image.style.top;
      pointer(image,'pointerdown');pointer(surface,'pointermove',130,120);assert.notEqual(image.style.left,left);
      if(cancel==='Escape')w.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));else pointer(surface,'pointercancel',130,120);
      const restored=d.querySelector('.design-layer img');assert.equal(restored.style.left,left);assert.equal(restored.style.top,top);
      assert.equal(JSON.stringify(E.document()),before);assert.equal(saves.length,count);assert.equal(d.querySelector('#undoBtn').disabled,true);
    }finally{w.close()}
  });
});

test('Uncommitted photo color previews reset on selection or explicit refresh without saving',async t=>{
  const {w,saves}=await editorForPreview();t.after(()=>w.close());const E=w.UnesEditor,d=w.document,before=JSON.stringify(E.document()),count=saves.length;
  const brightness=d.querySelector('#photoBrightness');brightness.value='170';brightness.dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.match(d.querySelector('.design-layer img').style.filter,/brightness\(170%\)/);
  const original=d.querySelector('.design-layer img');E.selectLayers([]);assert.strictEqual(d.querySelector('.design-layer img'),original);assert.match(original.style.filter,/brightness\(100%\)/);
  E.selectLayers(['photo']);brightness.value='130';brightness.dispatchEvent(new w.Event('input',{bubbles:true}));E.refresh();
  assert.match(d.querySelector('.design-layer img').style.filter,/brightness\(100%\)/);assert.equal(JSON.stringify(E.document()),before);assert.equal(saves.length,count);
});
