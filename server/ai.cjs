'use strict';
const {setTimeout:delay} = require('node:timers/promises');
const {fail} = require('./database.cjs');

function createHorde({fetchImpl=fetch, key=process.env.AI_HORDE_KEY||'0000000000', pollMs=7000}={}) {
  async function request(path, options={}, signal) {
    const response=await fetchImpl('https://aihorde.net/api/v2'+path, {
      ...options, signal:signal?AbortSignal.any([signal,AbortSignal.timeout(25000)]):AbortSignal.timeout(25000),
      headers:{'Content-Type':'application/json',apikey:key,'Client-Agent':'Tecmilenio-Designer:1.5:local'}
    });
    if(!response.ok) throw Object.assign(fail(502,`AI Horde devolvió HTTP ${response.status}.`),{retryable:response.status===429||response.status>=500});
    return response.json();
  }
  async function generate(input, signal, update, context={}) {
    if(input.type==='video') throw fail(503,'Video requiere configurar un proveedor en el servidor.');
    const ratio=input.document.width/input.document.height;
    const dimensions=ratio>1.3?{width:640,height:384}:ratio<.77?{width:384,height:640}:{width:512,height:512};
    const payload={prompt:input.prompt,params:{...dimensions,steps:20,n:1,sampler_name:'k_euler',cfg_scale:7.5},
      models:[input.model||'stable_diffusion'],nsfw:false,censor_nsfw:true,trusted_workers:true,r2:false,shared:true};
    if(input.type==='edit') {
      payload.source_image=input.source.src.split(',')[1];
      payload.source_processing='img2img';payload.params.denoising_strength=.55;
    }
    const job=context.resume||await request('/generate/async',{method:'POST',body:JSON.stringify(payload)},signal);
    if(typeof job.id!=='string') throw fail(502,'AI Horde no entregó un identificador.');
    context.checkpoint?.({id:job.id});
    let completed=false;
    try {
      while(true) {
        signal.throwIfAborted();
        let status;
        try {status=await request('/generate/check/'+encodeURIComponent(job.id),{},signal);}
        catch(error){
          if(signal.aborted||!(error.retryable||error.name==='TimeoutError'||error instanceof TypeError))throw error;
          update('AI Horde: esperando conexión; la solicitud sigue en cola.');
          await delay(pollMs,undefined,{signal});continue;
        }
        if(status.faulted) throw fail(502,'AI Horde no pudo generar la imagen.');
        if(status.done) {
          const result=await request('/generate/status/'+encodeURIComponent(job.id),{},signal);
          const image=result.generations?.[0];
          if(!image||image.censored||typeof image.img!=='string') throw fail(502,'El proveedor no entregó una imagen utilizable.');
          completed=true;
          return {name:'AI Horde · '+(image.model||'imagen'),data:image.img.startsWith('data:')?image.img:'data:image/webp;base64,'+image.img};
        }
        update(`Cola ${status.queue_position??'—'} · ${status.wait_time??'—'} s`);
        await delay(pollMs,undefined,{signal});
      }
    } finally {
      if(!completed&&signal.aborted&&signal.reason?.message!=='server-shutdown') await request('/generate/status/'+encodeURIComponent(job.id),{method:'DELETE'}).catch(()=>{});
    }
  }
  return {generate};
}
module.exports={createHorde};
