'use strict';
// Lectura y validación del manifiesto y del archivo de control de un respaldo.
const {FORMAT, LEGACY_FORMAT, VERSION, BUILTIN_LOGO, ARCHIVED_BUILTIN_LOGO, LEGACY_BUILTIN_LOGO, ID, UUID, MAX_FILE, MAX_TOTAL, MAX_MANIFEST, REASONS, text, parse, safePath, regularFile, sha, fail} = require('./common.cjs');

const KINDS = ['projects', 'versions', 'assets', 'fonts', 'templates', 'components'];

function expectedFile(kind, row, format) {
  if (kind === 'versions') return row.file === `versions/${row.projectId}/${row.revision}.json`;
  if (kind === 'fonts') return row.file === `fonts/${row.family}.json`;
  if (['projects', 'templates', 'components'].includes(kind)) return row.file === `${kind}/${row.id}${format === LEGACY_FORMAT ? '.unes' : ''}.json`;
  return new RegExp(`^assets/${row.id}\\.(png|jpg|webp|mp4)$`).test(row.file);
}

function manifestAt(folder) {
  const m = parse(regularFile(folder, 'manifest.json', MAX_MANIFEST));
  if (!m || ![FORMAT, LEGACY_FORMAT].includes(m.format) || m.version !== VERSION || !ID.test(m.id) || !text(m.created, 40) || !REASONS.includes(m.reason) ||
    !Array.isArray(m.files) || m.files.length > 100000 || !m.records || !m.counts) {
    throw fail(400, 'El manifiesto del respaldo no es compatible.');
  }
  const names = new Set();
  let total = 0;
  for (const file of m.files) {
    if (!file) throw fail(400, 'El manifiesto contiene un archivo no válido.');
    safePath(folder, file.path);
    const key = file.path.toLowerCase();
    if (names.has(key) || !Number.isSafeInteger(file.bytes) || file.bytes < 0 || file.bytes > MAX_FILE || !/^[a-f0-9]{64}$/.test(file.sha256)) {
      throw fail(400, 'El manifiesto contiene un archivo no válido.');
    }
    names.add(key);
    total += file.bytes;
  }
  if (total > MAX_TOTAL) throw fail(400, 'El respaldo supera el límite de tamaño.');
  for (const key of KINDS) if (!Array.isArray(m.records[key]) || m.records[key].length > 100000) throw fail(400, 'El catálogo del respaldo no es válido.');

  const claimed = new Set(['library.json']);
  for (const [kind, records] of Object.entries(m.records)) {
    if (!KINDS.includes(kind)) throw fail(400, 'El catálogo contiene una sección desconocida.');
    const identities = new Set();
    for (const row of records) {
      if (!row || !text(row.file, 240) || !names.has(row.file.toLowerCase()) || claimed.has(row.file)) throw fail(400, 'El catálogo contiene una referencia de archivo no válida.');
      claimed.add(row.file);
      const identity = kind === 'versions' ? row.projectId + ':' + row.revision : kind === 'fonts' ? row.family : row.id;
      if (typeof identity !== 'string' || identities.has(identity)) throw fail(400, 'El catálogo tiene identificadores repetidos.');
      identities.add(identity);
      if (kind !== 'fonts' && kind !== 'versions' && !UUID.test(row.id)) throw fail(400, 'El catálogo contiene un identificador no válido.');
      if (!expectedFile(kind, row, m.format)) throw fail(400, 'El catálogo contiene una ubicación de archivo no válida.');
    }
  }
  if (!names.has('library.json')) throw fail(400, 'Falta la biblioteca del respaldo.');
  const builtins = m.format === LEGACY_FORMAT ? [LEGACY_BUILTIN_LOGO] : [BUILTIN_LOGO, ARCHIVED_BUILTIN_LOGO];
  for (const file of m.files) if (!claimed.has(file.path) && !builtins.includes(file.path)) throw fail(400, 'El respaldo contiene un archivo fuera del catálogo.');
  for (const [kind, records] of Object.entries(m.records)) if (m.counts[kind] !== records.length) throw fail(400, 'Las cantidades del respaldo no coinciden con su catálogo.');
  return m;
}

function controlAt(folder) {
  try {
    const value = parse(regularFile(folder, 'control.json', 64 * 1024));
    const control = {label: text(value.label, 150) ? value.label : '', notes: text(value.notes, 10000) ? value.notes : ''};
    if (UUID.test(value.requestId || '')) control.requestId = value.requestId;
    return control;
  } catch {
    return {label: '', notes: ''};
  }
}

function metadata(m, folder) {
  const {requestId, ...control} = controlAt(folder);
  return {id: m.id, created: m.created, reason: m.reason, counts: m.counts, bytes: m.files.reduce((sum, f) => sum + f.bytes, 0), ...control};
}

// Lector que solo entrega archivos del manifiesto y comprueba tamaño y hash.
function checkedReader(folder, m) {
  const files = new Map(m.files.map(file => [file.path, file]));
  return name => {
    const file = files.get(name);
    if (!file) throw fail(400, 'El respaldo hace referencia a un archivo sin verificar.');
    const bytes = regularFile(folder, name);
    if (bytes.length !== file.bytes || sha(bytes) !== file.sha256) throw fail(400, 'El respaldo cambió o está dañado: ' + name);
    return bytes;
  };
}

module.exports = {manifestAt, controlAt, metadata, checkedReader};
