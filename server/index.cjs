'use strict';
const http=require('node:http');
const {randomBytes}=require('node:crypto');
const {resolve,dirname}=require('node:path');
const {openDatabase,fail}=require('./database.cjs');
const {createRouter}=require('./providers.cjs');
const {json,requestContext,serveStatic}=require('./http.cjs');
const {createProjectRoutes}=require('./routes/projects.cjs');
const {createLibraryRoutes}=require('./routes/library.cjs');
const {createBackupRoutes}=require('./routes/backups.cjs');
const {createBackups}=require('./backups.cjs');
const {createJobs}=require('./jobs.cjs');
const {diagnostics}=require('./diagnostics.cjs');
const {removeBackground}=require('./image-tools.cjs');
const {createContentPacks}=require('./content-packs.cjs');
const {createContentPackRoutes}=require('./routes/content-packs.cjs');
const {createAutomation}=require('./automation/index.cjs');
const {createLibraryServices}=require('./library-services.cjs');
const {createProcessing}=require('./processing.cjs');

const root=resolve(__dirname,'../dist');
function createApp({filename=resolve(__dirname,'../data/tecmi.sqlite'),provider=createRouter(),imageRemover=removeBackground,backupDirectory,autoBackups=false,contentDirectory,render}={}) {
  const store=openDatabase(filename),{db}=store,token=randomBytes(32).toString('hex');
  function sourceData(src) {
    if(typeof src!=='string') throw fail(400,'Selecciona una imagen de origen.');
    if(/^data:image\/(png|jpeg|webp);base64,/.test(src)&&src.length<22*1024*1024) return src;
    const id=/^\/api\/assets\/([a-f0-9-]+)\/content$/.exec(src)?.[1];
    const asset=id&&db.prepare('SELECT * FROM assets WHERE id=?').get(id);
    if(!asset||!asset.mime.startsWith('image/')) throw fail(400,'La imagen de origen no existe.');
    return `data:${asset.mime};base64,${Buffer.from(asset.content).toString('base64')}`;
  }
  const jobs=createJobs({store,provider,sourceData});
  const backups=createBackups({store,filename,directory:backupDirectory||resolve(filename===':memory:'?resolve(__dirname,'../data'):dirname(filename),'backups'),root,automatic:autoBackups});
  const packs=createContentPacks({directory:contentDirectory||resolve(filename===':memory:'?resolve(__dirname,'../data'):dirname(filename),'content-packs'),bundled:resolve(root,'packs')});
  const automation=createAutomation({store,packs,token});
  const library=createLibraryServices({store,packs});
  const processing=createProcessing({store,root,imageRemover,sourceData,render});
  const routes=[library.handle,processing.handle,automation.handle,createContentPackRoutes({packs,token}),createProjectRoutes({store,root}),createLibraryRoutes({store,sourceData,imageRemover}),createBackupRoutes({backups,token}),jobs.handle];
  const server=http.createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','same-origin');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    try {
      const {path,method}=requestContext(req,server,token);
      if(path==='/api/session'&&method==='GET') return json(res,200,{token,storage:'sqlite',mode:'local',providers:provider.catalog?.()||[]});
      if(path==='/api/providers'&&method==='GET') return json(res,200,{items:provider.catalog?.()||[]});
      if(path==='/api/engines/check'&&method==='POST'){const checks=require('./engine-checks.cjs');return json(res,200,{image:await checks.imageCheck(),export:processing.readiness(),providers:await checks.providerCheck(provider),generationRequests:0});}
      if(path==='/api/document-schema'&&method==='GET')return json(res,200,{version:1,schemaVersion:1,backwardCompatible:true,extensions:{textRuns:{version:1,styles:['color','weight','italic','underline']},vector:{version:1,layerType:'rect',fields:['d','width','height']},componentRef:{version:1,fields:['id','revision'],automaticRefresh:false}}});
      if(path==='/api/health'&&method==='GET') {db.prepare('SELECT 1').get();return json(res,200,{status:'ok',storage:'sqlite'});}
      if(path==='/api/diagnostics'&&method==='GET') {
        if(req.headers['x-unes-token']!==token)throw fail(403,'Recarga el editor para renovar la sesión local.');
        const report=diagnostics({store,filename,provider,activeJobs:jobs.activeCount()});
        report.engines={image:require('./image-tools.cjs').readiness(),export:processing.readiness()};
        return json(res,report.status==='ok'?200:503,report);
      }
      for(const route of routes)if(await route({req,res,path,method}))return;
      if(path.startsWith('/api/')) throw fail(404,'Ruta no encontrada.');
      return await serveStatic(req,res,path,root);
    } catch(error) {
      if(!res.headersSent) json(res,error.status||500,{message:error.status?error.message:'No se pudo completar la operación.',...(error.status&&error.details?error.details:{})});
      else res.end();
    }
  });
  server.requestTimeout=30000;
  server.once('listening',()=>backups.start());
  let closing;
  function close() {
    if(!closing) {
      const backupsClosed=backups.close();
      const stopped=new Promise(resolve=>server.close(resolve));
      closing=(async()=>{await Promise.all([jobs.close(),processing.close(),backupsClosed]);await stopped;db.close();})();
    }
    return closing;
  }
  return {server,close,store,backups};
}
if(require.main===module) {
  const dataDirectory=process.env.TECMI_DATA_DIR||process.env.UNES_DATA_DIR;
  const app=createApp({filename:dataDirectory?resolve(dataDirectory,'tecmi.sqlite'):undefined,autoBackups:true});
  app.server.listen(Number(process.env.PORT||8765),'127.0.0.1',()=>console.log(`Tecmilenio Designer: http://127.0.0.1:${app.server.address().port}`));
  app.server.on('error',error=>{console.error(error.message);process.exitCode=1;});
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.close().then(()=>process.exit(0)));
}
module.exports={createApp};
