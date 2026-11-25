'use strict';
// Registro de editores vivos. Cada ventana del editor envía un heartbeat; si
// deja de hacerlo durante `lease` ms se considera cerrada.
const {automationError} = require('./errors.cjs');
const {isUuid} = require('./util.cjs');

function validHeartbeat(input) {
  return input && isUuid(input.clientId) &&
    (input.projectId === null || isUuid(input.projectId)) &&
    (input.revision === null || Number.isInteger(input.revision) && input.revision >= 1) &&
    Array.isArray(input.selectionIds) && input.selectionIds.length <= 500 &&
    input.selectionIds.every(id => typeof id === 'string' && id.length <= 200);
}

function createEditorRegistry({now, lease = 12000}) {
  const editors = new Map();

  function prune() {
    for (const [id, editor] of editors) if (now() - editor.seen > lease) editors.delete(id);
  }

  function touch(input) {
    if (!validHeartbeat(input)) throw automationError(400, 'Contexto de editor no válido.', {code: 'invalid_heartbeat'});
    const editor = {
      clientId: input.clientId,
      projectId: input.projectId,
      revision: input.revision,
      selectionIds: input.selectionIds,
      pageId: typeof input.pageId === 'string' ? input.pageId.slice(0, 100) : null,
      busy: !!input.busy,
      seen: now()
    };
    editors.set(input.clientId, editor);
    return editor;
  }

  const list = () => { prune(); return [...editors.values()]; };
  const isAlive = clientId => { prune(); return editors.has(clientId); };
  const forProject = projectId => list().filter(e => e.projectId === projectId);

  return {prune, touch, list, isAlive, forProject};
}

module.exports = {createEditorRegistry};
