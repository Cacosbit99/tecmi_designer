(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./core.js') : root.UnesCore);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.UnesFormats = api;
})(globalThis, function (Core) {
  'use strict';

  const presets = [
    ['thumbnail', 'Miniatura YouTube', 1280, 720, 'Redes sociales'],
    ['video', 'Video horizontal / Presentación', 1920, 1080, 'Pantalla'],
    ['square', 'Publicación cuadrada', 1080, 1080, 'Redes sociales'],
    ['portrait', 'Publicación vertical', 1080, 1350, 'Redes sociales'],
    ['carousel', 'Carrusel vertical · una diapositiva', 1080, 1350, 'Redes sociales'],
    ['carousel-square', 'Carrusel cuadrado · una diapositiva', 1080, 1080, 'Redes sociales'],
    ['story', 'Historia / Reel / TikTok', 1080, 1920, 'Redes sociales'],
    ['pin', 'Pin vertical', 1000, 1500, 'Redes sociales'],
    ['landscape', 'Publicación horizontal', 1200, 630, 'Redes sociales'],
    ['linkedin', 'Publicación LinkedIn horizontal', 1200, 627, 'Redes sociales'],
    ['a4-portrait', 'A4 vertical · 300 ppp', 2480, 3508, 'Impresión'],
    ['a4-landscape', 'A4 horizontal · 300 ppp', 3508, 2480, 'Impresión'],
    ['letter', 'Carta · 300 ppp', 2550, 3300, 'Impresión']
  ].map(([id, name, width, height, category]) => ({ id, name, width, height, category }));
  const clone = value => JSON.parse(JSON.stringify(value));
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function dimensions(width, height) {
    if (![width, height].every(value => Number.isInteger(value) && value >= 100 && value <= 8192)) {
      throw new Error('Usa dimensiones enteras entre 100 y 8192 píxeles.');
    }
    if (width * height > 32000000) throw new Error('El formato admite como máximo 32 millones de píxeles.');
  }

  // Source-coordinate data (crop, vectors, QR and masks) stays unchanged: the
  // renderer already scales it inside the resized layer's bounding box.
  function scaleLayer(layer, factor, offsetX, offsetY) {
    layer.x = layer.x * factor + offsetX;
    layer.y = layer.y * factor + offsetY;
    layer.w *= factor;
    layer.h *= factor;
    if (layer.type === 'text') layer.fontSize = clamp(layer.fontSize * factor, 1, 600);
    if (layer.letterSpacing !== undefined) layer.letterSpacing = clamp(layer.letterSpacing * factor, 0, 50);
    if (layer.radius !== undefined) layer.radius *= factor;
    if (layer.shadow) {
      layer.shadow.x = clamp(layer.shadow.x * factor, -200, 200);
      layer.shadow.y = clamp(layer.shadow.y * factor, -200, 200);
      layer.shadow.blur = clamp(layer.shadow.blur * factor, 0, 100);
    }
    if (layer.outline) layer.outline.width = clamp(layer.outline.width * factor, 0, 50);
    if (layer.text3d) layer.text3d.depth = clamp(layer.text3d.depth * factor, 0, 40);
  }

  function resizePage(page, width, height, mode) {
    if (mode !== 'keep') {
      const factor = Math[mode === 'fill' ? 'max' : 'min'](width / page.width, height / page.height);
      const offsetX = (width - page.width * factor) / 2;
      const offsetY = (height - page.height * factor) / 2;
      for (const layer of page.layers) {
        const background = layer.type === 'rect' && (layer.isBackground || /^fondo\b/i.test(layer.name)) &&
          layer.x <= 0 && layer.y <= 0 && layer.x + layer.w >= page.width && layer.y + layer.h >= page.height;
        if (background) Object.assign(layer, { x: 0, y: 0, w: width, h: height });
        else scaleLayer(layer, factor, offsetX, offsetY);
      }
    }
    page.width = width;
    page.height = height;
  }

  function resize(document, width, height, mode = 'fit', { scope = 'current' } = {}) {
    if (!Core.validProject(document)) throw new Error('El proyecto contiene datos no válidos.');
    dimensions(width, height);
    if (!['fit', 'fill', 'keep'].includes(mode)) throw new Error('Modo de adaptación no válido.');
    if (!['all', 'current'].includes(scope)) throw new Error('Elige la página actual o todas las páginas.');
    const result = clone(document);
    resizePage(result, width, height, mode);
    if (scope === 'all') for (const page of result.pages || []) resizePage(page, width, height, mode);
    if (!Core.validProject(result)) {
      throw new Error('Este tamaño supera los límites de alguna capa. Prueba otro formato o cambia solo el lienzo.');
    }
    return result;
  }

  return { presets, resize };
});
