'use strict';
// Copia de carpetas de respaldo verificadas (exportar a otra carpeta o importar
// a la biblioteca). Nunca sobrescribe: escribe en temporal y renombra al final.
const fs = require('node:fs');
const {resolve, join} = require('node:path');
const {randomUUID} = require('node:crypto');
const {jsonBytes, safePath, writeDurable} = require('./common.cjs');
const {checkedReader, controlAt} = require('./manifest.cjs');
const {syncDirectory} = require('./snapshot.cjs');

// El requestId identifica una orden en esta biblioteca; no viaja con la copia.
const portableControl = folder => { const {requestId, ...control} = controlAt(folder); return control; };

function copyInto(source, m, temporary, manifest) {
  const read = checkedReader(source, m);
  for (const file of m.files) {
    const destination = safePath(temporary, file.path);
    fs.mkdirSync(resolve(destination, '..'), {recursive: true});
    writeDurable(destination, read(file.path));
  }
  writeDurable(join(temporary, 'manifest.json'), jsonBytes(manifest));
  writeDurable(join(temporary, 'control.json'), jsonBytes(portableControl(source)));
  syncDirectory(temporary);
}

function copyFolder({source, m, parent, target, manifest = m, prefix}) {
  const temporary = join(parent, prefix + randomUUID());
  fs.mkdirSync(temporary);
  try {
    copyInto(source, m, temporary, manifest);
    fs.renameSync(temporary, target);
  } catch (error) {
    fs.rmSync(temporary, {recursive: true, force: true});
    throw error;
  }
}

module.exports = {copyFolder};
