window.UnesContextToolbarReady = (async () => {
  'use strict';
  const E = window.UnesEditor;
  await Promise.all([E.ready, window.UnesPanelsReady, window.UnesContent?.ready,
    window.UnesDesignAids?.ready, window.UnesTopbarReady]);
  const $ = selector => document.querySelector(selector);
  const editor = $('.editor'), context = $('.canvas-context'), selection = $('#selectionToolbar');
  if (!window.UnesCanvasWorkspace?.ready || !context || !selection) return;
  const styleRow = selection.querySelector('.toolbar-style-row');
  const actionRow = selection.querySelector('.toolbar-action-row');
  const paths = {
    edit: 'm4 16 12-12 4 4L8 20H4z M13 7l4 4',
    image: 'M3 4h18v16H3z M3 15l5-5 5 5 3-3 5 5 M16 7h.01',
    replace: 'M4 7h14l-3-3 M20 17H6l3 3 M20 7v4 M4 17v-4',
    background: 'M4 4h7 M4 4v7 M20 13v7h-7 M15 3l6 6-10 10H5v-6z M13 5l6 6',
    brush: 'm15 3 6 6-9 9-6-6z M6 12c-4 0 0 8-4 9 4 1 9-1 10-3',
    crop: 'M6 3v15h15 M3 6h15v15',
    opacity: 'M4 4h16v16H4z M4 12h16 M12 4v16 M8 4v16 M16 4v16 M4 8h16 M4 16h16',
    color: 'm5 16 7-13 7 13 M8 11h8 M4 21h16',
    spark: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z',
    effects: 'm4 20 12-12 4 4L8 24 M13 2v4 M19 1v4 M20 7h4',
    text: 'M4 5h16 M12 5v15 M8 20h8',
    palette: 'M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 0-4h-1a2 2 0 0 1 0-4h4a4 4 0 0 0 4-4c0-3-4-6-9-6z M7 8h.01 M11 6h.01 M16 8h.01',
    plus: 'M12 4v16 M4 12h16'
  };
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', paths[name] || paths.edit); svg.append(path); return svg;
  }
  function button(id, label, glyph, callback, iconOnly = false) {
    const node = document.createElement('button'), text = document.createElement('span');
    node.id = id; node.type = 'button'; node.className = 'context-command';
    node.title = label; node.setAttribute('aria-label', label); text.textContent = label;
    if (glyph) node.append(icon(glyph)); node.append(text);
    if (iconOnly) node.classList.add('context-icon-only');
    node.onclick = () => {
      try { callback(); } catch (error) { E.toast(error.message); }
    };
    return node;
  }
  const move = (parent, ...nodes) => nodes.filter(Boolean).forEach(node => parent.append(node));
  const closeMenus = () => context.querySelectorAll('details[open]').forEach(menu => { menu.open = false; });
  function openTool(name) {
    closeMenus();
    $('[data-panel="tools"]')?.click();
    const quick = $('.tools-quick-grid [aria-label="Acceso rápido '+name+'"]');
    if (quick) { quick.click(); return; }
    const category = ['Texto avanzado'].includes(name) ? 'Texto' : 'Foto';
    [...window.UnesPanelBrowser?.controllers.tools?.tabs.children || []]
      .find(tab => tab.dataset.category === category)?.click();
    $('#toolGallery [aria-label="Abrir herramienta '+name+'"]')?.click();
  }
  editor.classList.add('canvas-canva-toolbar'); context.classList.add('context-floating-bar');
  context.setAttribute('aria-label', 'Barra de herramientas del diseño');

  // Keep one visual toolbar above the canvas; move view settings to the footer.
  const footer = $('.canvas-footer-left');
  if (footer) move(footer, $('#canvasViewMenu'), $('#canvasDocumentMenu'), $('#canvasDimensions'));
  const editMenu = $('#projectEditMenu .project-command-panel');
  if (editMenu) move(editMenu, $('#previewCurrent'), $('#studioAiShortcut'));

  const color = $('#quickColor'), colorLabel = color?.parentElement;
  if (colorLabel) {
    colorLabel.classList.add('context-color-control'); colorLabel.title = 'Color';
    colorLabel.replaceChildren(icon('color'), color);
  }
  const typeTools = document.createElement('div'); typeTools.className = 'context-type-tools';
  const textSelection = () => E.selection().filter(layer => layer.type === 'text' && !layer.locked);
  function textStyle(key, value) {
    if (E.running || E.editing) { E.toast('Termina primero la edición activa.'); return; }
    const targets = textSelection();
    if (targets.length) E.updateLayers(targets.map(layer => ({id: layer.id, patch: {[key]: value(targets)}})));
  }
  const bold = button('contextBold', 'Negrita', null, () => textStyle('weight', items => items.every(layer => layer.weight >= 700) ? 400 : 700), true);
  const italic = button('contextItalic', 'Cursiva', null, () => textStyle('italic', items => !items.every(layer => layer.italic)), true);
  const underline = button('contextUnderline', 'Subrayado', null, () => textStyle('underline', items => !items.every(layer => layer.underline)), true);
  for (const [node, glyph] of [[bold, 'B'], [italic, 'I'], [underline, 'U']]) {
    const face = document.createElement('b'); face.textContent = glyph; face.setAttribute('aria-hidden', 'true'); node.prepend(face);
  }
  typeTools.append(bold, italic, underline);
  const edit = button('contextEdit', 'Editar', 'edit', () => {
    const items = E.selection(), layer = items.length === 1 ? items[0] : null;
    if (layer?.type === 'text' && !layer.locked) E.editText(layer.id);
    else $('#canvasStyleMenu').open = true;
  });
  const photo = $('#canvasPhotoMenu');
  const palette = document.createElement('div'); palette.className = 'context-palette'; palette.setAttribute('aria-label', 'Colores de marca');
  function renderPalette(colors) {
    palette.replaceChildren();
    for (const color of colors) {
      const swatch = button('', 'Aplicar color '+color, null, () => E.applyColor(color));
      swatch.removeAttribute('id'); swatch.className = 'context-palette-swatch'; swatch.style.backgroundColor = color; swatch.dataset.color = color; palette.append(swatch);
    }
  }
  renderPalette([...document.querySelectorAll('#panel-brand .brand-swatches [data-brand-color]')].map(swatch => swatch.dataset.brandColor));
  window.addEventListener('unes:brand', event => {
    renderPalette(event.detail.colors);
    sync();
  });
  move(styleRow, edit, photo, $('#quickFamilyWrap'), $('#quickFontWrap'), typeTools, colorLabel, palette);

  const replace = button('contextReplace', 'Reemplazar', 'replace', () => $('#replaceFramePhoto')?.click());
  const remove = button('contextRemoveBackground', 'Quitafondos', 'background', () => openTool('Quitar fondo'));
  const brush = button('contextBrush', 'Borrador de foto', 'brush', () => openTool('Pincel de recorte'), true);
  const crop = button('contextCrop', 'Recortar y encuadrar', 'crop', () => openTool('Encuadrar foto'), true);
  const opacity = document.createElement('details'); opacity.id = 'contextOpacityMenu'; opacity.className = 'canvas-module context-opacity-menu';
  const opacitySummary = document.createElement('summary');
  opacitySummary.title = 'Transparencia'; opacitySummary.setAttribute('aria-label', 'Transparencia'); opacitySummary.setAttribute('aria-expanded', 'false'); opacitySummary.append(icon('opacity'));
  const opacityPanel = document.createElement('div'); opacityPanel.className = 'canvas-module-panel';
  const opacityTitle = document.createElement('strong'); opacityTitle.textContent = 'Opacidad'; opacityPanel.append(opacityTitle);
  move(opacityPanel, $('#quickOpacity')?.parentElement); opacity.append(opacitySummary, opacityPanel);
  opacity.addEventListener('toggle', () => {
    opacitySummary.setAttribute('aria-expanded', String(opacity.open));
    if (opacity.open) context.querySelectorAll('details[open]').forEach(menu => { if (menu !== opacity) menu.open = false; });
  });
  const effects = button('contextEffects', 'Efectos', 'spark', () => { closeMenus(); $('[data-panel="effects"]')?.click(); });
  const animate = button('contextAnimate', 'Animar', 'spark', () => { closeMenus(); ($('#contextMotion') || $('#openMotionStudio'))?.click(); });
  const more = $('#quickDuplicate')?.closest('details');
  move(actionRow, replace, remove, brush, crop, opacity, effects, animate, $('#canvasPositionMenu'), $('#canvasStyleMenu'), more);
  // Existing More keeps its native commands and receives the same icon treatment.
  if (more) { more.classList.add('context-more'); more.querySelector('summary').textContent = '•••'; more.querySelector('summary').setAttribute('aria-label', 'Más herramientas'); }

  const empty = $('.canvas-context-empty'); empty.replaceChildren();
  empty.append(
    button('contextAddText', 'Texto', 'text', () => $('[data-add="text"]')?.click()),
    button('contextAddElement', 'Elementos', 'plus', () => $('[data-panel="elements"]')?.click()),
    button('contextAddImage', 'Imagen', 'image', () => $('#uploadBtn')?.click()),
    button('contextBackground', 'Fondo', 'palette', () => { $('[data-panel="brand"]')?.click(); $('#backgroundColor')?.focus(); }),
    button('contextPageAnimate', 'Animar', 'spark', () => $('#openMotionStudio')?.click())
  );
  function sync() {
    const items = E.selection(), layer = items.length === 1 ? items[0] : null;
    const isText = !!items.length && items.every(layer => layer.type === 'text');
    const isPhoto = layer?.type === 'image' && !layer.qr;
    const canEdit = items.some(layer => !layer.locked) && !E.running;
    context.dataset.selection = isPhoto ? 'photo' : isText ? 'text' : items.length > 1 ? 'group' : layer ? 'shape' : 'canvas';
    edit.hidden = !!isPhoto || !!layer?.qr || items.length !== 1;
    edit.disabled = !canEdit; typeTools.hidden = !isText;
    edit.title = isText ? 'Editar texto en el lienzo (Enter)' : 'Editar';
    edit.setAttribute('aria-label', edit.title);
    for (const [node, active] of [[bold, items.every(layer => layer.weight >= 700)], [italic, items.every(layer => layer.italic)], [underline, items.every(layer => layer.underline)]]) {
      node.disabled = !canEdit; node.setAttribute('aria-pressed', String(!!items.length && active));
    }
    palette.hidden = !layer || !['rect', 'circle'].includes(layer.type);
    for (const swatch of palette.children) { swatch.disabled = !canEdit; swatch.setAttribute('aria-pressed', String(layer?.color === swatch.dataset.color)); }
    if (colorLabel) colorLabel.style.setProperty('--selected-color', color.value);
    replace.hidden = !isPhoto || !layer.mask; replace.disabled = !canEdit;
    for (const node of [remove, brush, crop]) { node.hidden = !isPhoto; node.disabled = !canEdit; }
    effects.hidden = !items.length || !!isPhoto; effects.disabled = !canEdit;
    animate.disabled = !canEdit;
    if (photo && !photo.hidden) {
      const summary = photo.querySelector('summary'); summary.querySelector('span').textContent = layer?.qr ? 'Editar QR' : 'Editar';
      summary.setAttribute('aria-label', layer?.qr ? 'Editar código QR' : 'Editar imagen'); summary.title = summary.getAttribute('aria-label');
    }
  }
  function outside(event) { if (!opacity.contains(event.target)) opacity.open = false; }
  function menuToggle(event) {
    const current = event.target;
    if (current.tagName !== 'DETAILS' || !current.open) return;
    context.querySelectorAll('details[open]').forEach(other => {
      if (other !== current && !other.contains(current) && !current.contains(other)) other.open = false;
    });
  }
  function escape(event) {
    if (event.key !== 'Escape') return;
    const open = context.querySelector('details[open]');
    if (!open) return;
    event.preventDefault(); event.stopPropagation(); closeMenus(); open.querySelector('summary')?.focus();
  }
  context.addEventListener('keydown', escape, true); context.addEventListener('toggle', menuToggle, true); document.addEventListener('pointerdown', outside);
  window.addEventListener('unes:selection', sync); window.addEventListener('unes:document', sync);
  window.addEventListener('pagehide', () => {
    context.removeEventListener('keydown', escape, true); context.removeEventListener('toggle', menuToggle, true); document.removeEventListener('pointerdown', outside);
    window.removeEventListener('unes:selection', sync); window.removeEventListener('unes:document', sync);
  }, {once: true});
  sync(); E.refresh();
  return {ready: true};
})();
