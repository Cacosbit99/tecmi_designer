'use strict';
// Utilidades compartidas por los respaldos: límites, rutas seguras, lectura de
// archivos sin enlaces simbólicos y escritura duradera (fsync antes de cerrar).
const fs = require('node:fs');
const {resolve, join, sep} = require('node:path');
const {createHash} = require('node:crypto');
const Core = require('../../dist/core.js');
const {fail} = require('../database.cjs');
const {logoUrl, legacyLogoUrl, archivedLogoUrl, isBundledLogo} = require('../brand.cjs');

const FORMAT = 'tecmi-backup', LEGACY_FORMAT = 'unes-backup', VERSION = 1;
const BUILTIN_LOGO = 'builtin/' + logoUrl.split('/').pop();
const ARCHIVED_BUILTIN_LOGO = 'builtin/' + archivedLogoUrl.split('/').pop();
const LEGACY_BUILTIN_LOGO = 'builtin/' + legacyLogoUrl.split('/').pop();
const ID = /^backup-\d{8}-[a-f0-9-]{36}$/;
const UUID = /^[a-f0-9-]{36}$/;
const MAX_FILE = 64 * 1024 * 1024, MAX_TOTAL = 20 * 1024 * 1024 * 1024, MAX_MANIFEST = 16 * 1024 * 1024;
const REASONS = ['manual', 'automatic', 'before-restore', 'imported'];
const ASSET_ID = /^\/api\/assets\/([a-f0-9-]+)\/content$/;

const now = () => new Date().toISOString();
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
// Manifiesto y control se escriben legibles; los documentos, compactos.
const jsonBytes = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
const compactBytes = value => Buffer.from(JSON.stringify(value));
const text = (value, max) => typeof value === 'string' && value.length <= max;
const newId = () => 'backup-' + now().slice(0, 10).replaceAll('-', '') + '-' + require('node:crypto').randomUUID();

function parse(bytes) {
  try { return JSON.parse(bytes.toString('utf8')); } catch { throw fail(400, 'El respaldo contiene un archivo JSON no válido.'); }
}

function safePath(base, name) {
  if (typeof name !== 'string' || !name || name.length > 240 || name.includes('\\') || name.split('/').some(p => !p || p === '.' || p === '..' || !/^[a-zA-Z0-9._-]+$/.test(p))) {
    throw fail(400, 'El respaldo contiene una ruta no válida.');
  }
  const file = resolve(base, ...name.split('/'));
  if (!file.startsWith(resolve(base) + sep)) throw fail(400, 'El respaldo contiene una ruta fuera de su carpeta.');
  return file;
}

// Lee un archivo del respaldo rechazando enlaces simbólicos en cualquier tramo:
// una copia de respaldo nunca debe alcanzar otra carpeta.
function regularFile(base, name, limit = MAX_FILE) {
  const file = safePath(base, name);
  let current = resolve(base);
  for (const part of name.split('/')) {
    current = join(current, part);
    const stat = fs.lstatSync(current, {throwIfNoEntry: false});
    if (!stat || stat.isSymbolicLink()) throw fail(400, 'Falta un archivo del respaldo o contiene un enlace no permitido.');
  }
  const stat = fs.statSync(file);
  if (!stat.isFile() || stat.size > limit) throw fail(400, 'El respaldo contiene un archivo no permitido o demasiado grande.');
  return fs.readFileSync(file);
}

// Escribe y sincroniza con el disco antes de cerrar, para que un apagón no deje
// un archivo truncado dentro de una carpeta ya renombrada.
function writeDurable(file, bytes, flag = 'wx') {
  const fd = fs.openSync(file, flag);
  try {
    let offset = 0;
    while (offset < bytes.length) offset += fs.writeSync(fd, bytes, offset, bytes.length - offset);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

function contentType(bytes, mime) {
  return mime === 'image/png' && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
    mime === 'image/jpeg' && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ||
    mime === 'image/webp' && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' ||
    mime === 'video/mp4' && bytes.toString('ascii', 4, 8) === 'ftyp';
}

function references(document, assetIds) {
  if (!Core.validProject(document)) throw fail(400, 'El respaldo contiene un proyecto no válido.');
  for (const page of Core.projectPages(document)) for (const layer of page.layers) for (const src of [layer.src, layer.originalSrc]) {
    if (!src || src.startsWith('data:') || isBundledLogo(src)) continue;
    const id = ASSET_ID.exec(src)?.[1];
    if (!id || !assetIds.has(id)) throw fail(400, 'El respaldo contiene una referencia a un recurso que falta.');
  }
}

function remapDocument(document, assets) {
  for (const page of Core.projectPages(document)) for (const layer of page.layers) for (const key of ['src', 'originalSrc']) {
    const id = ASSET_ID.exec(layer[key] || '')?.[1];
    if (id) layer[key] = `/api/assets/${assets.get(id)}/content`;
  }
  return document;
}

module.exports = {
  FORMAT, LEGACY_FORMAT, VERSION, BUILTIN_LOGO, ARCHIVED_BUILTIN_LOGO, LEGACY_BUILTIN_LOGO, ID, UUID, MAX_FILE, MAX_TOTAL, MAX_MANIFEST, REASONS, ASSET_ID,
  now, sha, jsonBytes, compactBytes, text, newId, parse, safePath, regularFile, writeDurable, contentType, references, remapDocument, fail
};
