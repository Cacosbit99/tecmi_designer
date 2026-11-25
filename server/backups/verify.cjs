'use strict';
// Verificación completa de un respaldo: hashes de todos los archivos, recursos,
// proyectos, historial, tipografías, marca y metadatos. Es CPU y disco intensiva;
// el servicio la ejecuta en un worker cuando puede.
const Core = require('../../dist/core.js');
const {isBundledLogo} = require('../brand.cjs');
const {UUID, ASSET_ID, text, parse, sha, contentType, references, fail} = require('./common.cjs');
const {manifestAt, checkedReader} = require('./manifest.cjs');

const FONT_MAGIC = {ttf: '00010000', otf: '4f54544f', woff: '774f4646', woff2: '774f4632'};

function verifyLibrary(library) {
  if (!library || !Array.isArray(library.folders) || library.folders.length > 10000) throw fail(400, 'Las carpetas del respaldo no son válidas.');
  const folderIds = new Set(), folderNames = new Set();
  for (const f of library.folders) {
    if (!UUID.test(f.id) || !text(f.name, 80) || !f.name.trim() || folderIds.has(f.id) || folderNames.has(f.name)) throw fail(400, 'Las carpetas del respaldo no son válidas.');
    folderIds.add(f.id);
    folderNames.add(f.name);
  }
  return folderIds;
}

function verifyBrand(library, m, assetIds) {
  const fontKnown = font => Core.fonts.includes(font) || m.records.fonts.some(f => f.family === font);
  if (library.brand) {
    const b = library.brand;
    if (!text(b.name, 80) || !Array.isArray(b.colors) || b.colors.length < 1 || b.colors.length > 10 || !b.colors.every(c => /^#[a-f0-9]{6}$/i.test(c)) || !fontKnown(b.font) || typeof b.logo !== 'string') {
      throw fail(400, 'La marca del respaldo no es válida.');
    }
    if (!isBundledLogo(b.logo) && !/^data:image\/(png|jpeg|webp);base64,/.test(b.logo)) {
      if (!assetIds.has(ASSET_ID.exec(b.logo)?.[1])) throw fail(400, 'Falta el logotipo de marca en el respaldo.');
    }
  }
  if (library.brandKits) {
    const k = library.brandKits;
    if (!Array.isArray(k.items) || !k.items.length || k.items.length > 200 || new Set(k.items.map(b => b.id)).size !== k.items.length || !k.items.some(b => b.id === k.activeId)) {
      throw fail(400, 'Los kits de marca del respaldo no son válidos.');
    }
    for (const b of k.items) {
      if (!b || typeof b.id !== 'string' || b.id.length > 60 || !text(b.name, 80) || !Array.isArray(b.colors) || !b.colors.length || b.colors.length > 10 || b.colors.some(c => !/^#[a-f0-9]{6}$/i.test(c)) || !fontKnown(b.font)) {
        throw fail(400, 'Un kit de marca del respaldo no es válido.');
      }
      if (!isBundledLogo(b.logo) && !assetIds.has(ASSET_ID.exec(b.logo || '')?.[1])) throw fail(400, 'Falta un logo de los kits de marca.');
    }
  }
}

function verifyMetadata(library, projectRevisions) {
  if (library.trash !== undefined && (!Array.isArray(library.trash) || library.trash.length > 10000 || library.trash.some(r => !projectRevisions.has(r.project_id) || typeof r.deleted !== 'string' || !Number.isFinite(Date.parse(r.deleted))))) {
    throw fail(400, 'La papelera del respaldo no es válida.');
  }
  if (library.metadata !== undefined && (!Array.isArray(library.metadata) || library.metadata.length > 100000 || library.metadata.some(r => !['assets', 'projects', 'templates', 'components'].includes(r.kind) || !UUID.test(r.id) || !text(r.category, 60) || typeof r.tags !== 'string' || r.tags.length > 2000))) {
    throw fail(400, 'La clasificación del respaldo no es válida.');
  }
  for (const r of library.metadata || []) {
    let tags;
    try { tags = JSON.parse(r.tags); } catch { throw fail(400, 'Etiquetas de respaldo no válidas.'); }
    if (!Array.isArray(tags) || tags.length > 24 || tags.some(t => !text(t, 40))) throw fail(400, 'Etiquetas de respaldo no válidas.');
  }
}

function verifyFolder(folder) {
  const m = manifestAt(folder), read = checkedReader(folder, m);
  for (const file of m.files) read(file.path);
  const library = parse(read('library.json'));
  const folderIds = verifyLibrary(library);

  const assetIds = new Set(m.records.assets.map(a => a.id));
  for (const a of m.records.assets) {
    const bytes = read(a.file);
    if (!text(a.name, 200) || !Number.isSafeInteger(a.size) || a.size !== bytes.length || a.size < 1 || a.size > 15 * 1024 * 1024 || a.hash !== sha(bytes) || !contentType(bytes, a.mime) || a.folder && !folderIds.has(a.folder)) {
      throw fail(400, 'El respaldo contiene un recurso no válido.');
    }
  }
  const projectRevisions = new Map(m.records.projects.map(p => [p.id, p.revision]));
  for (const p of m.records.projects) {
    if (!text(p.name, 150) || !['draft', 'in_progress', 'completed'].includes(p.status) || !Number.isSafeInteger(p.revision) || p.revision < 1) throw fail(400, 'El catálogo de proyectos no es válido.');
    references(parse(read(p.file)), assetIds);
  }
  for (const v of m.records.versions) {
    if (!projectRevisions.has(v.projectId) || !Number.isSafeInteger(v.revision) || v.revision < 1 || v.revision > projectRevisions.get(v.projectId)) {
      throw fail(400, 'El historial del respaldo no es válido: una revisión supera la versión actual de su proyecto.');
    }
    references(parse(read(v.file)), assetIds);
  }
  for (const key of ['templates', 'components']) for (const item of m.records[key]) {
    const d = parse(read(item.file));
    references(d, assetIds);
    if (key === 'components' && (d.pages?.length || !d.layers.length)) throw fail(400, 'Un componente del respaldo no es válido.');
  }
  for (const font of m.records.fonts) {
    const f = parse(read(font.file));
    if (!f || !/^UnesFont_[a-f0-9]{64}$/.test(font.family) || f.family !== font.family || !text(f.name, 100) || !Core.validFontSource(f.source)) throw fail(400, 'El respaldo contiene una tipografía no válida.');
    const bytes = Buffer.from(f.source.split(',')[1], 'base64'), kind = f.source.slice(10, f.source.indexOf(';'));
    if (bytes.length < 12 || bytes.length > 5 * 1024 * 1024 || bytes.subarray(0, 4).toString('hex') !== FONT_MAGIC[kind] || font.family !== 'UnesFont_' + sha(bytes)) {
      throw fail(400, 'La tipografía del respaldo no supera la verificación.');
    }
  }
  verifyBrand(library, m, assetIds);
  verifyMetadata(library, projectRevisions);
  return {manifest: m, library, read};
}

module.exports = {verifyFolder};
