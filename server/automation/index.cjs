'use strict';
// Automatización MCP: recibe lotes de operaciones, los aplica directamente o los
// encola para el editor abierto, y deja cada orden consultable por requestId.
//
// Ciclo de una orden:
//   submit → (sin editor vivo) guardado directo → completed
//          → (con editor vivo) queued → claim → processing → ack → completed
// Plazos: una orden en cola falla a los 45 s (5 min si el editor está ocupado);
// una orden reclamada falla a los 45 s desde el claim. Una orden que falló por
// plazo se promueve a completed si su documento aparece guardado.
const {applyOperations, OPERATION_TYPES} = require('./operations.cjs');
const {createEditorRegistry} = require('./editors.cjs');
const {createCommandStore} = require('./command-store.cjs');
const {automationError} = require('./errors.cjs');
const {isUuid, hash, normalize} = require('./util.cjs');
const {body, json} = require('../http.cjs');

const LEASE_MS = 12000;
const TIMEOUT_MS = 45000;
const BUSY_TIMEOUT_MS = 5 * 60 * 1000;
const RETENTION_MS = 72 * 60 * 60 * 1000;
const PURGE_EVERY_MS = 60 * 1000;
const MAX_ACTIVE = 100;
const SUBMIT_KEYS = ['requestId', 'projectId', 'expectedRevision', 'operations', 'dryRun'];
const ACTIVE = ['queued', 'processing'];

function createAutomation({store, packs, token, now = Date.now}) {
  const editors = createEditorRegistry({now, lease: LEASE_MS});
  const commands = createCommandStore(store.db);
  const documents = new Map(); // requestId → documento preparado (solo durante processing)
  let lastPurge = 0;

  function view(job) {
    const out = {requestId: job.requestId, status: job.status, projectId: job.projectId, expectedRevision: job.expectedRevision};
    if (job.revision) out.revision = job.revision;
    if (job.result) out.result = job.result;
    if (job.message) out.message = job.message;
    if (job.status === 'queued') {
      const alive = editors.forProject(job.projectId);
      if (!alive.length) out.waiting = 'editor-unavailable';
      else if (alive.some(e => e.busy)) out.waiting = 'editor-busy';
    }
    out.created = job.created;
    return out;
  }

  function finish(job, fields) {
    Object.assign(job, fields, {finished: now()});
    delete job.operations;
    documents.delete(job.requestId);
    return commands.save(job);
  }

  // failure: 'timeout' conserva el hash para poder promover la orden si el
  // guardado aparece después; cualquier otro motivo es definitivo.
  function failJob(job, message, failure = 'rejected') {
    if (failure !== 'timeout') delete job.documentHash;
    return finish(job, {status: 'failed', message, failure});
  }

  function savedRevision(job) {
    const current = store.getProject(job.projectId);
    if (hash(current.document) === job.documentHash) return {revision: current.revision, latest: current.revision};
    const versions = store.db.prepare('SELECT revision,document FROM versions WHERE project_id=? AND revision>? ORDER BY revision').all(job.projectId, job.expectedRevision);
    for (const version of versions) if (hash(JSON.parse(version.document)) === job.documentHash) return {revision: version.revision, latest: current.revision};
    return null;
  }

  // Devuelve true si la orden quedó completed porque su documento está guardado.
  function promote(job) {
    if (!job.documentHash || !(job.status === 'processing' || job.status === 'failed' && job.failure === 'timeout')) return false;
    let found;
    try { found = savedRevision(job); } catch (error) {
      if (error.status === 404) { failJob(job, 'El proyecto ya no existe.'); return false; }
      throw error;
    }
    if (!found) return false;
    delete job.message;
    delete job.failure;
    delete job.documentHash;
    finish(job, {status: 'completed', revision: found.revision, result: {...job.result, latestRevision: found.latest}});
    return true;
  }

  function deadline(job) {
    if (job.status === 'processing') return (job.claimedAt ?? job.created) + TIMEOUT_MS;
    const busy = editors.forProject(job.projectId).some(e => e.busy);
    return job.created + (busy ? BUSY_TIMEOUT_MS : TIMEOUT_MS);
  }

  function refresh() {
    editors.prune();
    if (now() - lastPurge > PURGE_EVERY_MS) { lastPurge = now(); commands.purge(now() - RETENTION_MS); }
    for (const job of commands.active()) {
      if (now() <= deadline(job)) continue;
      if (job.status === 'processing' && promote(job)) continue;
      if (job.status === 'failed') continue; // promote() pudo fallarla por proyecto borrado
      failJob(job, 'El editor no completó el comando a tiempo. Consulta la revisión antes de reintentar.', 'timeout');
    }
  }

  function get(id) {
    refresh();
    const job = commands.get(id);
    if (!job) throw automationError(404, 'Comando no encontrado. Las órdenes rechazadas no se registran: prepara una nueva.', {code: 'command_not_found'});
    if (job.status === 'failed' && job.failure === 'timeout') promote(job);
    return job;
  }

  function prepare(input) {
    const current = store.getProject(input.projectId);
    if (current.revision !== input.expectedRevision) {
      throw automationError(409, 'El proyecto cambió (revisión actual ' + current.revision + '). Vuelve a leerlo y prepara el comando.', {code: 'revision_conflict'});
    }
    const plan = applyOperations(current.document, input.operations, {packs});
    try { store.validate(plan.document); } catch (error) {
      throw automationError(error.status || 400, error.message, {code: 'invalid_document'});
    }
    return {current, plan};
  }

  function validSubmit(input) {
    return input && !Object.keys(input).some(k => !SUBMIT_KEYS.includes(k)) && isUuid(input.requestId) && isUuid(input.projectId) &&
      Number.isInteger(input.expectedRevision) && input.expectedRevision >= 1 && (input.dryRun === undefined || typeof input.dryRun === 'boolean');
  }

  function submit(input) {
    refresh();
    if (!validSubmit(input)) throw automationError(400, 'Comando MCP no válido. Usa requestId, projectId, expectedRevision y operations.');

    // Un dryRun no se registra: no reserva el requestId ni cuenta para el límite.
    if (input.dryRun) {
      const {current, plan} = prepare(input);
      return {
        requestId: input.requestId, status: 'completed', projectId: input.projectId, expectedRevision: input.expectedRevision, revision: current.revision,
        result: {operations: plan.operations, createdIds: plan.createdIds, dryRun: true, layers: plan.document.layers.length, pages: (plan.document.pages?.length || 0) + 1},
        created: now()
      };
    }

    const fingerprint = hash({projectId: input.projectId, expectedRevision: input.expectedRevision, operations: input.operations, dryRun: false});
    const existing = commands.get(input.requestId);
    if (existing) {
      if (existing.fingerprint !== fingerprint) throw automationError(409, 'El requestId ya pertenece a otro comando. Usa un requestId nuevo para un lote distinto.', {code: 'request_id_conflict'});
      return view(get(input.requestId));
    }
    if (commands.countActive() >= MAX_ACTIVE) throw automationError(429, 'Hay demasiados comandos pendientes. Espera a que terminen.', {code: 'too_many_commands', retryable: true});

    const {current, plan} = prepare(input);
    const job = {
      requestId: input.requestId, projectId: input.projectId, expectedRevision: input.expectedRevision, fingerprint, created: now(),
      status: 'completed', result: {operations: plan.operations, createdIds: plan.createdIds}
    };
    const editor = editors.forProject(input.projectId)[0];
    if (editor) {
      if (commands.active().some(j => j.projectId === input.projectId)) {
        throw automationError(409, 'El proyecto ya tiene un comando pendiente. Espera a que termine y reenvía este mismo lote.', {code: 'command_pending', retryable: true});
      }
      Object.assign(job, {status: 'queued', clientId: editor.clientId, operations: input.operations, result: {operations: plan.operations}});
    } else {
      job.revision = store.saveProject(input.projectId, plan.document, input.expectedRevision).revision;
      job.finished = now();
    }
    commands.insert(job);
    return view(job);
  }

  function heartbeat(input) {
    const editor = editors.touch(input);
    refresh();
    // Una orden ligada a un editor que ya no existe (recarga, caída) pasa al
    // editor vivo del mismo proyecto en lugar de quedarse huérfana.
    for (const job of commands.active()) {
      if (job.status === 'queued' && job.projectId === editor.projectId && job.clientId !== editor.clientId && !editors.isAlive(job.clientId)) {
        job.clientId = editor.clientId;
        commands.save(job);
      }
    }
    return {queued: commands.active().filter(j => j.clientId === editor.clientId && j.status === 'queued').map(view)};
  }

  function claim(id, input) {
    const job = get(id);
    if (!input || input.clientId !== job.clientId || !editors.isAlive(input.clientId)) throw automationError(409, 'El comando pertenece a otra sesión del editor.', {code: 'editor_session'});
    if (job.status !== 'queued') throw automationError(409, 'El comando ya fue reclamado o completado.', {code: 'already_claimed'});
    if (input.revision !== job.expectedRevision) {
      failJob(job, 'El lienzo tiene cambios más recientes. Prepara un comando con la revisión actual.');
      throw automationError(409, job.message, {code: 'revision_conflict'});
    }
    let plan;
    try { ({plan} = prepare(job)); } catch (error) { failJob(job, error.message); throw error; }
    documents.set(job.requestId, plan.document);
    Object.assign(job, {status: 'processing', claimedAt: now(), documentHash: hash(plan.document), result: {operations: plan.operations, createdIds: plan.createdIds}});
    delete job.operations;
    commands.save(job);
    return {...view(job), document: plan.document};
  }

  function acknowledge(id, input) {
    const job = get(id);
    if (!input || input.clientId !== job.clientId) throw automationError(409, 'Sesión de editor incorrecta.', {code: 'editor_session'});
    if (job.status === 'completed') return view(job);
    if (job.status !== 'processing') throw automationError(409, 'El comando no está en edición.', {code: 'not_processing'});
    if (!input.success) return view(failJob(job, typeof input.message === 'string' ? input.message.slice(0, 300) : 'El editor no pudo aplicar el comando.', 'editor'));
    const current = store.getProject(job.projectId);
    if (current.revision !== input.revision || hash(current.document) !== job.documentHash) {
      throw automationError(409, 'El guardado aún no coincide con el comando.', {code: 'save_mismatch', retryable: true});
    }
    delete job.documentHash;
    return view(finish(job, {status: 'completed', revision: current.revision}));
  }

  // Tras un reinicio, las órdenes en processing cuyo guardado ya llegó se cierran.
  for (const job of commands.active()) if (job.status === 'processing') promote(job);

  function searchElements(query) {
    const words = normalize(query).slice(0, 200).split(/\s+/).filter(Boolean);
    const items = packs.list().items.flatMap(p => p.items.filter(i => i.type === 'element').map(i => ({...i, packId: p.id})));
    const text = i => normalize(i.name + ' ' + i.category + ' ' + (i.tags || []).join(' ') + ' ' + (i.family || ''));
    return items.filter(i => words.every(word => text(i).includes(word))).slice(0, 100);
  }

  // Versión de la aplicación: la fija el proceso de escritorio; en desarrollo se lee del package.json.
  function appVersion() {
    if (process.env.UNES_APP_VERSION) return process.env.UNES_APP_VERSION;
    try { return require('../../package.json').version; } catch { return null; }
  }

  function status() {
    refresh();
    const list = editors.list();
    return {enabled: true, version: 2, serverVersion: appVersion(), editor: list.at(-1) || null, editors: list, pending: commands.active().map(view), operations: OPERATION_TYPES};
  }

  async function handle({req, res, path, method}) {
    if (!path.startsWith('/api/automation/')) return false;
    if (req.headers['x-unes-token'] !== token) throw automationError(403, 'Recarga el editor para renovar la sesión local.');
    if (path === '/api/automation/status' && method === 'GET') return json(res, 200, status());
    if (path === '/api/automation/elements' && method === 'GET') return json(res, 200, {items: searchElements(new URL(req.url, 'http://127.0.0.1').searchParams.get('q'))});
    if (path === '/api/automation/heartbeat' && method === 'POST') return json(res, 200, heartbeat(await body(req)));
    if (path === '/api/automation/commands' && method === 'POST') return json(res, 200, submit(await body(req)));
    const match = /^\/api\/automation\/commands\/([a-f0-9-]{36})(?:\/(claim|ack))?$/.exec(path);
    if (match) {
      if (method === 'GET' && !match[2]) return json(res, 200, view(get(match[1])));
      if (method === 'POST' && match[2] === 'claim') return json(res, 200, claim(match[1], await body(req)));
      if (method === 'POST' && match[2] === 'ack') return json(res, 200, acknowledge(match[1], await body(req)));
    }
    throw automationError(404, 'Ruta MCP no encontrada.');
  }

  return {handle, submit, heartbeat, claim, acknowledge, status: id => view(get(id))};
}

module.exports = {createAutomation};
