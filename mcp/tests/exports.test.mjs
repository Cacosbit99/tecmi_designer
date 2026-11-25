// Fase 4 de la auditoría: que el agente vea y exporte (T7, F-5, F-7, B0, T9).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { UnesBackend } from '../backend.mjs';

const require = createRequire(import.meta.url), { createApp } = require('../../server/index.cjs');
const server = resolve(import.meta.dirname, '../server.mjs');
const output = r => r.structuredContent || JSON.parse(r.content.at(-1).text);
// PNG de 1×1 px: lo que devolvería el motor aislado.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=', 'base64');

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'unes-export-'));
  const renders = [];
  const render = async input => { renders.push(input); return input.format === 'pdf' ? { bytes: Buffer.from('%PDF-1.7\n'), mime: 'application/pdf' } : { bytes: PNG, mime: 'image/png' }; };
  const app = createApp({ filename: join(directory, 'test.sqlite'), contentDirectory: join(directory, 'packs'), backupDirectory: join(directory, 'backups'), provider: { catalog: () => [] }, render });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  await writeFile(join(directory, 'desktop-settings.json'), JSON.stringify({ port: app.server.address().port }));
  const client = new Client({ name: 'exports-test', version: '1' });
  const transport = new StdioClientTransport({ command: process.execPath, args: [server, '--desktop-profile', directory], env: getDefaultEnvironment(), stderr: 'pipe' });
  transport.stderr.on('data', () => {});
  t.after(async () => { await client.close(); await app.close(); await rm(directory, { recursive: true, force: true }); });
  await client.connect(transport);
  const call = async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); assert.ok(!r.isError, JSON.stringify(output(r))); return r; };
  const created = output(await call('unes_create_project', { requestId: randomUUID(), name: 'Exportación MCP', width: 1080, height: 1350 }));
  // Segunda página para probar la selección.
  const doc = app.store.getProject(created.id).document;
  app.store.saveProject(created.id, { ...doc, pageId: 'portada', pageName: 'Portada', pages: [{ version: 1, id: 'reverso', name: 'Reverso', width: 1080, height: 1350, background: '#000000', layers: [], flow: [] }], pageOrder: ['portada', 'reverso'] }, created.revision);
  return { app, client, call, directory, renders, projectId: created.id };
}

test('unes_status informa la versión del adaptador y de la app', async t => {
  const f = await fixture(t);
  const status = output(await f.call('unes_status'));
  assert.match(status.adapterVersion, /^\d+\.\d+\.\d+$/);
  assert.match(status.serverVersion, /^\d+\.\d+\.\d+$/);
});

test('unes_render_preview devuelve una imagen PNG de la página pedida, limitada a maxSize', async t => {
  const f = await fixture(t);
  const result = await f.call('unes_render_preview', { projectId: f.projectId, pageId: 'reverso', maxSize: 512 });
  assert.equal(result.content[0].type, 'image');
  assert.equal(result.content[0].mimeType, 'image/png');
  assert.deepEqual(Buffer.from(result.content[0].data, 'base64'), PNG);
  assert.equal(result.structuredContent.pageId, 'reverso');
  assert.deepEqual(f.renders.at(-1).pageIds, ['reverso']);
  assert.equal(f.renders.at(-1).maxDimension, 512);
  const fallback = await f.call('unes_render_preview', { projectId: f.projectId });
  assert.equal(fallback.structuredContent.pageId, 'portada');
  assert.equal(f.renders.at(-1).pageIds, undefined);
});

test('unes_render_preview y unes_export rechazan una página inexistente con el campo afectado', async t => {
  const f = await fixture(t);
  const preview = await f.client.callTool({ name: 'unes_render_preview', arguments: { projectId: f.projectId, pageId: 'no-existe' } });
  assert.equal(preview.isError, true);
  assert.equal(output(preview).field, 'pageIds');
  const exported = await f.client.callTool({ name: 'unes_export', arguments: { projectId: f.projectId, format: 'png', pageIds: ['no-existe'] } });
  assert.equal(exported.isError, true);
  assert.match(output(exported).error, /no-existe/);
});

test('unes_export guarda el archivo en la carpeta indicada sin sobrescribir y pasa escala y calidad al motor', async t => {
  const f = await fixture(t);
  const out = join(f.directory, 'salida');
  await (await import('node:fs/promises')).mkdir(out);
  const first = output(await f.call('unes_export', { projectId: f.projectId, format: 'jpeg', scale: 2, quality: 80, pageIds: ['portada'], directory: out }));
  assert.equal(first.status, 'completed');
  assert.ok(first.file.startsWith(out));
  assert.deepEqual(await readFile(first.file), PNG);
  assert.equal(f.renders.at(-1).scale, 2);
  assert.equal(f.renders.at(-1).quality, 80);
  const second = output(await f.call('unes_export', { projectId: f.projectId, format: 'pdf', directory: out }));
  assert.match(second.file, /\.pdf$/);
  assert.equal((await readdir(out)).length, 2);
  // unes_get_process recupera el mismo proceso y no sobrescribe el archivo ya guardado.
  const again = output(await f.call('unes_get_process', { processId: first.processId, directory: out }));
  assert.equal(again.file, first.file);
  assert.equal(again.alreadySaved, true);
  assert.equal((await readdir(out)).length, 2);
  const status = output(await f.call('unes_get_process', { processId: first.processId }));
  assert.equal(status.status, 'completed');
  assert.equal(status.mime, 'image/png');
});

test('unes_export valida escala, calidad y carpeta antes de exportar', async t => {
  const f = await fixture(t);
  const quality = await f.client.callTool({ name: 'unes_export', arguments: { projectId: f.projectId, format: 'png', quality: 50 } });
  assert.equal(output(quality).field, 'quality');
  const big = f.app.store.getProject(f.projectId);
  f.app.store.saveProject(f.projectId, { ...big.document, width: 4000, height: 4000 }, big.revision);
  const scale = await f.client.callTool({ name: 'unes_export', arguments: { projectId: f.projectId, format: 'png', scale: 3, pageIds: ['portada'] } });
  assert.equal(output(scale).field, 'scale');
  const folder = await f.client.callTool({ name: 'unes_export', arguments: { projectId: f.projectId, format: 'pdf', directory: 'relativa' } });
  assert.equal(folder.isError, true);
});

test('preview.svg admite pageId y fija el tamaño del lienzo', async t => {
  const f = await fixture(t);
  const session = await (await fetch(`http://127.0.0.1:${f.app.server.address().port}/api/session`)).json();
  const get = path => fetch(`http://127.0.0.1:${f.app.server.address().port}/api/projects/${f.projectId}/preview.svg${path}`, { headers: { 'X-UNES-Token': session.token } });
  const back = await (await get('?pageId=reverso')).text();
  assert.match(back, /^<svg[^>]+width="1080" height="1350"/);
  assert.match(back, /fill="#000000"/);
  assert.equal((await get('?pageId=nada')).status, 404);
});

async function freePort() {
  const probe = createServer();
  await new Promise(r => probe.listen(0, '127.0.0.1', r));
  const { port } = probe.address();
  await new Promise(r => probe.close(r));
  return port;
}

test('T9: si la app se reinicia en otro puerto, el adaptador lo vuelve a leer; si está cerrada, lo dice', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'unes-port-'));
  const app = createApp({ filename: join(directory, 'test.sqlite'), contentDirectory: join(directory, 'packs'), backupDirectory: join(directory, 'backups'), provider: { catalog: () => [] } });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  t.after(async () => { await app.close(); await rm(directory, { recursive: true, force: true }); });
  const dead = `http://127.0.0.1:${await freePort()}`, live = `http://127.0.0.1:${app.server.address().port}`;
  const moved = new UnesBackend(dead, { resolveOrigin: async () => live });
  assert.equal((await moved.request('/automation/status')).enabled, true);
  assert.equal(moved.origin, live);
  const closed = new UnesBackend(dead, { resolveOrigin: async () => dead });
  await assert.rejects(closed.request('/automation/status'), error => /no está abierto/.test(error.message) && error.details.code === 'app_unavailable');
  const plain = new UnesBackend(dead);
  await assert.rejects(plain.request('/automation/status'), /no está abierto/);
});
