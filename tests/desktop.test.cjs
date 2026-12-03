'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const vm=require('node:vm');
const {spawn}=require('node:child_process');
const http=require('node:http');
const S=require('../desktop/security.cjs');
const document=()=>({version:1,name:'Proyecto editable',width:1080,height:1080,background:'#ffffff',layers:[],flow:[]});

test('Desktop IPC accepts only its own main frame and loopback origin',()=>{
  const origin='http://127.0.0.1:18456';
  assert.equal(S.localOrigin(origin),origin);
  for(const raw of ['https://127.0.0.1:18456/','http://localhost:18456/','file:///etc/passwd','http://user@127.0.0.1:18456'])assert.equal(S.localOrigin(raw),null);
  assert.equal(S.allowedNavigation(origin+'/index.html',origin),true);
  for(const raw of ['https://example.com',origin.replace('18456','18457'),'http://user@127.0.0.1:18456/','javascript:alert(1)'])assert.equal(S.allowedNavigation(raw,origin),false);
  const frame={url:origin+'/'},contents={mainFrame:frame},window={webContents:contents,isDestroyed:()=>false};
  assert.equal(S.trustedSender({sender:contents,senderFrame:frame},window,origin),true);
  assert.equal(S.trustedSender({sender:contents,senderFrame:{url:origin+'/'}},window,origin),false);
  assert.equal(S.trustedSender({sender:{},senderFrame:frame},window,origin),false);
});
test('Native project files remain plain editable JSON and reject invalid or oversized files',async t=>{
  const folder=await fs.mkdtemp(path.join(os.tmpdir(),'unes-desktop-project-'));t.after(()=>fs.rm(folder,{recursive:true,force:true}));
  const file=path.join(folder,'Proyecto.unes'),d=document();await S.atomicWrite(file,S.projectText(d));
  assert.deepEqual(await S.readProject(file),{name:'Proyecto.unes',document:d});
  const tecmiFile=path.join(folder,'Proyecto.tecmi');await S.atomicWrite(tecmiFile,S.projectText(d));
  assert.deepEqual(await S.readProject(tecmiFile),{name:'Proyecto.tecmi',document:d});
  await fs.writeFile(file,'{}');await assert.rejects(S.readProject(file),/proyecto editable/);
  await fs.writeFile(file,'{malformed');await assert.rejects(S.readProject(file),/JSON/);
  await fs.writeFile(path.join(folder,'other.exe'),'{}');await assert.rejects(S.readProject(path.join(folder,'other.exe')),/proyecto editable/);
  const large=await fs.open(file,'w');await large.truncate(S.MAX_PROJECT_BYTES+1);await large.close();await assert.rejects(S.readProject(file),/64 MB/);
  assert.ok(!S.filename('../invalid<>:"name').includes('/'));
  assert.equal(S.filename('CON'),'_CON');assert.equal(S.filename('LPT1.json'),'_LPT1.json');assert.equal(S.filename('trailing... '),'trailing');
  const concurrent=path.join(folder,'concurrent.json');await Promise.all(Array.from({length:20},(_,i)=>S.atomicWrite(concurrent,JSON.stringify({i}))));assert.ok(Number.isInteger(JSON.parse(await fs.readFile(concurrent,'utf8')).i));assert.ok(!(await fs.readdir(folder)).some(name=>name.endsWith('.tmp')));
});
test('Editable desktop settings preserve user folders and constrain launch ports and bounds',()=>{
  const userData=path.resolve(os.tmpdir(),'unes-profile'),custom=path.join(userData,'custom backups');
  const c=S.settings({backupDirectory:custom,port:19000,bounds:{width:10,height:9000}},userData);
  assert.equal(c.backupDirectory,custom);assert.equal(c.port,19000);assert.deepEqual(c.bounds,{width:360,height:2160});
  assert.deepEqual(S.settings({bounds:{width:390,height:844}},userData).bounds,{width:390,height:844});
  const invalid=S.settings({backupDirectory:'relative',imagePython:'relative',port:80},userData);
  assert.equal(invalid.backupDirectory,path.join(userData,'backups'));assert.equal(invalid.imagePython,null);assert.equal(invalid.port,0);
  assert.equal(invalid.imageModelDirectory,path.join(userData,'image-models'));assert.equal(S.settings({imageModelDirectory:custom},userData).imageModelDirectory,custom);
});
test('Sandbox preload exposes fixed capabilities without raw IPC, filesystem or renderer event objects',async()=>{
  let exposed;const listeners=new Map(),calls=[];
  const ipcRenderer={invoke:(...args)=>{calls.push(args);return Promise.resolve(null);},send:(...args)=>calls.push(args),on:(name,cb)=>listeners.set(name,cb),removeListener:(name,cb)=>{if(listeners.get(name)===cb)listeners.delete(name);}};
  vm.runInNewContext(await fs.readFile(path.join(__dirname,'../desktop/preload.cjs'),'utf8'),{require:name=>{assert.equal(name,'electron');return {contextBridge:{exposeInMainWorld:(name,api)=>{assert.equal(name,'UnesDesktop');exposed=api;}},ipcRenderer};}});
  assert.equal(Object.isFrozen(exposed),true);assert.equal(exposed.available,true);assert.equal(exposed.invoke,undefined);assert.equal(exposed.readFile,undefined);
  await exposed.readProjectFile();assert.deepEqual(calls[0],['unes:read-project']);
  await exposed.mcpConfiguration('untrusted-path');assert.deepEqual(calls.at(-1),['unes:mcp-configuration']);
  await exposed.projectDirectory();assert.deepEqual(calls.at(-1),['unes:project-directory']);await exposed.chooseProjectDirectory();assert.deepEqual(calls.at(-1),['unes:choose-project-directory']);await exposed.listProjectDirectory();assert.deepEqual(calls.at(-1),['unes:list-project-directory']);await exposed.readDirectoryProject('Project.unes');assert.deepEqual(calls.at(-1),['unes:read-directory-project','Project.unes']);
  let received;const stop=exposed.onProjectFile(value=>received=value),payload={name:'x.unes',document:document()};listeners.get('unes:project-file')({secret:'native-event'},payload);assert.equal(received,payload);stop();assert.equal(listeners.has('unes:project-file'),false);
  await listeners.get('unes:before-close')();assert.equal(calls.at(-1)[0],'unes:close-ready');assert.equal(calls.at(-1)[1].ok,false);
  let durable=false;exposed.onBeforeClose(async()=>{durable=true;});await listeners.get('unes:before-close')();assert.equal(durable,true);assert.equal(calls.at(-1)[1].ok,true);
  exposed.onBeforeClose(async()=>{throw Error('Disco lleno');});await listeners.get('unes:before-close')();assert.equal(calls.at(-1)[1].ok,false);assert.equal(calls.at(-1)[1].message,'Disco lleno');
});
test('Windows package explicitly excludes real data, credentials and Python environments',()=>{
  const c=require('../desktop/builder.cjs');
  assert.equal(c.appId,'mx.tecmi.designer');assert.equal(c.nsis.perMachine,false);assert.equal(c.nsis.deleteAppDataOnUninstall,false);assert.equal(c.asar,true);
  assert.ok(c.files.every(item=>!['**/*','.env','data','node_modules'].includes(item)));
  assert.ok(c.extraResources.every(item=>!/^data|^\.env/.test(item.from)));
  assert.equal(c.fileAssociations,undefined,'Las asociaciones globales se mezclan en todas las plataformas: decláralas por plataforma');
  assert.deepEqual(c.win.fileAssociations.map(item=>item.ext),['tecmi']);
  assert.deepEqual(c.mac.fileAssociations.map(item=>item.ext),['tecmi']);
  assert.ok(c.mac.fileAssociations.every(item=>!item.icon||!/\.ico$/.test(item.icon)),'macOS no puede usar iconos .ico');
  assert.equal(c.mac.icon,'build/icon.png');
  assert.ok(require('node:fs').existsSync(require('node:path').join(__dirname,'..',c.mac.icon)),'Falta el icono de macOS');
});
test('Packaged Node sidecar binds a free loopback port and persists an isolated SQLite project across restart',async t=>{
  const folder=await fs.mkdtemp(path.join(os.tmpdir(),'unes-sidecar-'));t.after(()=>fs.rm(folder,{recursive:true,force:true}));
  const runtime=path.join(__dirname,'../desktop/runtime',process.arch,'node.exe');
  const executable=await fs.access(runtime).then(()=>runtime,()=>process.execPath);
  let child;
  async function launch(port=0){
    const env={...process.env,TECMI_DATA_DIR:folder,UNES_BACKUP_DIR:path.join(folder,'backups'),UNES_DESKTOP_PORT:String(port)};delete env.NODE_OPTIONS;
    child=spawn(executable,[path.join(__dirname,'../desktop/sidecar.cjs')],{env,windowsHide:true,stdio:['ignore','ignore','pipe','ipc']});
    let errors='';child.stderr.on('data',data=>errors+=data);
    return new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Sidecar timeout '+errors)),15000);child.once('error',reject);child.once('exit',code=>{if(code&&!child.connected){clearTimeout(timeout);reject(Error('Sidecar exit '+code+' '+errors));}});child.on('message',message=>{if(message.type==='ready'){clearTimeout(timeout);resolve('http://127.0.0.1:'+message.port);}});});
  }
  async function stop(){if(!child||child.exitCode!==null)return;await new Promise(resolve=>{const timeout=setTimeout(()=>{child.kill();resolve();},16000);child.once('exit',()=>{clearTimeout(timeout);resolve();});child.send({type:'shutdown'});});}
  t.after(stop);
  function request(operation,directory,backupId){return new Promise((resolve,reject)=>{const id=require('node:crypto').randomUUID(),timeout=setTimeout(()=>reject(Error('IPC timeout')),10000);const listener=message=>{if(message.type==='response'&&message.id===id){clearTimeout(timeout);child.off('message',listener);message.error?reject(Error(message.error)):resolve(message.result);}};child.on('message',listener);child.send({type:'request',id,operation,directory,backupId});});}
  let origin=await launch();const token=(await (await fetch(origin+'/api/session')).json()).token;
  const response=await fetch(origin+'/api/projects',{method:'POST',headers:{'Content-Type':'application/json','X-UNES-Token':token},body:JSON.stringify({document:document()})});assert.equal(response.status,201);const saved=await response.json();
  const backupResponse=await fetch(origin+'/api/backups',{method:'POST',headers:{'Content-Type':'application/json','X-UNES-Token':token},body:JSON.stringify({label:'Respaldo de escritorio'})});assert.equal(backupResponse.status,201);const backup=await backupResponse.json();
  const safety=await request('backupBeforeUpdate');assert.ok(safety.id.startsWith('backup-'));const safetyManifest=JSON.parse(await fs.readFile(path.join(folder,'backups',safety.id,'manifest.json'),'utf8'));assert.equal(safetyManifest.counts.projects,1);
  const exportFolder=path.join(folder,'external');await fs.mkdir(exportFolder);const exported=await request('exportBackupDirectory',exportFolder,backup.id);assert.equal(path.dirname(exported.directory),exportFolder);
  const newDestination=path.join(folder,'new-backups');assert.deepEqual(await request('setBackupDirectory',newDestination),{directory:newDestination});
  const imported=await request('importBackupDirectory',exported.directory);assert.notEqual(imported.id,backup.id);assert.ok((await fs.stat(path.join(newDestination,imported.id,'manifest.json'))).isFile());
  await stop();
  const occupied=http.createServer();await new Promise(resolve=>occupied.listen(Number(new URL(origin).port),'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>occupied.close(resolve)));
  const occupiedPort=occupied.address().port;origin=await launch(occupiedPort);assert.notEqual(Number(new URL(origin).port),occupiedPort);
  const restored=await (await fetch(origin+'/api/projects/'+saved.id)).json();assert.deepEqual(restored.document,document());
  assert.equal((await fetch(origin+'/api/health',{headers:{Origin:'https://external.invalid'}})).status,403);
  await stop();assert.ok((await fs.stat(path.join(folder,'tecmi.sqlite'))).isFile());
});
