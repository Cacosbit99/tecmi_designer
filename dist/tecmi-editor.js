/* Desktop layout for the same project, tools and history used by Studio Touch. */
window.TecmiEditorLayoutReady = (async () => {
  'use strict';
  const editor = window.UnesEditor;
  await Promise.all([editor.ready, window.UnesStudioTouchReady]);

  const find = selector => document.querySelector(selector);
  const shell = find('.app');
  const rail = find('#studioNavigation');
  const resources = find('.library-panel');
  const inspector = find('.inspector');
  if (!rail || !resources || !inspector) return;

  const element = (tag, className, label) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label) node.textContent = label;
    return node;
  };
  const paths = {
    plus: 'M4 12h16 M12 4v16',
    pointer: 'm5 3 15 10-7 1-3 7z',
    rect: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z',
    circle: 'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0z',
    arc: 'M3 17a9 9 0 0 1 18 0',
    text: 'M4 5h16 M12 5v15 M8 20h8 M4 5v4 M20 5v4',
    media: 'M3 5h18v14H3z M10 9l5 3-5 3z',
    templates: 'M3 3h8v8H3z M13 3h8v8h-8z M3 13h8v8H3z M13 13h8v8h-8z',
    elements: 'M3 4h7v7H3z M21 7.5a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0z M5 20l7-7 7 7z',
    layers: 'm12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
    folder: 'M3 6h7l2 2h9v11H3z',
    grid: 'M3 3h18v18H3z M9 3v18 M15 3v18 M3 9h18 M3 15h18',
    down: 'm6 9 6 6 6-6'
  };
  function icon(name) {
    const namespace = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(namespace, 'svg');
    const path = document.createElementNS(namespace, 'path');
    svg.classList.add('tecmi-editor-icon');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', paths[name]);
    svg.append(path);
    return svg;
  }
  function button(label, graphic, action, showText = false) {
    const control = element('button', 'tecmi-editor-button');
    control.type = 'button';
    control.title = label;
    control.setAttribute('aria-label', label);
    if (graphic) control.append(icon(graphic));
    if (showText) control.append(element('span', '', label));
    control.addEventListener('click', action);
    return control;
  }

  function openResource(name) {
    const panel = name === 'text' ? 'elements' : name;
    find('.rail-item[data-panel="' + panel + '"]').click();
    if (panel === 'elements') {
      const type = name === 'text' ? 'text' : 'all';
      if (window.UnesElementCatalog.state.type !== type) find('#iconSearch').value = '';
      window.UnesElementCatalog.selectType(type);
    }
  }

  const tabs = element('nav', 'tecmi-resource-tabs');
  tabs.setAttribute('aria-label', 'Recursos de diseño');
  for (const [name, label, graphic] of [
    ['templates', 'Plantillas', 'templates'], ['elements', 'Elementos', 'elements'],
    ['text', 'Texto', 'text'], ['assets', 'Medios', 'media']
  ]) {
    const control = button(label, graphic, () => openResource(name), true);
    control.dataset.resource = name;
    tabs.append(control);
  }
  resources.prepend(tabs);

  const solid = '#064d38';
  const colors = [solid, '#91dc47', '#90dbc8', '#f8f4e8'];
  const shapes = [
    {name: 'Rectángulo', group: 'Rectángulos', graphic: 'rect', ratio: 0.68},
    {name: 'Círculo', group: 'Círculos', graphic: 'circle', ratio: 1},
    {name: 'Arco', group: 'Arcos', graphic: 'arc', ratio: 0.5}
  ];
  function insertShape(shape, variant) {
    const project = editor.document();
    const w = Math.round(Math.min(project.width, project.height) * 0.3);
    const h = Math.round(w * shape.ratio);
    const arc = shape.graphic === 'arc';
    const type = shape.graphic === 'circle' ? 'circle' : 'rect';
    const layer = {
      type, name: shape.name, w, h,
      x: Math.round((project.width - w) / 2), y: Math.round((project.height - h) / 2),
      color: colors[variant === 2 ? 3 : variant === 1 ? 2 : 0]
    };
    if (arc) layer.vector = {d: 'M0 50 A50 50 0 0 1 100 50 Z', width: 100, height: 50};
    else if (type === 'rect') layer.radius = Math.round(w * 0.09);
    if (variant === 2) layer.outline = {enabled: true, color: solid, width: 4, opacity: 1};
    try { editor.addLayer(layer); }
    catch (error) { editor.toast(error.message); }
  }

  const quickRail = element('div', 'tecmi-quick-rail');
  quickRail.setAttribute('role', 'group');
  quickRail.setAttribute('aria-label', 'Acciones del lienzo');
  quickRail.append(
    button('Añadir elementos', 'plus', () => openResource('elements')),
    button('Mover elementos', 'pointer', () => find('#selectMove').click()),
    ...shapes.map(shape => button('Añadir ' + shape.name.toLowerCase(), shape.graphic, () => insertShape(shape, 0))),
    button('Explorar estilos de texto', 'text', () => openResource('text')),
    button('Importar imagen o video', 'media', () => find('#assetInput').click()),
    button('Ver capas', 'layers', () => {
      inspector.classList.add('open');
      find('[data-inspector="layers"]').click();
    })
  );
  rail.prepend(quickRail);

  const catalog = find('#panel-elements .element-browser');
  const shelf = element('div', 'tecmi-shape-shelf');
  for (const shape of shapes) {
    const group = element('section', 'tecmi-shape-group');
    group.dataset.shapeGroup = shape.graphic;
    const tiles = element('div', 'tecmi-shape-tiles');
    for (const [index, label] of ['verde', 'menta', 'con contorno'].entries()) {
      const control = button('Añadir ' + shape.name.toLowerCase() + ' ' + label, null, () => insertShape(shape, index));
      const sample = element('span', 'tecmi-shape-sample');
      sample.dataset.kind = shape.graphic;
      sample.dataset.variant = String(index);
      control.append(sample);
      tiles.append(control);
    }
    group.append(element('h3', '', shape.group), tiles);
    shelf.append(group);
  }
  catalog.querySelector('.element-navigation').after(shelf);

  function syncResources() {
    const native = rail.querySelector('.rail-item.active')?.dataset.panel;
    const {type, category, query} = window.UnesElementCatalog.state;
    const current = native === 'elements' && type === 'text' ? 'text' : native;
    for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.resource === current));
    const normalize = window.UnesElementCatalog.normalize;
    const keywords = normalize(query).split(/\s+/).filter(Boolean);
    for (const group of shelf.children) {
      const shape = shapes.find(item => item.graphic === group.dataset.shapeGroup);
      const label = normalize(shape.name + ' ' + shape.group + ' forma básico verde menta contorno');
      group.hidden = !keywords.every(word => label.includes(word));
    }
    shelf.hidden = !['all', 'shape'].includes(type) || !['Todos', 'Básicos'].includes(category) || [...shelf.children].every(group => group.hidden);
  }
  const railObserver = new MutationObserver(syncResources);
  railObserver.observe(rail, {subtree: true, attributes: true, attributeFilter: ['class']});
  window.addEventListener('unes:element-filter', syncResources);
  syncResources();

  const name = find('.project-command-bar .project-name');
  const projectIcon = icon('folder');
  projectIcon.classList.add('tecmi-project-icon');
  name.prepend(projectIcon);
  const view = element('div', 'tecmi-editor-view');
  const guides = button('Guías', 'grid', () => find('#gridBtn').click(), true);
  const zoom = element('details', 'tecmi-editor-zoom');
  const summary = element('summary', 'tecmi-editor-button');
  const zoomLabel = element('span');
  summary.setAttribute('aria-label', 'Ampliación del lienzo');
  summary.append(zoomLabel, icon('down'));
  const zoomValues = element('div', 'tecmi-zoom-values');
  for (const [label, value] of [['Encajar', null], ['50 %', .5], ['75 %', .75], ['100 %', 1], ['125 %', 1.25], ['150 %', 1.5], ['200 %', 2], ['400 %', 4]]) {
    zoomValues.append(button(label, null, () => {
      if (value === null) find('#zoomFit').click();
      else editor.setZoom(value);
      zoom.open = false;
      summary.focus();
    }, true));
  }
  zoom.append(summary, zoomValues);
  view.append(guides, zoom);
  find('#redoBtn').after(view);

  function syncView() {
    zoomLabel.textContent = Math.round(editor.view().zoom * 100) + ' %';
    guides.setAttribute('aria-pressed', find('#gridBtn').getAttribute('aria-pressed'));
  }
  function closeZoom(event) { if (!zoom.contains(event.target)) zoom.open = false; }
  zoom.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !zoom.open) return;
    event.stopPropagation();
    zoom.open = false;
    summary.focus();
  });
  window.addEventListener('unes:view', syncView);
  document.addEventListener('pointerdown', closeZoom);
  syncView();

  const properties = find('#propertiesPane');
  const propertiesTab = find('[data-inspector="properties"]');
  const inspectorTabs = inspector.querySelector('.inspector-tabs');
  const geometries = [['POSICIÓN X', 'X'], ['POSICIÓN Y', 'Y'], ['ANCHO', 'W'], ['ALTO', 'H']];
  const mobile = window.matchMedia?.('(max-width: 760px), (max-width: 1024px) and (pointer: coarse)');
  let arranged = false;

  function styleProperties() {
    if (mobile?.matches) return;
    const form = properties.querySelector('.properties');
    if (!form || form.dataset.tecmiProperties) return;
    form.dataset.tecmiProperties = 'true';
    for (const [label, abbreviation] of geometries) {
      const field = form.querySelector('[aria-label="' + label + '"]');
      if (field) field.parentElement.dataset.dimension = abbreviation;
    }
    const input = form.querySelector('input[aria-label="COLOR"]');
    if (!input) return;
    const group = element('fieldset', 'tecmi-inspector-fill');
    const swatches = element('div', 'tecmi-inspector-swatches');
    const choices = colors.map(color => {
      const control = button('Aplicar ' + color.toUpperCase(), null, () => {
        input.value = color;
        input.dispatchEvent(new Event('change', {bubbles: true}));
        syncColor();
      });
      control.style.setProperty('--tecmi-swatch', color);
      control.disabled = input.disabled;
      swatches.append(control);
      return [color, control];
    });
    const nativePicker = input.parentElement;
    nativePicker.classList.add('tecmi-existing-color');
    const custom = element('label', 'tecmi-color-picker');
    const picker = element('input');
    picker.type = 'color';
    picker.value = input.value;
    picker.disabled = input.disabled;
    picker.setAttribute('aria-label', 'Color personalizado');
    picker.addEventListener('change', () => {
      input.value = picker.value;
      input.dispatchEvent(new Event('change', {bubbles: true}));
      syncColor();
    });
    custom.append(icon('plus'), picker);
    swatches.append(custom);
    group.append(element('legend', '', 'Relleno'), swatches);
    form.append(group);
    function syncColor() {
      picker.value = input.value;
      for (const [color, control] of choices) control.setAttribute('aria-pressed', String(input.value.toLowerCase() === color));
    }
    input.addEventListener('input', syncColor);
    syncColor();
  }

  function arrangeInspector() {
    if (!mobile?.matches && !arranged) {
      inspector.insertBefore(properties, find('#layersPane'));
      inspectorTabs.prepend(propertiesTab);
      propertiesTab.click();
      arranged = true;
    } else if (mobile?.matches && arranged) {
      inspector.append(properties);
      inspectorTabs.append(propertiesTab);
      arranged = false;
    }
    // Refreshing rebuilds the property groups through each layout’s own observer.
    shell.classList.toggle('tecmi-desktop-editor', !mobile?.matches);
    editor.refresh();
    if (!mobile?.matches) styleProperties();
  }
  const propertyObserver = new MutationObserver(styleProperties);
  propertyObserver.observe(find('#propertiesContent'), {childList: true});
  mobile?.addEventListener('change', arrangeInspector);
  window.addEventListener('pagehide', () => {
    mobile?.removeEventListener('change', arrangeInspector);
    railObserver.disconnect();
    propertyObserver.disconnect();
    window.removeEventListener('unes:element-filter', syncResources);
    window.removeEventListener('unes:view', syncView);
    document.removeEventListener('pointerdown', closeZoom);
  }, {once: true});
  arrangeInspector();
})();
