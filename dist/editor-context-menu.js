window.UnesEditorContextMenuReady = (async () => {
  'use strict';
  const E = window.UnesEditor;
  await E.ready;
  const $ = selector => document.querySelector(selector);
  const menu = document.createElement('div');
  menu.id = 'editorContextMenu'; menu.className = 'editor-context-menu'; menu.hidden = true;
  menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', 'Acciones del elemento'); menu.tabIndex = -1;
  document.body.append(menu);
  let returnFocus = null;
  const paths = {
    text: 'M4 5h16 M12 5v15 M8 20h8',
    block: 'M4 4h16v16H4z M8 9h8 M8 13h8 M8 17h5',
    rename: 'm4 16 12-12 4 4L8 20H4z M13 7l4 4',
    duplicate: 'M8 8h13v13H8z M16 8V3H3v13h5',
    group: 'M3 3h6v6H3z M15 15h6v6h-6z M15 3h6v6h-6z M3 15h6v6H3z M9 6h6 M18 9v6 M15 18H9 M6 15V9',
    ungroup: 'M3 3h6v6H3z M15 15h6v6h-6z M15 3h6v6h-6z M3 15h6v6H3z',
    forward: 'M12 20V4 M7 9l5-5 5 5',
    backward: 'M12 4v16 M7 15l5 5 5-5',
    front: 'M4 3h16 M12 21V7 M7 12l5-5 5 5',
    back: 'M4 21h16 M12 3v14 M7 12l5 5 5-5',
    left: 'M3 3v18 M7 6h13v4H7z M7 14h8v4H7z',
    center: 'M12 2v20 M4 6h16v4H4z M7 14h10v4H7z',
    right: 'M21 3v18 M4 6h13v4H4z M9 14h8v4H9z',
    top: 'M3 3h18 M6 7h4v13H6z M14 7h4v8h-4z',
    middle: 'M2 12h20 M6 4h4v16H6z M14 7h4v10h-4z',
    bottom: 'M3 21h18 M6 4h4v13H6z M14 9h4v8h-4z',
    hide: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M3 3l18 18',
    show: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    lock: 'M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',
    unlock: 'M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0 M12 14v3',
    position: 'M12 2v20 M2 12h20 M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12',
    delete: 'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
    plus: 'M12 3v18 M3 12h18',
    select: 'M3 8V3h5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5 M7 7h10v10H7z',
    fit: 'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
    style: 'M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 0-4h-1a2 2 0 0 1 0-4h4a4 4 0 0 0 4-4c0-3-4-6-9-6z M7 8h.01 M11 6h.01 M16 8h.01'
  };
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path'); path.setAttribute('d', paths[name] || paths.block); svg.append(path); return svg;
  }
  const field = target => target?.closest?.('input,textarea,select,option,[contenteditable="true"]');
  const surface = target => target?.closest?.('#stageWrap,#layerList');
  function blocked() {
    return $('.app')?.hidden || $('.app')?.inert || E.running || E.editing ||
      !!document.querySelector('dialog[open],.ai-workbench.is-studio,#modalBackdrop:not([hidden]),#exportBackdrop:not([hidden]),#layerSurface.photo-brushing,#layerSurface.crop-mode');
  }
  function close(restore = false) {
    if (menu.hidden) return;
    menu.hidden = true;
    if (restore) {
      const target = returnFocus?.isConnected && returnFocus !== document.body ? returnFocus : $('#stageWrap');
      target?.focus?.({preventScroll: true});
    }
  }
  function run(callback) {
    close(true);
    if (blocked()) { E.toast('Termina la edición o generación activa antes de usar esta acción.'); return; }
    try {
      const result = callback();
      if (result?.then) result.catch(error => E.toast(error.message || 'No se pudo completar la acción.'));
    } catch (error) { E.toast(error.message || 'No se pudo completar la acción.'); }
  }
  function item(parent, action, label, glyph, callback, enabled = true, shortcut) {
    const button = document.createElement('button'), text = document.createElement('span');
    button.type = 'button'; button.dataset.contextAction = action; button.setAttribute('role', 'menuitem'); button.tabIndex = -1;
    button.title = label; button.setAttribute('aria-label', label); button.disabled = !enabled;
    text.textContent = label; button.append(icon(glyph), text);
    if (shortcut) { const key = document.createElement('kbd'); key.textContent = shortcut; button.append(key); }
    button.onclick = () => run(callback); parent.append(button); return button;
  }
  function section(title, grid = false) {
    const root = document.createElement('div'); root.className = 'editor-context-section';
    if (title) { const label = document.createElement('p'); label.textContent = title; label.className = 'editor-context-section-title'; root.append(label); }
    const body = document.createElement('div'); body.className = grid ? 'editor-context-grid' : 'editor-context-items';
    root.append(body); menu.append(root); return body;
  }
  function native(id) { const button = $('#'+id); if (!button || button.disabled) return; button.click(); }
  function nativeEnabled(id) { const button = $('#'+id); return !!button && !button.disabled; }
  function layerAction(action) {
    if (typeof E.layerAction !== 'function') throw Error('Recarga el editor para activar esta acción.');
    E.layerAction(action);
  }
  function selectTarget(target) {
    const doc = E.document(), group = target.closest('.layer-group-block');
    const selected = new Set(E.selection().map(layer => layer.id));
    if (group) {
      if (group.dataset.groupId) {
        const ids = doc.layers.filter(layer => layer.groupId === group.dataset.groupId).map(layer => layer.id);
        if (!ids.every(id => selected.has(id))) E.selectLayers(ids, {individual: true, includeHidden: true, includeLocked: true});
      } else group.querySelector('.layer-group-pick')?.click();
      return 'block';
    }
    const row = target.closest('.layer-block[data-id],.layer-row[data-id]');
    const node = row || target.closest('.design-layer[data-id],.selection-frame[data-id]');
    const layer = node && doc.layers.find(layer => layer.id === node.dataset.id);
    if (layer) {
      if (!selected.has(layer.id)) E.selectLayers([layer.id], {individual: !!row, includeLocked: true, includeHidden: !!row});
      return row ? 'block' : 'canvas';
    }
    E.selectLayers([], {individual: true}); return 'canvas';
  }
  function render(origin) {
    const doc = E.document(), selected = E.selection(), single = selected.length === 1 ? selected[0] : null;
    const allUnlocked = !!selected.length && selected.every(layer => !layer.locked);
    const canMove = allUnlocked && selected.every(layer => !layer.positionLocked);
    const mutationAPI = typeof E.layerAction === 'function';
    menu.replaceChildren(); menu.dataset.origin = origin;
    const heading = document.createElement('div'); heading.className = 'editor-context-heading';
    heading.textContent = single ? single.name : selected.length ? selected.length+' elementos' : 'Lienzo'; menu.append(heading);
    if (!selected.length) {
      const actions = section();
      item(actions, 'add-text', 'Agregar texto', 'text', () => $('[data-add="text"]')?.click(), !!$('[data-add="text"]'));
      item(actions, 'select-all', 'Seleccionar todo', 'select', () => E.selectLayers(doc.layers.filter(layer => layer.visible && !layer.locked).map(layer => layer.id), {individual: true}), doc.layers.some(layer => layer.visible && !layer.locked), 'Ctrl+A');
      item(actions, 'fit', 'Encajar lienzo', 'fit', () => native('zoomFit'), nativeEnabled('zoomFit'));
      return;
    }
    const edit = section();
    if (single?.type === 'text') {
      item(edit, 'edit-canvas', 'Editar texto en el lienzo', 'text', () => E.editText(single.id), allUnlocked && single.visible && typeof E.editText === 'function', 'Enter');
      item(edit, 'edit-block', 'Editar texto en el bloque', 'block', () => E.editBlockText(single.id), allUnlocked && typeof E.editBlockText === 'function');
    }
    if (single && single.type !== 'text') item(edit, 'properties', 'Propiedades', 'block', () => {
      if (!$('.inspector')?.classList.contains('open')) native('toggleInspector');
      $('[data-inspector="properties"]')?.click();
    }, !!$('[data-inspector="properties"]'));
    if (single) item(edit, 'rename', 'Renombrar capa', 'rename', () => E.renameLayer(single.id), allUnlocked && typeof E.renameLayer === 'function', 'F2');
    item(edit, 'duplicate', 'Duplicar', 'duplicate', () => native('duplicateBtn'), allUnlocked && nativeEnabled('duplicateBtn'), 'Ctrl+D');
    if (selected.length > 1) item(edit, 'group', 'Agrupar', 'group', () => native('groupBtn'), allUnlocked && nativeEnabled('groupBtn'), 'Ctrl+G');
    if (selected.some(layer => layer.groupId)) item(edit, 'ungroup', 'Desagrupar', 'ungroup', () => native('ungroupBtn'), allUnlocked && nativeEnabled('ungroupBtn'), 'Ctrl+Shift+G');
    if ($('#copyLayerStyle') || $('#pasteLayerStyle')) {
      const style = section('Estilo');
      if ($('#copyLayerStyle')) item(style, 'copy-style', 'Copiar estilo', 'style', () => native('copyLayerStyle'), !!single && nativeEnabled('copyLayerStyle'));
      if ($('#pasteLayerStyle')) item(style, 'paste-style', 'Pegar estilo', 'style', () => native('pasteLayerStyle'), allUnlocked && nativeEnabled('pasteLayerStyle'));
    }
    const ids = new Set(selected.map(layer => layer.id)), indexes = doc.layers.map((layer, index) => ids.has(layer.id) ? index : -1).filter(index => index >= 0);
    const canForward = allUnlocked && indexes.some(index => doc.layers.slice(index+1).some(layer => !ids.has(layer.id)));
    const canBackward = allUnlocked && indexes.some(index => doc.layers.slice(0, index).some(layer => !ids.has(layer.id)));
    const order = section('Ordenar', true);
    for (const [action, label, glyph, enabled] of [
      ['forward', 'Adelante', 'forward', canForward], ['backward', 'Atrás', 'backward', canBackward],
      ['front', 'Al frente', 'front', canForward], ['back', 'Al fondo', 'back', canBackward]
    ]) item(order, action, label, glyph, () => layerAction(action), mutationAPI && enabled);
    const align = section('Alinear al lienzo', true); align.classList.add('editor-context-align');
    for (const [action, label] of [['left', 'Izquierda'], ['center', 'Centro horizontal'], ['right', 'Derecha'], ['top', 'Arriba'], ['middle', 'Centro vertical'], ['bottom', 'Abajo']]) {
      item(align, 'align-'+action, label, action, () => layerAction('align-'+action), mutationAPI && canMove);
    }
    const state = section();
    if (selected.some(layer => layer.visible)) item(state, 'hide', 'Ocultar', 'hide', () => layerAction('hide'), mutationAPI);
    if (selected.some(layer => !layer.visible)) item(state, 'show', 'Mostrar', 'show', () => layerAction('show'), mutationAPI);
    if (selected.some(layer => !layer.locked)) item(state, 'lock', 'Bloquear', 'lock', () => layerAction('lock'), mutationAPI);
    if (selected.some(layer => layer.locked)) item(state, 'unlock', 'Desbloquear', 'unlock', () => layerAction('unlock'), mutationAPI);
    if (selected.some(layer => !layer.positionLocked)) item(state, 'position-lock', 'Fijar posición', 'position', () => layerAction('position-lock'), mutationAPI && allUnlocked);
    if (selected.some(layer => layer.positionLocked)) item(state, 'position-unlock', 'Soltar posición', 'position', () => layerAction('position-unlock'), mutationAPI && allUnlocked);
    const destructive = section();
    item(destructive, 'delete', 'Eliminar', 'delete', () => native('deleteBtn'), allUnlocked && nativeEnabled('deleteBtn'), 'Supr').classList.add('context-delete');
  }
  function open(target, x, y, preserveSelection = false) {
    if (!target || field(target) || !surface(target) || blocked()) return false;
    close(); returnFocus = document.activeElement;
    const origin = preserveSelection ? 'canvas' : selectTarget(target); render(origin); menu.hidden = false; menu.style.visibility = 'hidden';
    const rect = menu.getBoundingClientRect(), width = window.innerWidth || document.documentElement.clientWidth, height = window.innerHeight || document.documentElement.clientHeight;
    menu.style.left = Math.max(8, Math.min(x, width-rect.width-8))+'px';
    menu.style.top = Math.max(8, Math.min(y, height-rect.height-8))+'px'; menu.style.visibility = '';
    (menu.querySelector('button:not(:disabled)') || menu).focus({preventScroll: true}); return true;
  }
  function pointer(event) {
    if (menu.contains(event.target)) return;
    close();
    // Preserve a multiselection before the native layer pointer handler sees button 2.
    if (event.button === 2 && surface(event.target) && !field(event.target) && !blocked()) event.stopImmediatePropagation();
  }
  function contextMenu(event) {
    if (menu.contains(event.target)) { event.preventDefault(); return; }
    if (open(event.target, event.clientX, event.clientY)) { event.preventDefault(); event.stopPropagation(); }
  }
  function keyboardOpen(event) {
    if (!(event.key === 'ContextMenu' || event.key === 'F10' && event.shiftKey) || menu.contains(event.target) || field(event.target) || blocked()) return;
    const target = document.activeElement;
    if (!surface(target)) return;
    const bounds = target.getBoundingClientRect();
    const preserve = !!target.closest('#stageWrap') && !target.closest('.design-layer,.selection-frame') && E.selection().length > 0;
    if (open(target, bounds.left+Math.min(bounds.width/2, 100), bounds.bottom, preserve)) { event.preventDefault(); event.stopImmediatePropagation(); }
  }
  function keyboard(event) {
    // A focused menu owns the keyboard; editor shortcuts must never mutate layers here.
    event.preventDefault(); event.stopImmediatePropagation();
    const buttons = [...menu.querySelectorAll('button:not(:disabled)')], index = buttons.indexOf(document.activeElement);
    if (event.key === 'Escape' || event.key === 'Tab') { close(true); return; }
    if (['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) {
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length-1 : ['ArrowDown', 'ArrowRight'].includes(event.key) ? (index+1)%buttons.length : (index-1+buttons.length)%buttons.length;
      buttons[next]?.focus();
    } else if (event.key === 'Enter' || event.key === ' ') { if (index >= 0) buttons[index].click(); }
  }
  function scroll(event) { if (!menu.contains(event.target)) close(); }
  const onChange = () => close();
  document.addEventListener('pointerdown', pointer, true); document.addEventListener('contextmenu', contextMenu);
  document.addEventListener('keydown', keyboardOpen, true); document.addEventListener('scroll', scroll, true);
  menu.addEventListener('keydown', keyboard); window.addEventListener('resize', onChange); window.addEventListener('blur', onChange);
  window.addEventListener('unes:document', onChange); window.addEventListener('unes:selection', onChange);
  window.addEventListener('pagehide', () => {
    document.removeEventListener('pointerdown', pointer, true); document.removeEventListener('contextmenu', contextMenu);
    document.removeEventListener('keydown', keyboardOpen, true); document.removeEventListener('scroll', scroll, true);
    window.removeEventListener('resize', onChange); window.removeEventListener('blur', onChange);
    window.removeEventListener('unes:document', onChange); window.removeEventListener('unes:selection', onChange);
  }, {once: true});
  window.UnesEditorContextMenu = {open, close};
  return {ready: true};
})();
