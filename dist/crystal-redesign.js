/* Presentation layer only. Reuse the editor's controls, history and persistence. */
window.UnesCrystalReady = (async () => {
  'use strict';
  const E = window.UnesEditor;
  await Promise.all([E.ready, window.UnesPanelsReady, window.UnesTopbarReady,
    window.UnesContextToolbarReady, window.UnesFonts?.ready]);
  const $ = selector => document.querySelector(selector);
  const rail = $('.rail'), inspector = $('.inspector');
  if (!rail || !inspector || $('#railToggle')) return;
  document.body.classList.add('crystal-redesign');
  rail.id = 'studioNavigation';

  // Wrap only the labels: existing buttons and their event handlers stay intact.
  for (const button of rail.querySelectorAll('.rail-item')) {
    const nodes = [...button.childNodes].filter(node => node.nodeType === 3);
    const label = nodes.map(node => node.textContent).join('').trim();
    const span = document.createElement('span'); span.className = 'rail-label';
    span.textContent = label; nodes.forEach(node => node.remove()); button.append(span);
    button.title = label; button.setAttribute('aria-label', label);
  }
  const toggle = document.createElement('button');
  toggle.id = 'railToggle'; toggle.type = 'button'; toggle.className = 'rail-toggle';
  toggle.setAttribute('aria-controls', rail.id);
  toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4z M9 5v14 M13 9l3 3-3 3"/></svg><span class="rail-label">Expandir menú</span>';
  rail.prepend(toggle);
  let expanded = false;
  try { expanded = localStorage.getItem('unes-navigation-expanded') === 'true'; } catch {}
  function navigation(value, persist = false) {
    expanded = value; document.body.classList.toggle('navigation-expanded', value);
    toggle.setAttribute('aria-expanded', String(value));
    toggle.title = value ? 'Contraer menú' : 'Expandir menú';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.querySelector('.rail-label').textContent = toggle.title;
    if (persist) { try { localStorage.setItem('unes-navigation-expanded', String(value)); } catch {} }
    E.refresh();
  }
  toggle.addEventListener('click', () => navigation(!expanded, true));
  navigation(expanded);

  const heading = document.createElement('div'); heading.className = 'crystal-properties-heading';
  heading.innerHTML = '<h2>Propiedades</h2><span>SELECCIÓN</span>';
  $('#propertiesPane').prepend(heading);
  inspector.setAttribute('aria-label', 'Propiedades y capas del diseño');

  // Move native property inputs into sections, keeping listeners, validation and undo.
  // The editor rebuilds these fields after each selection. Observe only root children.
  const sectionState = new Map();
  function properties() {
    const root = $('#propertiesContent'), form = root.querySelector('.properties');
    if (!form || form.dataset.crystalOrganized) return;
    form.dataset.crystalOrganized = 'true';
    const layer = E.selected(); if (!layer) return;
    const groups = new Map();
    const group = (key, title) => {
      if (groups.has(key)) return groups.get(key);
      const details = document.createElement('details'); details.className = 'crystal-property-group';
      details.dataset.section = key; details.open = sectionState.get(key) ?? (key !== 'identity');
      const summary = document.createElement('summary'); summary.textContent = title;
      const fields = document.createElement('div'); fields.className = 'crystal-property-fields';
      details.append(summary, fields); details.addEventListener('toggle', () => sectionState.set(key, details.open));
      groups.set(key, {details, fields}); return groups.get(key);
    };
    const identity = group('identity', layer.type === 'text' ? 'Texto' : 'Elemento');
    const typography = layer.type === 'text' ? group('typography', 'Tipografía') : null;
    const appearance = group('appearance', 'Apariencia');
    const geometry = group('geometry', 'Posición y tamaño');
    const original = [...form.children];
    for (let index = 0; index < original.length; index++) {
      const node = original[index];
      const label = node.matches('label') ? node.textContent : node.querySelector('label')?.textContent || '';
      let target = geometry;
      if (/NOMBRE|CONTENIDO/.test(label)) target = identity;
      else if (/FUENTE|PESO|ALINEACIÓN DE TEXTO/.test(label)) target = typography || appearance;
      else if (/COLOR|OPACIDAD|RADIO|ENCUADRE/.test(label)) target = appearance;
      target.fields.append(node);
      // Native select fields use a sibling label; preserve that pair.
      if (node.matches('label') && original[index + 1]?.matches('select')) target.fields.append(original[++index]);
    }
    if (typography) {
      const field = (label, key, value, attrs = {}) => {
        const wrap = document.createElement('label'); wrap.className = 'crystal-field'; wrap.textContent = label;
        const input = document.createElement(key === 'fontFamily' ? 'select' : 'input');
        input.setAttribute('aria-label', label); input.disabled = !!layer.locked;
        if (key === 'fontFamily') {
          for (const option of $('#quickFamily')?.options || []) input.append(option.cloneNode(true));
        } else { input.type = 'number'; Object.assign(input, attrs); }
        input.value = value;
        input.addEventListener('change', () => {
          try {
            E.updateLayer(layer.id, {[key]: key === 'fontFamily' ? input.value : Number(input.value)});
          } catch (error) { input.value = value; E.toast(error.message); }
        });
        wrap.append(input); return wrap;
      };
      typography.fields.prepend(field('Fuente', 'fontFamily', layer.fontFamily || 'Inter'));
      typography.fields.append(
        field('Interlineado', 'lineHeight', layer.lineHeight ?? 1.14, {min: '.7', max: '3', step: '.05'}),
        field('Espacio entre letras', 'letterSpacing', layer.letterSpacing ?? 0, {min: '0', max: '50', step: '.5'})
      );
    }
    for (const {details, fields} of groups.values()) if (fields.childElementCount) form.append(details);
  }
  const observer = new MutationObserver(properties);
  observer.observe($('#propertiesContent'), {childList: true}); properties();
  window.addEventListener('pagehide', () => observer.disconnect(), {once: true});
  return {ready: true};
})();
