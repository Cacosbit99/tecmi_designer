'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {openDatabase}=require('../server/database.cjs');
const {createBackups}=require('../server/backups.cjs');
const F=require('../dist/project-file-core.js');
const Core=require('../dist/core.js');
const {portableProject}=require('../server/backups/restore.cjs');

// Read an already verified snapshot one document at a time. Never overwrite an
// existing output folder or read the live database/credentials for this export.
async function exportProjects(backupFolder,output){
  backupFolder=path.resolve(backupFolder);output=path.resolve(output);
  if(fs.existsSync(output))throw Error('La carpeta de salida ya existe. Elige una carpeta nueva.');
  const store=openDatabase(':memory:'),backups=createBackups({store,directory:path.dirname(backupFolder)});
  try{
    const id=path.basename(backupFolder);backups.verify(id);
    const manifest=JSON.parse(fs.readFileSync(path.join(backupFolder,'manifest.json'))),projects=[];
    fs.mkdirSync(output,{recursive:true});
    for(const record of manifest.records.projects){
      const {document}=portableProject(backupFolder,manifest,record.id);
      const portable=await F.portable(document,()=>{throw Error('Falta un recurso del proyecto.');});
      const file=F.filename(portable.name).slice(0,-F.extension.length)+'--'+record.id+F.extension;
      fs.writeFileSync(path.join(output,file),F.stringify(portable),{flag:'wx'});
      projects.push({name:portable.name,file,sourceProjectId:record.id,pages:Core.projectPages(portable).length,notes:''});
    }
    const catalog={format:'tecmi-project-catalog',version:1,backupId:id,notes:'Catálogo editable de control. Abre los archivos .tecmi desde Tecmilenio Designer; este catálogo no es un diseño.',projects};
    fs.writeFileSync(path.join(output,'control-proyectos.json'),JSON.stringify(catalog,null,2),{flag:'wx'});
    return {projects:projects.length,directory:output};
  }finally{backups.close();store.db.close();}
}
if(require.main===module){const [backup,output]=process.argv.slice(2);if(!backup||!output){console.error('Uso: node scripts/export-editable-projects.cjs <carpeta-respaldo> <carpeta-salida-nueva>');process.exitCode=1;}else exportProjects(backup,output).then(result=>console.log(JSON.stringify(result))).catch(error=>{console.error(error.message);process.exitCode=1;});}
module.exports={exportProjects};
