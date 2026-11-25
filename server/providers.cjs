'use strict';
const {createHorde}=require('./ai.cjs');
const {fail}=require('./database.cjs');
const {setTimeout:delay}=require('node:timers/promises');
const {randomUUID}=require('node:crypto');
const https=require('node:https');
const dns=require('node:dns/promises');
const net=require('node:net');

// Fetch provider output only. Pin a public IPv4 address and validate every redirect.
async function downloadMedia(raw,signal,headers={},redirects=0) {
  const url=new URL(raw);
  if(url.protocol!=='https:'||url.username||url.password||url.port&&url.port!=='443'||net.isIP(url.hostname))throw fail(502,'URL de recurso no admitida.');
  const addresses=await dns.lookup(url.hostname,{all:true,family:4});
  const allowed=addresses.filter(({address})=>{
    const [a,b]=address.split('.').map(Number);
    return a!==0&&a!==10&&a!==127&&a!==169&&a<224&&!(a===172&&b>=16&&b<=31)&&!(a===192&&b===168)&&!(a===100&&b>=64&&b<=127)&&!(a===198&&(b===18||b===19));
  });
  if(!allowed.length||allowed.length!==addresses.length)throw fail(502,'Dirección de recurso no admitida.');
  return new Promise((resolve,reject)=>{
    const request=https.get(url,{headers,signal,lookup:(_host,_options,callback)=>callback(null,allowed[0].address,4)},response=>{
      if([301,302,303,307,308].includes(response.statusCode)){
        response.resume();
        if(redirects>=3)return reject(fail(502,'Demasiadas redirecciones.'));
        const next=new URL(response.headers.location,url);
        // Credentials never follow a redirect to a different origin.
        resolve(downloadMedia(next.href,signal,next.origin===url.origin?headers:{},redirects+1));return;
      }
      if(response.statusCode!==200){response.resume();reject(fail(502,'No se pudo descargar el resultado.'));return;}
      const chunks=[];let size=0;
      response.on('data',chunk=>{size+=chunk.length;if(size>15*1024*1024){response.destroy(fail(413,'El resultado supera 15 MB.'));return;}chunks.push(chunk);});
      response.on('error',reject);
      response.on('end',()=>resolve({buffer:Buffer.concat(chunks),mime:response.headers['content-type']?.split(';')[0]}));
    });
    request.setTimeout(30000,()=>request.destroy(fail(504,'La descarga tardó demasiado.')));
    request.on('error',reject);
  });
}
function createRouter({env=process.env,fetchImpl=fetch,download=downloadMedia,pollMs=5000,retryDelayMs=1500}={}) {
  const googleKey=env.GEMINI_API_KEY,openaiKey=env.OPENAI_API_KEY,hfKey=env.HF_API_KEY_ID,hfSecret=env.HF_API_KEY_SECRET;
  const catalog=[
    {id:'aihorde',name:'AI Horde',configured:true,note:'Gratuito, cola compartida; las generaciones anónimas son públicas.',models:[
      {id:'stable_diffusion',name:'Stable Diffusion',types:['image','edit']},
      {id:'Lyriel',name:'Lyriel',types:['image','edit']},
      {id:'Rev Animated',name:'Rev Animated',types:['image','edit']}
    ]},
    {id:'google',name:'Google Gemini',configured:!!googleKey,note:'Texto: cuota según cuenta. Imagen y video: requieren cuota de pago.',models:[
      {id:'gemini-3.1-flash-lite',name:'Gemini 3.1 Flash Lite · texto',types:['prompt']},
      {id:'gemini-3.8-flash',name:'Gemini 3.8 Flash · texto',types:['prompt']},
      {id:'gemini-nano-banana-2.1',name:'Nano Banana 2.1',types:['image','edit']},
      {id:'gemini-3.1-flash-image',name:'Gemini 3.1 Flash Image',types:['image','edit']},
      {id:'gemini-omni-1.1-flash',name:'Gemini Omni 1.1 Flash · video',types:['video']}
    ]},
    {id:'openai',name:'OpenAI',configured:!!openaiKey,note:'Requiere clave y cuota de API.',models:[
      {id:'gpt-image-2.5-flare',name:'GPT Image 2.5 Flare',types:['image','edit']},
      {id:'gpt-image-2.5-sunburst',name:'GPT Image 2.5 Sunburst',types:['image','edit']}
    ]},
    {id:'higgsfield',name:'Higgsfield AI',configured:!!(hfKey&&hfSecret),note:'Requiere API key ID, secret y créditos. Adaptador SOUL V2.',models:[
      {id:'higgsfield-ai/soul/v2/standard',name:'SOUL V2 Standard',types:['image']}
    ]}
  ];
  const horde=createHorde({fetchImpl,key:env.AI_HORDE_KEY||'0000000000',pollMs});
  function validate(input) {
    const id=input.provider==='server'?'aihorde':input.provider||'aihorde';
    const provider=catalog.find(p=>p.id===id);
    if(!provider)throw fail(400,'Proveedor desconocido.');
    if(!provider.configured)throw fail(503,`${provider.name}: falta configurar la clave en el servidor.`);
    const model=provider.models.find(m=>m.id===input.model)||(!input.model?provider.models.find(m=>m.types.includes(input.type)):null);
    if(!model||!model.types.includes(input.type))throw fail(400,'El modelo no admite este tipo de bloque.');
    return {...input,provider:id,model:model.id};
  }
  async function request(url,options,signal) {
    const response=await fetchImpl(url,{...options,redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(180000)])});
    if(!response.ok){
      const messages={
        503:'El proveedor está temporalmente saturado o no disponible (HTTP 503). Inténtalo de nuevo en unos momentos.',
        429:'Se alcanzó la cuota o el límite de solicitudes del proveedor (HTTP 429). Revisa la cuota antes de repetir.',
        401:'El proveedor rechazó la credencial (HTTP 401). Revisa la clave del servidor.',
        403:'El proveedor no permite esta operación (HTTP 403). Revisa los permisos y el acceso al modelo.',
        404:'El modelo o recurso no está disponible en el proveedor (HTTP 404).'
      };
      throw Object.assign(fail(response.status===429?429:502,messages[response.status]||`El proveedor devolvió HTTP ${response.status}. No se pudo completar la solicitud.`),{providerStatus:response.status});
    }
    return response.status===204?{}:response.json();
  }
  const split=src=>{const match=/^data:(image\/(?:png|jpeg|webp));base64,([\s\S]+)$/.exec(src||'');if(!match)throw fail(400,'La imagen de origen no es válida.');return {mime:match[1],data:match[2]};};
  async function google(input,signal,update) {
    if(input.type==='prompt') {
      let result;
      for(let attempt=0;attempt<3;attempt++){
        try{result=await request('https://generativelanguage.googleapis.com/v1beta/models/'+input.model+':generateContent',{
        method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':googleKey},
        body:JSON.stringify({contents:[{parts:[{text:input.prompt}]}],generationConfig:{maxOutputTokens:1024}})
        },signal);break;}
        catch(error){
          // Retry only an explicit temporary rejection of a text request.
          // Never resubmit ambiguous timeouts, paid media jobs or quota errors.
          if(error.providerStatus!==503||attempt===2)throw error;
          update(`Gemini está ocupado. Reintentando texto (${attempt+2}/3)…`);
          await delay(retryDelayMs*2**attempt,undefined,{signal});
        }
      }
      const text=result.candidates?.[0]?.content?.parts?.filter(p=>typeof p.text==='string'&&!p.thought).map(p=>p.text).join('\n');
      if(!text)throw fail(502,'Google no devolvió texto utilizable.');
      return {text:text.slice(0,8000)};
    }
    const parts=[{type:'text',text:input.prompt}];
    if(input.source){const media=split(input.source.src);parts.unshift({type:'image',mime_type:media.mime,data:media.data});}
    const headers={'Content-Type':'application/json','x-goog-api-key':googleKey};
    const type=input.type==='prompt'?'text':input.type==='video'?'video':'image';
    const result=await request('https://generativelanguage.googleapis.com/v1beta/interactions',{method:'POST',headers,
      body:JSON.stringify({model:input.model,input:parts,response_format:{type,...(type==='video'?{delivery:'uri',resolution:'720p'}:{})}})},signal);
    const outputs=[...(result.outputs||[]),...(result.steps||[]).filter(s=>s.type==='model_output').flatMap(s=>s.content||[])];
    if(type==='text'){
      const text=result.output_text||outputs.filter(o=>o.type==='text').map(o=>o.text).join('\n');
      if(!text)throw fail(502,'Google no devolvió texto.');return {text:text.slice(0,8000)};
    }
    const output=result[type==='video'?'output_video':'output_image']||outputs.find(o=>o.type===type);
    if(!output)throw fail(502,'Google no devolvió un recurso utilizable.');
    if(output.data)return {name:input.model,data:`data:${output.mime_type||'image/png'};base64,${output.data}`};
    if(type==='video'&&output.uri){
      let file;
      if(/^files\/[a-zA-Z0-9_-]+$/.test(output.uri))file=output.uri;
      else {const u=new URL(output.uri);if(u.origin!=='https://generativelanguage.googleapis.com')throw fail(502,'URL de Google no válida.');file=u.pathname.match(/\/v1beta\/(files\/[a-zA-Z0-9_-]+)/)?.[1];}
      if(!file)throw fail(502,'Google no devolvió un archivo válido.');
      for(let n=0;n<120;n++){
        const status=await request('https://generativelanguage.googleapis.com/v1beta/'+file,{headers},signal);
        if(status.state==='ACTIVE'){
          const media=await download('https://generativelanguage.googleapis.com/v1beta/'+file+':download?alt=media',signal,{'x-goog-api-key':googleKey});
          return {name:input.model,data:'data:video/mp4;base64,'+media.buffer.toString('base64')};
        }
        if(status.state==='FAILED')throw fail(502,'Google no pudo procesar el video.');
        update('Google está procesando el video…');await delay(pollMs,undefined,{signal});
      }
    }
    throw fail(502,'El resultado no está disponible; consulta el proveedor.');
  }
  async function openai(input,signal) {
    const headers={Authorization:'Bearer '+openaiKey};
    let body,url='https://api.openai.com/v1/images/';
    if(input.type==='edit'){
      const media=split(input.source.src),form=new FormData();
      form.set('model',input.model);form.set('prompt',input.prompt);form.set('n','1');
      form.set('image[]',new Blob([Buffer.from(media.data,'base64')],{type:media.mime}),'source.'+media.mime.split('/')[1]);
      body=form;url+='edits';
    }else {headers['Content-Type']='application/json';body=JSON.stringify({model:input.model,prompt:input.prompt,n:1,size:'1024x1024'});url+='generations';}
    const result=await request(url,{method:'POST',headers,body},signal);
    if(!result.data?.[0]?.b64_json)throw fail(502,'OpenAI no devolvió una imagen.');
    return {name:input.model,data:'data:image/png;base64,'+result.data[0].b64_json};
  }
  async function higgsfield(input,signal,update,context={}) {
    const headers={Authorization:`Key ${hfKey}:${hfSecret}`,'Content-Type':'application/json'};
    const created=context.resume||await request('https://api.higgsfield.ai/'+input.model,{method:'POST',headers:{...headers,'Idempotency-Key':randomUUID()},body:JSON.stringify({prompt:input.prompt})},signal);
    const safe=url=>{const u=new URL(url);if(u.origin!=='https://api.higgsfield.ai'||u.username||u.password)throw fail(502,'URL de estado no válida.');return u.href;};
    const statusUrl=safe(created.status_url);context.checkpoint?.({status_url:statusUrl,...(created.cancel_url?{cancel_url:safe(created.cancel_url)}:{})});let completed=false;
    try {
      for(let i=0;i<120;i++){
        const state=await request(statusUrl,{headers},signal);
        if(state.status==='completed'){
          const media=await download(state.images?.[0]?.url,signal);
          if(!['image/png','image/jpeg','image/webp'].includes(media.mime))throw fail(502,'Formato de imagen no admitido.');
          completed=true;return {name:'Higgsfield SOUL V2',data:`data:${media.mime};base64,${media.buffer.toString('base64')}`};
        }
        if(['failed','nsfw','canceled'].includes(state.status))throw fail(502,'Higgsfield terminó el trabajo sin un resultado utilizable.');
        update(state.status==='queued'?'Higgsfield: en cola':'Higgsfield: generando…');
        await delay(pollMs,undefined,{signal});
      }
      throw fail(504,'Higgsfield tardó demasiado.');
    }finally{
      if(!completed&&created.cancel_url&&signal.reason?.message!=='server-shutdown')await fetchImpl(safe(created.cancel_url),{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(10000)}).catch(()=>{});
    }
  }
  return {catalog:()=>catalog,validate,check:async id=>{
    const signal=AbortSignal.timeout(12000);let listed;
    if(id==='google'){const result=await request('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',{headers:{'x-goog-api-key':googleKey}},signal);listed=(result.models||[]).map(m=>m.name.replace(/^models\//,''));}
    else if(id==='openai'){const result=await request('https://api.openai.com/v1/models',{headers:{Authorization:'Bearer '+openaiKey}},signal);listed=(result.data||[]).map(m=>m.id);}
    else return {status:'not-tested'};
    const configured=catalog.find(p=>p.id===id).models;return {status:'connected',models:configured.map(m=>({id:m.id,listed:listed.includes(m.id)})),generationTested:false};
  },generate:(input,signal,update,context)=> {
    input=validate(input);
    return {aihorde:horde.generate,google,openai,higgsfield}[input.provider](input,signal,update,context);
  },resume:(input,saved,signal,update,context={})=>{input=validate(input);if(input.provider==='aihorde'&&typeof saved.id==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(saved.id))return horde.generate(input,signal,update,{...context,resume:saved});if(input.provider==='higgsfield')return higgsfield(input,signal,update,{...context,resume:saved});throw fail(409,'No se puede recuperar esta operación sin volver a generar. No se reenviará automáticamente.');}};
}
module.exports={createRouter,downloadMedia};
