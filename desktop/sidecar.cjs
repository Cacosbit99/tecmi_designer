'use strict';
const path=require('node:path');
const {createApp}=require(path.join(__dirname,'../server/index.cjs'));
const dataDirectory=process.env.TECMI_DATA_DIR||process.env.UNES_DATA_DIR;
if(!dataDirectory||!path.isAbsolute(dataDirectory)||!process.send)throw Error('El servidor de escritorio debe iniciarse mediante Electron.');
const app=createApp({filename:path.join(dataDirectory,'tecmi.sqlite'),backupDirectory:process.env.UNES_BACKUP_DIR,autoBackups:true,contentDirectory:process.env.UNES_CONTENT_DIR});
let stopping=false;
async function stop() {
  if(stopping)return;stopping=true;
  const timer=setTimeout(()=>process.exit(1),15000);timer.unref();
  try {await app.close();process.exit(0);}catch {process.exit(1);}
}
function listen(port) {
  const error=err=>{
    app.server.off('listening',ready);
    if(err.code==='EADDRINUSE'&&port!==0&&process.env.UNES_DESKTOP_STABLE_ORIGIN!=='1')return listen(0);
    process.send?.({type:'failed',message:err.code==='EADDRINUSE'?'El puerto local de este perfil está ocupado. Cierra la otra instancia y vuelve a abrir Tecmilenio Designer. Se conserva el origen de las copias locales para proteger cambios pendientes.':'No se pudo iniciar el servidor local.'});void stop();
  };
  const ready=()=>{app.server.off('error',error);process.send?.({type:'ready',port:app.server.address().port});};
  app.server.once('error',error);app.server.once('listening',ready);app.server.listen(port,'127.0.0.1');
}
process.on('message',async message=>{
  if(message?.type==='shutdown')return stop();
  if(message?.type!=='request'||typeof message.id!=='string')return;
  try {
    let result;
    if(message.operation==='backupBeforeUpdate')result=await app.backups.createAsync({reason:'manual',label:'Antes de actualizar la aplicación'});
    else if(message.operation==='importBackupDirectory'&&path.isAbsolute(message.directory||''))result=await app.backups.importDirectory(message.directory);
    else if(message.operation==='exportBackupDirectory'&&path.isAbsolute(message.directory||'')&&/^backup-\d{8}-[a-f0-9-]{36}$/.test(message.backupId||''))result=await app.backups.exportDirectory(message.backupId,message.directory);
    else if(message.operation==='setBackupDirectory'&&path.isAbsolute(message.directory||'')) {
      if(typeof app.backups?.setDirectory!=='function')throw Error('Reinicia la aplicación para utilizar la nueva carpeta.');
      result=await app.backups.setDirectory(message.directory);
    }else throw Error('Operación local no disponible.');
    process.send?.({type:'response',id:message.id,result});
  }catch(error){process.send?.({type:'response',id:message.id,error:error.message||'No se pudo completar la operación.'});}
});
process.once('disconnect',()=>void stop());
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>void stop());
listen(Number(process.env.UNES_DESKTOP_PORT)||0);
