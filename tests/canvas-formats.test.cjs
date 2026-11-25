'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../dist/core.js');
const Formats = require('../dist/canvas-formats.js');
const Resize = { presets: Formats.presets, resize: (document, { width, height, mode = 'fit', scope = 'all' } = {}) => Formats.resize(document, width, height, mode, { scope }) };

function project() {
  return {
    version: 1, name: 'Diseño editable', width: 1000, height: 500,
    background: '#ffffff', layers: [{
      id: 'title', type: 'text', name: 'Título', x: 100, y: 50, w: 400, h: 100,
      opacity: 1, visible: true, locked: true, positionLocked: true,
      text: 'Ideas que conectan', fontSize: 40, weight: 700, color: '#123456',
      letterSpacing: 2, radius: 8, rotation: 15, groupId: 'cover',
      shadow: { enabled: true, color: '#000000', x: 8, y: 10, blur: 16, opacity: .4 },
      outline: { enabled: true, color: '#ffffff', width: 3, opacity: 1 },
      text3d: { enabled: true, color: '#123456', depth: 6, angle: 45, skew: 0 },
      animation: { preset: 'fade', duration: 1, delay: .2 }
    }], flow: [{ id: 'prompt', type: 'edit', prompt: 'Titular', sourceId: 'title' }]
  };
}

test('fit centra el contenido sin deformar y escala tipografía y efectos', () => {
  const input = project(), before = JSON.stringify(input);
  const result = Resize.resize(input, { width: 500, height: 1000 });
  const layer = result.layers[0];
  assert.equal(Core.validProject(result), true);
  assert.deepEqual([layer.x, layer.y, layer.w, layer.h], [50, 400, 200, 50]);
  assert.equal(layer.fontSize, 20);
  assert.equal(layer.letterSpacing, 1);
  assert.equal(layer.radius, 4);
  assert.deepEqual(layer.shadow, { enabled: true, color: '#000000', x: 4, y: 5, blur: 8, opacity: .4 });
  assert.equal(layer.outline.width, 1.5);
  assert.equal(layer.text3d.depth, 3);
  assert.equal(layer.rotation, 15);
  assert.equal(layer.locked, true);
  assert.equal(layer.positionLocked, true);
  assert.equal(layer.groupId, 'cover');
  assert.deepEqual(layer.animation, input.layers[0].animation);
  assert.deepEqual(result.flow, input.flow);
  assert.equal(JSON.stringify(input), before);
});

test('fill cubre el formato por recorte centrado, conservando la proporción', () => {
  const result = Resize.resize(project(), { width: 500, height: 1000, mode: 'fill' });
  assert.deepEqual([result.layers[0].x, result.layers[0].y, result.layers[0].w, result.layers[0].h], [-550, 100, 800, 200]);
  assert.equal(result.layers[0].fontSize, 80);
});

test('canvas conserva íntegros los elementos y solo cambia el lienzo', () => {
  const input = project(), result = Resize.resize(input, { width: 1080, height: 1920, mode: 'keep' });
  assert.deepEqual(result.layers, input.layers);
  assert.deepEqual(result.flow, input.flow);
  assert.deepEqual([result.width, result.height], [1080, 1920]);
  result.layers[0].text = 'Otra copia';
  assert.equal(input.layers[0].text, 'Ideas que conectan');
});

function multipage() {
  const input = project(), second = project();
  second.width = 500; second.height = 1000;
  return { ...input, pageId: 'page-b', pageName: 'Portada', pageOrder: ['page-a', 'page-b'],
    pageMotion: { transition: 'fade', duration: .5, hold: 3 },
    pages: [{ ...second, id: 'page-a', name: 'Interior' }] };
}

test('todas las páginas se adaptan desde sus dimensiones y preservan orden y página activa', () => {
  const input = multipage(), before = JSON.stringify(input);
  const result = Resize.resize(input, { width: 1000, height: 1000 });
  assert.equal(Core.validProject(result), true);
  assert.equal(result.pageId, 'page-b');
  assert.deepEqual(result.pageOrder, ['page-a', 'page-b']);
  assert.deepEqual(result.pageMotion, input.pageMotion);
  assert.deepEqual([result.layers[0].x, result.layers[0].y], [100, 300]);
  assert.deepEqual([result.pages[0].width, result.pages[0].height], [1000, 1000]);
  assert.deepEqual([result.pages[0].layers[0].x, result.pages[0].layers[0].y], [350, 50]);
  assert.equal(JSON.stringify(input), before);
});

test('página actual deja las otras páginas sin cambios', () => {
  const input = multipage(), result = Resize.resize(input, { width: 800, height: 800, scope: 'current' });
  assert.deepEqual(result.pages, input.pages);
  assert.deepEqual(result.pageOrder, input.pageOrder);
  assert.deepEqual([result.width, result.height], [800, 800]);
});

test('la API anterior conserva página actual por defecto y mantiene fondos a sangre', () => {
  const input = multipage();
  input.layers.unshift({ id: 'background', name: 'Fondo principal', type: 'rect', x: 0, y: 0,
    w: input.width, h: input.height, color: '#123456', opacity: 1, visible: true, locked: true });
  const result = Formats.resize(input, 500, 1000);
  assert.deepEqual(result.pages, input.pages);
  assert.deepEqual([result.layers[0].x, result.layers[0].y, result.layers[0].w, result.layers[0].h], [0, 0, 500, 1000]);
  assert.equal(result.layers[0].locked, true);
  const kept = Formats.resize(input, 500, 1000, 'keep');
  assert.deepEqual(kept.layers, input.layers);
});

test('todos redimensiona los fondos de cada página usando sus dimensiones originales', () => {
  const input = multipage();
  for (const page of [input, ...input.pages]) {
    page.layers.unshift({ id: 'bg', name: 'Rectángulo', isBackground: true, type: 'rect', x: -10, y: -10,
      w: page.width + 20, h: page.height + 20, color: '#123456', opacity: 1, visible: true, locked: true });
  }
  const result = Formats.resize(input, 1920, 1080, 'fit', { scope: 'all' });
  for (const page of [result, ...result.pages]) {
    assert.deepEqual([page.layers[0].x, page.layers[0].y, page.layers[0].w, page.layers[0].h], [0, 0, 1920, 1080]);
  }
});

test('medios mantienen recortes, máscaras, ajustes y geometría de fuente', () => {
  const input = project();
  input.flow = [];
  input.layers = [{ id: 'photo', type: 'image', name: 'Foto', x: 10, y: 20, w: 200, h: 100,
    opacity: .8, visible: true, locked: false, src: '/photo.png', fit: 'cover',
    crop: { x: .1, y: .3, zoom: 2, sourceWidth: 1000, sourceHeight: 600 },
    mask: { shape: 'rounded', roundness: 12 }, adjustments: { brightness: 120, contrast: 90, saturation: 100 } }];
  const result = Resize.resize(input, { width: 2000, height: 1000 });
  assert.deepEqual([result.layers[0].w, result.layers[0].h], [400, 200]);
  for (const key of ['src', 'fit', 'crop', 'mask', 'adjustments']) assert.deepEqual(result.layers[0][key], input.layers[0][key]);
});

test('límites del motor mantienen válidos tipografía, sombras y contornos', () => {
  const input = project(); input.layers[0].fontSize = 500;
  input.layers[0].shadow = { ...input.layers[0].shadow, x: 150, y: -150, blur: 80 };
  input.layers[0].outline.width = 40;
  input.layers[0].text3d.depth = 30;
  input.layers[0].letterSpacing = 40;
  const result = Resize.resize(input, { width: 2000, height: 1000 });
  assert.equal(Core.validProject(result), true);
  assert.equal(result.layers[0].fontSize, 600);
  assert.deepEqual([result.layers[0].shadow.x, result.layers[0].shadow.y, result.layers[0].shadow.blur], [200, -200, 100]);
  assert.equal(result.layers[0].outline.width, 50);
  assert.equal(result.layers[0].text3d.depth, 40);
  assert.equal(result.layers[0].letterSpacing, 50);
});

test('rechaza dimensiones, área, opciones y geometría fuera de límites sin mutar', () => {
  const input = project(), before = JSON.stringify(input);
  for (const width of [99, 8193, NaN, Infinity, 100.5, '100']) {
    assert.throws(() => Resize.resize(input, { width, height: 500 }), /dimensiones/);
  }
  assert.throws(() => Resize.resize(input, { width: 8192, height: 8192 }), /32 millones/);
  assert.throws(() => Resize.resize(input, { width: 500, height: 500, mode: 'stretch' }), /adaptación/);
  assert.throws(() => Resize.resize(input, { width: 500, height: 500, scope: 'unknown' }), /página/);
  assert.throws(() => Resize.resize(null, { width: 500, height: 500 }), /proyecto/);
  const oversized = project(); oversized.layers[0].w = 900;
  assert.throws(() => Resize.resize(oversized, { width: 100, height: 8192, mode: 'fill' }), /límites de alguna capa/);
  assert.equal(JSON.stringify(input), before);
});

test('todos los formatos predefinidos son válidos y tienen identificador único', () => {
  const ids = new Set();
  for (const preset of Resize.presets) {
    assert.equal(ids.has(preset.id), false); ids.add(preset.id);
    assert.ok(preset.name); assert.ok(preset.category);
    const result = Resize.resize(project(), { ...preset, mode: 'keep' });
    assert.equal(Core.validProject(result), true);
  }
  assert.ok(ids.has('thumbnail')); assert.ok(ids.has('a4-landscape'));
});
