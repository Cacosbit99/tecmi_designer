'use strict';
// Fase 2 de la auditoría: respaldos sin bloquear el servidor, idempotentes por
// requestId, incrementales con enlaces duros, con retención y barrido de temporales.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {join} = require('node:path');
const {tmpdir} = require('node:os');
const {randomUUID} = require('node:crypto');
const {createApp} = require('../server/index.cjs');
const {createBackups} = require('../server/backups.cjs');

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
const project = name => ({version: 1, name, width: 1080, height: 1080, background: '#ffffff', layers: [], flow: []});

async function fixture(t, options = {}) {
  const directory = fs.mkdtempSync(join(tmpdir(), 'unes-backup-rel-'));
  const app = createApp({filename: join(directory, 'test.sqlite'), backupDirectory: join(directory, 'backups'), ...options});
  await new Promise(done => app.server.listen(0, '127.0.0.1', done));
  const base = 'http://127.0.0.1:' + app.server.address().port, session = await (await fetch(base + '/api/session')).json();
  t.after(async () => { await app.close(); fs.rmSync(directory, {recursive: true, force: true}); });
  const request = async (path, method = 'GET', data) => {
    const response = await fetch(base + path, {method, headers: {'Content-Type': 'application/json', 'X-UNES-Token': session.token}, body: data === undefined ? undefined : JSON.stringify(data)});
    return {status: response.status, result: await response.json()};
  };
  return {app, directory, request};
}
function seed(app) {
  const asset = app.store.addAsset('Foto.png', png), doc = project('Con foto');
  doc.layers = [{id: 'photo', name: 'Foto', type: 'image', src: asset.url, x: 0, y: 0, w: 100, h: 100, opacity: 1, visible: true, locked: false}];
  return {asset, created: app.store.createProject(doc)};
}
const manifestOf = (app, id) => JSON.parse(fs.readFileSync(join(app.backups.directory, id, 'manifest.json'), 'utf8'));
const assetFile = (app, id) => join(app.backups.directory, id, manifestOf(app, id).records.assets[0].file);
function edit(app, id, name) {
  const item = app.store.getProject(id);
  app.store.saveProject(id, {...item.document, name}, item.revision);
}

test('Con base en disco el respaldo y la verificación corren en un worker y producen un respaldo válido', async t => {
  const f = await fixture(t);
  seed(f.app);
  assert.equal(f.app.backups.status().worker, true);
  const backup = await f.app.backups.createAsync({label: 'Worker'});
  assert.equal(backup.label, 'Worker');
  assert.equal(backup.counts.projects, 1);
  assert.equal((await f.app.backups.verifyAsync(backup.id)).valid, true);
  assert.equal(f.app.backups.verify(backup.id).valid, true);
  // Los documentos se guardan compactos; el manifiesto sigue legible.
  const m = manifestOf(f.app, backup.id);
  assert.ok(!fs.readFileSync(join(f.app.backups.directory, backup.id, m.records.projects[0].file), 'utf8').includes('\n'));
  assert.ok(fs.readFileSync(join(f.app.backups.directory, backup.id, 'manifest.json'), 'utf8').includes('\n  '));
  assert.deepEqual(fs.readdirSync(f.app.backups.directory).filter(name => name.startsWith('.pending-')), []);
});

test('El servidor sigue respondiendo mientras se crea un respaldo por HTTP', async t => {
  const f = await fixture(t);
  seed(f.app);
  const [created, health, list] = await Promise.all([f.request('/api/backups', 'POST', {label: 'Concurrente'}), f.request('/api/health'), f.request('/api/projects')]);
  assert.equal(created.status, 201);
  assert.equal(health.status, 200);
  assert.equal(list.status, 200);
});

test('El mismo requestId devuelve el mismo respaldo, en paralelo y después, sin duplicarlo', async t => {
  const f = await fixture(t);
  seed(f.app);
  const requestId = randomUUID();
  const [a, b] = await Promise.all([f.app.backups.createAsync({label: 'Idempotente', requestId}), f.app.backups.createAsync({label: 'Idempotente', requestId})]);
  assert.equal(a.id, b.id);
  const again = await f.request('/api/backups', 'POST', {label: 'Idempotente', requestId});
  assert.equal(again.status, 200);
  assert.equal(again.result.id, a.id);
  assert.equal(again.result.replayed, true);
  assert.equal(f.app.backups.list().length, 1);
  // Editar la etiqueta conserva el requestId.
  f.app.backups.update(a.id, {label: 'Renombrado'});
  assert.equal((await f.app.backups.createAsync({requestId})).id, a.id);
  const invalid = await f.request('/api/backups', 'POST', {requestId: 'no-uuid'});
  assert.equal(invalid.status, 400);
});

test('Un segundo respaldo durante otro en curso se rechaza como reintentable', async t => {
  const f = await fixture(t);
  seed(f.app);
  const first = f.app.backups.createAsync({label: 'Primero'});
  await assert.rejects(f.app.backups.createAsync({label: 'Segundo', requestId: randomUUID()}), error => error.status === 409 && error.details.code === 'backup_busy' && error.details.retryable === true);
  assert.throws(() => f.app.backups.create(), error => error.status === 409);
  await first;
  assert.equal(f.app.backups.list().length, 1);
});

test('Los archivos sin cambios se enlazan con el respaldo anterior y sobreviven a su borrado', async t => {
  const f = await fixture(t);
  const {created} = seed(f.app);
  const first = await f.app.backups.createAsync({label: 'Base'});
  assert.equal(f.app.backups.status().lastStats.linked, 0);
  edit(f.app, created.id, 'Cambio');
  const second = await f.app.backups.createAsync({label: 'Incremental'});
  const stats = f.app.backups.status().lastStats;
  assert.ok(stats.linked >= 2, 'el recurso y la versión 1 deberían enlazarse');
  assert.ok(stats.written >= 1, 'el proyecto modificado se escribe de nuevo');
  assert.ok(fs.statSync(assetFile(f.app, second.id)).nlink >= 2);
  fs.rmSync(join(f.app.backups.directory, first.id), {recursive: true, force: true});
  assert.equal((await f.app.backups.verifyAsync(second.id)).valid, true);
});

test('Un archivo dañado del respaldo anterior no se hereda: se repite sin enlaces', async t => {
  const f = await fixture(t);
  seed(f.app);
  const first = await f.app.backups.createAsync();
  const file = assetFile(f.app, first.id), bytes = fs.readFileSync(file);
  bytes[bytes.length - 1] ^= 0xff;
  fs.writeFileSync(file, bytes);
  const second = await f.app.backups.createAsync();
  assert.equal(f.app.backups.verify(second.id).valid, true);
  assert.equal(fs.statSync(assetFile(f.app, second.id)).nlink, 1);
  assert.throws(() => f.app.backups.verify(first.id), /cambió o está dañado/);
});

test('La retención conserva los últimos automáticos y nunca toca manuales ni de seguridad', async t => {
  const f = await fixture(t);
  const {created} = seed(f.app);
  const service = createBackups({store: f.app.store, directory: f.app.backups.directory, filename: join(f.directory, 'test.sqlite'), automatic: true, keepAutomatic: 2});
  t.after(() => service.close());
  const manual = await service.createAsync({label: 'Manual'});
  for (let i = 0; i < 4; i++) { edit(f.app, created.id, 'Auto ' + i); await service.automaticBackup(); }
  const items = service.list();
  assert.equal(items.filter(b => b.reason === 'automatic').length, 2);
  assert.ok(items.some(b => b.id === manual.id));
  for (const item of items) assert.equal(service.verify(item.id).valid, true);
  assert.equal(service.status().lastError, null);
});

test('Al iniciar se barren las carpetas temporales abandonadas, no las recientes', async t => {
  const directory = fs.mkdtempSync(join(tmpdir(), 'unes-backup-sweep-'));
  t.after(() => fs.rmSync(directory, {recursive: true, force: true}));
  const stale = join(directory, '.pending-' + randomUUID()), fresh = join(directory, '.pending-' + randomUUID());
  fs.mkdirSync(stale);
  fs.writeFileSync(join(stale, 'parcial.json'), '{');
  fs.mkdirSync(fresh);
  const old = new Date(Date.now() - 60 * 60 * 1000);
  fs.utimesSync(stale, old, old);
  const app = createApp({filename: ':memory:', backupDirectory: directory});
  t.after(() => app.close());
  assert.equal(fs.existsSync(stale), false);
  assert.equal(fs.existsSync(fresh), true);
});

test('Cerrar el servicio con un respaldo en curso no deja carpetas temporales ni respaldos a medias', async t => {
  const f = await fixture(t);
  seed(f.app);
  const pending = f.app.backups.createAsync({label: 'Interrumpido'});
  await f.app.backups.close();
  await assert.rejects(pending, error => error.status === 503);
  assert.deepEqual(fs.readdirSync(f.app.backups.directory), []);
});
