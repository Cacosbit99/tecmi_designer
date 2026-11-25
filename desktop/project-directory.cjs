'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const S=require('./security.cjs');
const ProjectFile=require('../dist/project-file-core.js');

// Native-only capability: filenames are always resolved inside the folder
// selected by the user, never against a renderer-provided absolute path.
async function directory(value,{create=false}={}){
  if(typeof value!=='string'||!path.isAbsolute(value)||value.includes('\0'))throw Error('Selecciona una carpeta de proyectos válida.');
  if(create)await fs.mkdir(value,{recursive:true});
  const stat=await fs.lstat(value);if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('Selecciona una carpeta real, sin accesos enlazados.');
  await fs.access(value,require('node:fs').constants.R_OK|require('node:fs').constants.W_OK);
  return fs.realpath(value);
}
function filename(value){
  if(typeof value!=='string'||!value||value.length>255||value!==path.basename(value)||/[\\/:\x00-\x1f]/.test(value)||!ProjectFile.isProjectFilename(value))throw Error('Selecciona un proyecto editable de esta carpeta.');
  return value;
}
async function read(base,name){
  base=await directory(base);const file=path.join(base,filename(name));
  const stat=await fs.lstat(file);if(stat.isSymbolicLink()||!stat.isFile())throw Error('El proyecto debe ser un archivo real de la carpeta.');
  return S.readProject(file);
}
async function list(base){
  base=await directory(base);const items=[];let invalid=0,scannedBytes=0,truncated=false;
  const entries=(await fs.readdir(base,{withFileTypes:true})).filter(entry=>entry.isFile()&&ProjectFile.isProjectFilename(entry.name)&&!/^control(?:[.-]|\.json$)/i.test(entry.name));
  // Large directories remain bounded; no recursive scan or document bodies cross IPC.
  for(const entry of entries.slice(0,1000)){
    try{const stat=await fs.lstat(path.join(base,entry.name));if(stat.size>S.MAX_PROJECT_BYTES){invalid++;continue;}if(scannedBytes+stat.size>128*1024*1024){truncated=true;break;}scannedBytes+=stat.size;const file=await read(base,entry.name),doc=file.document;items.push({file:entry.name,name:doc.name,width:doc.width,height:doc.height,pages:1+(doc.pages?.length||0),bytes:stat.size,modified:stat.mtime.toISOString()});}catch{invalid++;}
  }
  return {directory:base,items,invalid,truncated:truncated||entries.length>1000};
}
module.exports={directory,filename,read,list};
