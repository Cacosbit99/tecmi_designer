'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{createHash}=require('node:crypto');
const Development=require('./local-development.cjs');
const {setTimeout:wait}=require('node:timers/promises');
async function readStable(action) {
  for(let attempt=0;;attempt++){
    try{return await action();}
    catch(error){
      if(process.platform!=='win32'||attempt>=2||!['EBUSY','EAGAIN','UNKNOWN'].includes(error.code))throw error;
      await wait(75*(attempt+1));
    }
  }
}
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const group=entries=>digest(JSON.stringify(entries.sort((a,b)=>a[0].localeCompare(b[0]))));
async function snapshot(directory){
  const root=await Development.validateRoot(directory),groups={editor:[],backend:[],shell:[]};let count=0,bytes=0;
  async function file(relative,kind){
    const target=path.join(root,relative),stat=await readStable(()=>fs.lstat(target));
    if(!stat.isFile()||stat.isSymbolicLink())throw Error('La actualización contiene un archivo enlazado o no válido: '+relative);
    if(++count>15000||(bytes+=stat.size)>1024*1024*1024)throw Error('El código fuente supera el límite de actualización local.');
    groups[kind].push([relative,digest(await readStable(()=>fs.readFile(target)))]);
  }
  async function walk(relative,kind){
    const entries=await readStable(()=>fs.readdir(path.join(root,relative),{withFileTypes:true}));
    for(const entry of entries){
      if(['node_modules','__pycache__'].includes(entry.name)||entry.name.startsWith('.')||/\.(map|pyc|log|tmp)$/.test(entry.name))continue;
      const name=relative+'/'+entry.name;
      if(entry.isSymbolicLink())throw Error('La actualización contiene un enlace: '+name);
      if(entry.isDirectory())await walk(name,kind);else await file(name,kind);
    }
  }
  await walk('dist','editor');await walk('server','backend');
  await file('desktop/sidecar.cjs','backend');
  for(const entry of await fs.readdir(path.join(root,'desktop'),{withFileTypes:true}))
    if(entry.name.endsWith('.cjs')&&entry.name!=='sidecar.cjs')await file('desktop/'+entry.name,'shell');
  // A new desktop icon and dependency changes require a fresh installer.
  await file('build/icon.ico','shell');
  const pkg=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8'));
  groups.shell.push(['package-runtime',digest(JSON.stringify({main:pkg.main,engines:pkg.engines,dependencies:pkg.dependencies,devDependencies:pkg.devDependencies}))]);
  for(const relative of ['package-lock.json','mcp/package-lock.json']){
    try{const lock=JSON.parse(await fs.readFile(path.join(root,relative),'utf8'));delete lock.version;if(lock.packages?.[''])delete lock.packages[''].version;groups.shell.push([relative,digest(JSON.stringify(lock))]);}
    catch(error){if(error.code!=='ENOENT')throw error;}
  }
  try{await walk('mcp','backend');}catch(error){if(error.code!=='ENOENT')throw error;}
  const result={schemaVersion:1,version:pkg.version,editor:group(groups.editor),backend:group(groups.backend),shell:group(groups.shell)};
  return {...result,fingerprint:digest(JSON.stringify(result))};
}
function compare({candidate,running,installed,linked=true}){
  if(!linked)return {kind:'unlinked',changes:[],canApply:false};
  const changes=['editor','backend','shell'].filter(key=>candidate[key]!==running[key]);
  if(candidate.shell!==(installed||running).shell)return {kind:'installer',changes:[...new Set([...changes,'shell'])],canApply:false};
  if(changes.length)return {kind:'local',changes,canApply:true};
  return {kind:'current',changes:[],canApply:false};
}
async function prepare({root,running,installed,expected,backup,record}){
  const candidate=await snapshot(root);
  if(!/^[a-f0-9]{64}$/.test(expected||'')||candidate.fingerprint!==expected)throw Error('El código cambió desde la revisión. Vuelve a buscar actualizaciones.');
  const status=compare({candidate,running,installed});
  if(status.kind==='installer')throw Error('Los cambios del motor de escritorio requieren un instalador nuevo.');
  if(!status.canApply)throw Error('No hay cambios locales pendientes.');
  const saved=await backup();
  if(!saved?.id)throw Error('No se pudo confirmar el respaldo. La app no se reinició.');
  // Check again after backup: never label a different source tree as reviewed.
  const latest=await snapshot(root);
  if(latest.fingerprint!==candidate.fingerprint)throw Error('El código cambió durante el respaldo. Revisa los cambios otra vez.');
  const receipt={status:'prepared',preparedAt:new Date().toISOString(),version:candidate.version,fingerprint:candidate.fingerprint,backupId:saved.id};
  if(record)await record(receipt);
  return receipt;
}
module.exports={snapshot,compare,prepare};
