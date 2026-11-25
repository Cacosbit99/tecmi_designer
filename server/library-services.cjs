'use strict';
const {randomUUID}=require('node:crypto');
const {fail}=require('./database.cjs'),{body,json}=require('./http.cjs'),Core=require('../dist/core.js');
const {defaultBrand:DEFAULT,isBundledLogo}=require('./brand.cjs');
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function createLibraryServices({store,packs}){
 const {db}=store;let catalogStamp='';
 const setting=k=>{const row=db.prepare('SELECT value FROM settings WHERE key=?').get(k);return row?JSON.parse(row.value):null;};
 const put=(k,v)=>db.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').run(k,JSON.stringify(v));
 function kits(){return setting('brand_kits')||{activeId:'default',items:[{id:'default',...(setting('brand')||DEFAULT)}]};}
 function validateBrand(value){
  if(!value||typeof value.name!=='string'||!value.name.trim()||value.name.length>80||!Array.isArray(value.colors)||value.colors.length<1||value.colors.length>10||!value.colors.every(c=>/^#[a-f0-9]{6}$/i.test(c)))throw fail(400,'Escribe un nombre y de 1 a 10 colores hexadecimales.');
  if(!Core.fonts.includes(value.font)&&!(Core.customFont(value.font)&&db.prepare('SELECT family FROM fonts WHERE family=?').get(value.font)))throw fail(400,'Selecciona una fuente instalada en Biblioteca.');
  const id=/^\/api\/assets\/([a-f0-9-]+)\/content$/.exec(value.logo||'')?.[1];
  if(!isBundledLogo(value.logo)&&(!id||!db.prepare("SELECT id FROM assets WHERE id=? AND mime LIKE 'image/%'").get(id)))throw fail(400,'Selecciona un logo de la biblioteca.');
  return {name:value.name.trim(),colors:value.colors,logo:value.logo,font:value.font};
 }
 function saveBrand(value,id){const valid=validateBrand(value),all=kits();id=id||all.activeId;const kit=all.items.find(x=>x.id===id);if(!kit)throw fail(404,'Marca no encontrada.');Object.assign(kit,valid);store.transaction(()=>{put('brand_kits',all);if(id===all.activeId)put('brand',valid);});return valid;}
 function activeBrand(){const all=kits(),kit=all.items.find(x=>x.id===all.activeId)||all.items[0];const {id,...value}=kit;return value;}
 function metadata(kind,id){const row=db.prepare('SELECT category,tags FROM resource_metadata WHERE kind=? AND id=?').get(kind,id);return row?{category:row.category,tags:JSON.parse(row.tags)}:{category:'',tags:[]};}
 function sourceItems(){const items=[];
  for(const kind of ['assets','templates','components'])for(const r of db.prepare(`SELECT id,name${kind==='assets'?',mime,folder':''} FROM ${kind}`).all())items.push({kind,id:r.id,name:r.name,...metadata(kind,r.id),...(kind==='assets'?{url:'/api/assets/'+r.id+'/content',mediaType:r.mime.startsWith('image/')?'image':'video',folder:r.folder}:{} )});
  for(const p of store.listProjects())items.push({kind:'projects',...p,...metadata('projects',p.id),preview:'/api/projects/'+p.id+'/preview.svg'});
  for(const pack of packs.list().items)for(const item of pack.items)items.push({kind:item.type==='element'?'elements':'pack-templates',id:pack.id+'/'+item.id,name:item.name,category:item.category,tags:item.tags||[],family:item.family||'',packId:pack.id,itemId:item.id});
  return items;
 }
 function catalog(params){
  const list=sourceItems(),stamp=JSON.stringify(list.map(i=>[i.kind,i.id,i.name,i.category,i.tags]));
  if(stamp!==catalogStamp){store.transaction(()=>{db.exec('DELETE FROM catalog_entries; DELETE FROM catalog_search');const insert=db.prepare('INSERT INTO catalog_entries VALUES (?,?,?,?,?,?,?)'),search=db.prepare('INSERT INTO catalog_search VALUES (?,?)');for(const i of list){const key=i.kind+':'+i.id,text=normalize([i.name,i.category,...i.tags,i.family||''].join(' '));insert.run(key,i.kind,i.id,i.name,i.category,JSON.stringify(i.tags),text);search.run(key,text);}});catalogStamp=stamp;}
  const kind=params.get('kind')||'',q=normalize(params.get('q')||'').slice(0,200),category=params.get('category')||'',limit=Math.max(1,Math.min(60,Number(params.get('limit'))||24)),offset=Math.max(0,Math.min(100000,Number(params.get('offset'))||0));
  const words=q.match(/[\p{L}\p{N}_]+/gu)||[],args=[],where=[];
  if(words.length){where.push('key IN (SELECT key FROM catalog_search WHERE catalog_search MATCH ?)');args.push(words.map(w=>'"'+w+'"*').join(' AND '));}
  if(kind){where.push('kind=?');args.push(kind);}const status=params.get('status');if(status&&['draft','in_progress','completed'].includes(status)){where.push("kind='projects' AND id IN (SELECT id FROM projects WHERE status=?)");args.push(status);}if(category){where.push('category=?');args.push(category);}
  const sql=where.length?' WHERE '+where.join(' AND '):'',total=db.prepare('SELECT COUNT(*) n FROM catalog_entries'+sql).get(...args).n;
  const order=params.get('sort')==='recent'&&kind==='projects'?'(SELECT updated FROM projects WHERE projects.id=catalog_entries.id) DESC,name COLLATE NOCASE,key':'name COLLATE NOCASE,key';const keys=db.prepare('SELECT key FROM catalog_entries'+sql+' ORDER BY '+order+' LIMIT ? OFFSET ?').all(...args,limit,offset),map=new Map(list.map(i=>[i.kind+':'+i.id,i]));
  return {items:keys.map(r=>map.get(r.key)),total,limit,offset,hasMore:offset+keys.length<total,categories:[...new Set(list.filter(i=>!kind||i.kind===kind).map(i=>i.category).filter(Boolean))].sort()};
 }
 async function handle({req,res,path,method}){
  if(path==='/api/brand'){if(method==='GET')return json(res,200,activeBrand());if(method==='PUT')return json(res,200,saveBrand(await body(req)));}
  if(path==='/api/brands'){
   if(method==='GET')return json(res,200,kits());
   if(method==='POST'){const input=validateBrand(await body(req)),all=kits();if(all.items.length>=50)throw fail(400,'Máximo 50 kits locales.');const kit={id:randomUUID(),...input};all.items.push(kit);put('brand_kits',all);return json(res,201,kit);}
  }
  const brand=/^\/api\/brands\/([a-z0-9-]+)(\/activate)?$/.exec(path);
  if(brand){const all=kits(),kit=all.items.find(k=>k.id===brand[1]);if(!kit)throw fail(404,'Marca no encontrada.');if(brand[2]&&method==='POST'){store.transaction(()=>{all.activeId=kit.id;put('brand_kits',all);const {id,...value}=kit;put('brand',value);});return json(res,200,kit);}if(!brand[2]&&method==='PUT')return json(res,200,saveBrand(await body(req),kit.id));if(!brand[2]&&method==='DELETE'){if(all.activeId===kit.id)throw fail(409,'Activa otra marca antes de eliminar esta.');all.items=all.items.filter(k=>k.id!==kit.id);put('brand_kits',all);return json(res,200,{deleted:true});}}
  if(path==='/api/catalog'&&method==='GET')return json(res,200,catalog(new URL(req.url,'http://127.0.0.1').searchParams));
  const meta=/^\/api\/catalog\/(assets|templates|components|projects)\/([a-f0-9-]+)$/.exec(path);
  if(meta&&method==='PATCH'){if(!db.prepare(`SELECT id FROM ${meta[1]} WHERE id=?`).get(meta[2]))throw fail(404,'Recurso no encontrado.');const input=await body(req);if(typeof input.category!=='string'||input.category.length>60||!Array.isArray(input.tags)||input.tags.length>24||input.tags.some(t=>typeof t!=='string'||!t.trim()||t.length>40))throw fail(400,'Categoría o etiquetas no válidas.');db.prepare('INSERT OR REPLACE INTO resource_metadata VALUES (?,?,?,?)').run(meta[1],meta[2],input.category.trim(),JSON.stringify([...new Set(input.tags.map(t=>t.trim()))]));return json(res,200,metadata(meta[1],meta[2]));}
  if(path==='/api/trash'&&method==='GET')return json(res,200,{items:db.prepare('SELECT p.id,p.name,p.revision,p.updated,t.deleted FROM project_trash t JOIN projects p ON p.id=t.project_id ORDER BY t.deleted DESC').all()});
  const restore=/^\/api\/trash\/([a-f0-9-]+)\/restore$/.exec(path);
  if(restore&&method==='POST'){if(!db.prepare('SELECT project_id FROM project_trash WHERE project_id=?').get(restore[1]))throw fail(404,'Proyecto no encontrado en Papelera.');db.prepare('DELETE FROM project_trash WHERE project_id=?').run(restore[1]);return json(res,200,store.getProject(restore[1]));}
  if(path==='/api/maintenance'&&method==='GET'){
   const quick=db.prepare('PRAGMA quick_check').all().every(r=>Object.values(r)[0]==='ok'),foreignKeys=db.prepare('PRAGMA foreign_key_check').all().length===0;
   const pageSize=db.prepare('PRAGMA page_size').get().page_size,pages=db.prepare('PRAGMA page_count').get().page_count,free=db.prepare('PRAGMA freelist_count').get().freelist_count;
   return json(res,200,{integrity:quick&&foreignKeys?'ok':'error',schemaVersion:require('./schema.cjs').version,documentVersion:1,databaseBytes:pageSize*pages,reusableBytes:pageSize*free,trash:db.prepare('SELECT COUNT(*) n FROM project_trash').get().n,jobs:db.prepare('SELECT status,COUNT(*) count FROM processing_jobs GROUP BY status').all()});
  }
  if(path==='/api/maintenance/optimize'&&method==='POST'){db.exec('PRAGMA optimize; PRAGMA wal_checkpoint(PASSIVE)');return json(res,200,{optimized:true});}
  return false;
 }
 return {handle,catalog};
}
module.exports={createLibraryServices};
