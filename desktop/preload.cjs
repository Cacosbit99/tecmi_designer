'use strict';
const {contextBridge,ipcRenderer}=require('electron');
let closeHandler=null;
ipcRenderer.on('unes:before-close',async()=>{
  try {
    if(!closeHandler)throw Error('El editor todavía está preparando el guardado. Espera unos momentos y vuelve a cerrar.');
    const result=await closeHandler();
    ipcRenderer.send('unes:close-ready',{ok:result!==false});
  }catch(error){ipcRenderer.send('unes:close-ready',{ok:false,message:String(error.message||'No se pudo guardar el proyecto localmente.').slice(0,300)});}
});
contextBridge.exposeInMainWorld('UnesDesktop',Object.freeze({
  available:true,
  mcpConfiguration:()=>ipcRenderer.invoke('unes:mcp-configuration'),
  checkLocalUpdate:()=>ipcRenderer.invoke('unes:check-local-update'),
  applyLocalUpdate:fingerprint=>ipcRenderer.invoke('unes:apply-local-update',fingerprint),
  onAppUpdates:callback=>{
    if(typeof callback!=='function')throw TypeError('Se necesita una función.');
    const listener=()=>callback();ipcRenderer.on('unes:open-app-updates',listener);
    return ()=>ipcRenderer.removeListener('unes:open-app-updates',listener);
  },
  localDevelopment:()=>ipcRenderer.invoke('unes:local-development'),
  chooseLocalDevelopment:()=>ipcRenderer.invoke('unes:choose-local-development'),
  disableLocalDevelopment:()=>ipcRenderer.invoke('unes:disable-local-development'),
  reloadLocalEditor:()=>ipcRenderer.invoke('unes:reload-local-editor'),
  openContentPacks:()=>ipcRenderer.invoke('unes:open-content-packs'),
  projectDirectory:()=>ipcRenderer.invoke('unes:project-directory'),
  chooseProjectDirectory:()=>ipcRenderer.invoke('unes:choose-project-directory'),
  openProjectDirectory:()=>ipcRenderer.invoke('unes:open-project-directory'),
  listProjectDirectory:()=>ipcRenderer.invoke('unes:list-project-directory'),
  readDirectoryProject:filename=>ipcRenderer.invoke('unes:read-directory-project',filename),
  onFileSettings:callback=>{
    if(typeof callback!=='function')throw TypeError('Se necesita una función.');
    const listener=()=>callback();ipcRenderer.on('unes:open-file-settings',listener);
    return ()=>ipcRenderer.removeListener('unes:open-file-settings',listener);
  },
  readProjectFile:()=>ipcRenderer.invoke('unes:read-project'),
  saveProjectFile:document=>ipcRenderer.invoke('unes:save-project',document),
  chooseBackupDirectory:()=>ipcRenderer.invoke('unes:choose-backups'),
  importBackupDirectory:()=>ipcRenderer.invoke('unes:import-backups'),
  exportBackupDirectory:id=>ipcRenderer.invoke('unes:export-backup',id),
  openBackupDirectory:()=>ipcRenderer.invoke('unes:open-backups'),
  chooseImagePython:()=>ipcRenderer.invoke('unes:choose-image-python'),
  onProjectFile:callback=>{
    if(typeof callback!=='function')throw TypeError('Se necesita una función.');
    const listener=(_event,value)=>callback(value);ipcRenderer.on('unes:project-file',listener);
    return ()=>ipcRenderer.removeListener('unes:project-file',listener);
  },
  onBeforeClose:callback=>{
    if(typeof callback!=='function')throw TypeError('Se necesita una función.');
    closeHandler=callback;return ()=>{if(closeHandler===callback)closeHandler=null;};
  },
  ready:()=>ipcRenderer.send('unes:renderer-ready')
}));
