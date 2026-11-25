window.UnesProviders = (() => {
  const base='https://aihorde.net/api/v2';
  const headers={'Content-Type':'application/json',apikey:'0000000000','Client-Agent':'TecmilenioDesigner:1.5'};
  const paused=(ms,signal)=>new Promise((resolve,reject)=>{
    if(signal.aborted){reject(new DOMException('Cancelado','AbortError'));return}
    const cancel=()=>{clearTimeout(timer);reject(new DOMException('Cancelado','AbortError'))};
    const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve()},ms);
    signal.addEventListener('abort',cancel,{once:true});
  });
  async function request(path,options={},signal){
    if(signal?.aborted)throw new DOMException('Cancelado','AbortError');
    const controller=new AbortController();const cancel=()=>controller.abort(signal.reason);signal?.addEventListener('abort',cancel,{once:true});
    if(signal?.aborted)controller.abort(signal.reason);
    const timer=setTimeout(()=>controller.abort(),25000);
    try{
      const response=await fetch(base+path,{...options,headers,signal:controller.signal});
      let body;try{body=await response.json()}catch{throw new Error('AI Horde no devolvió una respuesta válida.')}
      if(!response.ok)throw new Error(body.message||'AI Horde: error '+response.status);
      return body;
    }catch(error){if(signal?.aborted)throw new DOMException('Cancelado','AbortError');if(error.name==='AbortError')throw new Error('AI Horde no respondió a tiempo.');if(error instanceof TypeError)throw new Error('No se pudo conectar con AI Horde. Revisa tu conexión o inténtalo más tarde.');throw error}
    finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
  }
  function size(width,height){
    const ratio=width/height;
    if(ratio>1.3)return {width:640,height:384};
    if(ratio<.77)return {width:384,height:640};
    return {width:512,height:512};
  }
  async function sourceWebp(src,width,height){
    const image=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('No se pudo leer la imagen de origen.'));i.src=src});
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'),rect=window.UnesCore.mediaRect(image.naturalWidth,image.naturalHeight,width,height,'contain');
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,width,height);ctx.drawImage(image,rect.sx,rect.sy,rect.sw,rect.sh,rect.dx,rect.dy,rect.dw,rect.dh);
    const data=canvas.toDataURL('image/webp',.9);if(!data.startsWith('data:image/webp;'))throw new Error('Este navegador no permite preparar WEBP.');return data.split(',')[1];
  }
  async function horde({prompt,type,model,width,height,source,signal,onUpdate=()=>{}}){
    if(!['image','edit'].includes(type))throw new Error('La prueba gratuita de AI Horde genera imágenes. Video requiere otro proveedor.');
    const dimensions=size(width,height);
    const body={prompt,params:{...dimensions,steps:20,n:1,sampler_name:'k_euler',cfg_scale:7.5},models:[model||'stable_diffusion'],nsfw:false,censor_nsfw:true,trusted_workers:true,r2:false,shared:true};
    if(type==='edit'){if(!source?.src)throw new Error('Selecciona una imagen de origen.');body.source_image=await sourceWebp(source.src,dimensions.width,dimensions.height);body.source_processing='img2img';body.params.denoising_strength=.55}
    const created=await request('/generate/async',{method:'POST',body:JSON.stringify(body)},signal);
    if(typeof created.id!=='string')throw new Error('AI Horde no entregó un ID de trabajo.');
    const jobId=created.id;let completed=false;
    try{
      for(let n=0;n<85;n++){
        const status=await request('/generate/check/'+encodeURIComponent(jobId),{},signal);
        if(status.faulted)throw new Error('El trabajo de AI Horde falló.');
        if(status.done){completed=true;break}
        onUpdate(status.processing?'Generando…':`Cola ${status.queue_position??'—'} · ${status.wait_time??'—'} s`);
        await paused(7000,signal);
      }
      if(!completed)throw new Error('La cola gratuita tardó más de 10 minutos. Intenta de nuevo más tarde.');
      const result=await request('/generate/status/'+encodeURIComponent(jobId),{},signal),generation=result.generations?.[0];
      if(!generation||generation.censored||typeof generation.img!=='string'||!generation.img)throw new Error('AI Horde no entregó una imagen utilizable.');
      const data=generation.img.startsWith('data:')?generation.img:'data:image/webp;base64,'+generation.img;
      if(!window.UnesCore.validSource(data))throw new Error('AI Horde devolvió un recurso incompatible.');
      return {status:'completed',asset:{type:'image',url:data,name:'AI Horde · '+(generation.model||model||'imagen')},provider:'aihorde',jobId};
    }finally{if(!completed)request('/generate/status/'+encodeURIComponent(jobId),{method:'DELETE'}).catch(()=>{})}
  }
  return {horde,size};
})();
