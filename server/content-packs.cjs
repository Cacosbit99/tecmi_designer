'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const Core=require('../dist/core.js'),{fail}=require('./database.cjs');
const ID=/^[a-z0-9][a-z0-9-]{0,59}$/;const MAX=32*1024*1024;
const text=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
function validateMetadata(item){
  if(item.family!==undefined&&!text(item.family,80)||item.style!==undefined&&!text(item.style,60))throw fail(400,'Familia o estilo no válido.');
  if(item.tags!==undefined&&(!Array.isArray(item.tags)||item.tags.length>24||item.tags.some(tag=>!text(tag,40))))throw fail(400,'Etiquetas de elemento no válidas.');
  if(item.palette!==undefined&&(!Array.isArray(item.palette)||item.palette.length>8||item.palette.some(color=>!/^#[0-9a-f]{6}$/i.test(color))))throw fail(400,'Paleta de elemento no válida.');
  if(item.configurable!==undefined&&(!item.configurable||typeof item.configurable!=='object'||Array.isArray(item.configurable)||Object.keys(item.configurable).some(key=>!['color','size'].includes(key)||typeof item.configurable[key]!=='boolean')))throw fail(400,'Configuración de elemento no válida.');
}
function validate(pack){
  if(!pack||!['tecmi-content-pack','unes-content-pack'].includes(pack.format)||pack.schemaVersion!==1||typeof pack.id!=='string'||!ID.test(pack.id)||!text(pack.name,100)||!/^\d+\.\d+\.\d+$/.test(pack.version)||!Array.isArray(pack.items)||pack.items.length<1||pack.items.length>100)throw fail(400,'Paquete de contenido no válido.');
  const ids=new Set();for(const item of pack.items){if(!item||typeof item.id!=='string'||!ID.test(item.id)||ids.has(item.id)||!text(item.name,100)||!text(item.category,60)||!['element','template'].includes(item.type)||!Core.validProject(item.document))throw fail(400,'Un elemento del paquete no es válido.');ids.add(item.id);validateMetadata(item);
    for(const layer of Core.projectPages(item.document).flatMap(page=>page.layers))for(const field of ['src','originalSrc'])if(layer[field]&&!/^data:(image\/(png|jpeg|webp)|video\/mp4);base64,/i.test(layer[field]))throw fail(400,'Los recursos del paquete deben estar incluidos en el JSON.');
  }
  if(Buffer.byteLength(JSON.stringify(pack))>MAX)throw fail(413,'El paquete supera 32 MB.');return pack;
}
function immutable(value){if(value&&typeof value==='object'){for(const child of Object.values(value))immutable(child);Object.freeze(value)}return value}
function createContentPacks({directory,bundled}){
  fs.mkdirSync(directory,{recursive:true});const cache=new Map();
  function filePack(file,stat){
    if(!stat.isFile()||stat.isSymbolicLink()||stat.size>BigInt(MAX))throw fail(400,'Archivo de paquete no compatible.');
    const signature=[stat.size,stat.mtimeNs,stat.ctimeNs,stat.ino].join(':');const old=cache.get(file);if(old?.signature===signature)return old.pack;
    const pack=immutable(validate(JSON.parse(fs.readFileSync(file,'utf8'))));cache.set(file,{signature,pack});return pack;
  }
  function all(){const packs=new Map(),errors=[],seen=new Set();let total=0n;for(const folder of [bundled,directory]){if(!folder||!fs.existsSync(folder))continue;for(const entry of fs.readdirSync(folder,{withFileTypes:true}).filter(e=>e.isFile()&&/\.json$/i.test(e.name)).slice(0,50)){try{const file=path.join(folder,entry.name),stat=fs.lstatSync(file,{bigint:true});seen.add(file);total+=stat.size;if(total>128n*1024n*1024n){errors.push('El contenido supera el presupuesto de lectura de 128 MB.');break;}const pack=filePack(file,stat);packs.set(pack.id,pack);}catch{errors.push(entry.name+' no es un paquete válido.');}}}for(const file of cache.keys())if(!seen.has(file))cache.delete(file);return {packs,errors};}
  function get(id){if(!ID.test(id))throw fail(400,'Paquete no válido.');const pack=all().packs.get(id);if(!pack)throw fail(404,'Paquete no encontrado.');return pack;}
  function list(){const {packs,errors}=all();return {directory,errors,items:[...packs.values()].map(pack=>({id:pack.id,name:pack.name,version:pack.version,items:pack.items.map(item=>({id:item.id,name:item.name,category:item.category,type:item.type,width:item.document.width,height:item.document.height,layers:item.document.layers.length,...Object.fromEntries(['family','tags','style','configurable','palette'].filter(key=>item[key]!==undefined).map(key=>[key,item[key]]))}))}))};}
  function install(pack){validate(pack);const content=JSON.stringify(pack,null,2);if(Buffer.byteLength(content)>MAX)throw fail(413,'El paquete supera 32 MB.');const target=path.join(directory,pack.id+'.json');if(fs.existsSync(target)){const stat=fs.lstatSync(target);if(!stat.isFile()||stat.isSymbolicLink())throw fail(400,'Destino de paquete no válido.');const history=path.join(directory,'history');fs.mkdirSync(history,{recursive:true});fs.copyFileSync(target,path.join(history,pack.id+'-'+randomUUID()+'.json'));}const temp=target+'.'+randomUUID()+'.tmp';try{fs.writeFileSync(temp,content,{flag:'wx'});fs.renameSync(temp,target);cache.delete(target);}finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}return {id:pack.id,version:pack.version};}
  return {list,get,install};
}
module.exports={validate,createContentPacks};
