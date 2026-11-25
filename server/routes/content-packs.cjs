'use strict';
const {json,body}=require('../http.cjs');
const {fail}=require('../database.cjs');
function createContentPackRoutes({packs,token}){return async({req,res,path,method})=>{
  if(!path.startsWith('/api/content-packs'))return false;
  if(req.headers['x-unes-token']!==token)throw fail(403,'Actualiza la sesión local.');
  if(path==='/api/content-packs'&&method==='GET')return json(res,200,packs.list());
  if(path==='/api/content-packs'&&method==='POST')return json(res,201,packs.install((await body(req)).pack));
  const match=/^\/api\/content-packs\/([a-z0-9-]+)(?:\/items\/([a-z0-9-]+))?$/.exec(path);
  if(match&&method==='GET'){const pack=packs.get(match[1]);if(!match[2])return json(res,200,{pack});const item=pack.items.find(i=>i.id===match[2]);if(!item)throw fail(404,'Elemento no encontrado.');return json(res,200,{document:item.document});}
  throw fail(404,'Ruta de contenido no encontrada.');
};}
module.exports={createContentPackRoutes};
