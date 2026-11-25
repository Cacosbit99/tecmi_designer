'use strict';
const {accessSync,constants,statfsSync}=require('node:fs');
const {dirname}=require('node:path');

const TABLES=['projects','versions','assets','templates','components','settings','jobs','fonts','folders'];

// Local diagnostics are explicitly authenticated and never return file paths,
// credentials, document content, provider responses or a claim about API quota.
function diagnostics({store,filename,provider,activeJobs=0}) {
  const checks={};
  try {
    const {db}=store;
    db.prepare('SELECT 1').get();
    const foreignKeys=!!db.prepare('PRAGMA foreign_keys').get().foreign_keys;
    const writable=!db.prepare('PRAGMA query_only').get().query_only;
    const journalMode=db.prepare('PRAGMA journal_mode').get().journal_mode;
    checks.database={status:foreignKeys&&writable?'ok':'error',readable:true,writable,foreignKeys,journalMode};
    const actual=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row=>row.name));
    const missing=TABLES.filter(name=>!actual.has(name));
    checks.schema={status:missing.length?'error':'ok',missing};
  }catch{
    checks.database={status:'error',readable:false};
    checks.schema={status:'unavailable'};
  }
  try {
    if(filename===':memory:')checks.filesystem={status:'ok',kind:'memory'};
    else {
      const directory=dirname(filename);
      accessSync(directory,constants.R_OK|constants.W_OK);
      const info=statfsSync(directory);
      const freeBytes=Number(info.bavail)*Number(info.bsize);
      checks.filesystem={status:freeBytes>0?'ok':'error',kind:'directory',freeBytes};
    }
  }catch{checks.filesystem={status:'error',kind:'directory'};}
  const runtimeSupported=Number(process.versions.node.split('.')[0])>=24;
  checks.runtime={status:runtimeSupported?'ok':'error',node:process.versions.node};
  let providers=[];
  try {
    providers=(provider.catalog?.()||[]).map(item=>({id:item.id,configured:item.configured===true,modelCount:Array.isArray(item.models)?item.models.length:0}));
  }catch{checks.providers={status:'error'};}
  return {
    status:Object.values(checks).every(check=>check.status==='ok')?'ok':'degraded',
    storage:'sqlite',mode:'local',checks,
    jobs:{active:activeJobs,limit:3},providers,
    limits:{requestBytes:64*1024*1024,assetBytes:15*1024*1024,pagesPerProject:30,layersPerPage:500},
    providerConnectivity:'not-tested'
  };
}
module.exports={diagnostics};
