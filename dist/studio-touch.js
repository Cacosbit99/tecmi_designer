/* Mobile presentation of the same editor. No parallel document or tool state. */
window.UnesStudioTouchReady = (async () => {
  'use strict';
  const E = window.UnesEditor;
  await Promise.all([E.ready, window.UnesCrystalReady, window.UnesProjectStartReady]);
  const $ = selector => document.querySelector(selector);
  if ($('#touchNavigation') || !$('.canvas-context-empty')) return;
  const media = window.matchMedia?.('(max-width: 760px), (max-width: 1024px) and (pointer: coarse)');
  const app = $('.app'), inspector = $('.inspector'), library = $('.library-panel'), stage = $('#stageWrap');
  const el = (tag, className, text) => { const n = document.createElement(tag); if (className) n.className = className; if (text) n.textContent = text; return n; };
  const paths = {
    tools:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M8 12h8 M12 8v8',
    layers:'m12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
    properties:'M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M10 15v6',
    more:'M5 12h.01 M12 12h.01 M19 12h.01',
    back:'M19 12H5 M11 6l-6 6 6 6',
    left:'M4 5h16 M4 10h10 M4 15h16 M4 20h10',
    center:'M4 5h16 M7 10h10 M4 15h16 M7 20h10',
    right:'M4 5h16 M10 10h10 M4 15h16 M10 20h10'
  };
  const icon = kind => { const svg = document.createElementNS('http://www.w3.org/2000/svg','svg'), p = document.createElementNS(svg.namespaceURI,'path'); svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true'); p.setAttribute('d',paths[kind]); svg.append(p); return svg; };
  const button = (text, fn, cls) => { const b = el('button',cls,text); b.type = 'button'; b.onclick = fn; return b; };
  let mobile = false, current = null, opener, panMode = false, pan = null, desktopState;
  const positions = [];
  const relocate = (node, parent, before = null) => {
    if (!node || !parent) return;
    const marker = document.createComment('studio-touch-original-position'); node.before(marker);
    positions.push({node, marker}); parent.insertBefore(node, before);
  };
  const navigation = el('nav','touch-navigation'); navigation.id = 'touchNavigation'; navigation.setAttribute('aria-label','Navegación del editor móvil');
  const navButtons = new Map();
  for (const [key,label] of [['tools','Añadir'],['layers','Capas'],['properties','Propiedades'],['more','Más']]) {
    const b = button('',() => current === key ? close() : show(key,b));
    b.dataset.touchPanel = key; b.append(icon(key),el('span',null,label)); b.setAttribute('aria-expanded','false');
    b.setAttribute('aria-controls', key === 'layers' || key === 'properties' ? 'touchInspectorSheet' : key === 'tools' ? 'touchToolsSheet' : 'touchMoreSheet');
    navigation.append(b); navButtons.set(key,b);
  }
  app.append(navigation);
  function sheet(id,title) {
    const root = el('section','touch-sheet touch-owned-sheet'); root.id = id; root.hidden = true;
    const body = el('div','touch-sheet-content'); root.append(sheetHeader(title),body); app.append(root); return {root,body};
  }
  function sheetHeader(title) {
    const head = el('div','touch-sheet-header'), text = el('h2',null,title);
    const closeButton = button('×',() => close(),'touch-sheet-close'); closeButton.setAttribute('aria-label','Cerrar '+title.toLowerCase());
    head.append(text,closeButton); return head;
  }
  const tools = sheet('touchToolsSheet','Añadir al diseño'), more = sheet('touchMoreSheet','Más opciones');
  const inspectorHead = sheetHeader('Capas'), libraryHead = sheetHeader('Recursos');
  inspector.prepend(inspectorHead); library.prepend(libraryHead);
  const quick = el('div','touch-quickbar');
  quick.setAttribute('aria-label','Acciones rápidas');
  quick.setAttribute('role','group');
  const resources = el('details','touch-all-resources');
  resources.id = 'touchAllResources';
  resources.append(el('summary',null,'Todos los recursos'));
  tools.body.append(quick,resources);
  const backIcon = icon('back');
  backIcon.classList.add('touch-back-icon');
  $('#homeButton')?.append(backIcon);
  const photoEffects = button('Efectos',() => $('.rail-item[data-panel="effects"]')?.click(),'context-command');
  photoEffects.id = 'touchPhotoEffects'; $('.toolbar-style-row').append(photoEffects);
  const backdrop = button('',() => close(),'touch-backdrop'); backdrop.hidden = true; backdrop.tabIndex = -1; backdrop.setAttribute('aria-label','Cerrar panel móvil'); app.append(backdrop);
  const viewActions = el('div','touch-view-actions'); more.body.append(viewActions);
  const panButton = button('Recorrer lienzo',() => { panMode = !panMode; panButton.setAttribute('aria-pressed',String(panMode)); stage.classList.toggle('touch-pan-mode',panMode); close(false); });
  panButton.id = 'touchPan'; panButton.setAttribute('aria-pressed','false'); viewActions.append(panButton);
  const commands = el('div','touch-project-commands'); more.body.append(commands);
  function syncNavigation() {
    for (const [key,b] of navButtons) { const active = current === key || (key === 'tools' && current === 'resources'); b.setAttribute('aria-expanded',String(active)); b.classList.toggle('active',active); }
  }
  function close(focus = true) {
    tools.root.hidden = more.root.hidden = true; backdrop.hidden = true;
    document.body.classList.remove('library-open'); inspector.classList.remove('open'); current = null;
    syncNavigation(); if (focus && mobile) opener?.focus({preventScroll:true});
  }
  function show(key, source) {
    if (!mobile) return;
    close(false);
    opener = source?.closest('.touch-sheet') ? navButtons.get('tools') : source || document.activeElement;
    current = key; backdrop.hidden = false;
    if (key === 'tools') tools.root.hidden = false;
    else if (key === 'more') more.root.hidden = false;
    else if (key === 'resources') {
      document.body.classList.add('library-open');
      libraryHead.querySelector('h2').textContent = $('.rail-item[data-panel].active')?.getAttribute('aria-label') || 'Recursos';
    } else {
      inspector.classList.add('open'); $('[data-inspector="'+key+'"]')?.click();
      inspectorHead.querySelector('h2').textContent = key === 'layers' ? 'Capas' : 'Propiedades';
    }
    const target = key === 'tools' ? tools.root : key === 'more' ? more.root : key === 'resources' ? library : inspector;
    target.querySelector('.touch-sheet-close')?.focus({preventScroll:true}); syncNavigation();
  }
  for (const node of document.querySelectorAll('.rail-item[data-panel]')) node.addEventListener('click',() => { if (mobile) show('resources',node); });
  // Text and local files return to the canvas, while Elementos and Fondo open
  // the original resource panel and Animar opens its native editor.
  for (const id of ['contextAddText','contextAddImage']) {
    $('#'+id)?.addEventListener('click', () => { if (current === 'tools') close(); });
  }
  $('#panelClose')?.addEventListener('click',() => { if (mobile) close(); });
  $('#toggleInspector')?.addEventListener('click',() => { if (mobile) show('properties',$('#toggleInspector')); });
  // A tapped layer may switch the native inspector to properties. Reflect that state.
  const tabObserver = new MutationObserver(() => {
    if (!mobile || !['layers','properties'].includes(current)) return;
    const key = $('.inspector-tabs .active')?.dataset.inspector;
    if (!['layers','properties'].includes(key)) return;
    current = key; inspectorHead.querySelector('h2').textContent = key === 'layers' ? 'Capas' : 'Propiedades'; syncNavigation();
  });
  tabObserver.observe($('.inspector-tabs'),{subtree:true,attributes:true,attributeFilter:['class']});
  function arrangeTextProperties() {
    if (!mobile) return;
    const form = $('#propertiesContent .properties');
    if (!form || form.querySelector('#touchTextSettings')) return;
    const typography = form.querySelector('[data-section="typography"] .crystal-property-fields');
    const family = typography?.querySelector('select[aria-label="Fuente"]');
    const size = typography?.querySelector('[aria-label="TAMAÑO DE FUENTE"]');
    const color = form.querySelector('[aria-label="COLOR"]');
    const alignment = typography?.querySelector('[aria-label="ALINEACIÓN DE TEXTO"]');
    if (!family || !size || !color || !alignment) return;

    const settings = el('div','touch-text-settings');
    settings.id = 'touchTextSettings';
    const typeRow = el('div','touch-type-row');
    const styles = el('div','touch-type-styles');
    styles.setAttribute('role','group');
    styles.setAttribute('aria-label','Estilo de texto');
    for (const [id,glyph] of [['contextBold','B'],['contextItalic','I'],['contextUnderline','U']]) {
      const native = $('#'+id);
      const control = button(glyph,() => native.click());
      control.setAttribute('aria-label',native.getAttribute('aria-label'));
      control.setAttribute('aria-pressed',native.getAttribute('aria-pressed'));
      control.disabled = native.disabled;
      styles.append(control);
    }
    typeRow.append(size.parentElement,styles);
    const colorRow = color.parentElement;
    colorRow.classList.add('touch-color-row');
    const code = el('output',null,color.value.toUpperCase());
    color.addEventListener('input',() => { code.textContent = color.value.toUpperCase(); });
    colorRow.append(code);

    const alignmentRow = el('div','touch-alignment-row');
    const alignmentButtons = el('div','touch-alignment-buttons');
    alignmentButtons.setAttribute('role','group');
    alignmentButtons.setAttribute('aria-label','Alineación de texto');
    for (const option of alignment.options) {
      const control = button('',() => {
        if (alignment.value === option.value) return;
        alignment.value = option.value;
        alignment.dispatchEvent(new Event('change',{bubbles:true}));
      });
      control.append(icon(option.value));
      control.setAttribute('aria-label',option.textContent);
      control.setAttribute('aria-pressed',String(alignment.value === option.value));
      control.disabled = alignment.disabled;
      alignmentButtons.append(control);
    }
    alignmentRow.append(el('span',null,'Alineación'),alignmentButtons);
    alignment.previousElementSibling.remove();
    alignment.hidden = true;
    alignmentRow.append(alignment);

    const spacing = el('details','crystal-property-group touch-property-disclosure');
    spacing.append(el('summary',null,'Espaciado'));
    for (const field of ['Interlineado','Espacio entre letras']) {
      const input = typography.querySelector('[aria-label="'+field+'"]');
      if (input) spacing.append(input.parentElement);
    }
    const advanced = el('details','crystal-property-group touch-property-disclosure');
    advanced.append(el('summary',null,'Más opciones'),...form.children);
    settings.append(family.parentElement,typeRow,colorRow,alignmentRow,spacing,advanced);
    form.append(settings);
  }
  const propertiesObserver = new MutationObserver(arrangeTextProperties);
  propertiesObserver.observe($('#propertiesContent'),{childList:true});
  // Native modal editors must remain above sheets, including photo, motion and AI.
  const modalObserver = new MutationObserver(() => {
    if (mobile && current && (document.querySelector('dialog[open]') || document.body.classList.contains('ai-studio-expanded') || !$('#exportBackdrop')?.hidden || !$('#modalBackdrop')?.hidden)) close(false);
  });
  modalObserver.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open','hidden','class']});
  function layout() {
    const next = !!media?.matches; if (next === mobile) return;
    mobile = next; document.body.classList.toggle('studio-touch',mobile);
    if (mobile) {
      desktopState = {library:document.body.classList.contains('library-open'),inspector:inspector.classList.contains('open')};
      relocate($('.rail'),resources);
      relocate($('.project-command-nav'),commands);
      for (const id of ['projectSettingsMenu','commandPreview']) relocate($('#'+id),commands);
      relocate($('#homeButton'),$('.topbar'),$('.brand'));
      relocate($('.canvas-footer-left'),viewActions);
      relocate($('#zoomFit'),$('.canvas-zoom-controls'),$('#zoomOut'));
      relocate($('.canvas-context-empty'),quick);
      const overflow = $('.context-more .toolbar-popover');
      for (const id of ['contextRemoveBackground','contextReplace','contextBrush','contextCrop','contextOpacityMenu','canvasPositionMenu','canvasStyleMenu','contextAnimate','contextEffects']) relocate($('#'+id),overflow);
      inspector.dataset.touchSheet = 'inspector'; library.dataset.touchSheet = 'resources';
      inspector.setAttribute('id','touchInspectorSheet'); close(false);
    } else {
      close(false); for (const {node,marker} of positions.splice(0).reverse()) marker.replaceWith(node);
      delete inspector.dataset.touchSheet; delete library.dataset.touchSheet; inspector.removeAttribute('id');
      document.body.classList.toggle('library-open',desktopState?.library || false);
      inspector.classList.toggle('open',desktopState?.inspector || false);
      panMode = false; pan = null; panButton.setAttribute('aria-pressed','false'); stage.classList.remove('touch-pan-mode');
    }
    E.refresh();
  }
  function escape(event) {
    if (!mobile || event.key !== 'Escape' || !current || document.querySelector('dialog[open]')) return;
    // Project menus moved out of the desktop header still get one Escape per level.
    const activeSheet = current === 'tools' ? tools.root : current === 'more' ? more.root : current === 'resources' ? library : inspector;
    const nested = [...activeSheet.querySelectorAll('details[open]')].filter(menu => menu.contains(document.activeElement)).at(-1)
      || (current === 'more' ? [...activeSheet.querySelectorAll('.project-command-menu[open]')].at(-1) : null);
    if (nested) { event.preventDefault(); event.stopPropagation(); nested.open = false; nested.querySelector('summary')?.focus(); return; }
    event.preventDefault(); event.stopPropagation(); close();
  }
  document.addEventListener('keydown',escape,true);
  // Explicit one-finger pan leaves editing, cropping and brush gestures to native tools.
  window.addEventListener('pointerdown',event => {
    if (!mobile || !panMode || event.button !== 0 || !stage.contains(event.target) || event.target.closest('input,textarea,[contenteditable=true]')) return;
    event.preventDefault(); event.stopImmediatePropagation();
    pan = {id:event.pointerId,x:event.clientX,y:event.clientY,left:stage.scrollLeft,top:stage.scrollTop}; stage.setPointerCapture?.(event.pointerId);
  },true);
  window.addEventListener('pointermove',event => {
    if (!pan || pan.id !== event.pointerId) return;
    event.preventDefault(); event.stopImmediatePropagation(); stage.scrollLeft = pan.left + pan.x - event.clientX; stage.scrollTop = pan.top + pan.y - event.clientY;
  },true);
  for (const name of ['pointerup','pointercancel','lostpointercapture']) window.addEventListener(name,event => { if (pan?.id === event.pointerId) { pan = null; event.stopImmediatePropagation(); } },true);
  media?.addEventListener('change',layout); layout();
  window.addEventListener('pagehide',() => { media?.removeEventListener('change',layout); tabObserver.disconnect(); propertiesObserver.disconnect(); modalObserver.disconnect(); document.removeEventListener('keydown',escape,true); },{once:true});
  function openAiStudio() {
    if (app.hidden) return false;
    const panelButton = $('.rail-item[data-panel="ai"]'), expand = $('#openAiStudio');
    if (!panelButton || !expand) return false;
    panelButton.click();
    expand.click();
    return true;
  }
  window.UnesStudioTouch = {get active(){return mobile;},get panel(){return current;},close,openAiStudio};
  return {ready:true};
})();
