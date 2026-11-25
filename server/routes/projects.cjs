'use strict';
const {readFile}=require('node:fs/promises');
const {resolve}=require('node:path');
const {fail}=require('../database.cjs');
const {preview}=require('../preview.cjs');
const Core=require('../../dist/core.js');
const {body,json}=require('../http.cjs');
const {bundledLogoPath}=require('../brand.cjs');

// Project CRUD, revision history and previews share the validated document store.
function createProjectRoutes({store,root}) {
  const {db}=store;
  return async function projectRoutes({req,res,path,method}) {
    if(path==='/api/projects') {
      if(method==='GET') return json(res,200,{items:store.listProjects()});
      if(method==='POST'){const input=await body(req);return json(res,201,store.createProject(input.document,input.requestId));}
    }
    const pending=/^\/api\/project-requests\/([a-f0-9-]{36})$/i.exec(path);
    if(pending&&method==='GET')return json(res,200,store.requestProject(pending[1]));
    const previewMatch=/^\/api\/projects\/([a-f0-9-]+)\/preview\.svg$/.exec(path);
    if(previewMatch&&method==='GET'){
      // ?pageId= elige la página; sin él, la primera del orden del proyecto.
      const pageId=new URL(req.url,'http://127.0.0.1').searchParams.get('pageId'),pages=Core.projectPages(store.getProject(previewMatch[1]).document);
      const document=pageId?pages.find(page=>page.id===pageId):pages[0];if(!document)throw fail(404,'Página no encontrada.');
      const logoPaths=new Set(document.layers.map(layer=>bundledLogoPath(layer.src)).filter(Boolean));
      const logos=new Map(await Promise.all([...logoPaths].map(async url=>[url,await readFile(resolve(root,'.'+url))])));
      const svg=preview(document,src=>{
        const logo=logos.get(bundledLogoPath(src));
        if(logo)return 'data:image/png;base64,'+logo.toString('base64');
        const id=/^\/api\/assets\/([a-f0-9-]+)\/content$/.exec(src)?.[1];
        const asset=id&&db.prepare('SELECT mime,content FROM assets WHERE id=?').get(id);
        return asset&&asset.mime.startsWith('image/')?`data:${asset.mime};base64,${Buffer.from(asset.content).toString('base64')}`:null;
      });
      res.writeHead(200,{'Content-Type':'image/svg+xml','Cache-Control':'no-cache','Content-Security-Policy':"default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox"});return res.end(svg);
    }
    const project=/^\/api\/projects\/([a-f0-9-]+)(?:\/(versions)(?:\/(\d+))?)?$/.exec(path);
    if(project) {
      const id=project[1];
      if(project[2]) {
        store.getProject(id);
        if(method==='GET'&&!project[3]) return json(res,200,{items:db.prepare('SELECT revision,created FROM versions WHERE project_id=? ORDER BY revision DESC').all(id)});
        if(method==='GET') {const row=db.prepare('SELECT document FROM versions WHERE project_id=? AND revision=?').get(id,Number(project[3]));if(!row) throw fail(404,'Versión no encontrada.');return json(res,200,{document:JSON.parse(row.document)});}
      } else {
        if(method==='GET') return json(res,200,store.getProject(id));
        if(method==='PATCH'){store.getProject(id);const input=await body(req);if(!['draft','in_progress','completed'].includes(input.status))throw fail(400,'Estado de proyecto no válido.');db.prepare('UPDATE projects SET status=? WHERE id=?').run(input.status,id);return json(res,200,{id,status:input.status});}
        if(method==='PUT') {const input=await body(req);return json(res,200,store.saveProject(id,input.document,input.revision));}
        if(method==='DELETE') {const input=await body(req);if(store.getProject(id).revision!==input.revision) throw fail(409,'El proyecto cambió. Actualiza la lista.');db.prepare('INSERT INTO project_trash VALUES (?,?)').run(id,new Date().toISOString());return json(res,200,{deleted:true,recoverable:true});}
      }
    }
    return false;
  };
}
module.exports={createProjectRoutes};
