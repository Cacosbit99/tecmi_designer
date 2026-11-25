'use strict';
const {isBundledLogo}=require('./brand.cjs');
const {DatabaseSync} = require('node:sqlite');
const {randomUUID, createHash} = require('node:crypto');
const {mkdirSync} = require('node:fs');
const {dirname} = require('node:path');
const Core = require('../dist/core.js');

const fail = (status, message) => Object.assign(new Error(message), {status});
const now = () => new Date().toISOString();
const publicAsset = a => ({id:a.id,name:a.name,folder:a.folder||null,type:a.mime.startsWith('video/')?'video':'image',mime:a.mime,size:a.size,url:`/api/assets/${a.id}/content`});

function openDatabase(filename) {
  if(filename !== ':memory:') mkdirSync(dirname(filename), {recursive:true});
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS project_requests(request_id TEXT PRIMARY KEY, project_id TEXT REFERENCES projects(id) ON DELETE CASCADE, document_hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, name TEXT NOT NULL, document TEXT NOT NULL, revision INTEGER NOT NULL, updated TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS versions(project_id TEXT REFERENCES projects(id) ON DELETE CASCADE, revision INTEGER, document TEXT NOT NULL, created TEXT NOT NULL, PRIMARY KEY(project_id,revision));
    CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, hash TEXT UNIQUE NOT NULL, content BLOB NOT NULL, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS templates(id TEXT PRIMARY KEY, name TEXT NOT NULL, document TEXT NOT NULL, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS components(id TEXT PRIMARY KEY, name TEXT NOT NULL, document TEXT NOT NULL, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, status TEXT NOT NULL, request TEXT NOT NULL, result TEXT, message TEXT, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS fonts(family TEXT PRIMARY KEY, name TEXT NOT NULL, source TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS folders(id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE);
  `);
  if(!db.prepare('PRAGMA table_info(assets)').all().some(c=>c.name==='folder'))db.exec('ALTER TABLE assets ADD COLUMN folder TEXT');
  if(!db.prepare('PRAGMA table_info(projects)').all().some(c=>c.name==='status'))db.exec("ALTER TABLE projects ADD COLUMN status TEXT NOT NULL DEFAULT 'draft'");
  require('./schema.cjs').migrate(db);
  db.prepare("UPDATE jobs SET status=CASE WHEN id IN (SELECT job_id FROM job_checkpoints) THEN 'recovering' ELSE 'interrupted' END,message='Servidor reiniciado; consulta el estado antes de repetir.' WHERE status IN ('queued','running','recovering')").run();
  let transactionDepth=0;
  const transaction=fn=>{
    const nested=transactionDepth>0||db.isTransaction,savepoint='unes_'+transactionDepth;
    transactionDepth++;
    try{
      db.exec(nested?'SAVEPOINT '+savepoint:'BEGIN IMMEDIATE');
      const value=fn();
      db.exec(nested?'RELEASE SAVEPOINT '+savepoint:'COMMIT');return value;
    }catch(error){
      try{db.exec(nested?'ROLLBACK TO SAVEPOINT '+savepoint+'; RELEASE SAVEPOINT '+savepoint:'ROLLBACK')}catch{}
      throw error;
    }finally{transactionDepth--}
  };
  const findAsset=db.prepare('SELECT id FROM assets WHERE id=?');
  const summaries=new Map();
  function validate(document) {
    if(!Core.validProject(document)) throw fail(400,'El proyecto no es válido.');
    const checked=new Set();
    for(const layer of Core.projectPages(document).flatMap(p=>p.layers)) {
      for(const src of [layer.src,layer.originalSrc]) {
        if(!src||src.startsWith('data:')||checked.has(src))continue;
        if(isBundledLogo(src))continue;
        const match=/^\/api\/assets\/([a-f0-9-]+)\/content$/.exec(src);
        if(!match||!findAsset.get(match[1]))throw fail(400,'El proyecto contiene un recurso que no existe en este servidor.');
        checked.add(src);
      }
    }
  }
  // The home screen asks for metadata repeatedly. Only re-parse a document when
  // its revision changes, instead of parsing every embedded image on each visit.
  function listProjects() {
    const rows=db.prepare('SELECT id,name,revision,updated,status FROM projects WHERE id NOT IN (SELECT project_id FROM project_trash) ORDER BY updated DESC').all();
    const present=new Set(rows.map(row=>row.id));
    for(const id of summaries.keys())if(!present.has(id))summaries.delete(id);
    return rows.map(item=>{
      let summary=summaries.get(item.id);
      if(!summary||summary.revision!==item.revision) {
        const d=getProject(item.id).document;
        summary={revision:item.revision,width:d.width,height:d.height,background:d.background,headline:d.layers.find(l=>l.type==='text'&&l.visible)?.text||''};
        summaries.set(item.id,summary);
      }
      return {...item,...summary};
    });
  }
  function getProject(id) {
    const row=db.prepare('SELECT * FROM projects WHERE id=?').get(id);
    if(!row||db.prepare('SELECT project_id FROM project_trash WHERE project_id=?').get(id)) throw fail(404,'Proyecto no encontrado.');
    return {id:row.id,revision:row.revision,updated:row.updated,status:row.status,document:JSON.parse(row.document)};
  }
  function saveProject(id, document, revision) {
    validate(document);
    return transaction(()=>{
      const previous=getProject(id);
      if(previous.revision!==revision) throw fail(409,'El proyecto cambió en otra pestaña. Guarda una copia para conservar tus cambios.');
      const serialized=JSON.stringify(document);
      if(serialized===JSON.stringify(previous.document)) return previous;
      const next=revision+1, updated=now();
      db.prepare('UPDATE projects SET name=?,document=?,revision=?,updated=? WHERE id=?').run(document.name,serialized,next,updated,id);
      db.prepare('INSERT INTO versions VALUES (?,?,?,?)').run(id,next,serialized,updated);
      db.prepare('DELETE FROM versions WHERE project_id=? AND revision NOT IN (SELECT revision FROM versions WHERE project_id=? ORDER BY revision DESC LIMIT 30)').run(id,id);
      return getProject(id);
    });
  }
  function requestProject(requestId){
    if(typeof requestId!=='string'||!/^[a-f0-9-]{36}$/i.test(requestId))throw fail(400,'Identificador de guardado no válido.');
    const row=db.prepare('SELECT project_id FROM project_requests WHERE request_id=?').get(requestId);
    if(!row)throw fail(404,'Guardado no encontrado.');return getProject(row.project_id);
  }
  function createProject(document,requestId) {
    validate(document);
    if(requestId!==undefined&&(typeof requestId!=='string'||!/^[a-f0-9-]{36}$/i.test(requestId)))throw fail(400,'Identificador de guardado no válido.');
    const id=randomUUID(),updated=now(),serialized=JSON.stringify(document),hash=createHash('sha256').update(serialized).digest('hex');
    return transaction(()=>{
      if(requestId){const existing=db.prepare('SELECT project_id,document_hash FROM project_requests WHERE request_id=?').get(requestId);if(existing){if(existing.document_hash!==hash)throw fail(409,'Ese guardado ya contiene otro documento.');return getProject(existing.project_id)}}
      db.prepare('INSERT INTO projects(id,name,document,revision,updated) VALUES (?,?,?,?,?)').run(id,document.name,serialized,1,updated);
      db.prepare('INSERT INTO versions VALUES (?,?,?,?)').run(id,1,serialized,updated);
      if(requestId)db.prepare('INSERT INTO project_requests VALUES (?,?,?)').run(requestId,id,hash);
      return getProject(id);
    });
  }
  function addAsset(name, data) {
    const match=/^data:(image\/(?:png|jpeg|webp)|video\/mp4);base64,([A-Za-z0-9+/=\s]+)$/.exec(data || '');
    if(!match) throw fail(400,'Usa un archivo PNG, JPG, WEBP o MP4.');
    const mime=match[1], content=Buffer.from(match[2],'base64');
    if(!content.length || content.length>15*1024*1024) throw fail(413,'El archivo supera 15 MB o está vacío.');
    const signatures={
      'image/png':()=>content.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),
      'image/jpeg':()=>content[0]===255&&content[1]===216&&content[2]===255,
      'image/webp':()=>content.toString('ascii',0,4)==='RIFF'&&content.toString('ascii',8,12)==='WEBP',
      'video/mp4':()=>content.toString('ascii',4,8)==='ftyp'
    };
    if(!signatures[mime]()) throw fail(400,'El contenido no coincide con el tipo de archivo.');
    const hash=createHash('sha256').update(content).digest('hex'), existing=db.prepare('SELECT * FROM assets WHERE hash=?').get(hash);
    if(existing) return publicAsset(existing);
    const asset={id:randomUUID(),name:String(name||'Recurso').slice(0,200),mime,size:content.length};
    db.prepare('INSERT INTO assets(id,name,mime,size,hash,content,created) VALUES (?,?,?,?,?,?,?)').run(asset.id,asset.name,mime,content.length,hash,content,now());
    return publicAsset(asset);
  }
  return {db,validate,getProject,listProjects,saveProject,createProject,requestProject,addAsset,publicAsset,transaction};
}
module.exports={openDatabase,fail};
