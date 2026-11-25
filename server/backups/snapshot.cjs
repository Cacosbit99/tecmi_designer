'use strict';
const {logoUrl, archivedLogoUrl} = require('../brand.cjs');
// Construcción de un respaldo en una carpeta temporal. Funciona igual con la
// conexión principal (dentro de su transacción) y con la conexión de solo lectura
// del worker (dentro de un BEGIN que fija la instantánea WAL).
const fs = require('node:fs');
const {resolve, join} = require('node:path');
const {createHash} = require('node:crypto');
const {FORMAT, VERSION, BUILTIN_LOGO, ARCHIVED_BUILTIN_LOGO, MAX_FILE, MAX_TOTAL, sha, jsonBytes, compactBytes, safePath, writeDurable, fail} = require('./common.cjs');
const {manifestAt, metadata} = require('./manifest.cjs');
const {verifyFolder} = require('./verify.cjs');

const EXTENSIONS = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'video/mp4': 'mp4'};
const FINGERPRINT_QUERIES = [
  'SELECT id,name,revision,updated,status FROM projects ORDER BY id',
  'SELECT id,name,mime,size,hash,created,folder FROM assets ORDER BY id',
  'SELECT * FROM fonts ORDER BY family',
  'SELECT * FROM folders ORDER BY id',
  'SELECT * FROM templates ORDER BY id',
  'SELECT * FROM components ORDER BY id',
  'SELECT * FROM project_trash ORDER BY project_id',
  'SELECT * FROM resource_metadata ORDER BY kind,id',
  "SELECT key,value FROM settings WHERE key IN ('brand','brand_kits')"
];

// Huella de los datos respaldables: evita respaldos automáticos repetidos.
function fingerprint(db) {
  const hash = createHash('sha256');
  for (const query of FINGERPRINT_QUERIES) {
    hash.update(query);
    for (const row of db.prepare(query).iterate()) hash.update(JSON.stringify(row));
  }
  return hash.digest('hex');
}

// Sincroniza una carpeta cuando el sistema lo permite (Windows no deja abrir
// directorios para fsync; ahí el renombrado ya es atómico en NTFS).
function syncDirectory(folder) {
  let fd;
  try { fd = fs.openSync(folder, 'r'); fs.fsyncSync(fd); } catch { /* no disponible en esta plataforma */ } finally { if (fd !== undefined) fs.closeSync(fd); }
}

// Datos del respaldo anterior para reutilizar archivos idénticos con enlaces duros.
function previousFiles(folder) {
  if (!folder) return null;
  try {
    const m = manifestAt(folder);
    return {folder, files: new Map(m.files.map(f => [f.path, f]))};
  } catch {
    return null;
  }
}

function writeSnapshot({db, temporary, id, created, reason, root, previous}) {
  const m = {format: FORMAT, version: VERSION, id, created, reason, fingerprint: fingerprint(db), counts: {}, records: {projects: [], versions: [], assets: [], fonts: [], templates: [], components: []}, files: []};
  const stats = {linked: 0, written: 0};
  const folders = new Set();

  function target(name) {
    const file = safePath(temporary, name), parent = resolve(file, '..');
    if (!folders.has(parent)) { fs.mkdirSync(parent, {recursive: true}); folders.add(parent); }
    return file;
  }
  // Enlaza el archivo del respaldo anterior si es idéntico (mismo hash y tamaño).
  function link(name, digest, size) {
    const prior = previous?.files.get(name);
    if (!prior || prior.sha256 !== digest || prior.bytes !== size) return false;
    try {
      const source = safePath(previous.folder, name), stat = fs.lstatSync(source, {throwIfNoEntry: false});
      if (!stat || !stat.isFile() || stat.size !== size) return false;
      fs.linkSync(source, target(name));
    } catch {
      return false;
    }
    m.files.push({path: name, bytes: size, sha256: digest});
    stats.linked++;
    return true;
  }
  function put(name, bytes) {
    if (bytes.length > MAX_FILE) throw fail(413, 'Un archivo del respaldo supera 64 MB.');
    const digest = sha(bytes);
    if (link(name, digest, bytes.length)) return;
    writeDurable(target(name), bytes);
    m.files.push({path: name, bytes: bytes.length, sha256: digest});
    stats.written++;
  }

  for (const row of db.prepare('SELECT * FROM projects ORDER BY id').iterate()) {
    const file = `projects/${row.id}.json`;
    put(file, compactBytes(JSON.parse(row.document)));
    const {document, ...record} = row;
    m.records.projects.push({...record, file});
  }
  for (const row of db.prepare('SELECT * FROM versions ORDER BY project_id,revision').iterate()) {
    const file = `versions/${row.project_id}/${row.revision}.json`;
    put(file, compactBytes(JSON.parse(row.document)));
    m.records.versions.push({projectId: row.project_id, revision: row.revision, created: row.created, file});
  }
  // Los recursos se leen sin su contenido: solo se carga el BLOB si no hay copia idéntica.
  const content = db.prepare('SELECT content FROM assets WHERE id=?');
  for (const row of db.prepare('SELECT id,name,mime,size,hash,created,folder FROM assets ORDER BY id').iterate()) {
    const extension = EXTENSIONS[row.mime];
    if (!extension) throw fail(400, 'Un recurso tiene un formato incompatible con el respaldo.');
    const file = `assets/${row.id}.${extension}`;
    if (!link(file, row.hash, row.size)) put(file, Buffer.from(content.get(row.id).content));
    m.records.assets.push({...row, file});
  }
  for (const row of db.prepare('SELECT * FROM fonts ORDER BY family').iterate()) {
    const file = `fonts/${row.family}.json`;
    put(file, compactBytes(row));
    m.records.fonts.push({family: row.family, file});
  }
  for (const key of ['templates', 'components']) for (const row of db.prepare(`SELECT * FROM ${key} ORDER BY id`).iterate()) {
    const file = `${key}/${row.id}.json`;
    put(file, compactBytes(JSON.parse(row.document)));
    const {document, ...record} = row;
    m.records[key].push({...record, file});
  }
  const brand = db.prepare("SELECT value FROM settings WHERE key='brand'").get();
  put('library.json', jsonBytes({
    folders: db.prepare('SELECT * FROM folders ORDER BY id').all(),
    brand: brand ? JSON.parse(brand.value) : null,
    brandKits: JSON.parse(db.prepare("SELECT value FROM settings WHERE key='brand_kits'").get()?.value || 'null'),
    trash: db.prepare('SELECT * FROM project_trash ORDER BY project_id').all(),
    metadata: db.prepare('SELECT * FROM resource_metadata ORDER BY kind,id').all()
  }));
  if (root) {
    for (const [resource, file] of [[logoUrl, BUILTIN_LOGO], [archivedLogoUrl, ARCHIVED_BUILTIN_LOGO]]) {
      const logo = join(root, resource);
      if (fs.existsSync(logo)) put(file, fs.readFileSync(logo));
    }
  }
  for (const [key, records] of Object.entries(m.records)) m.counts[key] = records.length;
  if (m.files.reduce((sum, f) => sum + f.bytes, 0) > MAX_TOTAL) throw fail(413, 'El respaldo supera 20 GB.');
  return {manifest: m, stats, folders};
}

// Escribe los datos, el manifiesto y el control, sincroniza y verifica la carpeta
// temporal completa. `snapshot` ejecuta writeSnapshot dentro de la transacción
// adecuada. Si un archivo enlazado del respaldo anterior resulta dañado, repite
// sin enlaces para no heredar el daño.
function buildFolder({snapshot, temporary, id, created, reason, root, label, notes, requestId, previousFolder}) {
  const attempt = previous => {
    fs.mkdirSync(temporary);
    try {
      const {manifest: m, stats, folders} = snapshot(db => writeSnapshot({db, temporary, id, created, reason, root, previous}));
      writeDurable(join(temporary, 'manifest.json'), jsonBytes(m));
      const control = {label: label || `Respaldo ${created.slice(0, 10)}`, notes};
      if (requestId) control.requestId = requestId;
      writeDurable(join(temporary, 'control.json'), jsonBytes(control));
      for (const folder of folders) syncDirectory(folder);
      syncDirectory(temporary);
      verifyFolder(temporary);
      return {manifest: m, stats, metadata: metadata(m, temporary)};
    } catch (error) {
      fs.rmSync(temporary, {recursive: true, force: true});
      throw error;
    }
  };
  const previous = previousFiles(previousFolder);
  try {
    return attempt(previous);
  } catch (error) {
    if (!previous || error.status === 413) throw error;
    return attempt(null);
  }
}

module.exports = {fingerprint, writeSnapshot, buildFolder, syncDirectory};
