'use strict';
// Órdenes MCP persistidas en SQLite (tabla automation_commands, migración 2).
// Sobreviven a reinicios del servidor, así que unes_get_command puede responder
// por una orden ambigua y un requestId no se vuelve a ejecutar durante la
// retención (72 h por defecto).
//
// Las operaciones solo se guardan mientras la orden está en cola; al
// reclamarla o terminarla se borran para no retener base64 pesado.

const COLUMNS = ['request_id', 'fingerprint', 'project_id', 'expected_revision', 'status', 'client_id', 'operations', 'document_hash', 'revision', 'result', 'message', 'failure', 'created', 'claimed_at', 'finished'];

function toRow(job) {
  return [
    job.requestId, job.fingerprint, job.projectId, job.expectedRevision, job.status, job.clientId ?? null,
    job.operations ? JSON.stringify(job.operations) : null, job.documentHash ?? null, job.revision ?? null,
    job.result ? JSON.stringify(job.result) : null, job.message ?? null, job.failure ?? null,
    job.created, job.claimedAt ?? null, job.finished ?? null
  ];
}

function fromRow(row) {
  if (!row) return null;
  const job = {
    requestId: row.request_id, fingerprint: row.fingerprint, projectId: row.project_id,
    expectedRevision: row.expected_revision, status: row.status, created: row.created
  };
  if (row.client_id) job.clientId = row.client_id;
  if (row.operations) job.operations = JSON.parse(row.operations);
  if (row.document_hash) job.documentHash = row.document_hash;
  if (row.revision !== null) job.revision = row.revision;
  if (row.result) job.result = JSON.parse(row.result);
  if (row.message) job.message = row.message;
  if (row.failure) job.failure = row.failure;
  if (row.claimed_at !== null) job.claimedAt = row.claimed_at;
  if (row.finished !== null) job.finished = row.finished;
  return job;
}

function createCommandStore(db) {
  const placeholders = COLUMNS.map(() => '?').join(',');
  const statements = {
    get: db.prepare('SELECT * FROM automation_commands WHERE request_id=?'),
    insert: db.prepare(`INSERT INTO automation_commands(${COLUMNS.join(',')}) VALUES (${placeholders})`),
    save: db.prepare(`UPDATE automation_commands SET ${COLUMNS.slice(1).map(c => c + '=?').join(',')} WHERE request_id=?`),
    active: db.prepare("SELECT * FROM automation_commands WHERE status IN ('queued','processing') ORDER BY created"),
    countActive: db.prepare("SELECT COUNT(*) AS n FROM automation_commands WHERE status IN ('queued','processing')"),
    purge: db.prepare("DELETE FROM automation_commands WHERE status NOT IN ('queued','processing') AND COALESCE(finished,created)<?")
  };
  return {
    get: id => fromRow(statements.get.get(id)),
    insert: job => { statements.insert.run(...toRow(job)); return job; },
    save: job => { const [id, ...rest] = toRow(job); statements.save.run(...rest, id); return job; },
    active: () => statements.active.all().map(fromRow),
    countActive: () => statements.countActive.get().n,
    purge: before => Number(statements.purge.run(before).changes)
  };
}

module.exports = {createCommandStore};
