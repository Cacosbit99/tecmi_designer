'use strict';
// Additive migrations never rewrite project documents or existing revision rows.
const migrations=[
 {id:1,name:'local-library-services',sql:`
 CREATE TABLE project_trash(project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,deleted TEXT NOT NULL);
 CREATE TABLE resource_metadata(kind TEXT NOT NULL,id TEXT NOT NULL,category TEXT NOT NULL DEFAULT '',tags TEXT NOT NULL DEFAULT '[]',PRIMARY KEY(kind,id));
 CREATE TABLE catalog_entries(key TEXT PRIMARY KEY,kind TEXT NOT NULL,id TEXT NOT NULL,name TEXT NOT NULL,category TEXT NOT NULL,tags TEXT NOT NULL,search TEXT NOT NULL);
 CREATE INDEX catalog_kind ON catalog_entries(kind,name);
 CREATE VIRTUAL TABLE catalog_search USING fts5(key UNINDEXED,search,tokenize='unicode61 remove_diacritics 2');
 CREATE TABLE job_checkpoints(job_id TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,provider TEXT NOT NULL,payload TEXT NOT NULL);
 CREATE TABLE processing_jobs(id TEXT PRIMARY KEY,kind TEXT NOT NULL,status TEXT NOT NULL,request TEXT NOT NULL,result BLOB,mime TEXT,message TEXT,created TEXT NOT NULL);
 CREATE INDEX processing_status ON processing_jobs(status,created);
 `},
 // Órdenes MCP persistentes: idempotencia por requestId y estado consultable tras reinicios.
 {id:2,name:'automation-commands',sql:`
 CREATE TABLE automation_commands(request_id TEXT PRIMARY KEY,fingerprint TEXT NOT NULL,project_id TEXT NOT NULL,expected_revision INTEGER NOT NULL,status TEXT NOT NULL,client_id TEXT,operations TEXT,document_hash TEXT,revision INTEGER,result TEXT,message TEXT,failure TEXT,created INTEGER NOT NULL,claimed_at INTEGER,finished INTEGER);
 CREATE INDEX automation_commands_status ON automation_commands(status,project_id);
 CREATE INDEX automation_commands_finished ON automation_commands(finished);
 `}
];
function migrate(db){
 db.exec('CREATE TABLE IF NOT EXISTS schema_migrations(id INTEGER PRIMARY KEY,name TEXT NOT NULL,applied TEXT NOT NULL)');
 const current=db.prepare('SELECT MAX(id) AS version FROM schema_migrations').get().version||0;
 if(current>migrations.at(-1).id)throw Error('Esta biblioteca necesita una versión más reciente de Tecmilenio Designer.');
 for(const m of migrations){if(db.prepare('SELECT id FROM schema_migrations WHERE id=?').get(m.id))continue;
  db.exec('BEGIN IMMEDIATE');try{db.exec(m.sql);db.prepare('INSERT INTO schema_migrations VALUES (?,?,?)').run(m.id,m.name,new Date().toISOString());db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
}
module.exports={migrate,version:migrations.at(-1).id};
