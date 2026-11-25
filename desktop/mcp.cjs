'use strict';
const fs=require('node:fs/promises'),sync=require('node:fs'),path=require('node:path');
const S=require('./security.cjs');
const sourceFiles=['server.mjs','backend.mjs','schemas.mjs','tools.mjs','exports.mjs','package.json','package-lock.json'];
function productionEntries(lock){
  if(!lock||lock.lockfileVersion!==3||!lock.packages)throw Error('El manifiesto de dependencias MCP no es válido.');
  return Object.entries(lock.packages).filter(([name,item])=>name&&!item.dev).map(([name,item])=>{
    if(!name.startsWith('node_modules/')||name.includes('\\')||name.split('/').some(part=>!part||part==='.'||part==='..')||item.link||typeof item.version!=='string')throw Error('Ruta de dependencia MCP no válida.');
    return {name,version:item.version};
  });
}
async function verify(directory){
  for(const file of sourceFiles)if(!(await fs.stat(path.join(directory,file))).isFile())throw Error('Falta un módulo MCP: '+file);
  const lock=JSON.parse(await fs.readFile(path.join(directory,'package-lock.json'),'utf8')),entries=productionEntries(lock);
  for(const entry of entries){const pkg=JSON.parse(await fs.readFile(path.join(directory,entry.name,'package.json'),'utf8'));if(pkg.version!==entry.version)throw Error('Dependencia MCP diferente del lock: '+entry.name);}
  for(const file of ['node_modules/@modelcontextprotocol/server/dist/index.mjs','node_modules/@modelcontextprotocol/server/dist/stdio.mjs','node_modules/@modelcontextprotocol/core/dist/index.mjs','node_modules/zod/index.js'])await fs.access(path.join(directory,file));
  return {dependencies:entries.length};
}
function resources(root=path.resolve(__dirname,'..')){
  const entries=productionEntries(JSON.parse(sync.readFileSync(path.join(root,'mcp/package-lock.json'),'utf8')));
  return [{from:'mcp',to:'mcp',filter:sourceFiles},...entries.map(entry=>({from:'mcp/'+entry.name,to:'mcp/'+entry.name,filter:['**/*','!**/*.map','!**/test/**','!**/tests/**','!**/.env*']}))];
}
async function configuration({origin,runtime,directory}){
  if(!S.localOrigin(origin))return {available:false,message:'El servidor local todavía no está disponible.'};
  try{if(!path.isAbsolute(runtime)||!path.isAbsolute(directory))throw Error('Ruta MCP no válida.');if(!(await fs.stat(runtime)).isFile())throw Error('Runtime no disponible.');await verify(directory);return {available:true,command:runtime,args:[path.join(directory,'server.mjs')],env:{TECMI_MCP_URL:origin}};}
  catch{return {available:false,message:'El adaptador MCP no está preparado. En código fuente ejecuta npm ci --prefix mcp; en una instalación usa una versión que incluya MCP.'};}
}
module.exports={sourceFiles,productionEntries,verify,resources,configuration};
