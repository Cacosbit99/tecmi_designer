'use strict';
const {randomUUID}=require('node:crypto'),{fail}=require('./database.cjs'),{body,json}=require('./http.cjs');
function createJobs({store,provider,sourceData}){
 const {db}=store,tasks=new Map();let stopping=false,recoveryScheduled=false;
 const jobView=r=>({jobId:r.id,status:r.status,message:r.message,...(r.result?JSON.parse(r.result):{})});
 function run(id,input,resume){
  const controller=new AbortController(),task={controller,promise:null};tasks.set(id,task);
  const checkpoint=payload=>{db.prepare('INSERT OR REPLACE INTO job_checkpoints VALUES (?,?,?)').run(id,input.provider||'aihorde',JSON.stringify(payload));};
  task.promise=(async()=>{try{
   db.prepare("UPDATE jobs SET status='running' WHERE id=?").run(id);
   const update=message=>db.prepare('UPDATE jobs SET message=? WHERE id=?').run(String(message).slice(0,500),id);
   const result=resume?await provider.resume(input,resume,controller.signal,update,{checkpoint}):await provider.generate(input,controller.signal,update,{checkpoint});
   controller.signal.throwIfAborted();store.transaction(()=>{const output=result.text?{text:result.text}:{asset:store.addAsset(result.name,result.data)};db.prepare("UPDATE jobs SET status='completed',result=?,message=NULL WHERE id=?").run(JSON.stringify(output),id);db.prepare('DELETE FROM job_checkpoints WHERE job_id=?').run(id);});
  }catch(error){const persisted=db.prepare('SELECT job_id FROM job_checkpoints WHERE job_id=?').get(id);const status=stopping&&persisted?'recovering':controller.signal.aborted?'cancelled':resume?'interrupted':'failed';db.prepare('UPDATE jobs SET status=?,message=? WHERE id=?').run(status,status==='recovering'?'Se consultará la solicitud existente al volver a abrir.':controller.signal.aborted?'Trabajo cancelado.':error.status?error.message:'No se pudo completar el trabajo.',id);
   if(status==='cancelled')db.prepare('DELETE FROM job_checkpoints WHERE job_id=?').run(id);
  }finally{tasks.delete(id);scheduleRecovery();}})();
 }
 function recover(){recoveryScheduled=false;if(stopping||!db.isOpen)return;for(const row of db.prepare("SELECT j.*,c.payload FROM jobs j JOIN job_checkpoints c ON c.job_id=j.id WHERE j.status='recovering' ORDER BY j.created").all()){
  if(tasks.size>=3)break;if(!provider.resume){db.prepare("UPDATE jobs SET status='interrupted',message='El proveedor no admite recuperar esta solicitud.' WHERE id=?").run(row.id);continue;}run(row.id,JSON.parse(row.request),JSON.parse(row.payload));
 }}
 function scheduleRecovery(){if(stopping||recoveryScheduled)return;recoveryScheduled=true;setImmediate(recover);}
 async function handle({req,res,path,method}){
  if(path==='/api/ai/jobs'&&method==='GET')return json(res,200,{items:db.prepare('SELECT * FROM jobs ORDER BY created DESC LIMIT 50').all().map(jobView)});
  if(path==='/api/ai/generate'&&method==='POST'){
   let input=await body(req);if(stopping)throw fail(503,'El servidor se está cerrando. Vuelve a intentarlo cuando se inicie.');
   if(!['prompt','image','edit','video'].includes(input.type)||typeof input.prompt!=='string'||!input.prompt.trim()||input.prompt.length>8000||!Number.isInteger(input.document?.width)||!Number.isInteger(input.document?.height)||input.document.width<100||input.document.height<100||input.document.width>8192||input.document.height>8192||input.model!=null&&(typeof input.model!=='string'||input.model.length>199))throw fail(400,'Instrucción o dimensiones no válidas.');
   const requestId=input.requestId;if(requestId!==undefined&&!/^[a-f0-9-]{36}$/i.test(requestId))throw fail(400,'Identificador de solicitud no válido.');delete input.requestId;
   if(provider.validate)input=provider.validate(input);
   if(input.type==='edit'||input.source)input.source={src:sourceData(input.source?.src)};
   const serialized=JSON.stringify(input),id=requestId||randomUUID(),existing=db.prepare('SELECT * FROM jobs WHERE id=?').get(id);
   if(existing){if(existing.request!==serialized)throw fail(409,'La solicitud ya contiene otro trabajo.');return json(res,200,jobView(existing));}
   if(tasks.size>=3)throw fail(429,'Ya hay tres trabajos de IA activos. Espera a que termine uno antes de iniciar otro.');
   db.prepare('INSERT INTO jobs VALUES (?,?,?,?,?,?)').run(id,'queued',serialized,null,null,new Date().toISOString());run(id,input);return json(res,202,{jobId:id,status:'queued'});
  }
  const match=/^\/api\/ai\/jobs\/([a-f0-9-]+)$/.exec(path);if(match){const row=db.prepare('SELECT * FROM jobs WHERE id=?').get(match[1]);if(!row)throw fail(404,'Trabajo no encontrado.');if(method==='GET')return json(res,200,jobView(row));if(method==='DELETE'){tasks.get(row.id)?.controller.abort();if(row.status==='recovering'){db.prepare("UPDATE jobs SET status='cancelled',message='Recuperación cancelada.' WHERE id=?").run(row.id);db.prepare('DELETE FROM job_checkpoints WHERE job_id=?').run(row.id);}return json(res,200,{status:tasks.has(row.id)?'cancelling':row.status});}}
  return false;
 }
 async function close(){stopping=true;for(const task of tasks.values())task.controller.abort(new Error('server-shutdown'));await Promise.allSettled([...tasks.values()].map(t=>t.promise));}
 scheduleRecovery();return {handle,close,activeCount:()=>tasks.size};
}
module.exports={createJobs};
