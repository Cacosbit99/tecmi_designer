'use strict';
// Worker de respaldos: crea o verifica fuera del hilo del servidor, para que el
// editor y el MCP sigan respondiendo durante un respaldo grande. Usa su propia
// conexión SQLite de solo lectura; el BEGIN fija una instantánea WAL coherente
// mientras la conexión principal sigue guardando.
const {parentPort, workerData} = require('node:worker_threads');

function run(task) {
  if (task.type === 'verify') {
    const {verifyFolder} = require('./verify.cjs');
    const {metadata} = require('./manifest.cjs');
    const {manifest} = verifyFolder(task.folder);
    return {valid: true, ...metadata(manifest, task.folder)};
  }
  if (task.type === 'create') {
    const {DatabaseSync} = require('node:sqlite');
    const {buildFolder} = require('./snapshot.cjs');
    const db = new DatabaseSync(task.filename, {readOnly: true});
    try {
      db.exec('PRAGMA busy_timeout=5000');
      const snapshot = write => {
        db.exec('BEGIN');
        try { return write(db); } finally { db.exec('COMMIT'); }
      };
      const {metadata, stats} = buildFolder({...task, snapshot});
      return {metadata, stats};
    } finally {
      db.close();
    }
  }
  throw new Error('Tarea de respaldo desconocida.');
}

try {
  parentPort.postMessage({ok: true, result: run(workerData)});
} catch (error) {
  parentPort.postMessage({ok: false, error: {status: error.status, message: error.message, details: error.details}});
}
