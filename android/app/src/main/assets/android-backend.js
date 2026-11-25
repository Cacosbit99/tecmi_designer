(() => {
  'use strict';
  const D = window.UnesAndroidData;
  const Core = window.UnesCore;
  const {fail} = D;
  const now = () => new Date().toISOString();
  const missing = () => fail(404, 'Proyecto no encontrado.');
  const publicProject = ({document, ...meta}) => ({...meta, width: document.width,
    height: document.height, background: document.background, pages: Core.projectPages(document).length});
  const versionRecord = ({id, revision, document, updated}) =>
    ({id: id + ':' + revision, projectId: id, revision, document, created: updated});
  const projectStatuses = ['draft', 'in_progress', 'completed'];

  async function project(id) {
    const value = await D.read('projects', id);
    if (!value || value.deleted) throw missing();
    return value;
  }
  async function listProjects(trash = false) {
    return (await D.list('projects')).filter(p => !!p.deleted === trash).map(publicProject)
      .sort((a, b) => (trash ? b.deleted.localeCompare(a.deleted) : b.updated.localeCompare(a.updated)));
  }
  async function createProject(input) {
    if (!D.validDocument(input.document)) throw fail(400, 'Diseño no válido o demasiado grande.');
    return D.transaction(['projects', 'versions', 'requests'], async tx => {
      const previous = input.requestId && await tx.read('requests', input.requestId);
      if (previous) {
        const existing = await tx.read('projects', previous.projectId);
        if (!existing || existing.deleted) throw missing();
        return existing;
      }
      const stamp = now();
      const p = {id: crypto.randomUUID(), document: input.document, name: input.document.name,
        revision: 1, status: 'draft', created: stamp, updated: stamp};
      await tx.write('projects', p);
      await tx.write('versions', versionRecord(p));
      if (input.requestId) await tx.write('requests', {id: input.requestId, projectId: p.id});
      return p;
    });
  }
  async function changeProject(id, method, input) {
    if (method === 'PUT' && !D.validDocument(input.document)) throw fail(400, 'Diseño no válido o demasiado grande.');
    return D.transaction(['projects', 'versions'], async tx => {
      const p = await tx.read('projects', id);
      if (!p || p.deleted) throw missing();
      if (method !== 'PATCH' && input.revision !== p.revision) throw fail(409, 'El proyecto cambió. Actualiza la lista.');
      if (method === 'PUT') {
        if (window.UnesPersistence.sameDocument(p.document, input.document)) return p;
        Object.assign(p, {document: input.document, name: input.document.name, updated: now(), revision: p.revision + 1});
        await tx.write('versions', versionRecord(p));
      } else if (method === 'PATCH') {
        if (!projectStatuses.includes(input.status)) throw fail(400, 'Estado de proyecto no válido.');
        p.status = input.status;
      } else p.deleted = now();
      await tx.write('projects', p);
      return method === 'DELETE' ? {deleted: true, recoverable: true} : p;
    });
  }

  async function projectRoute(path, method, input) {
    if (path === '/projects') {
      if (method === 'GET') return {items: await listProjects()};
      if (method === 'POST') return createProject(input);
    }
    if (path === '/trash' && method === 'GET') return {items: await listProjects(true)};
    const restore = /^\/trash\/([^/]+)\/restore$/.exec(path);
    if (restore && method === 'POST') {
      return D.transaction(['projects'], async tx => {
        const p = await tx.read('projects', restore[1]);
        if (!p?.deleted) throw missing();
        delete p.deleted;
        await tx.write('projects', p);
        return p;
      });
    }
    const replay = /^\/project-requests\/([^/]+)$/.exec(path);
    if (replay && method === 'GET') {
      const entry = await D.read('requests', replay[1]);
      if (!entry) throw missing();
      return project(entry.projectId);
    }
    const match = /^\/projects\/([^/]+)(\/versions(?:\/(\d+))?)?$/.exec(path);
    if (!match) return;
    const [, id, versions, number] = match;
    if (versions && method === 'GET') {
      await project(id);
      if (number) {
        const version = await D.read('versions', id + ':' + number);
        if (!version) throw fail(404, 'Versión no encontrada.');
        return {document: version.document};
      }
      return {items: (await D.list('versions')).filter(v => v.projectId === id)
        .map(({revision, created}) => ({revision, created})).sort((a, b) => b.revision - a.revision)};
    }
    if (method === 'GET') return project(id);
    if (['PUT', 'PATCH', 'DELETE'].includes(method)) return changeProject(id, method, input);
  }

  const previews = new Map();
  let previewQueue = Promise.resolve();
  function projectPreview(image, item, revision) {
    const key = item + ':' + revision;
    if (!previews.has(key)) {
      const render = previewQueue.then(async () => {
        const saved = await project(item);
        const blob = await window.UnesEditor.thumbnail(Core.projectPages(saved.document)[0]);
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
      });
      previewQueue = render.catch(() => {});
      previews.set(key, render);
      if (previews.size > 30) previews.delete(previews.keys().next().value);
    }
    previews.get(key).then(src => { if (image.isConnected) image.src = src; }, () => {
      if (image.isConnected) image.dispatchEvent(new Event('error'));
    });
  }

  let available = false;
  const status = () => {
    window.dispatchEvent(new CustomEvent('unes:connection', {detail: {
      available, state: available ? 'connected' : 'offline', attempt: 0,
    }}));
    return available;
  };
  const reconnect = () => D.ready().then(() => { available = true; return status(); }, () => { available = false; return status(); });
  const ready = reconnect();
  let requests = 0;
  async function request(path, method = 'GET', input = {}, signal) {
    signal?.throwIfAborted();
    if (!await ready && !await reconnect()) throw fail(503, 'El almacenamiento de Android no está disponible.');
    signal?.throwIfAborted();
    requests++;
    const route = new URL(path, location.origin);
    if (route.origin !== location.origin) throw fail(400, 'Ruta local no válida.');
    const name = route.pathname;
    if (name === '/backups' || name.startsWith('/backups/')) {
      return window.UnesAndroidBackups(name, method, input);
    }
    const result = await projectRoute(name, method, input);
    if (result !== undefined) return result;
    const library = await window.UnesAndroidLibrary.route(name, method, input, route.searchParams, listProjects);
    if (library !== undefined) return library;
    const jobs = await window.UnesAndroidJobs.route(name, method, input, signal, project);
    if (jobs !== undefined) return jobs;
    if (name === '/automation/status' || name === '/automation/heartbeat') return {enabled: false, operations: [], queued: []};
    if (name === '/maintenance') {
      return {integrity: 'ok', schemaVersion: 1, databaseBytes: (await navigator.storage?.estimate?.())?.usage || 0,
        trash: (await listProjects(true)).length};
    }
    if (name === '/maintenance/optimize') return {optimized: true};
    if (name === '/diagnostics') return {engines: {image: {available: false}, export: {available: true}}};
    if (name === '/engines/check') return {image: {dependencies: false, model: false}, providers: []};
    throw fail(404, 'Esta operación requiere Tecmilenio Designer de escritorio.');
  }

  window.UnesAndroidBackend = {
    request, ready, reconnect, projectPreview, platform: 'android',
    generate: (...args) => window.UnesAndroidJobs.generate(...args),
    dispose() {},
    get available() { return available; },
    get providers() { return window.UnesAndroidJobs.providers; },
    get connection() { return available ? 'connected' : 'offline'; },
    stats: () => ({requests, state: available ? 'connected' : 'offline'}),
  };
})();
