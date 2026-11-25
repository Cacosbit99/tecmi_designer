// Aplicación de una orden MCP en el editor: reclamar, aplicar, guardar y
// confirmar. Si el guardado falla después de aplicar, el lienzo se revierte con
// Deshacer antes del ack negativo: así el agente no ve un fallo mientras el
// autoguardado persiste el cambio (y no duplica capas al reintentar).
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.UnesAutomationBridge = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  async function apply(job, {editor: E, backend: A, store: S, clientId}) {
    const ack = body => A.request('/automation/commands/' + job.requestId + '/ack', 'POST', {clientId, ...body});
    let applied = false, saved = false;
    try {
      if (!await S.flush()) throw Error('Conserva primero tus cambios pendientes.');
      const claim = await A.request('/automation/commands/' + job.requestId + '/claim', 'POST', {clientId, revision: S.current.revision});
      if (S.current.id !== job.projectId || S.current.revision !== claim.expectedRevision) throw Error('El proyecto cambió antes de aplicar el comando.');
      E.applyDocument(claim.document);
      applied = true;
      if (!await S.flush()) throw Error('No se pudo guardar el cambio MCP en el servidor; se deshizo en el lienzo.');
      saved = true;
      await ack({success: true, revision: S.current.revision});
      E.toast('Cambio MCP aplicado. Puedes usar Deshacer.');
      return {status: 'completed'};
    } catch (error) {
      if (saved) {
        // El servidor ya tiene el documento: reconcilia el ack por hash.
        E.toast('Cambio guardado; el MCP comprobará la confirmación.');
        return {status: 'saved-unconfirmed'};
      }
      let reverted = false;
      if (applied) { try { reverted = E.undo?.() === true; } catch { reverted = false; } }
      try { await ack({success: false, message: error.message}); } catch { /* el servidor reconcilia por plazo */ }
      E.toast(error.message || 'No se pudo completar el comando MCP.');
      return {status: 'failed', applied, reverted, message: error.message};
    }
  }

  return {apply};
});
