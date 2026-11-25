// Vista previa y exportación desde el MCP: usan /api/processing (el motor de
// exportación aislado de la app), esperan con plazo y nunca sobrescriben archivos.
import { writeFile, stat, readdir } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

export const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'application/pdf': 'pdf', 'image/svg+xml': 'svg', 'application/zip': 'zip' };
const FINAL = ['completed', 'failed', 'cancelled'];

// Espera a que el proceso termine o venza waitMs; devuelve su último estado.
export async function waitProcess(backend, id, signal, waitMs, pollingMs = 400) {
  const deadline = performance.now() + waitMs;
  let job = await backend.request('/processing/' + id, 'GET', undefined, signal);
  while (!FINAL.includes(job.status) && performance.now() < deadline) {
    await sleep(Math.min(pollingMs, Math.max(1, deadline - performance.now())), undefined, { signal });
    job = await backend.request('/processing/' + id, 'GET', undefined, signal);
  }
  return job;
}

// Exporta la revisión guardada del proyecto (el servidor exige que coincida).
export async function submitExport(backend, { projectId, format, pageIds, scale, maxDimension, quality, directory }, signal) {
  // La carpeta se comprueba antes de exportar: un error de ruta no deja procesos huérfanos.
  if (directory !== undefined) await checkDirectory(directory);
  const project = await backend.request('/projects/' + projectId, 'GET', undefined, signal);
  const body = { kind: 'export', format, projectId, revision: project.revision };
  for (const [key, value] of Object.entries({ pageIds, scale, maxDimension, quality })) if (value !== undefined) body[key] = value;
  const job = await backend.request('/processing', 'POST', body, signal);
  return { job, project };
}

const safeName = value => String(value || 'diseño').normalize('NFKD').replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'diseno';

// Guarda el archivo en una carpeta existente que el usuario indicó; nunca
// sobrescribe. Si el archivo de ese proceso ya está ahí, lo devuelve (idempotente).
export async function checkDirectory(directory) {
  if (!path.isAbsolute(directory)) throw new Error('directory debe ser una ruta absoluta.');
  const info = await stat(directory).catch(() => null);
  if (!info?.isDirectory()) throw new Error('La carpeta de destino no existe.');
}
export async function saveTo(directory, baseName, processId, { bytes, mime }) {
  await checkDirectory(directory);
  const suffix = `-${processId.slice(0, 8)}.${EXTENSIONS[mime] || 'bin'}`;
  const existing = (await readdir(directory)).find(name => name.endsWith(suffix));
  if (existing) return { file: path.join(directory, existing), alreadySaved: true };
  const file = path.join(directory, safeName(baseName) + suffix);
  await writeFile(file, bytes, { flag: 'wx' });
  return { file };
}

// Resultado de un proceso para el agente: estado y, si se pidió, el archivo guardado.
export async function processResult(backend, job, { directory, name }, signal) {
  const result = { processId: job.id, status: job.status, ...(job.message ? { message: job.message } : {}), ...(job.mime ? { mime: job.mime, bytes: job.bytes } : {}) };
  if (job.status === 'completed' && directory) Object.assign(result, await saveTo(directory, name, job.id, await backend.binary('/processing/' + job.id + '/content', signal)));
  if (!FINAL.includes(job.status)) result.instruction = 'Sigue en proceso: consulta unes_get_process con este processId; no repitas la exportación.';
  return result;
}
