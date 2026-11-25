// Reglas puras del guardado del editor: comparación canónica de documentos,
// clasificación de errores ambiguos, claves de la copia local por proyecto y
// reconciliación con el servidor tras un 409 o un timeout. Sin DOM: se prueba en Node.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.UnesPersistence = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // JSON con claves ordenadas: dos documentos iguales dan el mismo texto aunque
  // el servidor o el editor hayan reordenado claves.
  function stableStringify(value) {
    if (Array.isArray(value)) return '[' + value.map(item => item === undefined ? 'null' : stableStringify(item)).join(',') + ']';
    if (value && typeof value === 'object') {
      return '{' + Object.keys(value).filter(key => value[key] !== undefined).sort()
        .map(key => JSON.stringify(key) + ':' + stableStringify(value[key])).join(',') + '}';
    }
    return JSON.stringify(value);
  }
  const sameDocument = (a, b) => stableStringify(a) === stableStringify(b);

  // Un fallo sin respuesta (red, timeout, cancelación) o un 5xx no dice si el
  // servidor guardó: hay que consultarlo antes de declarar un conflicto.
  function ambiguous(error) {
    if (!error) return false;
    if (error.name === 'AbortError' || error.name === 'TimeoutError') return true;
    return !error.status || error.status >= 500;
  }

  // Copia local por proyecto; los diseños aún sin id usan «draft».
  const localKey = id => id ? 'project:' + id : 'draft';
  const LEGACY_KEY = 'current';

  // Tras un 409 o un resultado ambiguo: si el servidor ya tiene exactamente lo
  // enviado, se adopta su revisión. Devuelve el registro o null.
  async function reconcile(request, id, snapshot) {
    if (!id) return null;
    let record;
    try { record = await request('/projects/' + id); } catch { return null; }
    return record && sameDocument(record.document, snapshot) ? record : null;
  }

  return {stableStringify, sameDocument, ambiguous, localKey, LEGACY_KEY, reconcile};
});
