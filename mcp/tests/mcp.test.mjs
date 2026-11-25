import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { UnesBackend, localOrigin, projectPages, withoutEmbeddedMedia } from '../backend.mjs';

const serverFile = fileURLToPath(new URL('../server.mjs', import.meta.url));
const projectId = '11111111-1111-4111-8111-111111111111';
const requestId = '22222222-2222-4222-8222-222222222222';
const token = 'a'.repeat(64);
const seed = { version: 1, name: 'Diseño de prueba', width: 1080, height: 1350, background: '#ffffff', flow: [],
  pageId: 'first', pageName: 'Portada', pageOrder: ['second','first'],
  layers: [{ id: 'headline', type: 'text', name: 'Título', text: 'Aprende', x: 20, y: 30, w: 500, h: 150, opacity: 1, visible: true, locked: false, fontFamily: 'Inter', fontSize: 70, weight: 700, color: '#123456', fontSource: 'data:font/ttf;base64,Zm9udA==' }, { id: 'photo', type: 'image', name: 'Foto', src: 'data:image/png;base64,cGhvdG8=', originalSrc: 'data:image/png;base64,b3JpZ2luYWw=', x: 0, y: 200, w: 400, h: 500, opacity: 1, visible: true, locked: false }],
  pages: [{ id: 'second', name: 'Contenido', width: 1080, height: 1350, background: '#ffffff', flow: [], layers: [] }] };

async function fixture(t, { queued = false, expireOnce = false } = {}) {
  const calls = [], commands = new Map(); let expired = false;
  const http = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost'); const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : undefined;
    calls.push({ path: path.pathname, query: path.searchParams.get('q'), method: req.method, body, token: req.headers['x-unes-token'] });
    const json = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
    if (path.pathname === '/api/session') return json(200, { token, mode: 'local', storage: 'sqlite' });
    if (req.headers['x-unes-token'] !== token) return json(403, { message: 'Sesión inválida' });
    if (expireOnce && !expired) { expired = true; return json(403, { message: 'Sesión caducada' }); }
    if (path.pathname === '/api/automation/status') return json(200, { enabled: true, editors: [], token: 'must-not-leak' });
    if (path.pathname === '/api/projects') {
      if (req.method === 'POST') return json(201, { id: projectId, revision: 1, document: body.document });
      return json(200, { items: [{ id: projectId, name: seed.name, revision: 3 }] });
    }
    if (path.pathname === '/api/projects/' + projectId) return json(200, { id: projectId, revision: 3, document: structuredClone(seed) });
    if (path.pathname === '/api/automation/elements') return json(200, { items: [{ packId: 'education', itemId: 'book', name: 'Libro' }], query: path.searchParams.get('q') });
    if (path.pathname === '/api/automation/commands' && req.method === 'POST') {
      if (body.expectedRevision !== 3) return json(409, { message: 'El proyecto cambió; vuelve a leer su revisión.' });
      const result = { requestId: body.requestId, status: queued ? 'queued' : 'completed', projectId: body.projectId, revision: queued ? undefined : 4 };
      commands.set(body.requestId, result); return json(200, result);
    }
    if (path.pathname.startsWith('/api/automation/commands/')) return json(200, commands.get(path.pathname.split('/').at(-1)) || { requestId, status: 'failed', message: 'No existe' });
    if (path.pathname === '/api/backups') return json(201, { id: 'backup-test', label: body.label, projects: 1 });
    if (path.pathname === '/api/redirect') { res.writeHead(302, { Location: 'https://example.com/' }); return res.end(); }
    if (path.pathname === '/api/ambiguous') { req.socket.destroy(); return; }
    json(404, { message: 'No existe la ruta' });
  });
  await new Promise(resolve => http.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + http.address().port;
  t.after(() => new Promise(resolve => { http.closeAllConnections(); http.close(resolve); }));
  return { origin, calls, commands };
}
async function connected(t, options) {
  const f = await fixture(t, options), client = new Client({ name: 'unes-internal-test', version: '1.0.0' });
  const transport = new StdioClientTransport({ command: process.execPath, args: [serverFile], env: { ...getDefaultEnvironment(), UNES_MCP_URL: f.origin }, stderr: 'pipe' });
  let stderr = ''; transport.stderr.on('data', chunk => { stderr += chunk; });
  await client.connect(transport);
  t.after(() => client.close());
  return { ...f, client, stderr: () => stderr };
}
const output = result => result.structuredContent || JSON.parse(result.content.find(content => content.type === 'text').text);

test('Official SDK v2 completes stdio discovery and calls read-only project tools without leaking media or tokens', { timeout: 20000 }, async t => {
  const f = await connected(t), { tools } = await f.client.listTools();
  assert.equal(tools.length, 18); assert.ok(tools.every(tool => tool.annotations.openWorldHint === false));
  assert.equal(tools.find(tool => tool.name === 'unes_status').annotations.readOnlyHint, true);
  assert.equal(tools.find(tool => tool.name === 'unes_apply_operations').annotations.destructiveHint, true);
  assert.equal(tools.find(tool => tool.name === 'unes_create_backup').annotations.idempotentHint, false);
  const status = output(await f.client.callTool({ name: 'unes_status', arguments: {} })); assert.equal(status.enabled, true); assert.equal(status.token, undefined);
  const list = output(await f.client.callTool({ name: 'unes_list_projects', arguments: {} })); assert.equal(list.items[0].id, projectId);
  const project = output(await f.client.callTool({ name: 'unes_get_project', arguments: { projectId } }));
  assert.equal(project.document.layers[1].src, undefined); assert.equal(project.document.layers[1].srcMetadata.mime, 'image/png'); assert.equal(project.document.layers[1].originalSrc, undefined); assert.equal(project.document.layers[0].fontSource, undefined);
  const layers = output(await f.client.callTool({ name: 'unes_list_layers', arguments: { projectId } })); assert.equal(layers.pageId, 'first'); assert.equal(layers.items.length, 2);
  const pages = output(await f.client.callTool({ name: 'unes_list_pages', arguments: { projectId } })); assert.deepEqual(pages.items.map(page => page.id), ['second','first']); assert.ok(!pages.items[0].layers);
  const search = output(await f.client.callTool({ name: 'unes_search_elements', arguments: { q: 'libro & lápiz' } })); assert.equal(search.query, 'libro & lápiz');
  assert.equal(f.calls.filter(call => call.path === '/api/session').length, 1); assert.equal(f.stderr(), '');
});

test('Official SDK sends strict atomic operations with requestId and revision, and creates projects/backups', { timeout: 20000 }, async t => {
  const f = await connected(t);
  const result = await f.client.callTool({ name: 'unes_apply_operations', arguments: { projectId, requestId, expectedRevision: 3, operations: [{ type: 'update_layer', layerId: 'headline', patch: { text: 'Nuevo título', color: '#abcdef' } }], dryRun: true } });
  assert.equal(output(result).status, 'completed');
  const written = f.calls.find(call => call.method === 'POST' && call.path === '/api/automation/commands');
  assert.equal(written.body.requestId, requestId); assert.equal(written.body.expectedRevision, 3); assert.equal(written.body.dryRun, true); assert.equal(written.body.waitMs, undefined);
  const command = output(await f.client.callTool({ name: 'unes_get_command', arguments: { requestId } })); assert.equal(command.requestId, requestId);
  const created = output(await f.client.callTool({ name: 'unes_create_project', arguments: { requestId, name: 'Nuevo proyecto', width: 1080, height: 1350 } })); assert.equal(created.document.layers.length, 0); assert.equal(created.document.version, 1);
  const backup = output(await f.client.callTool({ name: 'unes_create_backup', arguments: { label: 'Prueba interna' } })); assert.equal(backup.label, 'Prueba interna');
  const conflict = await f.client.callTool({ name: 'unes_apply_operations', arguments: { projectId, requestId, expectedRevision: 2, operations: [{ type: 'rename_project', name: 'Ejemplo' }] } }); assert.equal(conflict.isError, true); assert.equal(output(conflict).status, 409); assert.equal(output(conflict).requestId, requestId);
});

test('Queued commands remain pending and can be queried instead of falsely reporting completion', { timeout: 20000 }, async t => {
  const f = await connected(t, { queued: true });
  const result = output(await f.client.callTool({ name: 'unes_apply_operations', arguments: { projectId, requestId, expectedRevision: 3, waitMs: 0, operations: [{ type: 'rename_project', name: 'Después' }] } }));
  assert.equal(result.status, 'queued'); assert.equal(result.requestId, requestId);
  assert.equal(f.calls.filter(call => call.path === '/api/automation/commands').length, 1);
  const queried = output(await f.client.callTool({ name: 'unes_get_command', arguments: { requestId } })); assert.equal(queried.status, 'queued');
});

test('SDK input validation rejects unknown operations, properties and missing revisions before HTTP mutations', { timeout: 20000 }, async t => {
  const f = await connected(t);
  const base = { projectId, requestId, expectedRevision: 3, operations: [{ type: 'update_layer', layerId: 'headline', patch: { text: 'Seguro' } }] };
  for (const args of [{ ...base, extra: 'unsupported' }, { ...base, expectedRevision: undefined }, { ...base, operations: [{ type: 'eval', code: 'process.exit()' }] }, { ...base, operations: [{ type: 'update_layer', layerId: 'headline', patch: { src: 'https://example.com/photo.png' } }] }]) {
    try { const result = await f.client.callTool({ name: 'unes_apply_operations', arguments: args }); assert.equal(result.isError, true); }
    catch (error) { assert.ok(String(error.message).match(/invalid|unknown|expected|schema|required|parameter/i), error.message); }
  }
  assert.equal(f.calls.filter(call => call.method === 'POST').length, 0);
});

test('Backend client renews a rejected token once, forbids redirects and never repeats ambiguous mutations', async t => {
  const f = await fixture(t, { expireOnce: true }), backend = new UnesBackend(f.origin);
  assert.equal((await backend.request('/automation/status')).enabled, true); assert.equal(f.calls.filter(call => call.path === '/api/session').length, 2);
  await assert.rejects(backend.request('/redirect')); await assert.rejects(backend.request('/ambiguous', 'POST', { requestId }));
  assert.equal(f.calls.filter(call => call.path === '/api/ambiguous').length, 1);
});

test('Loopback validation excludes remote hosts, credentials, paths and implicit ports', () => {
  assert.equal(localOrigin('http://127.0.0.1:8765'), 'http://127.0.0.1:8765'); assert.equal(localOrigin('http://localhost:65507/'), 'http://localhost:65507');
  for (const value of ['', 'https://example.com', 'http://192.168.0.2:8765', 'http://localhost', 'http://user:secret@localhost:8765', 'http://127.0.0.1:8765/private', 'http://127.0.0.1:8765/?key=secret', 'file:///tmp/unes']) assert.throws(() => localOrigin(value));
  const safe = withoutEmbeddedMedia({ nested: { src: 'data:image/png;base64,aGVsbG8=', token: 'secret' } }); assert.equal(safe.nested.src, undefined); assert.equal(safe.nested.token, undefined);
  assert.equal(projectPages(seed)[0].id, 'second');
});

test('CLI configuration errors write only stderr and leave stdout clean for MCP messages', async () => {
  const child = spawn(process.execPath, [serverFile, '--url', 'https://example.com'], { stdio: ['pipe','pipe','pipe'] }); let stdout = '', stderr = '';
  child.stdout.on('data', chunk => { stdout += chunk; }); child.stderr.on('data', chunk => { stderr += chunk; });
  const [code] = await once(child, 'close'); assert.equal(code, 1); assert.equal(stdout, ''); assert.match(stderr, /solo admite/);
});

// This integration uses the application's real SQLite/backend in a temporary directory,
// not the normal Windows profile and not a simulated automation implementation.
test('Official SDK creates and edits real native projects through UNES backend with idempotency and conflict protection', { timeout: 30000 }, async t => {
  const { createRequire } = await import('node:module'), { mkdtemp, rm } = await import('node:fs/promises'), { tmpdir } = await import('node:os'), { join } = await import('node:path'), { randomUUID } = await import('node:crypto');
  const require = createRequire(import.meta.url), { createApp } = require('../../server/index.cjs');
  const directory = await mkdtemp(join(tmpdir(), 'unes-mcp-sdk-'));
  const app = createApp({ filename: join(directory, 'test.sqlite'), provider: { catalog: () => [] }, contentDirectory: join(directory, 'packs'), backupDirectory: join(directory, 'backups') });
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const client = new Client({ name: 'unes-real-backend-test', version: '1.0.0' }), transport = new StdioClientTransport({ command: process.execPath, args: [serverFile], env: { ...getDefaultEnvironment(), UNES_MCP_URL: 'http://127.0.0.1:' + app.server.address().port }, stderr: 'pipe' });
  transport.stderr.on('data', () => {});
  t.after(async () => { await client.close(); await app.close(); await rm(directory, { recursive: true, force: true }); });
  await client.connect(transport);
  const call = async (name, args) => { const result = await client.callTool({ name, arguments: args }); assert.ok(!result.isError, JSON.stringify(output(result))); return output(result); };
  const status = await call('unes_status', {}); assert.equal(status.enabled, true); assert.ok(status.operations.includes('update_layer'));
  const createInput = { requestId: randomUUID(), name: 'Proyecto MCP real', width: 1080, height: 1350 };
  const created = await call('unes_create_project', createInput), again = await call('unes_create_project', createInput); assert.equal(created.id, again.id); assert.equal(created.revision, 1);
  const input = { projectId: created.id, requestId: randomUUID(), expectedRevision: 1, operations: [{ type: 'add_layer', layer: { id: 'native-title', type: 'text', name: 'Título', text: 'Antes', x: 10, y: 20, w: 600, h: 150, fontSize: 80, weight: 700, fontFamily: 'Inter', color: '#123456' } }] };
  const added = await call('unes_apply_operations', input); assert.equal(added.status, 'completed'); assert.equal(added.revision, 2);
  const edit = { projectId: created.id, requestId: randomUUID(), expectedRevision: 2, operations: [{ type: 'update_layer', layerId: 'native-title', patch: { text: 'Desde lenguaje natural', color: '#abcdef' } }] };
  const edited = await call('unes_apply_operations', edit); assert.equal(edited.revision, 3); assert.equal((await call('unes_apply_operations', edit)).revision, 3);
  const read = await call('unes_list_layers', { projectId: created.id }); assert.equal(read.revision, 3); assert.equal(read.items[0].text, 'Desde lenguaje natural');
  const dryRun = await call('unes_apply_operations', { ...edit, requestId: randomUUID(), expectedRevision: 3, dryRun: true, operations: [{ type: 'rename_project', name: 'Solo simulación' }] }); assert.equal(dryRun.result.dryRun, true); assert.equal(app.store.getProject(created.id).document.name, createInput.name);
  const stale = await client.callTool({ name: 'unes_apply_operations', arguments: { ...edit, requestId: randomUUID(), expectedRevision: 1 } }); assert.equal(stale.isError, true); assert.equal(output(stale).status, 409);
  assert.equal(app.store.getProject(created.id).revision, 3); assert.equal(app.store.listProjects().length, 1);
  const pack={format:'unes-content-pack',schemaVersion:1,id:'sdk-thumbnails',name:'Miniatura de YouTube',version:'1.0.0',items:[{id:'editable-cover',name:'Portada editable',category:'Miniatura de YouTube',family:'Miniatura de YouTube',type:'template',document:{version:1,name:'Portada',width:1280,height:720,background:'#102030',layers:[{id:'title',type:'text',name:'Titulo',text:'TU GRAN IDEA',x:40,y:80,w:1000,h:150,fontSize:100,weight:900,color:'#ffffff',visible:true,locked:false,opacity:1}],flow:[]}}]};
  // A malformed or remote media source must fail at the real backend before installation.
  const invalid=structuredClone(pack);invalid.items[0].document.layers=[{id:'unsafe',name:'Unsafe',type:'image',src:'https://example.com/tracker.png',x:0,y:0,w:100,h:100,visible:true,locked:false,opacity:1}];
  const rejected=await client.callTool({name:'unes_import_content_pack',arguments:{pack:invalid}});assert.equal(rejected.isError,true);assert.equal(output(rejected).status,400);
  const installed=await call('unes_import_content_pack',{pack});assert.equal(installed.id,pack.id);
  const family=(await call('unes_list_content_packs',{})).items.find(item=>item.id===pack.id);assert.equal(family.items[0].category,'Miniatura de YouTube');assert.equal(family.items[0].layers,1);
  assert.equal(app.store.listProjects().length,1);assert.equal(app.store.getProject(created.id).revision,3);
  const direct = new UnesBackend('http://127.0.0.1:' + app.server.address().port), clientId = randomUUID(), queuedId = randomUUID();
  await direct.request('/automation/heartbeat', 'POST', { clientId, projectId: created.id, revision: 3, selectionIds: ['native-title'], pageId: 'page-1' });
  const pending = client.callTool({ name: 'unes_apply_operations', arguments: { projectId: created.id, requestId: queuedId, expectedRevision: 3, waitMs: 2000, operations: [{ type: 'update_layer', layerId: 'native-title', patch: { text: 'A través del editor' } }] } });
  let queued;
  for (let n = 0; n < 100; n++) {
    try { queued = await direct.request('/automation/commands/' + queuedId); break; }
    catch (error) { if (error.status !== 404) throw error; await new Promise(resolve => setTimeout(resolve, 10)); }
  }
  assert.equal(queued?.status, 'queued');
  const claim = await direct.request('/automation/commands/' + queuedId + '/claim', 'POST', { clientId, revision: 3 }); assert.equal(claim.status, 'processing');
  await new Promise(resolve => setTimeout(resolve, 300));
  const saved = await direct.request('/projects/' + created.id, 'PUT', { revision: 3, document: claim.document });
  await direct.request('/automation/commands/' + queuedId + '/ack', 'POST', { clientId, revision: saved.revision, success: true });
  const acknowledged = output(await pending); assert.equal(acknowledged.status, 'completed'); assert.equal(acknowledged.revision, 4);
  const gradientOptions={angle:90,startOpacity:1,endOpacity:0,kind:'radial',cx:.3,cy:.7,stops:[{offset:0,color:'#ffffff',opacity:1},{offset:.5,color:'#ff8800',opacity:.6},{offset:1,color:'#222222',opacity:0}]};
  // Release the renderer lease before this final direct-backend fill edit.
  await direct.request('/automation/heartbeat','POST',{clientId,projectId:null,revision:null,selectionIds:[],pageId:null,busy:false});
  const gradient=await call('unes_apply_operations',{projectId:created.id,requestId:randomUUID(),expectedRevision:4,operations:[{type:'update_layer',layerId:'native-title',patch:{color:'#ffffff',gradient:'#222222',gradientOptions}}]});assert.equal(gradient.status,'completed');assert.deepEqual(app.store.getProject(created.id).document.layers[0].gradientOptions,gradientOptions);
});
