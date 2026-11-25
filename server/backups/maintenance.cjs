'use strict';
// Mantenimiento de la carpeta de respaldos: barrido de temporales abandonados y
// retención de respaldos automáticos. Nunca borra respaldos manuales, importados
// ni los de seguridad previos a una restauración.
const fs = require('node:fs');
const {join, resolve} = require('node:path');
const {ID} = require('./common.cjs');

const STALE_MS = 10 * 60 * 1000;

// Borra carpetas `.pending-*` de respaldos interrumpidos (cierre o apagón).
// Solo las antiguas: una recién creada puede pertenecer a otro proceso.
function sweepPending(base, {now = Date.now(), staleMs = STALE_MS} = {}) {
  const removed = [];
  for (const entry of fs.readdirSync(base, {withFileTypes: true})) {
    if (!entry.isDirectory() || entry.isSymbolicLink() || !entry.name.startsWith('.pending-')) continue;
    const folder = join(base, entry.name), stat = fs.lstatSync(folder, {throwIfNoEntry: false});
    if (!stat || now - stat.mtimeMs < staleMs) continue;
    fs.rmSync(folder, {recursive: true, force: true});
    removed.push(entry.name);
  }
  return removed;
}

// Conserva los `keep` respaldos automáticos válidos más recientes. Los archivos
// enlazados desde respaldos más nuevos siguen vivos: un enlace duro no depende
// de la carpeta original.
function pruneAutomatic(base, items, keep) {
  if (!Number.isSafeInteger(keep) || keep < 1) return [];
  const removed = [];
  for (const item of items.filter(i => i.reason === 'automatic' && !i.invalid).slice(keep)) {
    if (!ID.test(item.id)) continue;
    const folder = resolve(base, item.id), stat = fs.lstatSync(folder, {throwIfNoEntry: false});
    if (!stat || !stat.isDirectory() || stat.isSymbolicLink()) continue;
    fs.rmSync(folder, {recursive: true, force: true});
    removed.push(item.id);
  }
  return removed;
}

module.exports = {sweepPending, pruneAutomatic, STALE_MS};
