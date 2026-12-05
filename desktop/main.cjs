'use strict';
if(process.argv.includes('--unes-render-worker')){require('./render-worker.cjs');return;}
const {app,BrowserWindow,dialog,ipcMain,Menu,shell}=require('electron');
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const S=require('./security.cjs');
const ProjectFile=require('../dist/project-file-core.js');
const Projects=require('./project-directory.cjs');
const Development=require('./local-development.cjs');
const Updates=require('./local-updates.cjs');
const MCP=require('./mcp.cjs');

const runtimeName=process.platform==='win32'?'node.exe':'node';
const runtime=app.isPackaged?path.join(process.resourcesPath,'runtime',runtimeName):path.join(__dirname,'runtime',process.arch,runtimeName);
const closeSmoke=process.argv.includes('--desktop-close-smoke');
const smoke=process.argv.includes('--desktop-smoke')||closeSmoke;
if(smoke)console.log('Prueba de arranque de escritorio',process.platform,process.arch);
if(smoke&&process.env.UNES_DESKTOP_TEST_PROFILE)app.setPath('userData',path.resolve(process.env.UNES_DESKTOP_TEST_PROFILE));
app.setName('Tecmilenio Designer');
const profile=app.getPath('userData'),settingsFile=path.join(profile,'desktop-settings.json');
let config,window,service,origin,quitting=false,restarts=0,rendererReady=false,closeApproved=false,closeRequested=false,closeTimer;
const queuedProjects=[],pending=new Map();
let settingsTail=Promise.resolve(),activeSourceRoot=null;
let runningBuild,installedBuild,pendingRelaunch=false,updatePreparing=false,lastUpdate=null;
const updateReceiptFile=path.join(profile,'local-update.json');
const initialFiles=process.argv.filter(arg=>ProjectFile.isProjectFilename(arg)&&path.isAbsolute(arg));
if(process.argv.includes('--desktop-paths')){console.log(JSON.stringify({userData:profile,data:path.join(profile,'data'),backups:path.join(profile,'backups'),imageModels:path.join(profile,'image-models'),settings:settingsFile}));app.quit();}
else if(!app.requestSingleInstanceLock())app.quit();
else {
  app.on('second-instance',(_event,args)=>{for(const file of args.filter(arg=>ProjectFile.isProjectFilename(arg)&&path.isAbsolute(arg)))void queueProject(file);if(window){if(window.isMinimized())window.restore();window.focus();}});
  app.on('open-file',(event,file)=>{event.preventDefault();if(app.isReady())void queueProject(file);else initialFiles.push(file);});
  app.whenReady().then(start).catch(error=>{if(smoke){console.error(error.message);app.exitCode=1;}else dialog.showErrorBox('Tecmilenio Designer',error.message||'No se pudo abrir el editor.');shutdown();});
}
function saveSettings(){
  const snapshot=JSON.stringify(config,null,2)+'\n';
  const write=settingsTail.catch(()=>{}).then(()=>S.atomicWrite(settingsFile,snapshot));settingsTail=write;
  write.catch(error=>void log('No se pudo guardar la configuración del escritorio: '+error.message));
  return write;
}
async function queueProject(file) {
  try {queuedProjects.push(await S.readProject(file));deliverProjects();}
  catch(error){if(window)await dialog.showMessageBox(window,{type:'error',title:'Abrir proyecto',message:error.message});}
}
function deliverProjects(){if(!rendererReady||!window||window.isDestroyed())return;while(queuedProjects.length)window.webContents.send('unes:project-file',queuedProjects.shift());}
async function log(text){try {const file=path.join(profile,'desktop.log');if((await fs.stat(file).catch(()=>({size:0}))).size>2*1024*1024)await fs.rename(file,path.join(profile,'desktop.previous.log')).catch(()=>{});await fs.appendFile(file,new Date().toISOString()+' '+String(text).slice(0,2000)+'\n');}catch{}}
async function startService() {
  const base=config.useLocalProject?await Development.validateRoot(config.localProjectRoot):(app.isPackaged?path.join(process.resourcesPath,'service'):path.resolve(__dirname,'..'));
  activeSourceRoot=config.useLocalProject?base:(app.isPackaged?null:base);
  const manifest=JSON.parse(await fs.readFile(path.join(path.dirname(runtime),'manifest.json'),'utf8'));
  const digest=createHash('sha256').update(await fs.readFile(runtime)).digest('hex');
  if(digest!==manifest.sha256||manifest.platform!==process.platform||manifest.arch!==process.arch)throw Error('El motor local está incompleto o es incompatible. Reinstala Tecmilenio Designer sin borrar tus datos.');
  const env={...process.env,UNES_APP_VERSION:app.getVersion(),TECMI_DATA_DIR:path.join(profile,'data'),UNES_BACKUP_DIR:config.backupDirectory,UNES_CONTENT_DIR:path.join(profile,'content-packs'),UNES_DESKTOP_PORT:String(config.port),UNES_DESKTOP_STABLE_ORIGIN:config.port?'1':'0',UNES_IMAGE_PYTHON:config.imagePython||'',U2NET_HOME:config.imageModelDirectory,UNES_RENDER_EXECUTABLE:process.execPath,UNES_RENDER_ENTRY:app.isPackaged?'':path.join(__dirname,'render-worker.cjs'),NODE_ENV:'production'};
  delete env.NODE_OPTIONS;delete env.ELECTRON_RUN_AS_NODE;
  const child=spawn(runtime,[path.join(base,'desktop','sidecar.cjs')],{cwd:profile,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});service=child;
  child.stdout.on('data',chunk=>void log(chunk.toString()));child.stderr.on('data',chunk=>void log(chunk.toString()));
  return new Promise((resolve,reject)=>{
    let ready=false;const timer=setTimeout(()=>{child.kill();reject(Error('El servidor local tardó demasiado en iniciar.'));},30000);
    child.on('message',message=>{
      if(message?.type==='response') {const request=pending.get(message.id);if(request){pending.delete(message.id);clearTimeout(request.timer);message.error?request.reject(Error(message.error)):request.resolve(message.result);}return;}
      if(message?.type==='failed'){clearTimeout(timer);reject(Error(message.message));return;}
      if(message?.type==='ready'&&Number.isInteger(message.port)&&message.port>0&&message.port<=65535){ready=true;clearTimeout(timer);config.port=message.port;origin='http://127.0.0.1:'+message.port;void saveSettings();resolve(origin);}
    });
    child.once('error',()=>{clearTimeout(timer);reject(Error('No se pudo ejecutar el motor local incluido.'));});
    child.once('exit',()=>{
      clearTimeout(timer);
      for(const request of pending.values()){clearTimeout(request.timer);request.reject(Error('El servidor local se reinició. Inténtalo otra vez.'));}pending.clear();
      if(!ready)reject(Error('El servidor local se cerró antes de iniciar.'));
      if(!quitting&&ready&&!smoke)void restartService();
    });
  });
}
async function restartService() {
  if(restarts++>=3){dialog.showErrorBox('Servidor local','No se pudo recuperar la conexión. Cierra y vuelve a abrir Tecmilenio Designer; tus archivos permanecen en su carpeta de datos.');return;}
  await new Promise(resolve=>setTimeout(resolve,1500));
  try {await startService();}
  catch(error){await log(error.message);if(!quitting)void restartService();}
}
function serviceRequest(operation,directory,backupId) {
  return new Promise((resolve,reject)=>{
    if(!service?.connected)return reject(Error('El servidor local no está disponible.'));
    const id=randomUUID(),timer=setTimeout(()=>{pending.delete(id);reject(Error('La operación de respaldo tardó demasiado.'));},120000);
    pending.set(id,{resolve,reject,timer});service.send({type:'request',id,operation,directory,backupId});
  });
}
function requireSender(event){if(!S.trustedSender(event,window,origin))throw Error('Solicitud de escritorio no autorizada.');}
function handle(channel,callback){ipcMain.handle(channel,async(event,...args)=>{requireSender(event);try{return await callback(...args);}catch(error){throw Error(error.message||'No se pudo completar la operación.');}});}
const projectFilters=[{name:'Proyecto editable',extensions:ProjectFile.readExtensions}];
const saveFilters=[{name:'Proyecto Tecmilenio Designer',extensions:['tecmi']},{name:'Documento JSON',extensions:['json']}];
async function chooseProject(){const selection=await dialog.showOpenDialog(window,{title:'Abrir proyecto editable',properties:['openFile'],defaultPath:config.projectDirectory,filters:projectFilters});return selection.canceled?null:S.readProject(selection.filePaths[0]);}
async function chooseFolder(title){const selection=await dialog.showOpenDialog(window,{title,properties:['openDirectory','createDirectory']});return selection.canceled?null:selection.filePaths[0];}
async function importBackups(){const directory=await chooseFolder('Importar copia de respaldo editable');return directory?serviceRequest('importBackupDirectory',directory):null;}
async function chooseImagePython(){const selection=await dialog.showOpenDialog(window,{title:'Seleccionar Python con rembg y Pillow instalados',properties:['openFile'],filters:[{name:'Python',extensions:['exe']}]});if(selection.canceled)return null;config.imagePython=selection.filePaths[0];await saveSettings();await dialog.showMessageBox(window,{type:'info',message:'Motor configurado. Reinicia Tecmilenio Designer para aplicarlo.',detail:'Selecciona un entorno Python que ya tenga rembg, Pillow y el modelo local instalados. El instalador no descarga modelos ni activa servicios de pago.'});return {configured:true};}
async function chooseProjectDirectory(){
  const selected=await chooseFolder('Elegir carpeta para proyectos editables');if(!selected)return null;
  const directory=await Projects.directory(selected),previous=config.projectDirectory;
  config.projectDirectory=directory;
  try{await saveSettings();}catch(error){config.projectDirectory=previous;throw error;}
  return {directory};
}
async function updateStatus(){
  const linked=!!config.useLocalProject&&!!activeSourceRoot&&path.resolve(activeSourceRoot)===path.resolve(config.localProjectRoot);
  const candidate=linked?await Updates.snapshot(activeSourceRoot):installedBuild;
  return {...Updates.compare({candidate,running:runningBuild,installed:installedBuild,linked}),fingerprint:candidate.fingerprint,installedVersion:app.getVersion(),sourceVersion:linked?candidate.version:null,root:config.localProjectRoot,lastUpdate};
}
async function prepareLocalUpdate(expected){
  if(updatePreparing||pendingRelaunch)throw Error('Ya hay una actualización en preparación.');
  updatePreparing=true;
  try{
    const status=await updateStatus();if(!status.canApply)throw Error(status.kind==='installer'?'Los cambios del motor requieren un instalador nuevo.':'No hay una actualización local aplicable.');
    const receipt=await Updates.prepare({root:activeSourceRoot,running:runningBuild,installed:installedBuild,expected,
      backup:()=>serviceRequest('backupBeforeUpdate'),
      record:async value=>{await S.atomicWrite(updateReceiptFile,JSON.stringify(value,null,2)+'\n');lastUpdate=value;}});
    pendingRelaunch=true;setTimeout(()=>app.quit(),200);
    return receipt;
  }finally{updatePreparing=false;}
}
function registerBridge() {
  handle('unes:check-local-update',updateStatus);
  handle('unes:apply-local-update',prepareLocalUpdate);
  handle('unes:mcp-configuration',()=>MCP.configuration({origin,runtime,directory:activeSourceRoot?path.join(activeSourceRoot,'mcp'):path.join(process.resourcesPath,'mcp')}));
  handle('unes:local-development',()=>({enabled:config.useLocalProject,root:config.localProjectRoot,contentDirectory:path.join(profile,'content-packs'),version:app.getVersion()}));
  handle('unes:choose-local-development',async()=>{const selected=await chooseFolder('Vincular código fuente de Tecmilenio Designer · Se aplicará al reiniciar');if(!selected)return null;const root=await Development.validateRoot(selected),previous={...config};config.localProjectRoot=root;config.useLocalProject=true;try{await saveSettings();}catch(error){config=previous;throw error;}return {root,requiresRestart:true};});
  handle('unes:disable-local-development',async()=>{const previous=config.useLocalProject;config.useLocalProject=false;try{await saveSettings();}catch(error){config.useLocalProject=previous;throw error;}return {requiresRestart:true};});
  handle('unes:reload-local-editor',()=>{window.webContents.reload();return true;});
  handle('unes:open-content-packs',async()=>{const directory=path.join(profile,'content-packs');await fs.mkdir(directory,{recursive:true});const error=await shell.openPath(directory);if(error)throw Error('No se pudo abrir la carpeta de contenido.');return true;});
  handle('unes:project-directory',()=>({directory:config.projectDirectory}));
  handle('unes:choose-project-directory',chooseProjectDirectory);
  handle('unes:list-project-directory',()=>Projects.list(config.projectDirectory));
  handle('unes:read-directory-project',name=>Projects.read(config.projectDirectory,name));
  handle('unes:open-project-directory',async()=>{const directory=await Projects.directory(config.projectDirectory);const error=await shell.openPath(directory);if(error)throw Error('No se pudo abrir la carpeta de proyectos.');return true;});
  handle('unes:read-project',chooseProject);
  handle('unes:save-project',async document=>{const content=S.projectText(document);const selection=await dialog.showSaveDialog(window,{title:'Guardar proyecto editable',defaultPath:path.join(await Projects.directory(config.projectDirectory),S.filename(document.name)+ProjectFile.extension),filters:saveFilters});if(selection.canceled)return null;const file=/\.(tecmi|json)$/i.test(selection.filePath)?selection.filePath:selection.filePath+ProjectFile.extension;await S.atomicWrite(file,content);return {name:path.basename(file)};});
  handle('unes:choose-backups',async()=>{const directory=await chooseFolder('Carpeta para respaldos');if(!directory)return null;await fs.access(directory,require('node:fs').constants.W_OK);await serviceRequest('setBackupDirectory',directory);config.backupDirectory=directory;await saveSettings();return {directory};});
  handle('unes:import-backups',importBackups);
  handle('unes:export-backup',async id=>{if(!/^backup-\d{8}-[a-f0-9-]{36}$/.test(id||''))throw Error('Selecciona un respaldo válido.');const directory=await chooseFolder('Copiar respaldo a otra carpeta');return directory?serviceRequest('exportBackupDirectory',directory,id):null;});
  handle('unes:open-backups',async()=>{await fs.mkdir(config.backupDirectory,{recursive:true});const error=await shell.openPath(config.backupDirectory);if(error)throw Error('No se pudo abrir la carpeta de respaldos.');return true;});
  handle('unes:choose-image-python',chooseImagePython);
  ipcMain.on('unes:renderer-ready',event=>{if(!S.trustedSender(event,window,origin))return;rendererReady=true;deliverProjects();});
  ipcMain.on('unes:close-ready',(event,result)=>{
    if(!S.trustedSender(event,window,origin)||!closeRequested)return;
    clearTimeout(closeTimer);closeRequested=false;
    if(result?.ok===true){closeApproved=true;window.close();}
    else {pendingRelaunch=false;void dialog.showMessageBox(window,{type:'error',title:'Guardar antes de cerrar',message:'No se cerró el editor para proteger los cambios.',detail:typeof result?.message==='string'?result.message.slice(0,300):'No se pudo confirmar el guardado local. Revisa el almacenamiento y vuelve a intentarlo.'});}
  });
}
function configureMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {label:'Archivo',submenu:[{label:'Abrir proyecto editable…',accelerator:'CmdOrCtrl+O',click:async()=>{const item=await chooseProject().catch(error=>{void dialog.showMessageBox(window,{type:'error',message:error.message});});if(item){queuedProjects.push(item);deliverProjects();}}},{label:'Importar carpeta de respaldo…',click:async()=>{try{const result=await importBackups();if(result)await dialog.showMessageBox(window,{message:'Respaldo importado. Ábrelo desde Respaldos en el editor para revisar y restaurar.'});}catch(error){await dialog.showMessageBox(window,{type:'error',message:error.message});}}},{type:'separator'},{role:'quit',label:'Salir'}]},
    {label:'Editar',submenu:[{role:'undo',label:'Deshacer'},{role:'redo',label:'Rehacer'},{type:'separator'},{role:'cut',label:'Cortar'},{role:'copy',label:'Copiar'},{role:'paste',label:'Pegar'},{role:'selectAll',label:'Seleccionar todo'}]},
    {label:'Ver',submenu:[{role:'reload',label:'Recargar editor'},{role:'togglefullscreen',label:'Pantalla completa'},{type:'separator'},{label:'Abrir carpeta de respaldos',click:()=>void shell.openPath(config.backupDirectory)}]},
    {label:'Configuración',submenu:[{label:'Actualizaciones locales…',click:()=>window.webContents.send('unes:open-app-updates')},{label:'Archivos y carpetas de proyectos…',click:()=>window.webContents.send('unes:open-file-settings')}]},
    {label:'Herramientas',submenu:[{label:'Configurar motor local para quitar fondos…',click:()=>void chooseImagePython()},{label:'Abrir carpeta de datos',click:()=>void shell.openPath(profile)},{label:'Acerca de Tecmilenio Designer',click:()=>void dialog.showMessageBox(window,{type:'info',message:'Tecmilenio Designer '+app.getVersion(),detail:'Edición local para Windows\nProyectos editables y respaldos conservados fuera de la instalación.\nEdición interna sin firma digital. El motor Python de quitar fondos se configura por separado.'})}]}
  ]));
}
async function start() {
  if(smoke)console.log('Electron preparado. Iniciando el perfil de prueba.');
  if(process.platform==='win32')app.setAppUserModelId('mx.tecmi.designer');
  await fs.mkdir(profile,{recursive:true});
  let raw;
  try{raw=JSON.parse(await fs.readFile(settingsFile,'utf8'));if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Formato no válido.');}
  catch(error){if(error.code!=='ENOENT')throw Error('No se pudo leer desktop-settings.json. Conserva este archivo y corrige su JSON antes de abrir el editor; las copias locales no se han modificado.');}
  config=S.settings(raw,profile);if(!raw?.projectDirectory)await Projects.directory(config.projectDirectory,{create:true});await fs.mkdir(config.imageModelDirectory,{recursive:true});await saveSettings();
  await startService();
  if(smoke)console.log('Servidor local activo. Abriendo el editor.');
  installedBuild=app.isPackaged?JSON.parse(await fs.readFile(path.join(__dirname,'build-manifest.json'),'utf8')):await Updates.snapshot(path.resolve(__dirname,'..'));
  runningBuild=activeSourceRoot?await Updates.snapshot(activeSourceRoot):installedBuild;
  try{lastUpdate=JSON.parse(await fs.readFile(updateReceiptFile,'utf8'));if(lastUpdate?.status==='prepared'&&lastUpdate.fingerprint===runningBuild.fingerprint){lastUpdate.status='applied';lastUpdate.appliedAt=new Date().toISOString();await S.atomicWrite(updateReceiptFile,JSON.stringify(lastUpdate,null,2)+'\n');}}
  catch(error){if(error.code!=='ENOENT')await log('No se pudo leer el registro de actualización: '+error.message);lastUpdate=null;}
  registerBridge();
  window=new BrowserWindow({...config.bounds,minWidth:S.WINDOW_MINIMUM.width,minHeight:S.WINDOW_MINIMUM.height,autoHideMenuBar:true,title:'Tecmilenio Designer',backgroundColor:'#f8f7f1',show:!smoke,...(process.platform==='win32'?{icon:path.join(__dirname,'../build/icon.ico')}:{}),webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,allowRunningInsecureContent:false,partition:'persist:tecmi-designer',spellcheck:true}});
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.webContents.on('will-navigate',(event,url)=>{if(!S.allowedNavigation(url,origin))event.preventDefault();});
  window.webContents.on('will-redirect',(event,url)=>{if(!S.allowedNavigation(url,origin))event.preventDefault();});
  window.webContents.on('will-attach-webview',event=>event.preventDefault());
  window.webContents.session.setPermissionRequestHandler((contents,permission,callback)=>callback(contents===window.webContents&&permission==='fullscreen'&&S.allowedNavigation(contents.getURL(),origin)));
  window.webContents.session.setPermissionCheckHandler((contents,permission,requestingOrigin)=>contents===window.webContents&&permission==='fullscreen'&&requestingOrigin===origin);
  window.webContents.session.on('will-download',(_event,item)=>{item.setSaveDialogOptions({title:'Guardar exportación',defaultPath:path.join(app.getPath('downloads'),S.filename(item.getFilename()))});});
  window.webContents.on('did-start-navigation',(_event,_url,_inPlace,mainFrame)=>{if(mainFrame)rendererReady=false;});
  window.on('close',event=>{
    config.bounds={width:window.getBounds().width,height:window.getBounds().height};void saveSettings();
    if(closeApproved||quitting)return;
    event.preventDefault();
    if(closeRequested)return;
    closeRequested=true;window.webContents.send('unes:before-close');
    closeTimer=setTimeout(()=>{if(window&&!window.isDestroyed())void dialog.showMessageBox(window,{type:'warning',title:'Guardado pendiente',message:'El editor sigue guardando. La ventana permanecerá abierta.',detail:'Espera a que termine el guardado local. Si finaliza correctamente, la ventana se cerrará; si falla, recuperarás los controles para guardar una copia.'});},20000);
  });
  configureMenu();await window.loadURL(origin+'/');
  for(const file of initialFiles)await queueProject(file);
  if(smoke) {
    console.log('Página del editor cargada. Comprobando el estado del lienzo.');
    await window.webContents.executeJavaScript('Promise.all([window.UnesEditor.ready,window.UnesBackend.ready,window.UnesTopbarReady,window.UnesContextToolbarReady,window.UnesEditorContextMenuReady])');
    if(closeSmoke){
      await new Promise(resolve=>{service.once('exit',resolve);service.send({type:'shutdown'});});
      await window.webContents.executeJavaScript('(()=>{const d=window.UnesEditor.document();d.name="Prueba · cierre sin servidor";window.UnesEditor.applyDocument(d);})()');
      await fs.writeFile(path.join(profile,'desktop-close-smoke.json'),JSON.stringify({status:'requested',documentName:'Prueba · cierre sin servidor',serverStopped:true},null,2));
      window.close();return;
    }
    await Promise.race([window.webContents.executeJavaScript('window.UnesStore.flush().catch(()=>false)'),new Promise(resolve=>setTimeout(resolve,5000))]);
    const health=await (await fetch(origin+'/api/health')).json();
    const renderer=await window.webContents.executeJavaScript('({bridge:window.UnesDesktop?.available===true,node:typeof window.require,crystal:!!document.querySelector(".editor"),settings:!!document.querySelector("#projectSettingsMenu"),context:!!document.querySelector(".context-floating-bar"),contextMenu:!!document.querySelector("#editorContextMenu[role=menu]"),blockEditor:typeof window.UnesEditor.editBlockText==="function"&&!!document.querySelector("#layerBlockCanvasEdit"),layerActions:typeof window.UnesEditor.layerAction==="function"&&typeof window.UnesLayerActions?.change==="function",ready:document.readyState,documentName:window.UnesEditor.document().name,localDirty:!!window.UnesStore.current?.dirty})');
    const menuBarVisible=process.platform!=='darwin'&&window.isMenuBarVisible();
    const report={status:health.status==='ok'&&renderer.bridge&&renderer.node==='undefined'&&renderer.crystal&&renderer.settings&&renderer.context&&renderer.contextMenu&&renderer.blockEditor&&renderer.layerActions&&!menuBarVisible?'ok':'failed',health:health.status,renderer,menuBarVisible,profileIsolated:!!process.env.UNES_DESKTOP_TEST_PROFILE,port:config.port,version:app.getVersion(),architecture:process.arch};
    await fs.writeFile(path.join(profile,'desktop-smoke.json'),JSON.stringify(report,null,2));
    if(process.env.UNES_DESKTOP_TEST_SCREENSHOT)await fs.writeFile(path.join(profile,'desktop-smoke.png'),(await window.webContents.capturePage()).toPNG());
    console.log(JSON.stringify(report));app.exitCode=report.status==='ok'?0:1;closeApproved=true;app.quit();
  }
}
app.on('window-all-closed',()=>app.quit());
async function shutdown(){
  if(quitting)return;quitting=true;clearTimeout(closeTimer);
  await settingsTail.catch(()=>{});
  if(pendingRelaunch&&closeApproved)app.relaunch({args:app.isPackaged?[]:[app.getAppPath()]});
  const child=service;
  if(!child||child.exitCode!==null)return app.exit(app.exitCode||0);
  const timer=setTimeout(()=>{child.kill();app.exit(app.exitCode||0);},16000);
  child.once('exit',()=>{clearTimeout(timer);app.exit(app.exitCode||0);});
  if(child.connected)child.send({type:'shutdown'});else child.kill();
}
app.on('before-quit',event=>{
  if(quitting)return;event.preventDefault();
  if(window&&!window.isDestroyed()&&!closeApproved){window.close();return;}
  shutdown();
});
