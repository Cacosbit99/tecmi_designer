'use strict';
// Regresiones de la auditoría 2026-11: órdenes MCP persistentes, plazos desde el
// claim, órdenes huérfanas, dryRun sin reservar requestId y errores accionables.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {mkdtemp} = require('node:fs/promises');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {createApp} = require('../server/index.cjs');
const {createAutomation} = require('../server/automation/index.cjs');

const seed = () => ({version: 1, name: 'Fiabilidad MCP', width: 1080, height: 1080, background: '#ffffff', flow: [],
  layers: [{id: 'title', name: 'Título', type: 'text', text: 'Antes', x: 50, y: 60, w: 500, h: 90, fontSize: 60, weight: 700, color: '#123456', visible: true, locked: false, opacity: 1}]});

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'unes-mcp-rel-'));
  const app = createApp({filename: join(dir, 'app.sqlite'), provider: {catalog: () => []}, contentDirectory: join(dir, 'packs')});
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  t.after(() => app.close());
  const clock = {value: 1_000_000};
  const make = () => createAutomation({store: app.store, packs: {}, token: 'test', now: () => clock.value});
  const project = app.store.createProject(seed());
  const base = 'http://127.0.0.1:' + app.server.address().port;
  const token = (await (await fetch(base + '/api/session')).json()).token;
  const request = async (path, method, input) => {
    const response = await fetch(base + '/api' + path, {method, headers: {'Content-Type': 'application/json', 'X-UNES-Token': token}, body: input === undefined ? undefined : JSON.stringify(input)});
    return {status: response.status, body: await response.json()};
  };
  return {app, clock, make, project, request};
}

const command = (project, operations, extra = {}) => ({requestId: randomUUID(), projectId: project.id, expectedRevision: project.revision, operations, ...extra});
const rename = name => [{type: 'rename_project', name}];
const beat = (automation, clientId, project, extra = {}) => automation.heartbeat({clientId, projectId: project.id, revision: project.revision, selectionIds: [], ...extra});

test('C1: el plazo de processing se cuenta desde el claim, no desde la creación', async t => {
  const f = await fixture(t), automation = f.make(), clientId = randomUUID();
  beat(automation, clientId, f.project);
  const input = command(f.project, rename('Claim tardío'));
  assert.equal(automation.submit(input).status, 'queued');
  f.clock.value += 40000; beat(automation, clientId, f.project);
  const claimed = automation.claim(input.requestId, {clientId, revision: 1});
  f.clock.value += 8000; // 48 s desde la creación, 8 s desde el claim
  assert.equal(automation.status(input.requestId).status, 'processing');
  const saved = f.app.store.saveProject(f.project.id, claimed.document, 1);
  assert.equal(automation.acknowledge(input.requestId, {clientId, success: true, revision: saved.revision}).status, 'completed');
});

test('C1: una orden que falló por plazo se promueve a completed si su guardado aparece después', async t => {
  const f = await fixture(t), automation = f.make(), clientId = randomUUID();
  beat(automation, clientId, f.project);
  const input = command(f.project, rename('Guardado lento'));
  automation.submit(input);
  const claimed = automation.claim(input.requestId, {clientId, revision: 1});
  f.clock.value += 50000;
  const failed = automation.status(input.requestId);
  assert.equal(failed.status, 'failed');
  f.app.store.saveProject(f.project.id, claimed.document, 1);
  const promoted = automation.status(input.requestId);
  assert.equal(promoted.status, 'completed');
  assert.equal(promoted.revision, 2);
  assert.equal(promoted.message, undefined);
});

test('C4/Q3: las órdenes sobreviven a un reinicio y el requestId sigue siendo idempotente', async t => {
  const f = await fixture(t);
  const direct = command(f.project, rename('Directo'));
  const first = f.make().submit(direct);
  assert.equal(first.status, 'completed');
  const restarted = f.make(); // misma base de datos, memoria nueva
  assert.deepEqual(restarted.submit(direct), first);
  assert.equal(f.app.store.getProject(f.project.id).revision, 2, 'no debe volver a ejecutarse');

  const clientId = randomUUID(), before = f.make(), project = f.app.store.getProject(f.project.id);
  beat(before, clientId, project);
  const queued = command(project, rename('En cola'));
  assert.equal(before.submit(queued).status, 'queued');
  const after = f.make();
  assert.equal(after.status(queued.requestId).status, 'queued');
});

test('C4: la retención de 72 h purga las órdenes terminadas', async t => {
  const f = await fixture(t), automation = f.make();
  const input = command(f.project, rename('Purgable'));
  automation.submit(input);
  f.clock.value += 73 * 60 * 60 * 1000;
  assert.throws(() => automation.status(input.requestId), error => error.status === 404 && error.details.code === 'command_not_found');
});

test('Q3: tras un reinicio, una orden processing ya guardada se cierra como completed', async t => {
  const f = await fixture(t), automation = f.make(), clientId = randomUUID();
  beat(automation, clientId, f.project);
  const input = command(f.project, rename('Antes del reinicio'));
  automation.submit(input);
  const claimed = automation.claim(input.requestId, {clientId, revision: 1});
  f.app.store.saveProject(f.project.id, claimed.document, 1);
  assert.equal(f.make().status(input.requestId).status, 'completed');
});

test('Q1: una orden ligada a un editor recargado pasa al nuevo editor del proyecto', async t => {
  const f = await fixture(t), automation = f.make(), oldClient = randomUUID(), newClient = randomUUID();
  beat(automation, oldClient, f.project);
  const input = command(f.project, rename('Huérfana'));
  automation.submit(input);
  f.clock.value += 13000; // el lease del editor anterior caducó
  const {queued} = beat(automation, newClient, f.project);
  assert.deepEqual(queued.map(j => j.requestId), [input.requestId]);
  assert.equal(automation.claim(input.requestId, {clientId: newClient, revision: 1}).status, 'processing');
});

test('Q2: un editor ocupado alarga el plazo y la orden informa que espera', async t => {
  const f = await fixture(t), automation = f.make(), clientId = randomUUID();
  beat(automation, clientId, f.project, {busy: true});
  const input = command(f.project, rename('Espera al usuario'));
  automation.submit(input);
  f.clock.value += 60000; beat(automation, clientId, f.project, {busy: true});
  const pending = automation.status(input.requestId);
  assert.equal(pending.status, 'queued');
  assert.equal(pending.waiting, 'editor-busy');
});

test('T4: dryRun no reserva el requestId ni cuenta para el límite', async t => {
  const f = await fixture(t), automation = f.make();
  const input = command(f.project, rename('Simulado'));
  assert.equal(automation.submit({...input, dryRun: true}).result.dryRun, true);
  const real = automation.submit(input);
  assert.equal(real.status, 'completed');
  assert.equal(real.revision, 2);
});

test('C5: el límite 429 solo cuenta órdenes activas', async t => {
  const f = await fixture(t), automation = f.make();
  let project = f.project;
  for (let i = 0; i < 105; i++) {
    automation.submit(command(project, rename('Lote ' + i)));
    project = f.app.store.getProject(project.id);
  }
  assert.equal(project.revision, 106);
});

test('Errores accionables: código, índice de operación y sin mensajes internos', async t => {
  const f = await fixture(t);
  const bad = command(f.project, [{type: 'update_layer', layerId: 'title', patch: {text: 'Bien'}}, {type: 'update_layer', layerId: 'no-existe', patch: {text: 'Mal'}}]);
  const rejected = await f.request('/automation/commands', 'POST', bad);
  assert.equal(rejected.status, 400);
  assert.equal(rejected.body.code, 'invalid_operation');
  assert.equal(rejected.body.opIndex, 1);
  assert.equal(rejected.body.opType, 'update_layer');
  assert.equal(rejected.body.retryable, false);
  assert.match(rejected.body.message, /no-existe/);

  const stale = await f.request('/automation/commands', 'POST', command(f.project, rename('X'), {expectedRevision: 9}));
  assert.equal(stale.status, 409);
  assert.equal(stale.body.code, 'revision_conflict');

  const missing = await f.request('/automation/commands/' + randomUUID(), 'GET');
  assert.equal(missing.status, 404);
  assert.equal(missing.body.code, 'command_not_found');
});

test('Un comando pendiente en el mismo proyecto es un rechazo reintentable', async t => {
  const f = await fixture(t), automation = f.make(), clientId = randomUUID();
  beat(automation, clientId, f.project);
  automation.submit(command(f.project, rename('Primero')));
  assert.throws(() => automation.submit(command(f.project, rename('Segundo'))), error => error.status === 409 && error.details.code === 'command_pending' && error.details.retryable === true);
});
