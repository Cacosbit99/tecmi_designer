'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
async function validateRoot(directory){
  if(typeof directory!=='string'||!path.isAbsolute(directory)||directory.includes('\0'))throw Error('Selecciona la carpeta del código fuente de Tecmilenio Designer.');
  const root=await fs.realpath(directory),stat=await fs.lstat(directory);if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('Selecciona una carpeta real de código fuente.');
  for(const file of ['package.json','desktop/sidecar.cjs','server/index.cjs','dist/index.html','dist/core.js']){const item=await fs.lstat(path.join(root,file));if(!item.isFile()||item.isSymbolicLink())throw Error('La carpeta no contiene el código fuente completo de Tecmilenio Designer.');}
  const pkg=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8'));if(pkg.name!=='tecmi-designer'||!/^\d+\.\d+\.\d+$/.test(pkg.version)||Number(pkg.version.split('.')[0])<1)throw Error('Usa el código fuente de Tecmilenio Designer 1.0 o posterior.');
  return root;
}
module.exports={validateRoot};
