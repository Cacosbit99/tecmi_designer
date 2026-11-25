window.UnesStore = (() => {
  'use strict';
  // Copia local del editor en IndexedDB, una entrada por proyecto (clave
  // «project:<id>», «draft» o la antigua «current»). Si IndexedDB falla se usa
  // localStorage. Cada clave conserva como mucho una escritura activa y una pendiente.
  const KEY='tecmi_designer_project_v1',FALLBACK=KEY+'_fallback',QUARANTINE='quarantine:';
  let dbPromise,active=null;const pending=new Map();
  const counters={writes:0,coalesced:0,maxQueuedSnapshots:0,quarantined:0};
  const legacyKey=key=>key==='current'?KEY:KEY+':'+key,fallbackKey=key=>key==='current'?FALLBACK:FALLBACK+':'+key;
  function database() {
    if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
      const request=indexedDB.open('tecmi_designer',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('projects');
      request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();dbPromise=null;};resolve(db);};
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(new Error('Almacenamiento bloqueado'));
    }).catch(error=>{dbPromise=null;throw error;});
    return dbPromise;
  }
  async function flush(){while(active||pending.size)await(active||pending.values().next().value).promise;}
  async function idb(mode,run) {
    const db=await database();
    return new Promise((resolve,reject)=>{
      const transaction=db.transaction('projects',mode),request=run(transaction.objectStore('projects'));
      transaction.oncomplete=()=>resolve(request?.result);transaction.onerror=()=>reject(transaction.error);transaction.onabort=()=>reject(transaction.error);
    });
  }
  async function read(key='current') {
    await flush();
    try{if(localStorage.getItem(fallbackKey(key))==='1'){const value=JSON.parse(localStorage.getItem(legacyKey(key)));if(value)return value;}}catch{}
    try{const value=await idb('readonly',store=>store.get(key));if(value)return JSON.parse(value);}catch{}
    try{return JSON.parse(localStorage.getItem(legacyKey(key)));}catch{return null;}
  }
  async function write(serialized,key) {
    try {
      await idb('readwrite',store=>store.put(serialized,key));
      try{localStorage.removeItem(fallbackKey(key));localStorage.removeItem(legacyKey(key));}catch{}
    }catch{localStorage.setItem(legacyKey(key),serialized);localStorage.setItem(fallbackKey(key),'1');}
    counters.writes++;
  }
  function start(job) {
    active=job;
    write(job.serialized,job.key).then(job.resolve,job.reject).finally(()=>{
      active=null;const next=pending.values().next().value;if(next){pending.delete(next.key);start(next);}
    });
  }
  function save(project,key='current') {
    const serialized=JSON.stringify(project),queued=pending.get(key);
    if(queued){queued.serialized=serialized;counters.coalesced++;return queued.promise;}
    let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
    const job={serialized,key,promise,resolve,reject};if(active)pending.set(key,job);else start(job);
    counters.maxQueuedSnapshots=Math.max(counters.maxQueuedSnapshots,Number(!!active)+pending.size);return promise;
  }
  async function remove(key) {
    await flush();
    try{await idb('readwrite',store=>store.delete(key));}catch{}
    try{localStorage.removeItem(legacyKey(key));localStorage.removeItem(fallbackKey(key));}catch{}
  }
  // Conserva aparte una copia local que no pasó la validación, para poder
  // recuperarla a mano; nunca se carga ni se sincroniza.
  async function quarantine(value) {
    const key=QUARANTINE+new Date().toISOString(),serialized=typeof value==='string'?value:JSON.stringify(value);
    try{await idb('readwrite',store=>store.put(serialized,key));}catch{try{localStorage.setItem(KEY+':'+key,serialized);}catch{}}
    counters.quarantined++;return key;
  }
  async function close(){await flush();if(dbPromise)(await dbPromise).close();dbPromise=null;}
  return {read,save,remove,quarantine,flush,close,stats:()=>({...counters,queuedSnapshots:Number(!!active)+pending.size,retainedSnapshotBytes:((active?.serialized?.length||0)+[...pending.values()].reduce((n,j)=>n+j.serialized.length,0))*2})};
})();
