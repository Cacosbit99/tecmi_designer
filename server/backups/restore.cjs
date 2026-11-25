'use strict';
// Restauración por fusión (copias nuevas con identificadores nuevos) y lectura de
// un proyecto de respaldo como documento portátil con medios incrustados.
const {randomUUID} = require('node:crypto');
const Core = require('../../dist/core.js');
const {ASSET_ID, BUILTIN_LOGO, ARCHIVED_BUILTIN_LOGO, LEGACY_BUILTIN_LOGO, now, parse, remapDocument, contentType, sha, fail} = require('./common.cjs');
const {checkedReader} = require('./manifest.cjs');

const {defaultBrand: DEFAULT_BRAND, archivedLogoUrl, bundledLogoPath} = require('../brand.cjs');

// Debe llamarse dentro de store.transaction: vuelve a leer cada archivo con su
// hash justo antes de modificar la base.
function restoreRows(store, folder, m) {
  const {db} = store;
  const read = checkedReader(folder, m), library = parse(read('library.json'));
  const legacyLogo = m.files.find(item => [ARCHIVED_BUILTIN_LOGO, LEGACY_BUILTIN_LOGO].includes(item.path));
  let restoredLogo;
  function logoFor(source) {
    if (bundledLogoPath(source) !== archivedLogoUrl || !legacyLogo) return source;
    if (!restoredLogo) {
      const bytes = read(legacyLogo.path);
      if (bytes.length > 15 * 1024 * 1024 || !contentType(bytes, 'image/png')) throw fail(400, 'El logotipo incorporado no es un PNG válido.');
      const hash = sha(bytes);
      let asset = db.prepare('SELECT id FROM assets WHERE hash=?').get(hash);
      if (!asset) {
        asset = {id: randomUUID()};
        db.prepare('INSERT INTO assets(id,name,mime,size,hash,content,created) VALUES (?,?,?,?,?,?,?)').run(asset.id, 'Logo importado del respaldo', 'image/png', bytes.length, hash, bytes, now());
      }
      restoredLogo = '/api/assets/' + asset.id + '/content';
    }
    return restoredLogo;
  }
  const folders = new Map(), assets = new Map(), projects = new Map(), templates = new Map(), components = new Map(), created = [];
  const restoredName = d => {
    d.name = (d.name + ' · restaurado').slice(0, 150);
    for (const page of Core.projectPages(d)) for (const layer of page.layers) {
      if (layer.src) layer.src = logoFor(layer.src);
      if (layer.originalSrc) layer.originalSrc = logoFor(layer.originalSrc);
    }
    store.validate(d);
    return d;
  };

  for (const f of library.folders) {
    const existing = db.prepare('SELECT id FROM folders WHERE name=?').get(f.name), next = existing?.id || randomUUID();
    folders.set(f.id, next);
    if (!existing) db.prepare('INSERT INTO folders VALUES (?,?)').run(next, f.name);
  }
  for (const a of m.records.assets) {
    const bytes = read(a.file), existing = db.prepare('SELECT id FROM assets WHERE hash=?').get(a.hash), next = existing?.id || randomUUID();
    assets.set(a.id, next);
    if (!existing) db.prepare('INSERT INTO assets(id,name,mime,size,hash,content,created,folder) VALUES (?,?,?,?,?,?,?,?)').run(next, a.name, a.mime, bytes.length, a.hash, bytes, now(), a.folder ? folders.get(a.folder) : null);
  }
  for (const f of m.records.fonts) {
    const font = parse(read(f.file));
    db.prepare('INSERT OR IGNORE INTO fonts VALUES (?,?,?)').run(font.family, font.name, font.source);
  }
  for (const p of m.records.projects) {
    const d = restoredName(remapDocument(parse(read(p.file)), assets)), next = randomUUID();
    projects.set(p.id, next);
    db.prepare('INSERT INTO projects(id,name,document,revision,updated,status) VALUES (?,?,?,?,?,?)').run(next, d.name, JSON.stringify(d), p.revision, now(), p.status);
    created.push({id: next, originalId: p.id, name: d.name});
  }
  const revisions = new Map();
  for (const v of m.records.versions) {
    const d = restoredName(remapDocument(parse(read(v.file)), assets));
    db.prepare('INSERT INTO versions VALUES (?,?,?,?)').run(projects.get(v.projectId), v.revision, JSON.stringify(d), v.created || now());
    if (!revisions.has(v.projectId)) revisions.set(v.projectId, new Set());
    revisions.get(v.projectId).add(v.revision);
  }
  // La revisión actual siempre tiene su versión, aunque el respaldo no la traiga.
  for (const p of m.records.projects) if (!revisions.get(p.id)?.has(p.revision)) {
    const row = db.prepare('SELECT document FROM projects WHERE id=?').get(projects.get(p.id));
    db.prepare('INSERT INTO versions VALUES (?,?,?,?)').run(projects.get(p.id), p.revision, row.document, now());
  }
  for (const key of ['templates', 'components']) for (const item of m.records[key]) {
    const d = restoredName(remapDocument(parse(read(item.file)), assets)), next = randomUUID();
    (key === 'templates' ? templates : components).set(item.id, next);
    db.prepare(`INSERT INTO ${key} VALUES (?,?,?,?)`).run(next, d.name, JSON.stringify(d), now());
  }
  const remapLogo = logo => { const id = ASSET_ID.exec(logo || '')?.[1]; return id ? `/api/assets/${assets.get(id)}/content` : logoFor(logo); };
  let brandRestored = false;
  // Se conserva la marca actual: una fusión no debe reemplazar la identidad vigente.
  if (library.brand && !db.prepare("SELECT key FROM settings WHERE key='brand'").get()) {
    db.prepare("INSERT INTO settings VALUES ('brand',?)").run(JSON.stringify({...library.brand, logo: remapLogo(library.brand.logo)}));
    brandRestored = true;
  }
  if (library.brandKits?.items) {
    const current = JSON.parse(db.prepare("SELECT value FROM settings WHERE key='brand_kits'").get()?.value || 'null');
    const brand = JSON.parse(db.prepare("SELECT value FROM settings WHERE key='brand'").get()?.value || JSON.stringify(DEFAULT_BRAND));
    const all = current || {activeId: 'default', items: [{id: 'default', ...brand}]};
    for (const k of library.brandKits.items) {
      if (!k || typeof k.name !== 'string' || !Array.isArray(k.colors)) continue;
      all.items.push({...k, id: randomUUID(), logo: remapLogo(k.logo)});
    }
    db.prepare("INSERT OR REPLACE INTO settings VALUES ('brand_kits',?)").run(JSON.stringify(all));
  }
  for (const row of library.metadata || []) {
    const id = ({assets, projects, templates, components})[row.kind].get(row.id);
    if (id) db.prepare('INSERT OR REPLACE INTO resource_metadata VALUES (?,?,?,?)').run(row.kind, id, row.category, row.tags);
  }
  for (const row of library.trash || []) if (projects.has(row.project_id)) db.prepare('INSERT OR IGNORE INTO project_trash VALUES (?,?)').run(projects.get(row.project_id), row.deleted);
  return {projects: created, counts: {...m.counts, brandRestored}};
}

function portableProject(folder, m, projectId) {
  const p = m.records.projects.find(item => item.id === projectId);
  if (!p) throw fail(404, 'Proyecto no encontrado en el respaldo.');
  const read = checkedReader(folder, m), d = parse(read(p.file)), assets = new Map(m.records.assets.map(item => [item.id, item]));
  const legacyLogo = m.files.find(item => [ARCHIVED_BUILTIN_LOGO, LEGACY_BUILTIN_LOGO].includes(item.path));
  const currentLogo = m.files.find(item => item.path === BUILTIN_LOGO);
  for (const page of Core.projectPages(d)) for (const layer of page.layers) for (const key of ['src', 'originalSrc']) {
    const assetId = ASSET_ID.exec(layer[key] || '')?.[1];
    if (assetId) {
      const asset = assets.get(assetId);
      layer[key] = `data:${asset.mime};base64,${read(asset.file).toString('base64')}`;
    } else {
      const path = bundledLogoPath(layer[key]);
      const logo = path === archivedLogoUrl ? legacyLogo : currentLogo;
      if (path && logo) layer[key] = 'data:image/png;base64,' + read(logo.path).toString('base64');
    }
  }
  return {id: p.id, name: d.name, document: d};
}

module.exports = {restoreRows, portableProject};
