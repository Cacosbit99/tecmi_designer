(() => {
  'use strict';

  const collections = ['projects', 'versions', 'assets', 'folders', 'fonts', 'templates', 'components', 'brands', 'packs', 'settings'];
  const format = 'tecmi-android-backup';
  const formats = [format, 'unes-android-backup'];
  const maxBytes = 96 * 1024 * 1024;
  const basicId = /^[a-z0-9][a-z0-9:_-]{0,125}$/i;
  const backupId = /^backup-[a-f0-9-]{36}$/i;
  const digestPattern = /^[a-f0-9]{64}$/;
  const documentCollections = ['projects', 'versions', 'templates', 'components'];
  const dataUrl = /^data:(?:image\/(?:png|jpeg|webp)|video\/mp4);base64,[a-z0-9+/=\s]+$/i;
  const colorPattern = /^#[a-f0-9]{6}$/i;
  const datePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
  const builtInLogos = ['/assets/tecmi-designer-icon.png', '/assets/unes-desing-logo.png'];
  const statuses = ['draft', 'in_progress', 'completed'];
  const clone = value => JSON.parse(JSON.stringify(value));
  const database = () => window.UnesAndroidData;
  let pending = Promise.resolve();

  function failure(status, message) {
    return Object.assign(new Error(message), {status});
  }

  function object(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function text(value, limit) {
    return typeof value === 'string' && value.length <= limit;
  }

  function control({label = '', notes = ''} = {}) {
    if (!text(label, 150) || !text(notes, 10000)) {
      throw failure(400, 'Escribe una etiqueta y notas válidas.');
    }
    return {label, notes};
  }

  function validateDocument(document) {
    if (!database().validDocument(document)) {
      throw failure(422, 'El respaldo contiene un proyecto inválido.');
    }
  }

  function date(value) {
    return typeof value === 'string' && datePattern.test(value) && Number.isFinite(Date.parse(value));
  }

  function classification({category = '', tags = []}) {
    return text(category, 60) && Array.isArray(tags) && tags.length <= 24 &&
      tags.every(tag => text(tag, 40) && !!tag.trim());
  }

  function validateRecord(store, record) {
    if (!object(record) || typeof record.id !== 'string' || !basicId.test(record.id)) return false;
    if (documentCollections.includes(store)) validateDocument(record.document);
    if (['projects', 'assets', 'templates', 'components'].includes(store) && !classification(record)) return false;
    if (store === 'projects') {
      return Number.isSafeInteger(record.revision) && record.revision > 0 &&
        statuses.includes(record.status) && text(record.name, 150) &&
        date(record.created) && date(record.updated) && (record.deleted === undefined || date(record.deleted));
    }
    if (store === 'versions') {
      return typeof record.projectId === 'string' && basicId.test(record.projectId) &&
        Number.isSafeInteger(record.revision) && record.revision > 0 &&
        record.id === record.projectId + ':' + record.revision && date(record.created);
    }
    if (store === 'assets') {
      return text(record.name, 200) && typeof record.data === 'string' && record.data.length <= 21 * 1024 * 1024 &&
        dataUrl.test(record.data) && record.url === record.data && date(record.created) &&
        ['image/png', 'image/jpeg', 'image/webp', 'video/mp4'].includes(record.mime) &&
        record.type === record.mime.split('/')[0] && record.data.startsWith('data:' + record.mime + ';base64,') &&
        Number.isSafeInteger(record.size) && record.size > 0 && record.size <= 15 * 1024 * 1024 &&
        (!record.folder || (typeof record.folder === 'string' && basicId.test(record.folder)));
    }
    if (store === 'folders') return text(record.name, 80) && !!record.name.trim();
    if (store === 'fonts') return record.id === record.family && text(record.name, 100) &&
      window.UnesCore.customFont(record.family) && window.UnesCore.validFontSource(record.source);
    if (store === 'brands') {
      return text(record.name, 80) && !!record.name.trim() &&
        (window.UnesCore.fonts.includes(record.font) || window.UnesCore.customFont(record.font)) &&
        Array.isArray(record.colors) && record.colors.length >= 1 && record.colors.length <= 10 &&
        record.colors.every(color => typeof color === 'string' && colorPattern.test(color)) &&
        (builtInLogos.includes(record.logo) || typeof record.logo === 'string' &&
          /^data:image\//i.test(record.logo) && window.UnesCore.validSource(record.logo));
    }
    if (store === 'packs') {
      window.UnesAndroidLibrary.validPack(record);
      for (const item of record.items) validateDocument(item.document);
      return true;
    }
    if (store === 'settings') return record.id === 'activeBrand' && typeof record.value === 'string' && basicId.test(record.value);
    return text(record.name, 150) && date(record.created) &&
      (store !== 'components' || !record.document.pages?.length && record.document.layers.length > 0);
  }

  function validate(snapshot) {
    if (!object(snapshot) || Object.keys(snapshot).length !== collections.length) {
      throw failure(422, 'La estructura del respaldo no es compatible.');
    }
    for (const store of collections) {
      const entries = snapshot[store];
      if (!Array.isArray(entries) || entries.length > 20000) {
        throw failure(422, 'El catálogo del respaldo no es válido.');
      }
      const ids = new Set();
      for (const entry of entries) {
        if (!validateRecord(store, entry) || ids.has(entry.id)) {
          throw failure(422, 'Hay registros inválidos o repetidos en el respaldo.');
        }
        ids.add(entry.id);
      }
    }
    const revisions = new Map(snapshot.projects.map(project => [project.id, project.revision]));
    if (snapshot.versions.some(version => !revisions.has(version.projectId) || version.revision > revisions.get(version.projectId))) {
      throw failure(422, 'El historial del respaldo contiene referencias inválidas.');
    }
    const folderIds = new Set(snapshot.folders.map(folder => folder.id));
    if (snapshot.assets.some(asset => asset.folder && !folderIds.has(asset.folder))) {
      throw failure(422, 'El respaldo contiene recursos sin carpeta válida.');
    }
    return snapshot;
  }

  async function sha256(bytes) {
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
      byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function metadata(record) {
    return {id: record.id, created: record.created, reason: record.reason, label: record.label,
      notes: record.notes, counts: record.counts, bytes: record.bytes};
  }

  function exclusive(action) {
    const run = pending.then(action, action);
    pending = run.catch(() => {});
    return run;
  }

  async function snapshot() {
    return database().transaction(collections, async tx => {
      const values = await Promise.all(collections.map(store => tx.list(store)));
      return Object.fromEntries(collections.map((store, index) => [store, values[index]]));
    }, 'readonly');
  }

  async function buildRecord(payload, fields, reason, requestId) {
    validate(payload);
    const serialized = new Blob([JSON.stringify(payload)], {type: 'application/json'});
    if (serialized.size > maxBytes) throw failure(413, 'El respaldo supera 96 MB. Exporta los proyectos individualmente.');
    const counts = Object.fromEntries(collections.map(store => [store, payload[store].length]));
    return {id: 'backup-' + crypto.randomUUID(), created: new Date().toISOString(), reason, ...control(fields),
      counts, bytes: serialized.size, digest: await sha256(await serialized.arrayBuffer()), snapshot: serialized,
      ...(requestId && {requestId})};
  }

  async function create(input = {}, reason = 'manual') {
    const fields = control(input);
    const {requestId} = input;
    if (requestId !== undefined && (typeof requestId !== 'string' || !basicId.test(requestId))) {
      throw failure(400, 'Identificador de respaldo inválido.');
    }
    if (requestId !== undefined) {
      const existing = (await database().list('backups')).find(entry => entry.requestId === requestId);
      if (existing) return {...metadata(existing), replayed: true};
    }
    const record = await buildRecord(await snapshot(), fields, reason, requestId);
    await database().write('backups', record);
    return metadata(record);
  }

  async function read(id) {
    if (!backupId.test(id)) throw failure(404, 'Respaldo no encontrado.');
    const record = await database().read('backups', id);
    if (!record) throw failure(404, 'Respaldo no encontrado.');
    return record;
  }

  async function verified(record) {
    if (!(record.snapshot instanceof Blob) || record.snapshot.size !== record.bytes ||
        record.bytes > maxBytes || !digestPattern.test(record.digest || '') ||
        await sha256(await record.snapshot.arrayBuffer()) !== record.digest) {
      throw failure(422, 'No se pudo comprobar la integridad del respaldo.');
    }
    let payload;
    try {
      payload = JSON.parse(await record.snapshot.text());
    } catch {
      throw failure(422, 'No se pudo leer el respaldo.');
    }
    validate(payload);
    if (collections.some(store => payload[store].length !== record.counts?.[store])) {
      throw failure(422, 'Los recuentos del respaldo no coinciden.');
    }
    return payload;
  }

  function projectSummary({id, name, revision, status, document}) {
    return {id, name: name || document.name, revision, status: status || 'draft'};
  }

  function restoredDocument(document, componentIds, name) {
    const copy = clone(document);
    if (name) copy.name = name;
    for (const page of window.UnesCore.projectPages(copy)) {
      for (const layer of page.layers) {
        if (componentIds.has(layer.componentRef?.id)) {
          layer.componentRef = {...layer.componentRef, id: componentIds.get(layer.componentRef.id)};
        }
      }
    }
    validateDocument(copy);
    return copy;
  }

  async function restore(record) {
    const payload = await verified(record);
    const safety = await buildRecord(await snapshot(), {label: 'Antes de restaurar ' + (record.label || 'respaldo').slice(0, 110)}, 'before-restore');
    const copyIds = store => new Map(payload[store].map(entry => [entry.id, crypto.randomUUID()]));
    const projects = copyIds('projects'), components = copyIds('components');
    const restored = [];
    const updated = new Date().toISOString();
    await database().transaction([...collections, 'backups'], async tx => {
      await tx.write('backups', safety);
      const existingFolders = new Map((await tx.list('folders')).map(folder => [folder.name, folder.id]));
      const folders = new Map();
      for (const folder of payload.folders) {
        const existing = existingFolders.get(folder.name);
        const id = existing || crypto.randomUUID();
        folders.set(folder.id, id);
        if (!existing) {
          await tx.write('folders', {...folder, id});
          existingFolders.set(folder.name, id);
        }
      }
      for (const asset of payload.assets) {
        await tx.write('assets', {...asset, id: crypto.randomUUID(), folder: folders.get(asset.folder) || null});
      }
      for (const entry of payload.projects) {
        const id = projects.get(entry.id);
        const name = entry.document.name.slice(0, 144) + ' copia';
        const document = restoredDocument(entry.document, components, name);
        await tx.write('projects', {...entry, id, name, document, updated});
        restored.push({...projectSummary({...entry, id, name, document}), originalId: entry.id});
      }
      const revisions = new Set();
      for (const version of payload.versions) {
        const projectId = projects.get(version.projectId);
        const document = restoredDocument(version.document, components);
        const id = projectId + ':' + version.revision;
        await tx.write('versions', {...version, id, projectId, document});
        revisions.add(id);
      }
      for (const entry of payload.projects) {
        const projectId = projects.get(entry.id), id = projectId + ':' + entry.revision;
        if (revisions.has(id)) continue;
        const {document} = await tx.read('projects', projectId);
        await tx.write('versions', {id, projectId, revision: entry.revision, document, created: updated});
      }
      for (const store of ['templates', 'components']) {
        for (const entry of payload[store]) {
          const document = restoredDocument(entry.document, components);
          await tx.write(store, {...entry, id: store === 'components' ? components.get(entry.id) : crypto.randomUUID(), document});
        }
      }
      for (const brand of payload.brands) {
        await tx.write('brands', {...brand, id: crypto.randomUUID()});
      }
      for (const store of ['fonts', 'packs']) {
        for (const entry of payload[store]) {
          if (!await tx.read(store, entry.id)) await tx.write(store, entry);
        }
      }
      // Las preferencias globales se incluyen en el archivo para consulta.
      // Una restauración como copia no debe cambiar la configuración activa.
    });
    window.dispatchEvent(new Event('unes:assets'));
    await Promise.allSettled([window.UnesFonts?.refresh?.(), window.UnesContent?.refresh?.(),
      window.UnesWorkspaceUI?.refreshProjects?.(), window.UnesWorkspaceUI?.refreshBrand?.()]);
    return {projects: restored, safetyBackupId: safety.id};
  }

  async function route(path, method, input = {}) {
    if (!object(input)) throw failure(400, 'Datos del respaldo no válidos.');
    if (path === '/backups') {
      if (method === 'GET') {
        const items = (await database().list('backups')).map(metadata);
        items.sort((left, right) => right.created.localeCompare(left.created));
        return {items, directory: 'Almacenamiento local de Tecmilenio Designer'};
      }
      if (method === 'POST') return exclusive(() => create(input));
    }
    const match = /^\/backups\/([^/]+)(?:\/(verify|restore)|\/projects\/([^/]+))?$/.exec(path);
    if (!match) throw failure(404, 'Respaldo no encontrado.');
    const [, id, command, projectId] = match;
    if (!command && !projectId && method === 'PATCH') {
      return exclusive(async () => {
        const record = await read(id);
        const updated = {...record, ...control({...metadata(record), ...input})};
        await database().write('backups', updated);
        return metadata(updated);
      });
    }
    if (command === 'restore' && method === 'POST') return exclusive(async () => restore(await read(id)));
    const record = await read(id);
    if (command === 'verify' && method === 'POST') {
      await verified(record);
      return {valid: true};
    }
    if (!command && method === 'GET') {
      const payload = await verified(record);
      if (!projectId) return {...metadata(record), projects: payload.projects.map(projectSummary)};
      const project = payload.projects.find(item => item.id === projectId);
      if (project) return {document: project.document};
    }
    throw failure(404, 'Respaldo o proyecto no encontrado.');
  }

  window.UnesAndroidBackups = route;

  function attachFileActions() {
    const dialog = document.querySelector('#projectFilesDialog');
    const backupList = dialog?.querySelector('#fileBackups');
    const fileActions = dialog?.querySelector('#backupRefresh')?.parentElement;
    if (!backupList || !fileActions) return;
    const status = dialog.querySelector('#fileMessage');
    const fileNote = dialog.querySelector('p.file-note:last-child');
    if (fileNote) fileNote.textContent = 'Las copias guardadas en la app se conservan en este dispositivo. Descarga un respaldo para guardarlo fuera de la app o compartirlo con otro dispositivo Android.';
    const open = document.createElement('input');
    open.type = 'file';
    open.accept = '.tecmibackup,.unesbackup,.json,application/json';
    open.hidden = true;
    const importButton = document.createElement('button');
    importButton.type = 'button';
    importButton.textContent = 'Importar archivo de respaldo';
    importButton.onclick = () => open.click();
    open.onchange = async () => {
      const file = open.files?.[0];
      open.value = '';
      if (!file) return;
      importButton.disabled = true;
      try {
        if (file.size > maxBytes + 65536) throw failure(413, 'El respaldo supera 96 MB.');
        const data = JSON.parse(await file.text());
        if (!formats.includes(data?.format) || data.version !== 1 || !object(data.metadata) || !digestPattern.test(data.digest || '')) {
          throw failure(422, 'Este archivo no es un respaldo Android válido.');
        }
        await exclusive(async () => {
          const record = await buildRecord(data.snapshot, data.metadata, 'imported');
          if (record.digest !== data.digest) throw failure(422, 'El contenido del archivo no coincide con su comprobación.');
          await database().write('backups', record);
        });
        dialog.querySelector('#backupRefresh').click();
      } catch (error) {
        status.textContent = error instanceof SyntaxError ? 'No se pudo leer el JSON del respaldo.' : error.message;
      } finally {
        importButton.disabled = false;
      }
    };
    fileActions.append(importButton, open);
    const watch = new MutationObserver(() => {
      for (const card of backupList.querySelectorAll('[data-backup-id]')) {
        const actions = card.querySelector('.file-backup-actions');
        if (!actions || actions.querySelector('[data-download-backup]')) continue;
        const download = document.createElement('button');
        download.type = 'button';
        download.dataset.downloadBackup = '';
        download.textContent = 'Descargar respaldo';
        download.onclick = async () => {
          download.disabled = true;
          try {
            const record = await read(card.dataset.backupId);
            await verified(record);
            const header = JSON.stringify({format, version: 1, metadata: metadata(record), digest: record.digest});
            const file = new Blob([header.slice(0, -1), ',"snapshot":', record.snapshot, '}'], {type: 'application/json'});
            status.textContent = 'Preparando archivo de respaldo…';
            const saved = await window.UnesNativeFiles.save(file, record.id + '.tecmibackup');
            status.textContent = saved ? 'Archivo de respaldo guardado: ' + saved.name : '';
          } catch (error) {
            status.textContent = error.message;
          } finally {
            download.disabled = false;
          }
        };
        actions.append(download);
      }
    });
    watch.observe(backupList, {childList: true});
    window.addEventListener('pagehide', () => watch.disconnect(), {once: true});
  }

  window.addEventListener('DOMContentLoaded', attachFileActions, {once: true});
})();
