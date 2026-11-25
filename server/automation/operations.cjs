'use strict';
// Aplica un lote de operaciones MCP sobre una copia del documento.
// Es puro: no toca la base de datos ni el editor. Si una operación falla, el
// error lleva su índice (opIndex) y el lote completo se descarta.
const {randomUUID} = require('node:crypto');
const Core = require('../../dist/core.js');
const Project = require('../../dist/project-core.js');
const Formats = require('../../dist/canvas-formats.js');
const LayerActions = require('../../dist/layer-actions-core.js');
const {operationError} = require('./errors.cjs');

const PATCH_KEYS = new Set(['name', 'text', 'x', 'y', 'w', 'h', 'color', 'gradient', 'gradientOptions', 'fontSize', 'fontFamily', 'fontSource', 'fontLabel', 'weight', 'opacity', 'rotation', 'visible', 'positionLocked', 'radius', 'shadow', 'outline', 'italic', 'underline', 'lineHeight', 'letterSpacing', 'textAlign', 'text3d', 'textCurve', 'adjustments', 'crop', 'mask', 'textRuns', 'vector', 'componentRef']);
const GEOMETRY = new Set(['x', 'y', 'w', 'h', 'rotation']);
const ALIGN_ACTIONS = ['left', 'center', 'right', 'top', 'middle', 'bottom', 'horizontal', 'vertical'];
const MAX_OPERATIONS = 100;

const fail = (message, status = 400) => Object.assign(new Error(message), {status});
const copy = value => structuredClone(value);

function exact(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !keys.includes(k))) {
    throw fail('Campos de operación no permitidos.');
  }
}

function findLayer(doc, id) {
  const found = doc.layers.find(l => l.id === id);
  if (!found) throw fail('Capa no encontrada: ' + String(id).slice(0, 100) + '.');
  if (found.locked) throw fail('La capa está bloqueada.');
  return found;
}

function members(doc, ids) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 500 || new Set(ids).size !== ids.length) throw fail('Selecciona IDs de capas distintos.');
  return ids.map(id => findLayer(doc, id));
}

const handlers = {
  layer_action(doc, op) {
    exact(op, ['type', 'pageId', 'layerIds', 'action']);
    if (!Array.isArray(op.layerIds) || op.layerIds.length > 500 || new Set(op.layerIds).size !== op.layerIds.length) throw fail('Selecciona IDs de capas distintos.');
    return LayerActions.change(doc, op.layerIds, op.action);
  },
  resize_canvas(doc, op) {
    exact(op, ['type', 'pageId', 'width', 'height', 'mode', 'scope']);
    return Formats.resize(doc, op.width, op.height, op.mode ?? 'fit', {scope: op.scope ?? 'current'});
  },
  rename_project(doc, op) {
    exact(op, ['type', 'name']);
    if (typeof op.name !== 'string' || !op.name.trim() || op.name.length > 150) throw fail('Nombre de proyecto no válido.');
    doc.name = op.name.trim();
    return doc;
  },
  update_layer(doc, op) {
    exact(op, ['type', 'pageId', 'layerId', 'patch']);
    exact(op.patch, [...PATCH_KEYS]);
    const l = findLayer(doc, op.layerId);
    if (l.positionLocked && Object.keys(op.patch).some(k => GEOMETRY.has(k))) throw fail('La posición de la capa está bloqueada.');
    Object.assign(l, copy(op.patch));
    return doc;
  },
  add_layer(doc, op, created) {
    exact(op, ['type', 'pageId', 'layer']);
    if (!op.layer || typeof op.layer !== 'object' || Array.isArray(op.layer)) throw fail('Capa no válida.');
    const l = {opacity: 1, visible: true, locked: false, ...copy(op.layer), id: op.layer.id || randomUUID()};
    doc.layers.push(l);
    created.push(l.id);
    return doc;
  },
  remove_layer(doc, op) {
    exact(op, ['type', 'pageId', 'layerId']);
    findLayer(doc, op.layerId);
    if (doc.flow.some(b => b.sourceId === op.layerId)) throw fail('La capa está referenciada por un bloque de IA.');
    doc.layers = doc.layers.filter(l => l.id !== op.layerId);
    return doc;
  },
  duplicate_layer(doc, op, created) {
    exact(op, ['type', 'pageId', 'layerId']);
    const l = copy(findLayer(doc, op.layerId));
    l.id = randomUUID();
    l.name = (l.name + ' copia').slice(0, 200);
    l.x += 20;
    l.y += 20;
    delete l.groupId;
    doc.layers.push(l);
    created.push(l.id);
    return doc;
  },
  group_layers(doc, op) {
    exact(op, ['type', 'pageId', 'layerIds']);
    const ls = members(doc, op.layerIds);
    if (ls.length < 2) throw fail('Un grupo necesita al menos dos capas.');
    const group = randomUUID();
    for (const l of ls) l.groupId = group;
    return doc;
  },
  ungroup_layers(doc, op) {
    exact(op, ['type', 'pageId', 'layerIds']);
    const ls = members(doc, op.layerIds);
    const groups = new Set(ls.map(l => l.groupId).filter(Boolean));
    const affected = doc.layers.filter(l => groups.has(l.groupId));
    if (affected.some(l => l.locked)) throw fail('El grupo contiene capas bloqueadas.');
    for (const l of affected) delete l.groupId;
    return doc;
  },
  set_canvas(doc, op) {
    exact(op, ['type', 'width', 'height', 'background', 'resizeContent']);
    const {width, height} = op;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 100 || height < 100 || width > 8192 || height > 8192 || width * height > 32000000) {
      throw fail('Tamaño de lienzo no válido.');
    }
    if (op.resizeContent) {
      if (doc.layers.some(l => l.locked || l.positionLocked)) throw fail('Desbloquea las capas antes de escalar el contenido.');
      const sx = width / doc.width, sy = height / doc.height;
      for (const l of doc.layers) {
        l.x *= sx; l.y *= sy; l.w *= sx; l.h *= sy;
        if (l.fontSize) l.fontSize *= Math.min(sx, sy);
      }
    }
    doc.width = width;
    doc.height = height;
    if (op.background !== undefined) doc.background = op.background;
    return doc;
  },
  insert_element(doc, op, created, {packs}) {
    exact(op, ['type', 'pageId', 'packId', 'itemId', 'x', 'y', 'width']);
    const item = packs?.get(op.packId).items.find(i => i.id === op.itemId);
    if (!item || item.type !== 'element') throw fail('Elemento editable no encontrado.');
    for (const key of ['x', 'y', 'width']) if (op[key] !== undefined && !Number.isFinite(op[key])) throw fail('Posición o ancho no válidos.');
    if (op.width !== undefined && (op.width < 10 || op.width > 8192)) throw fail('Ancho de elemento no válido.');
    const position = op.x === undefined && op.y === undefined ? undefined : {x: op.x ?? doc.width / 2, y: op.y ?? doc.height / 2};
    const inserted = Project.insertComponent(doc, item.document, position);
    doc = inserted.document;
    if (op.width !== undefined) {
      const ls = doc.layers.filter(l => inserted.ids.includes(l.id));
      const scale = op.width / Core.selectionBounds(ls).w;
      for (const l of Core.resizeSelection(ls, scale, scale, true)) Object.assign(doc.layers.find(v => v.id === l.id), l);
    }
    created.push(...inserted.ids);
    return doc;
  },
  add_page(doc, op) {
    exact(op, ['type', 'name', 'duplicate']);
    if (op.duplicate !== undefined && typeof op.duplicate !== 'boolean') throw fail('La opción duplicar no es válida.');
    doc = Project.addPage(doc, !!op.duplicate);
    if (op.name !== undefined) doc = Project.renamePage(doc, op.name);
    return doc;
  },
  arrange_layers(doc, op) {
    exact(op, ['type', 'pageId', 'layerIds', 'action', 'reference']);
    if (!ALIGN_ACTIONS.includes(op.action) || op.reference !== undefined && !['selection', 'canvas'].includes(op.reference)) throw fail('Alineación no válida.');
    const ls = members(doc, op.layerIds);
    if (ls.some(l => l.positionLocked)) throw fail('La selección contiene posiciones bloqueadas.');
    if (['horizontal', 'vertical'].includes(op.action) && Core.selectionUnits(ls).length < 3) throw fail('Distribuir requiere al menos tres elementos o grupos.');
    for (const l of Core.arrangeSelection(ls, op.action, doc.width, doc.height, op.reference || 'selection')) Object.assign(doc.layers.find(v => v.id === l.id), l);
    return doc;
  }
};

const OPERATION_TYPES = Object.keys(handlers);

function applyOne(doc, op, created, context) {
  if (!op || typeof op.type !== 'string') throw fail('Falta el tipo de operación.');
  const handler = Object.hasOwn(handlers, op.type) ? handlers[op.type] : null;
  if (!handler) throw fail('Operación no admitida: ' + String(op.type).slice(0, 60));
  const active = doc.pageId || 'page-1';
  if (op.pageId && op.pageId !== active) doc = Project.switchPage(doc, op.pageId);
  doc = handler(doc, op, created, context);
  if (op.pageId && op.pageId !== active) doc = Project.switchPage(doc, active);
  if (!Core.validProject(doc)) throw fail('La operación produce un documento no válido.');
  return doc;
}

function applyOperations(original, operations, {packs} = {}) {
  if (!Array.isArray(operations) || !operations.length || operations.length > MAX_OPERATIONS) throw fail('Envía entre 1 y ' + MAX_OPERATIONS + ' operaciones.');
  let doc = copy(original);
  const createdIds = [];
  operations.forEach((op, index) => {
    try {
      doc = applyOne(doc, op, createdIds, {packs});
    } catch (error) {
      throw operationError(error, index, typeof op?.type === 'string' ? op.type : undefined);
    }
  });
  return {document: doc, createdIds, operations: operations.length};
}

module.exports = {applyOperations, OPERATION_TYPES};
