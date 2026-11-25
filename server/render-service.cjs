'use strict';
const {spawn}=require('node:child_process'),fs=require('node:fs'),{existsSync}=fs,path=require('node:path'),os=require('node:os');
function engine(){const binary=process.env.UNES_RENDER_EXECUTABLE||path.resolve(__dirname,'../node_modules/electron/dist/electron.exe');return {available:existsSync(binary),binary,packaged:!!process.env.UNES_RENDER_EXECUTABLE};}
function render(input,signal){
 const e=engine();if(!e.available)throw Object.assign(Error('El motor de exportación de escritorio no está disponible.'),{status:503});
 return new Promise((resolve,reject)=>{
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;delete env.NODE_OPTIONS;
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'unes-render-job-')),inputFile=path.join(directory,'request.json'),outputFile=path.join(directory,'output.bin');fs.writeFileSync(inputFile,JSON.stringify(input));
  const args=process.env.UNES_RENDER_ENTRY?[process.env.UNES_RENDER_ENTRY]:e.packaged?['--unes-render-worker']:[path.resolve(__dirname,'../desktop/render-worker.cjs')];args.push('--unes-render-input',inputFile,'--unes-render-output',outputFile);
  const child=spawn(e.binary,args,{env,windowsHide:true,stdio:['ignore','pipe','pipe']});let output='',size=0,done=false;
  const cleanup=()=>{if(path.resolve(directory).startsWith(path.resolve(os.tmpdir())+path.sep)&&path.basename(directory).startsWith('unes-render-job-'))try{fs.rmSync(directory,{recursive:true,force:true});}catch{}};
  const finish=(error,result)=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);cleanup();error?reject(error):resolve(result);};
  const abort=()=>{child.kill();finish(Object.assign(Error('Proceso cancelado.'),{status:499}));},timer=setTimeout(()=>{child.kill();finish(Object.assign(Error('La exportación superó tres minutos.'),{status:504}));},180000);
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
  child.on('error',()=>finish(Object.assign(Error('No se pudo iniciar el motor de exportación.'),{status:503})));
  child.stderr.on('data',chunk=>{if(process.env.UNES_RENDER_DEBUG==='1')process.stderr.write(chunk);});
  child.stdout.on('data',chunk=>{size+=chunk.length;if(size>180*1024*1024){child.kill();finish(Object.assign(Error('La exportación supera el límite de memoria.'),{status:413}));}else output+=chunk;});
  child.on('close',code=>{
   let result;try{result=JSON.parse(fs.readFileSync(outputFile+'.json','utf8'));}catch{}
   if(code!==0){
    if(result?.error==='invalid-document')return finish(Object.assign(Error('El documento o formato no es válido para exportar.'),{status:422}));
    if(result?.error==='render')return finish(Object.assign(Error('No se pudo generar el archivo. Revisa el proyecto y vuelve a intentarlo.'),{status:422}));
    return finish(Object.assign(Error('El motor de exportación se cerró inesperadamente. Comprueba que el entorno permita ejecutar el proceso de escritorio e inténtalo de nuevo.'),{status:503}));
   }
   try{const stat=fs.statSync(outputFile);if(stat.size>128*1024*1024)return finish(Object.assign(Error('La exportación supera el límite de 128 MB.'),{status:413}));if(!['application/pdf','application/zip','image/png','image/jpeg','image/svg+xml'].includes(result?.mime))throw Error();finish(null,{bytes:fs.readFileSync(outputFile),mime:result.mime});}
   catch{finish(Object.assign(Error('El motor de exportación no entregó un archivo válido. Inténtalo de nuevo.'),{status:503}));}
  });
 });
}
module.exports={render,readiness:()=>({available:engine().available,formats:['pdf','png','jpeg','svg'],mode:'isolated-electron'})};
