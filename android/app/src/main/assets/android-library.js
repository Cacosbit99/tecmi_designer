(() => {
  'use strict';
  const D = window.UnesAndroidData, Core = window.UnesCore;
  const {fail} = D;
  const items = values => ({items: values});
  const projectResources = ['templates', 'components'];
  const catalogKinds = ['projects', 'assets', ...projectResources];
  const mediaTypes = ['image/png', 'image/jpeg', 'image/webp', 'video/mp4'];
  const defaultBrand = {id: 'default', name: 'Tecmilenio', font: 'Inter',
    colors: ['#064d38', '#91dc47', '#90dbc8', '#f8f4e8', '#ffffff'], logo: '/assets/tecmi-designer-icon.png'};
  const now = () => new Date().toISOString();
  const nameOkay = (name, max) => typeof name === 'string' && name.length <= max && !!name.trim();
  const get = async (store, id) => {
    const record = await D.read(store, id);
    if (!record) throw fail(404, 'Recurso no encontrado.');
    return record;
  };
  const recent = (a, b) => b.created.localeCompare(a.created);
  const alphabetical = (a, b) => a.name.localeCompare(b.name, 'es');
  const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');

  async function addAsset(input, folder = null) {
    const data = input.data;
    const mime = /^data:([^;]+);base64,/.exec(data)?.[1];
    if (!nameOkay(input.name, 200) || !mediaTypes.includes(mime) || !Core.validSource(data)) {
      throw fail(400, 'Usa PNG, JPG, WEBP o MP4 de hasta 15 MB.');
    }
    const encoded = data.slice(data.indexOf(',') + 1);
    let signature;
    try { signature = hex(Uint8Array.from(atob(encoded.slice(0, 24)), x => x.charCodeAt(0))); }
    catch { throw fail(400, 'El archivo no pudo leerse.'); }
    const validSignature = mime === 'video/mp4' ? signature.slice(8, 16) === '66747970'
      : mime === 'image/webp' ? signature.startsWith('52494646') && signature.slice(16, 24) === '57454250'
      : signature.startsWith(mime === 'image/png' ? '89504e470d0a1a0a' : 'ffd8ff');
    const size = Math.floor(encoded.length * 3 / 4) - (encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0);
    if (!validSignature || size > 15 * 1024 * 1024) throw fail(400, 'El archivo supera 15 MB o su contenido no coincide con su formato.');
    const record = {id: crypto.randomUUID(), name: input.name.trim(), mime, size, folder, type: mime.startsWith('image/') ? 'image' : 'video',
      created: now(), data, url: data};
    await D.write('assets', record);
    return publicAsset(record);
  }
  const publicAsset = ({data, ...asset}) => asset;

  async function addFont(input) {
    const {name, source} = input;
    if (!nameOkay(name, 100) || !Core.validFontSource(source)) throw fail(400, 'Tipografía no válida.');
    const bytes = Uint8Array.from(atob(source.split(',')[1]), char => char.charCodeAt(0));
    const kind = source.slice(10, source.indexOf(';'));
    const signatures = {ttf: '00010000', otf: '4f54544f', woff: '774f4646', woff2: '774f4632'};
    if (bytes.length < 12 || bytes.length > 5 * 1024 * 1024 || hex(bytes.slice(0, 4)) !== signatures[kind]) {
      throw fail(400, 'El contenido no corresponde a una tipografía compatible.');
    }
    const family = 'UnesFont_' + hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
    return D.transaction(['fonts'], async tx => {
      const existing = await tx.read('fonts', family);
      if (existing) return existing;
      const font = {id: family, family, name: name.trim(), source};
      await tx.write('fonts', font);
      return font;
    });
  }

  async function kits() {
    const [brands, active] = await Promise.all([D.list('brands'), D.read('settings', 'activeBrand')]);
    return {activeId: active?.value || defaultBrand.id,
      items: [brands.find(b => b.id === defaultBrand.id) || defaultBrand, ...brands.filter(b => b.id !== defaultBrand.id)]};
  }
  async function brand(input) {
    const {name, colors, logo, font} = input;
    if (!nameOkay(name, 80) || !Array.isArray(colors) || colors.length < 1 || colors.length > 10 ||
        !colors.every(color => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color))) {
      throw fail(400, 'Escribe un nombre y de 1 a 10 colores hexadecimales.');
    }
    if (!Core.fonts.includes(font) && !(Core.customFont(font) && await D.read('fonts', font))) {
      throw fail(400, 'Selecciona una fuente instalada en Biblioteca.');
    }
    if (logo !== defaultBrand.logo && !(typeof logo === 'string' && /^data:image\//i.test(logo) && Core.validSource(logo))) {
      throw fail(400, 'Selecciona una imagen de la biblioteca.');
    }
    return {name: name.trim(), colors, logo, font};
  }

  const packId = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,59}$/.test(value);
  function validPack(pack) {
    if (!pack || !['tecmi-content-pack', 'unes-content-pack'].includes(pack.format) || pack.schemaVersion !== 1 || !packId(pack.id) ||
        !nameOkay(pack.name, 100) || typeof pack.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(pack.version) ||
        !Array.isArray(pack.items) || !pack.items.length || pack.items.length > 100 ||
        new Blob([JSON.stringify(pack)]).size > 32 * 1024 * 1024) throw fail(400, 'Paquete de contenido no válido.');
    const seen = new Set();
    for (const item of pack.items) {
      if (!item || !packId(item.id) || seen.has(item.id) || !nameOkay(item.name, 100) || !nameOkay(item.category, 60) ||
          !['element', 'template'].includes(item.type) || !Core.validProject(item.document) ||
          (item.tags !== undefined && (!Array.isArray(item.tags) || item.tags.length > 24 ||
            item.tags.some(tag => !nameOkay(tag, 40)))) ||
          (item.family !== undefined && !nameOkay(item.family, 80)) ||
          (item.style !== undefined && !nameOkay(item.style, 60)) ||
          (item.palette !== undefined && (!Array.isArray(item.palette) || item.palette.length > 8 ||
            item.palette.some(color => typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)))) ||
          (item.configurable !== undefined && (!item.configurable || Object.keys(item.configurable)
            .some(key => !['color', 'size'].includes(key) || typeof item.configurable[key] !== 'boolean')))) {
        throw fail(400, 'Un elemento del paquete no es válido.');
      }
      for (const page of Core.projectPages(item.document)) for (const layer of page.layers) {
        if ([layer.src, layer.originalSrc].some(v => v && !v.startsWith('data:'))) throw fail(400, 'Los recursos deben estar incluidos en el paquete.');
      }
      seen.add(item.id);
    }
    return pack;
  }
  const packItem = ({document, id, name, type, category, family, tags, style, configurable, palette}) =>
    ({id, name, type, category, family, tags, style, configurable, palette, width: document.width,
      height: document.height, layers: document.layers.length});
  async function readJson(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error('No se pudo cargar el contenido incluido.');
    return response.json();
  }
  let bundled, cachedPack;
  function bundledPacks() {
    if (!bundled) bundled = readJson('/android-packs/index.json').catch(error => { bundled = null; throw error; });
    return bundled;
  }
  async function listPacks() {
    const [bundled, installed] = await Promise.all([bundledPacks(), D.list('packs')]);
    const metadata = ({id, name, version, items}) => ({id, name, version, items});
    return [...new Map([...bundled.map(metadata), ...installed.map(p => metadata({...p, items: p.items.map(packItem)}))]
      .map(p => [p.id, p])).values()];
  }
  async function getPack(id) {
    const installed = await D.read('packs', id);
    if (installed) return installed;
    const meta = (await bundledPacks()).find(p => p.id === id);
    if (!meta) throw fail(404, 'Paquete no encontrado.');
    if (cachedPack?.id !== id) {
      const record = {id, source: readJson('/android-packs/' + meta.file).then(validPack).catch(error => {
        if (cachedPack === record) cachedPack = null;
        throw error;
      })};
      cachedPack = record;
    }
    return cachedPack.source;
  }
  async function content(path, method, input) {
    if (path === '/content-packs' && method === 'POST') {
      const pack = validPack(input.pack);
      await D.write('packs', pack);
      return {id: pack.id, version: pack.version};
    }
    if (!path.startsWith('/content-packs') || method !== 'GET') return;
    if (path === '/content-packs') return {directory: 'Biblioteca de Android', errors: [], items: await listPacks()};
    const [, , id, , itemId] = path.split('/');
    const pack = await getPack(id);
    if (!itemId) return {pack};
    const item = pack.items.find(i => i.id === itemId);
    if (!item) throw fail(404, 'Elemento no encontrado.');
    return {document: item.document};
  }
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  async function catalog(params, listProjects) {
    const kind = params.get('kind') || '';
    const limit = Math.max(1, Math.min(60, Number(params.get('limit')) || 24));
    const offset = Math.max(0, Number(params.get('offset')) || 0);
    const status = params.get('status'), category = params.get('category');
    const groups = await Promise.all(catalogKinds.filter(k => !kind || kind === k).map(async k => {
      const rows = k === 'projects' ? await listProjects() : await D.list(k);
      return rows.map(({document, data, ...r}) => ({...r, kind: k, mediaType: k === 'assets' ? r.type : undefined}));
    }));
    const all = groups.flat();
    if (!kind || ['elements', 'pack-templates'].includes(kind)) {
      for (const pack of await listPacks()) for (const found of pack.items) {
        const k = found.type === 'element' ? 'elements' : 'pack-templates';
        if (!kind || kind === k) all.push({...found, id: pack.id + '/' + found.id,
          kind: k, packId: pack.id, itemId: found.id});
      }
    }
    const words = normalize(params.get('q')).slice(0, 200).match(/[\p{L}\p{N}_]+/gu) || [];
    const filtered = all.filter(item => (!status || item.status === status) && (!category || item.category === category) &&
      words.every(word => normalize([item.name, item.category, item.family, ...(item.tags || [])].join(' '))
        .split(/[\s_.,/]+/).some(match => match.startsWith(word))));
    filtered.sort(params.get('sort') === 'recent' && kind === 'projects'
      ? (a, b) => b.updated.localeCompare(a.updated) || alphabetical(a, b) : alphabetical);
    const result = filtered.slice(offset, offset + limit);
    return {items: result, total: filtered.length, limit, offset, hasMore: offset + result.length < filtered.length,
      categories: [...new Set(all.map(r => r.category).filter(Boolean))].sort()};
  }

  async function route(path, method, input, params, listProjects) {
    const [, store, id, action] = path.split('/');
    if (store === 'content-packs') return content(path, method, input);
    if (store === 'catalog') {
      if (method === 'GET') return catalog(params, listProjects);
      if (method === 'PATCH' && catalogKinds.includes(id) && action) {
        const {category, tags} = input;
        if (typeof category !== 'string' || category.length > 60 || !Array.isArray(tags) ||
            tags.length > 24 || tags.some(tag => !nameOkay(tag, 40))) throw fail(400, 'Categoría o etiquetas no válidas.');
        return D.transaction([id], async tx => {
          const record = await tx.read(id, action);
          if (!record) throw fail(404, 'Recurso no encontrado.');
          Object.assign(record, {category: category.trim(), tags: [...new Set(tags.map(t => t.trim()))]});
          await tx.write(id, record);
          return {category: record.category, tags: record.tags};
        });
      }
    }
    if (store === 'folders' && !id) {
      if (method === 'GET') return items((await D.list(store)).sort(alphabetical));
      if (method === 'POST') {
        if (!nameOkay(input.name, 80)) throw fail(400, 'Nombre de carpeta no válido.');
        return D.transaction([store], async tx => {
          const name = input.name.trim();
          if ((await tx.list(store)).some(f => f.name === name)) throw fail(409, 'Ya existe una carpeta con ese nombre.');
          const folder = {id: crypto.randomUUID(), name};
          await tx.write(store, folder);
          return folder;
        });
      }
    }
    if (store === 'assets') {
      if (!id && method === 'GET') return items((await D.list(store)).sort(recent).map(publicAsset));
      if (!id && method === 'POST') return addAsset(input);
      if (id && !action && method === 'GET') return publicAsset(await get(store, id));
      if (id && !action && method === 'PATCH') return D.transaction([store, 'folders'], async tx => {
        const record = await tx.read(store, id);
        if (!record) throw fail(404, 'Archivo no encontrado.');
        const name = input.name ?? record.name, folder = input.folder === undefined ? record.folder : input.folder;
        if (!nameOkay(name, 200) || folder && !await tx.read('folders', folder)) throw fail(400, 'Nombre o carpeta no válidos.');
        Object.assign(record, {name: name.trim(), folder: folder || null});
        await tx.write(store, record);
        return publicAsset(record);
      });
    }
    if (store === 'fonts' && !id) {
      if (method === 'GET') return items((await D.list(store)).sort(alphabetical));
      if (method === 'POST') return addFont(input);
    }
    if (projectResources.includes(store)) {
      if (!id && method === 'GET') return items((await D.list(store)).sort(recent).map(({document, ...value}) => value));
      if (id && method === 'GET') return get(store, id);
      if (id && method === 'DELETE') {
        await D.remove(store, id);
        return {deleted: true};
      }
      if ((!id && method === 'POST') || (id && method === 'PUT' && store === 'components')) {
        if (!D.validDocument(input.document) || (store === 'components' &&
            (input.document.pages?.length || !input.document.layers.length))) throw fail(400, 'Diseño o selección no válida.');
        const previous = id ? await get(store, id) : {id: crypto.randomUUID(), created: now()};
        const record = {...previous, name: input.document.name, document: input.document};
        await D.write(store, record);
        return {id: record.id, name: record.name};
      }
    }
    if (store === 'brand' || store === 'brands') {
      const value = await kits();
      const active = value.items.find(b => b.id === value.activeId) || value.items[0];
      if (store === 'brand') {
        if (method === 'GET') return active;
        if (method === 'PUT') {
          const record = {id: active.id, ...await brand(input)};
          await D.write('brands', record);
          return record;
        }
      }
      if (!id && method === 'GET') return value;
      if (!id && method === 'POST') {
        if (value.items.length >= 50) throw fail(400, 'Máximo 50 kits locales.');
        const record = {id: crypto.randomUUID(), ...await brand(input)};
        await D.write('brands', record);
        return record;
      }
      if (id && action === 'activate' && method === 'POST') {
        const record = value.items.find(b => b.id === id);
        if (!record) throw fail(404, 'Marca no encontrada.');
        await D.write('settings', {id: 'activeBrand', value: id});
        return record;
      }
    }
  }

  window.UnesAndroidLibrary = {route, addAsset, validPack, readAsset: id => get('assets', id)};
})();
