(() => {
  'use strict';
  const D = window.UnesAndroidData, Core = window.UnesCore;
  const {fail} = D;
  const providers = [
    {id: 'aihorde', name: 'AI Horde', configured: true,
      models: [{id: 'stable_diffusion', name: 'Stable Diffusion', types: ['image', 'edit']}]},
  ];
  const running = new Map(), downloads = new Map();
  const created = () => new Date().toISOString();

  async function run(job, task, signal) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, {once: true});
    if (signal?.aborted) abort();
    running.set(job.id, controller);
    try {
      await D.write('jobs', {...job, status: 'running'});
      controller.signal.throwIfAborted();
      const value = await task(controller.signal);
      controller.signal.throwIfAborted();
      const result = {...job, ...value, status: 'completed'};
      await D.write('jobs', result);
      return result;
    } catch (error) {
      const status = controller.signal.aborted ? 'cancelled' : 'failed';
      await D.write('jobs', {...job, status, message: status === 'cancelled' ? 'Cancelado.' : error.message});
      throw error;
    } finally {
      signal?.removeEventListener('abort', abort);
      running.delete(job.id);
    }
  }

  const readData = blob => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  async function svgPage(page, signal) {
    const sources = new Map();
    for (const layer of page.layers) {
      if (!layer.visible || layer.type !== 'image' || !layer.src.startsWith('/') || sources.has(layer.src)) continue;
      const response = await fetch(layer.src, {signal});
      if (!response.ok) throw new Error('No se pudo incluir ' + layer.name + ' en el SVG.');
      sources.set(layer.src, await readData(await response.blob()));
    }
    return window.UnesProjectSvg.preview(page, src => sources.get(src));
  }

  let renderer;
  async function exportDocument(document, format, signal) {
    if (!renderer) renderer = window.UnesCanvas.create({env: window, Core, Pro: window.UnesPro,
      media: window.UnesMedia.create(window)});
    const pages = Core.projectPages(document), frames = [];
    const extension = format === 'jpeg' ? 'jpg' : format;
    for (const [index, page] of pages.entries()) {
      signal.throwIfAborted();
      const blob = format === 'svg'
        ? new Blob([await svgPage(page, signal)], {type: 'image/svg+xml;charset=utf-8'})
        : await renderer.render(page, {format: format === 'pdf' ? 'jpeg' : format, keepBackgroundLayers: true});
      if (pages.length === 1 && format !== 'pdf') return blob;
      frames.push({bytes: new Uint8Array(await blob.arrayBuffer()), width: page.width, height: page.height,
        name: String(index + 1).padStart(2, '0') + '.' + extension});
    }
    return format === 'pdf' ? window.UnesPdf.jpegPages(frames) : window.UnesArchive.zip(frames);
  }

  async function generate(input, signal, onUpdate) {
    if (input.provider !== 'aihorde' || !['image', 'edit'].includes(input.type)) {
      throw fail(400, 'En Android puedes generar imágenes con AI Horde. Los demás proveedores requieren la app de escritorio.');
    }
    const id = crypto.randomUUID();
    const value = await run({id, jobId: id, kind: 'ai', provider: input.provider, created: created()}, async inner => {
      const result = await window.UnesProviders.horde({prompt: input.prompt, type: input.type, model: input.model,
        width: input.document.width, height: input.document.height, source: input.source, signal: inner, onUpdate});
      const asset = await window.UnesAndroidLibrary.addAsset({data: result.asset.url, name: result.asset.name});
      return {asset, message: 'Imagen guardada en la biblioteca.'};
    }, signal);
    return visible(value);
  }

  function visible(job, includeUrl = true) {
    const {blob, kind, ...value} = job;
    if (blob && includeUrl && !downloads.has(job.id)) {
      downloads.set(job.id, URL.createObjectURL(blob));
      if (downloads.size > 16) {
        const first = downloads.keys().next().value;
        URL.revokeObjectURL(downloads.get(first));
        downloads.delete(first);
      }
    }
    return {...value, kind, ...(blob ? {hasFile: true, url: includeUrl ? downloads.get(job.id) : undefined, mime: blob.type.split(';')[0]} : {}),
      ...(job.status === 'running' && !running.has(job.id) ? {status: 'interrupted', message: 'La aplicación se cerró antes de terminar.'} : {})};
  }
  window.addEventListener('pagehide', () => {
    for (const url of downloads.values()) URL.revokeObjectURL(url);
    downloads.clear();
  }, {once: true});

  async function route(path, method, input, signal, getProject) {
    if (path === '/providers' && method === 'GET') return {items: providers};
    if (path === '/images/remove-background' || (path === '/processing' && input.kind === 'remove-background')) {
      throw fail(501, 'El recorte automático requiere el motor de la app de escritorio. Puedes usar el borrador manual en Android.');
    }
    if (path === '/processing' && method === 'POST' && input.kind === 'export') {
      if (!['pdf', 'png', 'jpeg', 'svg'].includes(input.format)) throw fail(400, 'Formato de exportación no válido.');
      const p = await getProject(input.projectId);
      if (p.revision !== input.revision) throw fail(409, 'El proyecto cambió antes de exportar.');
      const job = {id: crypto.randomUUID(), kind: 'export', created: created()};
      // Keep the original immutable project revision while preparing the output.
      void run(job, async inner => ({blob: await exportDocument(p.document, input.format, inner), message: 'Archivo listo.'}), signal).catch(() => {});
      return {id: job.id, status: 'running'};
    }
    const jobRoute = /^\/(processing|ai\/jobs)(?:\/([^/]+))?$/.exec(path);
    if (!jobRoute) return;
    const isAi = jobRoute[1] === 'ai/jobs', id = jobRoute[2];
    if (!id && method === 'GET') return {items: (await D.list('jobs'))
      .filter(j => (j.kind === 'ai') === isAi).sort((a, b) => b.created.localeCompare(a.created)).map(job => visible(job, false))};
    const job = id && await D.read('jobs', id);
    if (!job || (job.kind === 'ai') !== isAi) throw fail(404, 'Trabajo no encontrado.');
    if (method === 'GET') return visible(job);
    if (method === 'DELETE') {
      running.get(id)?.abort();
      return {id, status: running.has(id) ? 'cancelled' : visible(job).status};
    }
  }
  window.UnesAndroidJobs = {route, generate, providers};
})();
