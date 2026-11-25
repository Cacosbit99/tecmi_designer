(() => {
  'use strict';
  // Guardado del editor: copia local por proyecto (storage.js) y sincronización con
  // el servidor por revisión. Reglas puras en editor/persistence-core.js.
  const local=window.UnesStore,api=window.UnesBackend,P=window.UnesPersistence,KEY='unes_desing_server_state_v1';
  let state={id:null,revision:null,dirty:false},status='Guardado en este navegador',writing=false,initialRead,activeJob=null,disposed=false,recoveryQueued=false,editVersion=0,localFailed=false,lastSerialized=null;
  const jobs=[],counters={saved:0,coalesced:0,recoveries:0,maxQueuedSnapshots:0,reconciled:0,localFailures:0,remoteUpdates:0};
  let createAttempt=null;
  // Cada ventana recuerda su proyecto en sessionStorage; localStorage guarda el
  // último usado para abrir la siguiente ventana o tras reiniciar.
  const parse=value=>{try{const saved=JSON.parse(value);return saved&&typeof saved==='object'?saved:null;}catch{return null;}};
  {const saved=parse(window.sessionStorage?.getItem(KEY))||parse(localStorage.getItem(KEY));if(saved)state={...state,...saved};}
  const savedMessage=api.platform==='android'?'Guardado en este dispositivo':'Guardado en servidor';
  const uuid=()=>window.crypto.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.floor(Math.random()*16);return(c==='x'?r:(r&3)|8).toString(16);});
  const windowId=uuid(),channel=typeof window.BroadcastChannel==='function'?new window.BroadcastChannel('unes-designer-projects'):null;
  function remember(){const value=JSON.stringify(state);try{window.sessionStorage?.setItem(KEY,value);}catch{}localStorage.setItem(KEY,value);}
  function report(message){status=message;window.dispatchEvent(new CustomEvent('unes:save-status',{detail:{message,dirty:state.dirty,id:state.id,localFailed}}));}
  const localKey=id=>P.localKey(id);
  // Lee la copia del proyecto; si solo existe la copia antigua compartida
  // («current»), la migra a la clave del proyecto.
  async function readLocal(id) {
    const value=await local.read(localKey(id));if(value!=null)return value;
    const legacy=await local.read(P.LEGACY_KEY);
    if(legacy!=null&&local.remove){await local.save(legacy,localKey(id)).catch(()=>{});local.remove(P.LEGACY_KEY).catch(()=>{});}
    return legacy;
  }
  const initialized=(async()=>{
    const cached=await readLocal(state.id);
    if(!await api.ready){report(state.dirty?'Sin conexión · copia local pendiente':'Guardado en este navegador');return cached;}
    if(state.dirty&&cached){report('Copia local pendiente de sincronizar');return cached;}
    try {
      let record;
      if(state.id){try{record=await api.request('/projects/'+state.id);}catch(error){if(error.status!==404)throw error;state={id:null,revision:null,dirty:false};remember();}}
      if(!record&&!cached&&!writing){const list=await api.request('/projects');if(list.items[0])record=await api.request('/projects/'+list.items[0].id);}
      if(record&&!writing){state={id:record.id,revision:record.revision,dirty:false};remember();await local.save(record.document,localKey(record.id));report(savedMessage);return record.document;}
      return cached;
    }catch{report('Servidor no disponible · copia local');return cached;}
  })();
  function queuedSnapshots(){return Number(activeJob?.kind==='save')+jobs.filter(j=>j.kind==='save').length;}
  function pump() {
    if(activeJob||!jobs.length)return;
    const job=jobs.shift();activeJob=job;
    Promise.resolve().then(()=>job.run()).then(job.resolve,job.reject).finally(()=>{activeJob=null;pump();});
  }
  function enqueue(run,kind='operation',serialized) {
    let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
    const job={run,kind,serialized,promise,resolve,reject};jobs.push(job);pump();
    counters.maxQueuedSnapshots=Math.max(counters.maxQueuedSnapshots,queuedSnapshots());return job;
  }
  async function findRequest(requestId) {
    try{return await api.request('/project-requests/'+requestId);}catch(error){if(error.status!==404)throw error;return null;}
  }
  function saved(record,snapshot,version,hadId) {
    state={id:record.id,revision:record.revision,dirty:version!==editVersion};remember();counters.saved++;
    // El diseño acaba de recibir id: su copia local pasa a la clave del proyecto
    // con la edición más reciente (no la instantánea enviada, que puede ser anterior).
    if(!hadId&&lastSerialized)local.save(JSON.parse(lastSerialized),localKey(record.id)).catch(()=>{});
    report(state.dirty?'Copia local pendiente de sincronizar':localFailed?'Guardado en servidor · sin copia local en este equipo':savedMessage);
    channel?.postMessage({type:'saved',id:record.id,revision:record.revision,from:windowId});
    window.dispatchEvent(new Event('unes:saved'));return {message:status};
  }
  async function sync(snapshot,version=editVersion) {
    await initialized;
    if(!api.available){report('Guardado en este navegador · pendiente de sincronizar');return {message:status};}
    const hadId=!!state.id;
    try {
      let record;
      if(!state.id) {
        const recovering=!!state.requestId;
        if(!state.requestId){state.requestId=uuid();remember();}
        const previous=recovering?await findRequest(state.requestId):null;
        if(previous){
          // The request belongs to this client, but a later external edit still
          // requires a revision conflict rather than an automatic overwrite.
          state.id=previous.id;state.revision=1;remember();
          record=previous.revision===1&&JSON.stringify(previous.document)===JSON.stringify(snapshot)?previous:
            await api.request('/projects/'+state.id,'PUT',{document:snapshot,revision:state.revision});
        }else record=await api.request('/projects','POST',{document:snapshot,requestId:state.requestId});
      }else record=await api.request('/projects/'+state.id,'PUT',{document:snapshot,revision:state.revision});
      return saved(record,snapshot,version,hadId);
    }catch(error){
      // Un PUT que expiró o chocó puede haberse guardado ya (por este mismo
      // envío): si el servidor tiene exactamente este documento, se adopta.
      if(state.id&&(error.status===409||P.ambiguous(error))) {
        const record=await P.reconcile(path=>api.request(path),state.id,snapshot);
        if(record){counters.reconciled++;return saved(record,snapshot,version,hadId);}
      }
      state.conflict=error.status===409;remember();report(state.conflict?'Conflicto · guarda una copia':'Solo en navegador · servidor sin guardar');
      return {message:status,error:error.message};
    }
  }
  function save(document) {
    writing=true;const serialized=JSON.stringify(document),tail=jobs.at(-1),version=++editVersion;lastSerialized=serialized;
    // Local durability has its own bounded queue and never waits for networking.
    const persisted=local.save(JSON.parse(serialized),localKey(state.id));persisted.catch(()=>{});state.dirty=true;remember();
    // At most one running autosave and one pending autosave retain snapshots.
    // All callers of a replaced pending save resolve after its newest snapshot.
    if(tail?.kind==='save'){tail.serialized=serialized;tail.persisted=persisted;tail.version=version;counters.coalesced++;return tail.promise;}
    let job;job=enqueue(async()=>{
      // Si la copia local falla (cuota, IndexedDB bloqueado) se sincroniza igual
      // y se avisa del modo degradado.
      await job.persisted.then(()=>{localFailed=false;},()=>{localFailed=true;counters.localFailures++;});
      return sync(JSON.parse(job.serialized),job.version);
    },'save',serialized);job.persisted=persisted;job.version=version;return job.promise;
  }
  async function adopt(record) {
    await local.save(record.document,localKey(record.id));state={id:record.id,revision:record.revision,dirty:false};remember();report(savedMessage);return record.document;
  }
  async function flush(){await initialized;await enqueue(async()=>{},'barrier').promise;return !state.dirty;}
  function create(document) {
    const serialized=JSON.stringify(document);
    return enqueue(async()=>{
      await initialized;
      // Repeating an explicitly failed create is safe after an ambiguous reply.
      if(!createAttempt||createAttempt.serialized!==serialized)createAttempt={serialized,requestId:uuid(),attempted:false};
      const attempt=createAttempt,previous=attempt.attempted?await findRequest(attempt.requestId):null;
      attempt.attempted=true;
      const record=previous||await api.request('/projects','POST',{document:JSON.parse(serialized),requestId:attempt.requestId});
      createAttempt=null;return adopt(record);
    }).promise;
  }
  function preservePending(){return enqueue(async()=>{
    await initialized;if(!state.dirty)return null;
    if(!api.available)throw new Error('No se pudo conectar con el servidor. Tus cambios siguen guardados localmente.');
    const snapshot=await local.read(localKey(state.id));if(!snapshot)throw new Error('No se pudo recuperar el diseño local. Vuelve al editor antes de cambiar de proyecto.');
    const copy=JSON.parse(JSON.stringify(snapshot));copy.name=String(copy.name||'Diseño').slice(0,125)+' · recuperación';
    const serialized=JSON.stringify(copy);
    if(!createAttempt||createAttempt.serialized!==serialized)createAttempt={serialized,requestId:uuid(),attempted:false};
    const attempt=createAttempt,previous=attempt.attempted?await findRequest(attempt.requestId):null;attempt.attempted=true;
    const record=previous||await api.request('/projects','POST',{document:copy,requestId:attempt.requestId});
    createAttempt=null;return adopt(record);
  }).promise;}
  function open(id){return enqueue(async()=>{
    await initialized;if(state.dirty)throw new Error('Guarda una copia del diseño pendiente antes de abrir otro.');
    return adopt(await api.request('/projects/'+id));
  }).promise;}
  // La copia local no es un proyecto válido: se aparta (no se borra) y se recarga
  // el proyecto del servidor. Sin servidor, el editor se desvincula del id para
  // que ningún guardado sobrescriba el proyecto real con un lienzo por defecto.
  function quarantine(invalid){return enqueue(async()=>{
    await initialized;
    try{await local.quarantine?.(invalid);}catch{}
    const id=state.id;state.dirty=false;state.conflict=false;remember();
    if(id&&api.available){try{return await adopt(await api.request('/projects/'+id));}catch{}}
    await local.remove?.(localKey(id)).catch(()=>{});
    state={id:null,revision:null,dirty:false};remember();report('La copia local no era válida y se apartó');return null;
  },'quarantine').promise;}
  function detach(){if(!state.id)return;state={id:null,revision:null,dirty:false};remember();report('Diseño nuevo · sin vincular');}
  function recover() {
    if(disposed||recoveryQueued)return;
    recoveryQueued=true;
    enqueue(async()=>{
      await initialized;
      if(!state.dirty||state.conflict||!api.available)return;
      const version=editVersion,latest=await local.read(localKey(state.id));if(!latest)return;
      counters.recoveries++;await sync(latest,version);
    },'recovery').promise.catch(()=>{}).finally(()=>{recoveryQueued=false;});
  }
  // Otra ventana guardó el mismo proyecto: si aquí no hay cambios pendientes se
  // adopta la revisión nueva; si los hay, se avisa antes del conflicto.
  function remoteSaved(data) {
    if(disposed||!data||data.type!=='saved'||data.from===windowId||data.id!==state.id||!(data.revision>state.revision))return;
    if(state.dirty){report('Otra ventana guardó este proyecto · guarda una copia');return;}
    enqueue(async()=>{
      if(state.dirty||data.id!==state.id||!api.available)return;
      const record=await api.request('/projects/'+data.id);if(record.revision<=state.revision)return;
      const document=await adopt(record);counters.remoteUpdates++;report('Actualizado desde otra ventana');
      window.dispatchEvent(new CustomEvent('unes:remote-document',{detail:{document,revision:record.revision}}));
    },'remote').promise.catch(()=>{});
  }
  if(channel)channel.onmessage=event=>remoteSaved(event.data);
  const connected=event=>{if(event.detail?.available)recover();else if(state.dirty)report('Sin conexión · copia local pendiente');};
  const dispose=()=>{disposed=true;channel?.close();window.removeEventListener('unes:connection',connected);window.removeEventListener('pagehide',dispose);};
  window.addEventListener('unes:connection',connected);window.addEventListener('pagehide',dispose);
  initialized.then(()=>{if(api.available&&state.dirty)recover();}).catch(()=>{});
  window.UnesStore={read:()=>initialRead||(initialRead=initialized),save,flush,flushLocal:()=>local.flush?.()||Promise.resolve(),create,open,preservePending,quarantine,detach,dispose,
    get current(){return {...state};},get status(){return status;},stats:()=>({...counters,localFailed,queuedSnapshots:queuedSnapshots(),queuedOperations:jobs.length+(activeJob?1:0),retainedSnapshotBytes:[activeJob,...jobs].reduce((n,j)=>n+(j?.serialized?.length||0)*2,0)})};
})();
