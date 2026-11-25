'use strict';
const {spawn}=require('node:child_process');
const {existsSync}=require('node:fs');
const {resolve}=require('node:path');
const root=resolve(__dirname,'..');
const python=()=>process.env.UNES_IMAGE_PYTHON||resolve(root,'data/image-tools-venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
let busy=false;
function removeBackground(source,signal){
 if(signal?.aborted)return Promise.reject(Object.assign(new Error('Recorte cancelado.'),{status:499}));
 if(busy)return Promise.reject(Object.assign(new Error('Hay un recorte en curso. Inténtalo al terminar.'),{status:429}));
 if(!existsSync(python()))return Promise.reject(Object.assign(new Error('Instala el motor local: npm run setup:images'),{status:503}));
 if(typeof source!=='string'||!/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i.test(source)||source.length>24*1024*1024)return Promise.reject(Object.assign(new Error('Usa una imagen PNG, JPG o WEBP de hasta 18 MB.'),{status:400}));
 busy=true;
 return new Promise((resolvePromise,reject)=>{
  let settled=false,total=0;const chunks=[];
  const child=spawn(python(),[resolve(__dirname,'remove-background.py')],{cwd:root,windowsHide:true,stdio:['pipe','pipe','pipe']});
  const finish=(error,result)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);busy=false;error?reject(error):resolvePromise(result)};
  const abort=()=>{child.kill();finish(Object.assign(new Error('Recorte cancelado.'),{status:499}));};
  const timer=setTimeout(()=>{child.kill();finish(Object.assign(new Error('El recorte superó tres minutos. Prueba una imagen menor.'),{status:504}))},180000);
  child.on('error',()=>finish(Object.assign(new Error('No se pudo iniciar el motor local. Ejecuta npm run setup:images.'),{status:503})));
  child.stderr.on('data',()=>{}); // Python diagnostics may include local paths; do not expose them.
  child.stdout.on('data',chunk=>{total+=chunk.length;if(total>18*1024*1024){child.kill();finish(Object.assign(new Error('El resultado es demasiado grande. Reduce la imagen.'),{status:413}))}else chunks.push(chunk)});
  child.on('close',code=>{const output=Buffer.concat(chunks);if(code!==0||output.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')return finish(Object.assign(new Error('No se pudo recortar la imagen. Comprueba el motor local y el formato.'),{status:422}));finish(null,'data:image/png;base64,'+output.toString('base64'))});
  child.stdin.on('error',()=>{});signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();else child.stdin.end(Buffer.from(source.split(',')[1],'base64'));
 });
}
function readiness(){return {available:existsSync(python()),configured:!!process.env.UNES_IMAGE_PYTHON,dependencyCheck:'not-tested',busy};}
module.exports={removeBackground,readiness};
