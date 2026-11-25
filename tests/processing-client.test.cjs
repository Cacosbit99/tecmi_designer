'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function client(fetch){const events=new EventTarget(),context={window:{dispatchEvent:e=>events.dispatchEvent(e),addEventListener:(...args)=>events.addEventListener(...args),removeEventListener:(...args)=>events.removeEventListener(...args)},AbortSignal,AbortController,CustomEvent,DOMException,setTimeout:fn=>setImmediate(fn),clearTimeout:clearImmediate,fetch};vm.runInNewContext(fs.readFileSync('dist/backend.js','utf8'),context);return context.window.UnesBackend;}
const response=value=>({ok:true,json:async()=>value});
test('Local processing reconnects to a known job without repeating submission and returns the retained result',async()=>{
 let posts=0,polls=0;const updates=[],api=client(async(url,options)=>{if(url.endsWith('/session'))return response({token:'local',storage:'sqlite'});if(options.method==='POST'){posts++;return response({id:'known-job'});}polls++;if(polls===1)throw TypeError('Disconnected');return response(polls===2?{status:'running'}:{status:'completed',url:'/api/processing/known-job/content'});});
 try{const result=await api.process({kind:'export',format:'pdf'},new AbortController().signal,message=>updates.push(message));assert.equal(result.status,'completed');assert.equal(posts,1);assert.equal(polls,3);assert.ok(updates.some(s=>s.includes('Reconectando')));}finally{api.dispose();}
});
test('Explicit local-processing cancellation cancels the same persisted job once',async()=>{
 let posts=0,deletes=0;const controller=new AbortController(),api=client(async(url,options)=>{if(url.endsWith('/session'))return response({token:'local',storage:'sqlite'});if(options.method==='POST'){posts++;return response({id:'cancel-job'});}if(options.method==='DELETE'){deletes++;return response({status:'cancelled'});}return response({status:'running'});});
 try{await assert.rejects(api.process({kind:'remove-background'},controller.signal,()=>controller.abort()),e=>e.name==='AbortError');await new Promise(r=>setImmediate(r));assert.equal(posts,1);assert.equal(deletes,1);}finally{api.dispose();}
});
