'use strict';
const {body,json}=require('../http.cjs');
const {fail}=require('../database.cjs');

function createBackupRoutes({backups,token}) {
  return async function backupRoutes({req,res,path,method}) {
    if(path!=='/api/backups'&&!path.startsWith('/api/backups/'))return false;
    // Local backups contain the whole library: reads need the session token too.
    if(req.headers['x-unes-token']!==token)throw fail(403,'Recarga el editor para renovar la sesión local.');
    if(path==='/api/backups') {
      if(method==='GET')return json(res,200,{items:backups.list(),directory:backups.directory,...backups.status()});
      if(method==='POST'){const {label,notes,requestId}=await body(req);const created=await backups.createAsync({label,notes,requestId});return json(res,created.replayed?200:201,created);}
    }
    const item=/^\/api\/backups\/([^/]+)(?:\/(verify|restore))?$/.exec(path);
    if(item){if(method==='GET'&&!item[2])return json(res,200,backups.inspect(item[1]));if(method==='PATCH'&&!item[2])return json(res,200,backups.update(item[1],await body(req)));if(method==='POST'&&item[2]==='verify')return json(res,200,await backups.verifyAsync(item[1]));if(method==='POST'&&item[2]==='restore')return json(res,201,backups.restore(item[1]));}
    const project=/^\/api\/backups\/([^/]+)\/projects\/([a-f0-9-]+)$/.exec(path);
    if(project&&method==='GET')return json(res,200,backups.project(project[1],project[2]));
    throw fail(404,'Ruta de respaldos no encontrada.');
  };
}
module.exports={createBackupRoutes};
