/* Desktop layout for the same project, tools and history used by Studio Touch. */
window.TecmiEditorLayoutReady = (async () => {
  'use strict';
  const editor = window.UnesEditor;
  await Promise.all([editor.ready, window.UnesStudioTouchReady]);

  const find = selector => document.querySelector(selector);
  const shell = find('.app');
  if (!find('#studioNavigation')) return;

  const element = (tag, className, label) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label) node.textContent = label;
    return node;
  };
  const paths = {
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
  const geometries = [['POSICIÓN X', 'X'], ['POSICIÓN Y', 'Y'], ['ANCHO', 'W'], ['ALTO', 'H']];
  const mobile = window.matchMedia?.('(max-width: 760px), (max-width: 1024px) and (pointer: coarse)');
  let colorControls;

  function styleProperties() {
    if (mobile?.matches) return;
    const form = properties.querySelector('.properties');
    if (colorControls?.form === form || !form) return;
    for (const [label, abbreviation] of geometries) {
      const field = form.querySelector('[aria-label="' + label + '"]');
      if (field) field.parentElement.dataset.dimension = abbreviation;
    }
    const input = form.querySelector('input[aria-label="COLOR"]');
    if (!input) { colorControls = null; return; }
    const colors = ['#064d38', '#91dc47', '#90dbc8', '#f8f4e8'];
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
    const original = input.parentElement;
    const custom = element('div', 'tecmi-color-custom');
    const hex = element('input');
    hex.type = 'text';
    hex.maxLength = 7;
    hex.spellcheck = false;
    hex.disabled = input.disabled;
    hex.setAttribute('aria-label', 'Código hexadecimal del color');
    hex.addEventListener('input', () => hex.setCustomValidity(''));
    hex.addEventListener('change', () => {
      const color = hex.value.trim().replace(/^#/, '');
      if (!/^[\da-f]{6}$/i.test(color)) {
        hex.setCustomValidity('Escribe seis dígitos hexadecimales, por ejemplo #8A34DE.');
        hex.reportValidity();
        return;
      }
      input.value = '#' + color;
      input.dispatchEvent(new Event('change', {bubbles: true}));
      syncColor();
    });
    hex.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        hex.blur();
      }
    });
    const pickerLabel = element('label', 'tecmi-color-picker');
    pickerLabel.title = 'Elegir color personalizado';
    pickerLabel.append(input);
    custom.append(pickerLabel, hex);
    original.remove();
    group.append(element('legend', '', 'Relleno'), swatches, custom);
    form.append(group);

    function syncColor() {
      hex.value = input.value.toUpperCase();
      hex.setCustomValidity('');
      for (const [color, control] of choices) control.setAttribute('aria-pressed', String(input.value.toLowerCase() === color));
    }
    colorControls = {form, input, syncColor, current: input.value};
    syncColor();
  }

  function syncPropertyColor() {
    if (!colorControls?.form.isConnected || colorControls.current === colorControls.input.value) return;
    colorControls.current = colorControls.input.value;
    colorControls.syncColor();
  }

  function arrangeInspector() {
    shell.classList.toggle('tecmi-desktop-editor', !mobile?.matches);
    editor.refresh();
    if (!mobile?.matches) styleProperties();
  }

  const propertyObserver = new MutationObserver(styleProperties);
  propertyObserver.observe(find('#propertiesContent'), {childList: true});
  mobile?.addEventListener('change', arrangeInspector);
  window.addEventListener('unes:document', syncPropertyColor);
  window.addEventListener('pagehide', () => {
    mobile?.removeEventListener('change', arrangeInspector);
    propertyObserver.disconnect();
    window.removeEventListener('unes:document', syncPropertyColor);
    window.removeEventListener('unes:view', syncView);
    document.removeEventListener('pointerdown', closeZoom);
  }, {once: true});
  arrangeInspector();
})();
