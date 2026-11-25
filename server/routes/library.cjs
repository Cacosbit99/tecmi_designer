'use strict';
const {randomUUID,createHash}=require('node:crypto');
const {fail}=require('../database.cjs');
const {body,json}=require('../http.cjs');
const {defaultBrand:DEFAULT_BRAND,isBundledLogo}=require('../brand.cjs');

// Reusable resources and local image tools; the HTTP boundary owns authorization.
function createLibraryRoutes({store,sourceData,imageRemover}) {
  const {db}=store;
  const brand=()=>JSON.parse(db.prepare("SELECT value FROM settings WHERE key='brand'").get()?.value||JSON.stringify(DEFAULT_BRAND));
  return async function libraryRoutes({req,res,path,method}) {
    if(path==='/api/images/remove-background'&&method==='POST'){const input=await body(req);const src=sourceData(input.src);return json(res,200,{src:await imageRemover(src)});}
    if(path==='/api/fonts') {
      if(method==='GET')return json(res,200,{items:db.prepare('SELECT * FROM fonts ORDER BY name').all()});
      if(method==='POST'){
        const {name,source}=await body(req);
        if(!require('../../dist/core.js').validFontSource(source)||typeof name!=='string'||!name.trim()||name.length>100)throw fail(400,'Tipografía no válida. Usa TTF, OTF, WOFF o WOFF2 (máximo 5 MB).');
        const bytes=Buffer.from(source.split(',')[1],'base64'),kind=source.slice(10,source.indexOf(';'));
        const signatures={ttf:'00010000',otf:'4f54544f',woff:'774f4646',woff2:'774f4632'};
        if(bytes.length<12||bytes.length>5*1024*1024||bytes.subarray(0,4).toString('hex')!==signatures[kind])throw fail(400,'El contenido no corresponde a una tipografía compatible.');
        const family='UnesFont_'+createHash('sha256').update(bytes).digest('hex');
        db.prepare('INSERT OR IGNORE INTO fonts VALUES (?,?,?)').run(family,name.trim(),source);
        return json(res,201,db.prepare('SELECT * FROM fonts WHERE family=?').get(family));
      }
    }
    if(path==='/api/components'){
      if(method==='GET')return json(res,200,{items:db.prepare('SELECT id,name,created FROM components ORDER BY created DESC').all()});
      if(method==='POST'){const input=await body(req);store.validate(input.document);if(input.document.pages?.length||!input.document.layers.length)throw fail(400,'Selecciona capas para guardar un componente.');const id=randomUUID();db.prepare('INSERT INTO components VALUES (?,?,?,?)').run(id,input.document.name,JSON.stringify(input.document),new Date().toISOString());return json(res,201,{id,name:input.document.name})}
    }
    const component=/^\/api\/components\/([a-f0-9-]+)$/.exec(path);
    if(component){const row=db.prepare('SELECT * FROM components WHERE id=?').get(component[1]);if(!row)throw fail(404,'Componente no encontrado.');if(method==='GET')return json(res,200,{id:row.id,name:row.name,document:JSON.parse(row.document)});if(method==='PUT'){const input=await body(req);store.validate(input.document);if(input.document.pages?.length||!input.document.layers.length)throw fail(400,'El componente necesita capas.');db.prepare('UPDATE components SET name=?,document=? WHERE id=?').run(input.document.name,JSON.stringify(input.document),row.id);return json(res,200,{id:row.id,name:input.document.name})}if(method==='DELETE'){db.prepare('DELETE FROM components WHERE id=?').run(row.id);return json(res,200,{deleted:true})}}
    if(path==='/api/templates') {
      if(method==='GET') return json(res,200,{items:db.prepare('SELECT id,name,created FROM templates ORDER BY created DESC').all()});
      if(method==='POST') {const input=await body(req);store.validate(input.document);const id=randomUUID();db.prepare('INSERT INTO templates VALUES (?,?,?,?)').run(id,input.document.name,JSON.stringify(input.document),new Date().toISOString());return json(res,201,{id,name:input.document.name});}
    }
    const template=/^\/api\/templates\/([a-f0-9-]+)$/.exec(path);
    if(template) {
      const row=db.prepare('SELECT * FROM templates WHERE id=?').get(template[1]);if(!row) throw fail(404,'Plantilla no encontrada.');
      if(method==='GET') return json(res,200,{id:row.id,document:JSON.parse(row.document)});
      if(method==='DELETE') {db.prepare('DELETE FROM templates WHERE id=?').run(row.id);return json(res,200,{deleted:true});}
    }
    if(path==='/api/assets') {
      if(method==='GET') return json(res,200,{items:db.prepare('SELECT id,name,mime,size,folder FROM assets ORDER BY created DESC').all().map(store.publicAsset)});
      if(method==='POST') {const input=await body(req);return json(res,201,store.addAsset(input.name,input.data));}
    }
    const asset=/^\/api\/assets\/([a-f0-9-]+)(\/content)?$/.exec(path);
    if(asset&&!asset[2]&&method==='PATCH'){
      const input=await body(req),row=db.prepare('SELECT * FROM assets WHERE id=?').get(asset[1]);
      if(!row)throw fail(404,'Archivo no encontrado.');
      const name=input.name??row.name,folder=input.folder===undefined?row.folder:input.folder;
      if(typeof name!=='string'||!name.trim()||name.length>200||folder&&!db.prepare('SELECT id FROM folders WHERE id=?').get(folder))throw fail(400,'Nombre o carpeta no válidos.');
      db.prepare('UPDATE assets SET name=?,folder=? WHERE id=?').run(name.trim(),folder||null,row.id);
      return json(res,200,store.publicAsset({...row,name:name.trim(),folder}));
    }
    if(path==='/api/folders') {
      if(method==='GET')return json(res,200,{items:db.prepare('SELECT * FROM folders ORDER BY name').all()});
      if(method==='POST'){
        const {name}=await body(req);
        if(typeof name!=='string'||!name.trim()||name.length>80)throw fail(400,'Nombre de carpeta no válido.');
        if(db.prepare('SELECT id FROM folders WHERE name=?').get(name.trim()))throw fail(409,'Ya existe una carpeta con ese nombre.');
        const id=randomUUID();db.prepare('INSERT INTO folders VALUES (?,?)').run(id,name.trim());return json(res,201,{id,name:name.trim()});
      }
    }
    if(asset&&method==='GET') {
      const row=db.prepare('SELECT * FROM assets WHERE id=?').get(asset[1]);if(!row) throw fail(404,'Archivo no encontrado.');
      if(!asset[2]) return json(res,200,store.publicAsset(row));
      const content=Buffer.from(row.content),range=req.headers.range;
      res.setHeader('Content-Type',row.mime);res.setHeader('Accept-Ranges','bytes');
      if(range) {
        const match=/^bytes=(\d+)-(\d*)$/.exec(range);
        const start=Number(match?.[1]),end=match?.[2]?Math.min(Number(match[2]),content.length-1):content.length-1;
        if(!match||start>end||start>=content.length) {res.writeHead(416,{'Content-Range':`bytes */${content.length}`});return res.end();}
        res.writeHead(206,{'Content-Range':`bytes ${start}-${end}/${content.length}`,'Content-Length':end-start+1});return res.end(content.subarray(start,end+1));
      }
      res.setHeader('Content-Length',content.length);return res.end(content);
    }
    if(path==='/api/brand') {
      if(method==='GET') return json(res,200,brand());
      if(method==='PUT') {
        const input=await body(req);
        if(typeof input.name!=='string'||input.name.length>80||!Array.isArray(input.colors)||input.colors.length<1||input.colors.length>10||!input.colors.every(c=>/^#[a-f0-9]{6}$/i.test(c))||input.font!=='Inter') throw fail(400,'La marca necesita un nombre, de 1 a 10 colores e Inter.');
        if(!isBundledLogo(input.logo)) sourceData(input.logo);
        const value={name:input.name,colors:input.colors,logo:input.logo,font:input.font};
        db.prepare("INSERT OR REPLACE INTO settings VALUES ('brand',?)").run(JSON.stringify(value));return json(res,200,value);
      }
    }
    return false;
  };
}
module.exports={createLibraryRoutes};
