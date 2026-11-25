(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./core.js') : root.UnesCore);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.UnesLayerActions = api;
})(globalThis, function (Core) {
  'use strict';
  const clone = value => JSON.parse(JSON.stringify(value));
  const flags = {
    lock: ['locked', true], unlock: ['locked', false],
    hide: ['visible', false], show: ['visible', true],
    'position-lock': ['positionLocked', true], 'position-unlock': ['positionLocked', false]
  };
  const alignment = new Set(['left', 'center', 'right', 'top', 'middle', 'bottom']);
  const order = new Set(['front', 'back', 'forward', 'backward']);
  function change(document, ids, action) {
    if (!Core.validProject(document)) throw Error('Proyecto no válido.');
    if (!Array.isArray(ids) || !ids.length || ids.some(id => typeof id !== 'string')) throw Error('Selecciona una capa.');
    const selected = new Set(ids), source = document.layers.filter(layer => selected.has(layer.id));
    if (source.length !== selected.size) throw Error('La selección cambió. Vuelve a elegir las capas.');
    if (typeof action !== 'string') throw Error('Acción de capa no válida.');
    const flag = Object.hasOwn(flags, action) ? flags[action] : null;
    const align = action.startsWith('align-') ? action.slice(6) : null;
    if (!flag && !order.has(action) && !alignment.has(align)) throw Error('Acción de capa no válida.');
    if ((order.has(action) || alignment.has(align) || action.startsWith('position-')) && source.some(layer => layer.locked)) {
      throw Error('Desbloquea las capas antes de modificarlas.');
    }
    if (alignment.has(align) && source.some(layer => layer.positionLocked)) throw Error('Desbloquea la posición antes de alinear.');
    const result = clone(document), layers = result.layers;
    if (flag) {
      const [key, value] = flag;
      layers.filter(layer => selected.has(layer.id)).forEach(layer => { layer[key] = value; });
    } else if (alignment.has(align)) {
      const changes = new Map(Core.arrangeSelection(layers.filter(layer => selected.has(layer.id)), align, result.width, result.height, 'canvas').map(layer => [layer.id, layer]));
      result.layers = layers.map(layer => changes.get(layer.id) || layer);
    } else if (action === 'front' || action === 'back') {
      const chosen = layers.filter(layer => selected.has(layer.id)), others = layers.filter(layer => !selected.has(layer.id));
      result.layers = action === 'front' ? [...others, ...chosen] : [...chosen, ...others];
    } else if (action === 'forward') {
      for (let i = layers.length - 2; i >= 0; i--) {
        if (selected.has(layers[i].id) && !selected.has(layers[i + 1].id)) [layers[i], layers[i + 1]] = [layers[i + 1], layers[i]];
      }
    } else {
      for (let i = 1; i < layers.length; i++) {
        if (selected.has(layers[i].id) && !selected.has(layers[i - 1].id)) [layers[i], layers[i - 1]] = [layers[i - 1], layers[i]];
      }
    }
    if (!Core.validProject(result)) throw Error('La acción excede los límites del documento.');
    return result;
  }
  return {change};
});
