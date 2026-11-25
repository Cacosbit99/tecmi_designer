import { test } from 'node:test';
import assert from 'node:assert/strict';
import { instructionFor } from '../tools.mjs';

const error = (status, details = {}) => Object.assign(new Error('x'), { status, details });

test('Un rechazo definitivo pide corregir y usar un requestId nuevo, sin consultar get_command', () => {
  const text = instructionFor(error(400, { code: 'invalid_operation', opIndex: 2 }));
  assert.match(text, /operación 2/);
  assert.match(text, /requestId nuevo/);
  assert.match(text, /no la encontrará/);
});

test('Un rechazo reintentable pide reenviar el mismo lote con el mismo requestId', () => {
  assert.match(instructionFor(error(409, { code: 'command_pending', retryable: true })), /mismo requestId/);
});

test('Un conflicto de requestId explica que ya se usó para otro lote', () => {
  assert.match(instructionFor(error(409, { code: 'request_id_conflict' })), /ya se usó/);
});

test('Un resultado ambiguo pide consultar unes_get_command y no cambiar de UUID', () => {
  for (const ambiguous of [error(undefined), error(500)]) assert.match(instructionFor(ambiguous), /unes_get_command/);
});
