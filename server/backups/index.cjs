'use strict';
// Servicio de respaldos. Un respaldo contiene JSON nativo editable y medios,
// nunca trabajos, credenciales ni SQL.
//
// - create(): síncrono, dentro de una transacción de la conexión principal. Se usa
//   para el respaldo de seguridad previo a restaurar y en bases en memoria.
// - createAsync()/verifyAsync(): con una base en disco trabajan en un worker con
//   conexión de solo lectura, sin bloquear el servidor. Aceptan requestId para que
//   un reintento tras un timeout devuelva el mismo respaldo en lugar de duplicarlo.
const fs = require('node:fs');
const {resolve, join} = require('node:path');
const {randomUUID} = require('node:crypto');
const {Worker} = require('node:worker_threads');
const {ID, UUID, now, text, newId, jsonBytes, writeDurable, fail} = require('./common.cjs');
const {manifestAt, controlAt, metadata} = require('./manifest.cjs');
const {verifyFolder} = require('./verify.cjs');
const {fingerprint, buildFolder, syncDirectory} = require('./snapshot.cjs');
const {restoreRows, portableProject} = require('./restore.cjs');
const {copyFolder} = require('./transfer.cjs');
const {sweepPending, pruneAutomatic} = require('./maintenance.cjs');

const DAY = 24 * 60 * 60 * 1000;
const WORKER = join(__dirname, 'worker.cjs');

function busyError() {
  const error = fail(409, 'Ya hay un respaldo o una restauración en curso.');
  error.details = {code: 'backup_busy', retryable: true};
  return error;
}

function createBackups({store, directory, root, automatic = false, intervalMs = DAY, filename, keepAutomatic = 30, useWorker} = {}) {
  if (!store || !directory) throw new Error('El servicio de respaldos necesita almacenamiento y carpeta.');
  const {db} = store;
  const worker = useWorker ?? Boolean(filename && filename !== ':memory:');
  const workers = new Set(), inflight = new Map();
  let base = resolve(directory), timer, startTimer, busy = false, closed = false, lastError = null, lastStats = null;
  fs.mkdirSync(base, {recursive: true});
  const sweep = () => { try { sweepPending(base); } catch { /* el barrido nunca impide trabajar */ } };
  sweep();

  function backupFolder(id) {
    if (!ID.test(id)) throw fail(400, 'Identificador de respaldo no válido.');
    const folder = resolve(base, id), stat = fs.lstatSync(folder, {throwIfNoEntry: false});
    if (!stat || !stat.isDirectory() || stat.isSymbolicLink()) throw fail(404, 'Respaldo no encontrado.');
    return folder;
  }
  function list() {
    return fs.readdirSync(base, {withFileTypes: true})
      .filter(d => d.isDirectory() && !d.isSymbolicLink() && ID.test(d.name))
      .map(d => {
        try { const folder = backupFolder(d.name); return metadata(manifestAt(folder), folder); } catch { return {id: d.name, invalid: true, label: d.name}; }
      })
      .sort((a, b) => (b.created || '').localeCompare(a.created || ''));
  }
  function findByRequest(requestId) {
    for (const d of fs.readdirSync(base, {withFileTypes: true})) {
      if (!d.isDirectory() || d.isSymbolicLink() || !ID.test(d.name)) continue;
      const folder = join(base, d.name);
      if (controlAt(folder).requestId !== requestId) continue;
      try { return metadata(manifestAt(folder), folder); } catch { /* respaldo dañado: se ignora */ }
    }
    return null;
  }
  const latestFolder = () => { const item = list().find(i => !i.invalid); return item ? join(base, item.id) : null; };

  function runWorker(task) {
    return new Promise((done, reject) => {
      const thread = new Worker(WORKER, {workerData: task});
      let settled = false;
      workers.add(thread);
      thread.once('message', message => {
        settled = true;
        if (message.ok) return done(message.result);
        const error = message.error.status ? fail(message.error.status, message.error.message) : new Error(message.error.message);
        if (message.error.details) error.details = message.error.details;
        reject(error);
      });
      thread.once('error', error => { settled = true; reject(error); });
      thread.once('exit', code => {
        workers.delete(thread);
        if (!settled) reject(closed ? fail(503, 'El servicio de respaldos se cerró.') : new Error('El proceso de respaldo terminó con código ' + code + '.'));
      });
    });
  }

  function validateInput({label, notes, reason, requestId}, reasons) {
    if (!text(label, 150) || !text(notes, 10000) || !reasons.includes(reason)) throw fail(400, 'Datos del respaldo no válidos.');
    if (requestId !== undefined && !UUID.test(requestId)) throw fail(400, 'requestId debe ser un UUID.');
  }
  function begin(input) {
    if (busy) throw busyError();
    busy = true;
    const id = newId();
    return {...input, id, created: now(), root, temporary: join(base, '.pending-' + randomUUID()), folder: join(base, id), previousFolder: latestFolder()};
  }
  function finish(job, result) {
    if (closed) { fs.rmSync(job.temporary, {recursive: true, force: true}); throw fail(503, 'El servicio de respaldos se cerró.'); }
    fs.renameSync(job.temporary, job.folder);
    syncDirectory(base);
    lastError = null;
    lastStats = result.stats;
    return metadata(manifestAt(job.folder), job.folder);
  }
  const buildHere = job => buildFolder({...job, snapshot: write => store.transaction(() => write(db))});

  function create({label = '', notes = '', reason = 'manual'} = {}) {
    validateInput({label, notes, reason}, ['manual', 'automatic', 'before-restore']);
    const job = begin({label, notes, reason});
    try {
      return finish(job, buildHere(job));
    } catch (error) {
      fs.rmSync(job.temporary, {recursive: true, force: true});
      throw error;
    } finally {
      busy = false;
    }
  }

  function createAsync({label = '', notes = '', reason = 'manual', requestId} = {}) {
    try {
      validateInput({label, notes, reason, requestId}, ['manual', 'automatic']);
    } catch (error) {
      return Promise.reject(error);
    }
    if (requestId) {
      if (inflight.has(requestId)) return inflight.get(requestId);
      const existing = findByRequest(requestId);
      if (existing) return Promise.resolve({...existing, replayed: true});
    }
    // Sin worker el trabajo termina de forma síncrona antes de devolver la promesa.
    const promise = (async () => {
      const job = begin({label, notes, reason, requestId, filename});
      try {
        return finish(job, worker ? await runWorker({type: 'create', ...job}) : buildHere(job));
      } catch (error) {
        fs.rmSync(job.temporary, {recursive: true, force: true});
        throw error;
      } finally {
        busy = false;
        if (requestId) inflight.delete(requestId);
      }
    })();
    if (requestId) inflight.set(requestId, promise);
    return promise;
  }

  function verify(id) {
    const folder = backupFolder(id), {manifest: m} = verifyFolder(folder);
    return {valid: true, ...metadata(m, folder)};
  }
  async function verifyAsync(id) {
    const folder = backupFolder(id);
    return worker ? runWorker({type: 'verify', folder}) : verify(id);
  }

  function update(id, {label, notes} = {}) {
    if (!text(label, 150) || notes !== undefined && !text(notes, 10000)) throw fail(400, 'Escribe una etiqueta y notas válidas.');
    const folder = backupFolder(id), m = manifestAt(folder), control = controlAt(folder);
    const next = {label, notes: notes ?? control.notes};
    if (control.requestId) next.requestId = control.requestId;
    const temporary = join(folder, '.control-' + randomUUID() + '.json');
    writeDurable(temporary, jsonBytes(next));
    fs.renameSync(temporary, join(folder, 'control.json'));
    return metadata(m, folder);
  }

  // Todas las lecturas y escrituras van en una transacción síncrona: la
  // restauración no se intercala con cambios de otras peticiones.
  function restore(id) {
    if (busy) throw busyError();
    const folder = backupFolder(id), m = verifyFolder(folder).manifest;
    const safety = create({reason: 'before-restore', label: 'Antes de restaurar ' + id});
    busy = true;
    try {
      return {...store.transaction(() => restoreRows(store, folder, m)), safetyBackupId: safety.id};
    } finally {
      busy = false;
    }
  }

  function project(id, projectId) {
    const folder = backupFolder(id), {manifest: m} = verifyFolder(folder);
    return portableProject(folder, m, projectId);
  }
  function inspect(id) {
    const folder = backupFolder(id), m = manifestAt(folder);
    return {...metadata(m, folder), projects: m.records.projects.map(p => ({id: p.id, name: p.name, revision: p.revision, status: p.status}))};
  }

  function exportDirectory(id, destination) {
    if (busy) throw busyError();
    const folder = backupFolder(id), {manifest: m} = verifyFolder(folder), parent = resolve(destination), stat = fs.lstatSync(parent, {throwIfNoEntry: false});
    if (!stat || !stat.isDirectory() || stat.isSymbolicLink()) throw fail(400, 'Selecciona una carpeta de destino válida.');
    const target = join(parent, id);
    if (fs.existsSync(target)) throw fail(409, 'El respaldo ya existe en esta carpeta.');
    busy = true;
    try {
      copyFolder({source: folder, m, parent, target, prefix: '.unes-export-'});
      return {...metadata(m, target), directory: target};
    } finally {
      busy = false;
    }
  }
  function importDirectory(source) {
    if (busy) throw busyError();
    const incoming = resolve(source), stat = fs.lstatSync(incoming, {throwIfNoEntry: false});
    if (!stat || !stat.isDirectory() || stat.isSymbolicLink()) throw fail(400, 'Selecciona una carpeta de respaldo válida.');
    const {manifest: m} = verifyFolder(incoming), id = newId(), target = join(base, id);
    const imported = {...m, id, reason: 'imported', imported: now(), sourceBackupId: m.id};
    busy = true;
    try {
      copyFolder({source: incoming, m, parent: base, target, manifest: imported, prefix: '.pending-'});
      return metadata(imported, target);
    } finally {
      busy = false;
    }
  }

  // Crea un respaldo automático si los datos cambiaron desde el último y aplica
  // la retención. Sin worker termina de forma síncrona.
  async function automaticBackup() {
    if (closed || busy) return;
    try {
      if (!db.prepare('SELECT id FROM projects LIMIT 1').get() && !db.prepare('SELECT id FROM assets LIMIT 1').get()) return;
      const previous = list().find(item => item.reason === 'automatic' && !item.invalid);
      if (previous && manifestAt(backupFolder(previous.id)).fingerprint === fingerprint(db)) return;
      await createAsync({reason: 'automatic', label: 'Respaldo automático'});
      pruneAutomatic(base, list(), keepAutomatic);
    } catch (error) {
      lastError = error.status ? error.message : 'No se pudo crear el respaldo automático.';
    }
  }
  function start() {
    if (!automatic || timer || closed) return;
    startTimer = setTimeout(automaticBackup, 1500);
    startTimer.unref();
    timer = setInterval(automaticBackup, Math.max(60000, intervalMs));
    timer.unref();
  }
  function setDirectory(next) {
    if (busy) throw busyError();
    if (typeof next !== 'string' || !next.trim()) throw fail(400, 'Selecciona una carpeta de respaldo válida.');
    const folder = resolve(next);
    fs.mkdirSync(folder, {recursive: true});
    const stat = fs.lstatSync(folder);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw fail(400, 'Selecciona una carpeta real, sin enlaces, para los respaldos.');
    base = folder;
    lastError = null;
    sweep();
    return {directory: base};
  }
  async function close() {
    closed = true;
    clearTimeout(startTimer);
    clearInterval(timer);
    await Promise.all([...workers].map(thread => thread.terminate()));
  }
  const status = () => ({busy, lastError, automatic, intervalMs: Math.max(60000, intervalMs), keepAutomatic, worker, lastStats});

  return {
    get directory() { return base; },
    setDirectory, list, inspect, create, createAsync, verify, verifyAsync, restore, update, project,
    importDirectory, exportDirectory, start, close, automaticBackup, status
  };
}

module.exports = {createBackups};
