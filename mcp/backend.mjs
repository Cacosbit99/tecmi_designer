import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

const MAX_RESPONSE_BYTES = 64 * 1024 * 1024;
export const MAX_TOOL_BYTES = 4 * 1024 * 1024;

export function localOrigin(value) {
  if (!value) throw new Error('Configura TECMI_MCP_URL con el origen local de Tecmilenio Designer.');
  let url;
  try { url = new URL(value); } catch { throw new Error('TECMI_MCP_URL debe ser un origen HTTP local válido.'); }
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(url.hostname) ||
      !url.port || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('TECMI_MCP_URL solo admite http://127.0.0.1:PUERTO o http://localhost:PUERTO, sin ruta ni credenciales.');
  }
  return url.origin;
}

async function readJson(response) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('El backend no devolvió una respuesta JSON.');
  const chunks = []; let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) throw new Error('La respuesta del backend supera 64 MB.');
      chunks.push(value);
    }
  } catch (error) { await reader.cancel().catch(() => {}); throw error; }
  finally { reader.releaseLock(); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new Error('El backend local no devolvió JSON válido.'); }
}

export function withoutEmbeddedMedia(value, includeMedia = false) {
  if (Array.isArray(value)) return value.map(item => withoutEmbeddedMedia(item, includeMedia));
  if (!value || typeof value !== 'object') return value;
  const result = Object.create(null);
  for (const [key, entry] of Object.entries(value)) {
    if (/^(token|apiKey|accessToken|refreshToken|password|secret)$/i.test(key)) continue;
    if (!includeMedia && typeof entry === 'string' && entry.startsWith('data:')) {
      const marker = entry.indexOf(',');
      result[key + 'Metadata'] = { embedded: true, mime: entry.slice(5, marker).split(';')[0], omittedCharacters: entry.length };
    } else result[key] = withoutEmbeddedMedia(entry, includeMedia);
  }
  return result;
}

export function projectPages(document) {
  const first = { id: document.pageId || 'page-1', name: document.pageName || 'Página 1',
    width: document.width, height: document.height, background: document.background, layers: document.layers || [] };
  const pages = [first, ...(document.pages || [])];
  return document.pageOrder ? document.pageOrder.map(id => pages.find(page => page.id === id)).filter(Boolean) : pages;
}

export class UnesBackend {
  #token; #connecting;
  // resolveOrigin (opcional) vuelve a leer el puerto de la app: si Tecmilenio Designer
  // se reinició en otro puerto, el adaptador lo encuentra sin reiniciar el MCP.
  constructor(origin, { fetchImpl = fetch, requestTimeout = 10000, bulkTimeout = 60000, pollingMs = 250, resolveOrigin = null } = {}) {
    this.origin = localOrigin(origin); this.fetch = fetchImpl; this.requestTimeout = requestTimeout; this.bulkTimeout=bulkTimeout; this.pollingMs = pollingMs; this.resolveOrigin = resolveOrigin;
  }
  // Solo una conexión rechazada garantiza que la petición no llegó al servidor:
  // es lo único que se reintenta tras releer el puerto.
  static refused(error) {
    for (let cause = error; cause; cause = cause.cause) if (cause.code === 'ECONNREFUSED') return true;
    return false;
  }
  async #reachable(signal, run) {
    try { return await run(); }
    catch (error) {
      if (error.status || signal?.aborted || !UnesBackend.refused(error)) throw error;
      let next = null;
      if (this.resolveOrigin) { try { next = localOrigin(await this.resolveOrigin()); } catch { next = null; } }
      if (next && next !== this.origin) { this.origin = next; this.#token = null; return run(); }
      throw Object.assign(new Error('Tecmilenio Designer no está abierto (no responde en ' + this.origin + '). Ábrelo y vuelve a intentarlo.'), { details: { code: 'app_unavailable', retryable: true } });
    }
  }
  async #transport(path, method, body, signal, token) {
    // Listar o leer paquetes de contenido valida en frío todos los paquetes incluidos (~90 MB) la primera vez;
    // en equipos lentos supera los 10 s normales, así que usa el mismo margen que importar.
    const bulk=path.startsWith('/backups')||path==='/content-packs'||path.startsWith('/content-packs/');
    const timeout = AbortSignal.timeout(bulk?Math.max(this.requestTimeout,this.bulkTimeout):this.requestTimeout);
    const response = await this.fetch(this.origin + '/api' + path, {
      method, redirect: 'error', signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: { 'Content-Type': 'application/json', ...(token ? { 'X-UNES-Token': token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const data = await readJson(response);
    if (!response.ok) {
      // El backend añade code, retryable y opIndex para que el agente sepa qué corregir.
      const details = {};
      for (const key of ['code', 'retryable', 'opIndex', 'opType', 'field']) if (data[key] !== undefined) details[key] = data[key];
      throw Object.assign(new Error(String(data.message || 'Error del backend local.').slice(0, 500)), { status: response.status, details });
    }
    return data;
  }
  async #connect(signal) {
    if (this.#token) return this.#token;
    if (!this.#connecting) this.#connecting = (async () => {
      const session = await this.#transport('/session', 'GET', undefined, signal);
      if (session.storage !== 'sqlite' || session.mode !== 'local' || !/^[a-f0-9]{64}$/.test(session.token || '')) {
        throw new Error('El origen no corresponde al backend local de Tecmilenio Designer.');
      }
      this.#token = session.token; return this.#token;
    })().finally(() => { this.#connecting = null; });
    return this.#connecting;
  }
  async request(path, method = 'GET', body, signal) {
    if (!path.startsWith('/') || path.startsWith('//') || /[\\#]/.test(path)) throw new Error('Ruta interna no válida.');
    return this.#reachable(signal, async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        const token = await this.#connect(signal);
        try { return await this.#transport(path, method, body, signal, token); }
        catch (error) {
          // A rejected local session is checked before a mutation runs. Never retry an ambiguous mutation.
          if (error.status === 403 && attempt === 0) { this.#token = null; continue; }
          throw error;
        }
      }
    });
  }
  // Descarga un archivo binario (resultado de exportación) con el token local.
  async binary(path, signal, maxBytes = MAX_RESPONSE_BYTES) {
    if (!path.startsWith('/') || path.startsWith('//') || /[\\#]/.test(path)) throw new Error('Ruta interna no válida.');
    return this.#reachable(signal, async () => {
      const token = await this.#connect(signal), timeout = AbortSignal.timeout(Math.max(this.requestTimeout, this.bulkTimeout));
      const response = await this.fetch(this.origin + '/api' + path, { method: 'GET', redirect: 'error', signal: signal ? AbortSignal.any([signal, timeout]) : timeout, headers: { 'X-UNES-Token': token } });
      if (!response.ok) {
        const data = await readJson(response).catch(() => ({}));
        throw Object.assign(new Error(String(data.message || 'No se pudo descargar el archivo.').slice(0, 500)), { status: response.status });
      }
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > maxBytes) throw new Error('El archivo supera el límite de descarga.');
      return { bytes, mime: (response.headers.get('content-type') || 'application/octet-stream').split(';')[0] };
    });
  }
  async command(input, signal, waitMs = 10000) {
    const requestId = input.requestId || randomUUID();
    let result;
    try { result = await this.request('/automation/commands', 'POST', { ...input, requestId }, signal); }
    catch (error) { throw Object.assign(error, { requestId }); }
    const deadline = performance.now() + Math.max(0, Math.min(10000, waitMs));
    while (['queued', 'processing'].includes(result.status) && performance.now() < deadline) {
      const remaining = deadline - performance.now();
      try { await sleep(Math.min(this.pollingMs, remaining), undefined, { signal }); }
      catch(error){throw Object.assign(error,{requestId});}
      if (performance.now() >= deadline) break;
      try {
        const pollTimeout = AbortSignal.timeout(Math.max(1, Math.ceil(deadline - performance.now())));
        const pollSignal = signal ? AbortSignal.any([signal, pollTimeout]) : pollTimeout;
        result = await this.request('/automation/commands/' + requestId, 'GET', undefined, pollSignal);
      } catch (error) {
        if (!signal?.aborted && performance.now() >= deadline) break;
        throw Object.assign(error, { requestId });
      }
    }
    return result;
  }
}
