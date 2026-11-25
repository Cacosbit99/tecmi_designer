window.UnesBackend = window.UnesAndroidBackend || (() => {
  'use strict';
  let session=null,connecting=null,connectionController=null,retryTimer=null,disposed=false,attempt=0,state='connecting';
  const counters={connections:0,reconnections:0,sessionRenewals:0,requests:0},listeners=[];
  function notify(next){state=next;window.dispatchEvent(new CustomEvent('unes:connection',{detail:{state,available:!!session,attempt}}));}
  function clearRetry(){if(retryTimer!==null){clearTimeout(retryTimer);retryTimer=null;}}
  function schedule() {
    if(disposed||retryTimer!==null||window.navigator?.onLine===false)return;
    retryTimer=setTimeout(()=>{retryTimer=null;connect().catch(()=>{});},Math.min(30000,1000*2**Math.min(attempt,5)));
  }
  function offline(){session=null;if(!disposed){notify('offline');schedule();}}
  async function transport(path,method,data,signal,timeoutMs,token) {
    const timeout=AbortSignal.timeout(Math.max(1000,Math.min(190000,timeoutMs)));counters.requests++;
    const response=await fetch('/api'+path,{method,signal:signal?AbortSignal.any([signal,timeout]):timeout,
      headers:{'Content-Type':'application/json',...(token?{'X-UNES-Token':token}:{})},body:data===undefined?undefined:JSON.stringify(data)});
    let result;try{result=await response.json();}catch{throw Object.assign(new Error('El servidor no devolvió JSON.'),{status:response.status||502});}
    if(!response.ok)throw Object.assign(new Error(result.message||'Error del servidor.'),{status:response.status});
    return result;
  }
  function connect() {
    if(disposed)return Promise.reject(new Error('La conexión se ha cerrado.'));
    if(session)return Promise.resolve(true);
    if(connecting)return connecting;
    clearRetry();notify('connecting');counters.connections++;connectionController=new AbortController();
    connecting=(async()=>{
      try {
        const value=await transport('/session','GET',undefined,connectionController.signal,5000);
        if(!value.token||value.storage!=='sqlite')throw new Error('Inicia el servidor de Tecmilenio Designer.');
        if(disposed)throw new DOMException('Cancelado','AbortError');
        session=value;if(attempt)counters.reconnections++;attempt=0;clearRetry();notify('connected');return true;
      } catch(error) {if(!disposed){attempt++;offline();}throw error;}
      finally {connecting=null;connectionController=null;}
    })();
    return connecting;
  }
  async function request(path,method='GET',data,signal,timeoutMs=30000) {
    signal?.throwIfAborted();await connect();signal?.throwIfAborted();
    for(let pass=0;pass<2;pass++) {
      const token=session?.token;
      try {return await transport(path,method,data,signal,timeoutMs,token);}
      catch(error) {
        // The local auth boundary rejects a 403 before a mutation runs.
        // Ambiguous failures never repeat a mutation or an AI request.
        if(error.status===403&&pass===0&&!signal?.aborted&&!disposed) {
          counters.sessionRenewals++;if(session?.token===token)session=null;await connect();continue;
        }
        if((!error.status||error.status>=500)&&!signal?.aborted)offline();
        throw error;
      }
    }
  }
  const ready=connect().catch(()=>false);
  async function generate(input,signal=new AbortController().signal,onUpdate=()=>{}) {
    const created=await request('/ai/generate','POST',{...input,requestId:input.requestId||window.crypto?.randomUUID?.()},signal);let completed=false;
    try{
      while(true){
        signal.throwIfAborted();
        const result=await request('/ai/jobs/'+created.jobId,'GET',undefined,signal);
        if(result.status==='completed'){completed=true;return result;}
        if(['failed','cancelled','interrupted'].includes(result.status))throw new Error(result.message||'El trabajo no se completó.');
        onUpdate(result.message||'Generando…');
        await new Promise((resolve,reject)=>{
          const abort=()=>{clearTimeout(timer);reject(new DOMException('Cancelado','AbortError'));};
          const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},2000);
          signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
        });
      }
    }finally{if(!completed&&signal.aborted)request('/ai/jobs/'+created.jobId,'DELETE',{}).catch(()=>{});}
  }
  function pause(signal){return new Promise((resolve,reject)=>{const abort=()=>{clearTimeout(timer);reject(new DOMException('Cancelado','AbortError'));};const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},1500);signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();});}
  async function processLocal(input,signal=new AbortController().signal,onUpdate=()=>{}){
    const job=await request('/processing','POST',input,signal);let completed=false;
    try{while(!disposed){signal.throwIfAborted();let result;try{result=await request('/processing/'+job.id,'GET',undefined,signal);}catch(error){if((!error.status||error.status>=500)&&!signal.aborted){onUpdate('Reconectando; el proceso permanece guardado.');await pause(signal);continue;}throw error;}
      if(result.status==='completed'){completed=true;return result;}if(['failed','cancelled'].includes(result.status))throw Error(result.message||'El proceso no se completó.');onUpdate(result.status==='queued'?'En cola local…':'Procesando en este equipo…');await pause(signal);
    }throw Error('El proceso se conserva en Proyectos → Procesos.');}finally{if(!completed&&signal.aborted)request('/processing/'+job.id,'DELETE',{}).catch(()=>{});}
  }
  const listen=(name,fn)=>{window.addEventListener(name,fn);listeners.push([name,fn]);};
  listen('online',()=>{if(!session)connect().catch(()=>{});});listen('offline',offline);listen('focus',()=>{if(!session)connect().catch(()=>{});});
  function dispose(){disposed=true;clearRetry();connectionController?.abort();for(const [name,fn] of listeners)window.removeEventListener(name,fn);session=null;notify('closed');}
  listen('pagehide',dispose);
  return {request,ready,generate,process:processLocal,reconnect:()=>{if(disposed)return Promise.resolve(false);session=null;return connect().catch(()=>false);},dispose,
    get available(){return !!session;},get providers(){return session?.providers||[];},get connection(){return state;},stats:()=>({...counters,state,attempt,retryScheduled:retryTimer!==null})};
})();
