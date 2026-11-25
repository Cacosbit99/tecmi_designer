'use strict';
// Errores de automatización con datos que un agente puede usar para decidir el
// siguiente paso: qué falló (code), en qué operación (opIndex) y si puede
// reenviar el mismo comando (retryable) o debe preparar uno nuevo.

const DEFAULT_CODES = {400: 'invalid_command', 403: 'forbidden', 404: 'not_found', 409: 'conflict', 429: 'too_many_commands'};

function automationError(status, message, details = {}) {
  const error = new Error(message);
  error.status = status;
  error.details = {code: details.code || DEFAULT_CODES[status] || 'error', retryable: details.retryable === true};
  for (const key of ['opIndex', 'opType', 'field']) if (details[key] !== undefined) error.details[key] = details[key];
  return error;
}

// Convierte cualquier excepción de una operación en un error 400 con su índice.
// Los fallos internos (TypeError, ReferenceError…) no exponen su mensaje crudo.
function operationError(error, opIndex, opType) {
  const internal = !error.status && (error instanceof TypeError || error instanceof ReferenceError || error instanceof RangeError);
  const message = internal ? 'La operación no es válida para este documento.' : error.message;
  return automationError(error.status || 400, message, {code: error.details?.code || 'invalid_operation', opIndex, opType, field: error.details?.field});
}

module.exports = {automationError, operationError};
