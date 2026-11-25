'use strict';
const path=require('node:path');
const fs=require('node:fs/promises');
const {randomUUID}=require('node:crypto');
const Core=require('../dist/core.js');
const ProjectFile=require('../dist/project-file-core.js');
const MAX_PROJECT_BYTES=64*1024*1024;
const WINDOW_MINIMUM={width:360,height:600};
const fileWrites=new Map();
function localOrigin(raw) {
  try {const u=new URL(raw);return u.protocol==='http:'&&u.hostname==='127.0.0.1'&&/^\d+$/.test(u.port)&&!u.username&&!u.password?u.origin:null;}catch{return null;}
}
function allowedNavigation(raw,origin) {
  try {const u=new URL(raw);return !!origin&&u.origin===origin&&u.protocol==='http:'&&!u.username&&!u.password;}catch{return false;}
}
function trustedSender(event,window,origin) {
  return !!window&&!window.isDestroyed()&&event.sender===window.webContents&&event.senderFrame===window.webContents.mainFrame&&allowedNavigation(event.senderFrame.url,origin);
}
function filename(name='Proyecto Tecmilenio') {
  let value=String(name).replace(/[<>:"/\\|?*\x00-\x1f]/g,' ').trim().slice(0,100).replace(/[. ]+$/g,'')||'Proyecto Tecmilenio';
  if(/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(value))value='_'+value;
  return value;
}
function projectText(document) {
  if(!Core.validProject(document))throw Error('El archivo no contiene un proyecto editable válido.');
  const content=ProjectFile.stringify(document);
  return Buffer.byteLength(content)<MAX_PROJECT_BYTES?content+'\n':content;
}
async function readProject(file) {
  if(!ProjectFile.isProjectFilename(file))throw Error('Abre un proyecto editable de Tecmilenio o un documento JSON.');
  const handle=await fs.open(file,'r');
  try {
    const stat=await handle.stat();if(!stat.isFile()||stat.size>MAX_PROJECT_BYTES)throw Error('El proyecto supera 64 MB.');
    const content=await handle.readFile('utf8');
    if(Buffer.byteLength(content)>MAX_PROJECT_BYTES)throw Error('El proyecto supera 64 MB.');
    let document;try {document=JSON.parse(content);}catch {throw Error('El archivo JSON no es válido.');}
    projectText(document);return {name:path.basename(file),document};
  }finally {await handle.close();}
}
async function writeAtomic(file,content) {
  const temporary=file+'.'+process.pid+'.'+randomUUID()+'.tmp';
  try {const handle=await fs.open(temporary,'wx',0o600);try{await handle.writeFile(content,'utf8');await handle.sync();}finally{await handle.close();}await fs.rename(temporary,file);}
  catch(error){await fs.rm(temporary,{force:true}).catch(()=>{});throw error;}
}
function atomicWrite(file,content) {
  const key=process.platform==='win32'?path.resolve(file).toLowerCase():path.resolve(file),previous=fileWrites.get(key)||Promise.resolve();
  const write=previous.catch(()=>{}).then(()=>writeAtomic(file,content));fileWrites.set(key,write);
  const finish=()=>{if(fileWrites.get(key)===write)fileWrites.delete(key);};write.then(finish,finish);return write;
}
function settings(raw,userData) {
  const absolute=v=>typeof v==='string'&&v.length<32700&&!v.includes('\0')&&path.isAbsolute(v);
  return {version:1,localProjectRoot:absolute(raw?.localProjectRoot)?path.resolve(raw.localProjectRoot):null,useLocalProject:raw?.useLocalProject===true&&absolute(raw?.localProjectRoot),projectDirectory:absolute(raw?.projectDirectory)?path.resolve(raw.projectDirectory):path.join(userData,'projects'),backupDirectory:absolute(raw?.backupDirectory)?path.resolve(raw.backupDirectory):path.join(userData,'backups'),imagePython:absolute(raw?.imagePython)?path.resolve(raw.imagePython):null,imageModelDirectory:absolute(raw?.imageModelDirectory)?path.resolve(raw.imageModelDirectory):path.join(userData,'image-models'),port:Number.isInteger(raw?.port)&&raw.port>1023&&raw.port<=65535?raw.port:0,bounds:raw?.bounds&&Number.isInteger(raw.bounds.width)&&Number.isInteger(raw.bounds.height)?{width:Math.max(WINDOW_MINIMUM.width,Math.min(3840,raw.bounds.width)),height:Math.max(WINDOW_MINIMUM.height,Math.min(2160,raw.bounds.height))}:{width:1440,height:940}};
}
module.exports={MAX_PROJECT_BYTES,WINDOW_MINIMUM,localOrigin,allowedNavigation,trustedSender,filename,projectText,readProject,atomicWrite,settings};
