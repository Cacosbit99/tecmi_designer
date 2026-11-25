'use strict';
// Fase 3 de la auditoría: guardado del editor sin pérdida de datos (FE1, FE2,
// FE3, FE7, FE8).
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {JSDOM} = require('jsdom');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {IDBFactory} = require('fake-indexeddb');
const P = require('../dist/editor/persistence-core.js');
const Bridge = require('../dist/editor/automation-bridge.js');

const code = name => readFileSync(join(__dirname, '../dist', name), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
const until = async check => { for (let i = 0; i < 100; i++) { if (check()) return; await tick(); } throw Error('La operación no terminó.'); };

// Canal compartido entre ventanas JSDOM, como BroadcastChannel entre pestañas.
function channelBus() {
  const members = new Set();
  return class FakeChannel {
    constructor() { this.onmessage = null; members.add(this); }
    postMessage(data) { for (const other of members) if (other !== this) setImmediate(() => other.onmessage?.({data})); }
    close() { members.delete(this); }
  };
}

// Ventana con workspace-store real, copia local simulada por claves y backend simulado.
function editorWindow({state, request, available = true, local = new Map(), Channel, localSave} = {}) {
  const dom = new JSDOM('', {url: 'http://127.0.0.1:8765', runScripts: 'outside-only'}), w = dom.window;
  if (state) w.localStorage.setItem('unes_desing_server_state_v1', JSON.stringify(state));
  if (Channel) w.BroadcastChannel = Channel;
  const quarantined = [];
  w.UnesStore = {
    read: async key => local.has(key) ? JSON.parse(local.get(key)) : null,
    save: localSave || (async (doc, key) => { local.set(key, JSON.stringify(doc)); }),
    remove: async key => { local.delete(key); },
    quarantine: async value => { quarantined.push(value); return 'quarantine:1'; },
    flush: async () => {}
  };
  w.UnesBackend = {ready: Promise.resolve(available), available, request};
  w.eval(code('editor/persistence-core.js'));
  w.eval(code('workspace-store.js'));
  const events = [];
  w.addEventListener('unes:remote-document', event => events.push(event.detail));
  return {w, store: w.UnesStore, local, quarantined, events, close() { w.UnesStore.dispose(); w.close(); }};
}

test('persistence-core compara documentos sin depender del orden de claves y reconoce errores ambiguos', async () => {
  assert.equal(P.stableStringify({b: 1, a: {d: [1, {y: 2, x: 1}], c: undefined}}), '{"a":{"d":[1,{"x":1,"y":2}]},"b":1}');
  assert.ok(P.sameDocument({name: 'A', layers: []}, {layers: [], name: 'A'}));
  assert.equal(P.sameDocument({name: 'A'}, {name: 'B'}), false);
  assert.ok(P.ambiguous(new TypeError('fetch failed')));
  assert.ok(P.ambiguous(Object.assign(new Error('t'), {name: 'TimeoutError', status: undefined})));
  assert.ok(P.ambiguous({status: 503}));
  assert.equal(P.ambiguous({status: 409}), false);
  assert.equal(P.localKey('abc'), 'project:abc');
  assert.equal(P.localKey(null), 'draft');
  assert.equal(await P.reconcile(async () => { throw Error('caído'); }, 'x', {}), null);
  assert.equal(await P.reconcile(async () => ({revision: 3, document: {name: 'otro'}}), 'x', {name: 'mío'}), null);
  assert.equal((await P.reconcile(async () => ({revision: 3, document: {name: 'mío'}}), 'x', {name: 'mío'})).revision, 3);
});

test('FE1: un PUT que expira pero sí se guardó adopta la revisión del servidor y el siguiente guardado no choca', async () => {
  let server = {id: 'real', revision: 1, document: {name: 'Base'}};
  const puts = [];
  const f = editorWindow({state: {id: 'real', revision: 1, dirty: false}, request: async (path, method, body) => {
    if (method === 'PUT') {
      puts.push(body.revision);
      if (body.revision !== server.revision) throw Object.assign(new Error('Conflicto'), {status: 409});
      server = {id: 'real', revision: server.revision + 1, document: body.document};
      if (puts.length === 1) throw new TypeError('La respuesta tardó demasiado');
      return server;
    }
    return server;
  }});
  await f.store.read();
  const first = await f.store.save({name: 'Edición grande'});
  assert.equal(first.error, undefined);
  assert.equal(f.store.current.revision, 2);
  assert.equal(f.store.current.conflict, undefined);
  assert.equal(f.store.current.dirty, false);
  const second = await f.store.save({name: 'Edición siguiente'});
  assert.equal(second.error, undefined);
  assert.deepEqual(puts, [1, 2]);
  assert.equal(f.store.stats().reconciled, 1);
  f.close();
});

test('FE1: un 409 de un documento distinto sigue siendo conflicto y no sobrescribe', async () => {
  const f = editorWindow({state: {id: 'real', revision: 1, dirty: false}, request: async (path, method) => {
    if (method === 'PUT') throw Object.assign(new Error('Conflicto'), {status: 409});
    return {id: 'real', revision: 4, document: {name: 'De otra persona'}};
  }});
  await f.store.read();
  const result = await f.store.save({name: 'Mío'});
  assert.match(result.message, /Conflicto/);
  assert.equal(f.store.current.conflict, true);
  assert.equal(f.store.current.revision, 4, 'conserva la revisión cargada, no adopta la del otro documento');
  f.close();
});

test('FE2: una copia local inválida se aparta y se recarga el proyecto del servidor', async () => {
  const local = new Map([['project:real', JSON.stringify({roto: true})]]);
  const server = {id: 'real', revision: 7, document: {name: 'Proyecto real'}};
  const f = editorWindow({state: {id: 'real', revision: 7, dirty: true}, local, request: async (path, method) => {
    if (method) throw Error('No debe escribir.');
    return server;
  }});
  const cached = await f.store.read();
  assert.deepEqual(cached, {roto: true});
  const restored = await f.store.quarantine(cached);
  assert.deepEqual(f.quarantined, [{roto: true}]);
  assert.equal(restored.name, 'Proyecto real');
  assert.equal(f.store.current.id, 'real');
  assert.equal(f.store.current.dirty, false);
  assert.equal(JSON.parse(local.get('project:real')).name, 'Proyecto real');
  f.close();
});

test('FE2: sin servidor, el editor se desvincula y nunca hace PUT de un lienzo por defecto sobre el proyecto', async () => {
  const calls = [];
  const local = new Map([['project:real', JSON.stringify({roto: true})]]);
  const f = editorWindow({state: {id: 'real', revision: 7, dirty: true}, local, available: false, request: async (path, method, body) => {
    calls.push([path, method]);
    return {id: 'nuevo', revision: 1, document: body?.document};
  }});
  const cached = await f.store.read();
  assert.equal(await f.store.quarantine(cached), null);
  assert.equal(f.store.current.id, null);
  assert.equal(local.has('project:real'), false);
  f.w.UnesBackend.available = true;
  await f.store.save({name: 'Lienzo por defecto'});
  assert.ok(calls.every(([path, method]) => method !== 'PUT'), 'nunca un PUT sobre /projects/real');
  assert.deepEqual(calls.at(-1), ['/projects', 'POST']);
  f.close();
});

test('FE2: detach desvincula el id aunque no haya copia local', async () => {
  const f = editorWindow({state: {id: 'real', revision: 2, dirty: false}, available: false, request: async () => { throw Error('sin red'); }});
  await f.store.read();
  f.store.detach();
  assert.equal(f.store.current.id, null);
  f.close();
});

test('FE7: si la copia local falla, el guardado en el servidor ocurre igual y se avisa', async () => {
  let saved = null;
  const f = editorWindow({state: {id: 'real', revision: 1, dirty: false}, localSave: async () => { throw new Error('QuotaExceededError'); }, request: async (path, method, body) => {
    if (method === 'PUT') return saved = {id: 'real', revision: body.revision + 1, document: body.document};
    return {id: 'real', revision: 1, document: {name: 'Base'}};
  }});
  await f.store.read().catch(() => {});
  const result = await f.store.save({name: 'Sin cuota local'});
  assert.equal(saved.document.name, 'Sin cuota local');
  assert.match(result.message, /sin copia local/);
  assert.equal(f.store.stats().localFailed, true);
  f.close();
});

test('FE8: la copia local se guarda por proyecto y la copia antigua compartida se migra', async () => {
  const local = new Map([['current', JSON.stringify({name: 'Copia antigua'})]]);
  const f = editorWindow({state: {id: 'a', revision: 1, dirty: true}, local, available: false, request: async () => { throw Error('sin red'); }});
  assert.equal((await f.store.read()).name, 'Copia antigua');
  await until(() => local.has('project:a') && !local.has('current'));
  await f.store.save({name: 'Edición de A'});
  assert.equal(JSON.parse(local.get('project:a')).name, 'Edición de A');
  assert.equal(local.has('current'), false);
  f.close();
});

test('FE8: un diseño nuevo pasa su edición más reciente a la clave del proyecto al recibir id', async () => {
  const local = new Map();
  const f = editorWindow({local, request: async (path, method, body) => {
    if (method === 'POST') return {id: 'nuevo', revision: 1, document: body.document};
    if (method === 'PUT') return {id: 'nuevo', revision: body.revision + 1, document: body.document};
    return {items: []};
  }});
  await f.store.read();
  await Promise.all([f.store.save({name: 'a'}), f.store.save({name: 'b'})]);
  await f.store.flushLocal();
  await tick();
  assert.equal(JSON.parse(local.get('project:nuevo')).name, 'b');
  f.close();
});

test('FE8: otra ventana adopta la revisión guardada si no tiene cambios y avisa si los tiene', async () => {
  const Channel = channelBus();
  let server = {id: 'p', revision: 1, document: {name: 'Base'}};
  const request = async (path, method, body) => {
    if (method === 'PUT') {
      if (body.revision !== server.revision) throw Object.assign(new Error('Conflicto'), {status: 409});
      return server = {id: 'p', revision: server.revision + 1, document: body.document};
    }
    return server;
  };
  const one = editorWindow({state: {id: 'p', revision: 1, dirty: false}, Channel, request});
  const two = editorWindow({state: {id: 'p', revision: 1, dirty: false}, Channel, request});
  await Promise.all([one.store.read(), two.store.read()]);
  await one.store.save({name: 'Desde la ventana uno'});
  await until(() => two.events.length === 1);
  assert.equal(two.events[0].document.name, 'Desde la ventana uno');
  assert.equal(two.store.current.revision, 2);
  // Con cambios propios, la otra ventana no adopta: avisa.
  two.w.UnesBackend.available = false;
  await two.store.save({name: 'Pendiente en dos'});
  two.w.UnesBackend.available = true;
  await one.store.save({name: 'Otra vez uno'});
  await until(() => /Otra ventana/.test(two.store.status));
  assert.equal(two.events.length, 1);
  one.close();
  two.close();
});

function bridgeHarness({flushes, ackFails = false}) {
  const calls = [], log = [];
  let index = 0, revision = 1;
  const editor = {applyDocument: () => { log.push('apply'); revision++; }, undo: () => { log.push('undo'); return true; }, toast: message => log.push('toast:' + message)};
  const store = {flush: async () => flushes[index++] ?? true, get current() { return {id: 'p', revision}; }};
  const backend = {request: async (path, method, body) => {
    calls.push([path.split('/').pop(), body]);
    if (path.endsWith('/claim')) return {expectedRevision: 1, document: {name: 'MCP'}};
    if (ackFails) throw new TypeError('ack perdido');
    return {status: 'completed'};
  }};
  return {calls, log, deps: {editor, backend, store, clientId: 'c'}};
}

test('FE3: si el guardado falla después de aplicar, se deshace en el lienzo antes del ack negativo', async () => {
  const h = bridgeHarness({flushes: [true, false]});
  const result = await Bridge.apply({requestId: 'r', projectId: 'p'}, h.deps);
  assert.equal(result.status, 'failed');
  assert.equal(result.reverted, true);
  assert.deepEqual(h.log.slice(0, 2), ['apply', 'undo']);
  const ack = h.calls.find(([name]) => name === 'ack');
  assert.equal(ack[1].success, false);
});

test('FE3: un comando guardado confirma; si el ack se pierde no se deshace', async () => {
  const ok = bridgeHarness({flushes: [true, true]});
  assert.equal((await Bridge.apply({requestId: 'r', projectId: 'p'}, ok.deps)).status, 'completed');
  assert.equal(ok.calls.find(([name]) => name === 'ack')[1].success, true);
  const lost = bridgeHarness({flushes: [true, true], ackFails: true});
  assert.equal((await Bridge.apply({requestId: 'r', projectId: 'p'}, lost.deps)).status, 'saved-unconfirmed');
  assert.ok(!lost.log.includes('undo'));
});

test('FE3: si hay cambios pendientes antes de reclamar, no aplica ni deshace', async () => {
  const h = bridgeHarness({flushes: [false]});
  const result = await Bridge.apply({requestId: 'r', projectId: 'p'}, h.deps);
  assert.equal(result.applied, false);
  assert.ok(!h.log.includes('apply') && !h.log.includes('undo'));
  assert.equal(h.calls.some(([name]) => name === 'claim'), false);
});

test('storage.js guarda una copia por clave, aparta copias en cuarentena y borra claves', async () => {
  const dom = new JSDOM('', {url: 'http://127.0.0.1:8765', runScripts: 'outside-only'}), w = dom.window;
  w.indexedDB = new IDBFactory();
  w.eval(code('storage.js'));
  const store = w.UnesStore;
  await Promise.all([store.save({name: 'A1'}, 'project:a'), store.save({name: 'B'}, 'project:b'), store.save({name: 'A2'}, 'project:a')]);
  assert.equal((await store.read('project:a')).name, 'A2');
  assert.equal((await store.read('project:b')).name, 'B');
  const key = await store.quarantine({roto: true});
  assert.match(key, /^quarantine:/);
  assert.equal(JSON.stringify(await store.read(key)), '{"roto":true}');
  await store.remove('project:b');
  assert.equal(await store.read('project:b'), null);
  assert.equal(await store.read('project:c'), null);
  await store.close();
  w.close();
});
