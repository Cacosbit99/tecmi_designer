const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHorde}=require('../server/ai.cjs');
test('Free image queue survives the old polling limit and transient status failures without resubmission',async()=>{
  let submissions=0,checks=0,deletions=0;
  const horde=createHorde({pollMs:0,fetchImpl:async(url,options)=>{
    if(options.method==='DELETE'){deletions++;return {ok:true,json:async()=>({})};}
    if(url.endsWith('/async')){submissions++;return {ok:true,json:async()=>({id:'queued'})};}
    if(url.includes('/check/')){checks++;if(checks===30)return {ok:false,status:503};return {ok:true,json:async()=>({done:checks>100,queue_position:100-checks})};}
    return {ok:true,json:async()=>({generations:[{img:'YQ==',model:'Rev Animated'}]})};
  }});
  const result=await horde.generate({type:'image',prompt:'Bird',document:{width:512,height:512}},new AbortController().signal,()=>{});
  assert.equal(result.name,'AI Horde · Rev Animated');assert.equal(checks,101);assert.equal(submissions,1);assert.equal(deletions,0);
});
test('Explicit user cancellation still removes the remote Horde job',async()=>{
  const controller=new AbortController();let deleted=false;
  const horde=createHorde({pollMs:0,fetchImpl:async(url,options)=>{
    if(options.method==='DELETE'){deleted=true;return {ok:true,json:async()=>({})};}
    return {ok:true,json:async()=>url.endsWith('/async')?{id:'queued'}:{done:false}};
  }});
  await assert.rejects(horde.generate({type:'image',prompt:'Bird',document:{width:512,height:512}},controller.signal,()=>controller.abort()),{name:'AbortError'});
  assert.equal(deleted,true);
});
const vm=require('node:vm');
const fs=require('node:fs');
test('Browser waits beyond 360 status checks without cancelling its server job',async()=>{
  let polls=0,deletes=0;
  const events=new EventTarget();
  const context={window:{dispatchEvent:event=>events.dispatchEvent(event),addEventListener:(...args)=>events.addEventListener(...args),removeEventListener:(...args)=>events.removeEventListener(...args)},AbortSignal,AbortController,CustomEvent,DOMException,setTimeout:fn=>setImmediate(fn),clearTimeout:clearImmediate,fetch:async(url,options)=>{
    if(options.method==='DELETE')deletes++;
    const data=url.endsWith('/session')?{token:'test',storage:'sqlite'}:url.endsWith('/generate')?{jobId:'test'}:++polls>365?{status:'completed',asset:{url:'/api/assets/test/content'}}:{status:'running'};
    return {ok:true,json:async()=>data};
  }};
  vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../dist/backend.js'),'utf8'),context);
  const result=await context.window.UnesBackend.generate({},new AbortController().signal);
  assert.equal(result.status,'completed');assert.equal(polls,366);assert.equal(deletes,0);context.window.UnesBackend.dispose();
});
