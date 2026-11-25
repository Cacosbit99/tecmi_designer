window.UnesProjectStartReady = (async () => {
  'use strict';
  const E = window.UnesEditor;
  await Promise.all([E.ready, window.UnesPanelsReady, window.UnesTopbarReady]);
  if (document.querySelector('#projectStartDialog')) return;
  const $ = selector => document.querySelector(selector);
  const dialog = document.createElement('dialog'); dialog.id = 'projectStartDialog';
  dialog.className = 'project-start-dialog'; dialog.setAttribute('aria-labelledby', 'projectStartTitle');
  dialog.innerHTML = `
    <header><div><span class="eyebrow">NUEVO PROYECTO</span><h2 id="projectStartTitle">¿Qué quieres crear?</h2></div><button type="button" id="closeProjectStart" aria-label="Cerrar creación de proyecto">×</button></header>
    <p>Elige cómo quieres trabajar. Tu proyecto actual se conserva.</p>
    <div class="project-start-choices">
      <button type="button" id="startDesignChoice" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v16H3z M3 15l5-5 5 5 3-3 5 5 M16 7h.01"/></svg><strong>Diseño</strong><span>Publicaciones, carteles, miniaturas y piezas gráficas.</span><small>Un lienzo editable · Puedes añadir páginas</small></button>
      <button type="button" id="startPresentationChoice"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v13H3z M12 17v4 M7 22l5-3 5 3 M7 8h10 M7 12h6"/></svg><strong>Presentación</strong><span>Diapositivas para explicar, enseñar o presentar ideas.</span><small>16:9 o 4:3 · Plantillas y modo Presentar</small></button>
    </div>
    <form id="startDesignForm" hidden>
      <label>Nombre del proyecto<input id="startProjectName" maxlength="100" value="Nuevo diseño" required></label>
      <label>Formato<select id="startDesignFormat"><option value="1920,1080">Horizontal · 1920 × 1080</option><option value="1080,1080">Publicación cuadrada · 1080 × 1080</option><option value="1080,1920">Historia / vertical · 1080 × 1920</option><option value="1080,1350">Publicación vertical · 1080 × 1350</option><option value="1400,2000">Cartel · 1400 × 2000</option><option value="800,2000">Infografía · 800 × 2000</option><option value="custom">Tamaño personalizado</option></select></label>
      <div id="startCustomSize" class="start-size-pair" hidden><label>Ancho (px)<input id="startDesignWidth" type="number" min="100" max="8192" value="1920" required></label><label>Alto (px)<input id="startDesignHeight" type="number" min="100" max="8192" value="1080" required></label></div>
      <button type="submit" id="confirmStartDesign" class="btn primary">Crear diseño editable</button>
    </form>
    <p id="projectStartStatus" role="status" aria-live="polite"></p>
  `;
  document.body.append(dialog);
  let working = false, opener;
  const status = dialog.querySelector('#projectStartStatus');
  const designPresets = {
    publication: {format: '1080,1080', name: 'Nueva publicación'},
    story: {format: '1080,1920', name: 'Nueva historia'},
    poster: {format: '1400,2000', name: 'Nuevo cartel'},
    infographic: {format: '800,2000', name: 'Nueva infografía'}
  };
  function open(source, preset) {
    if (E.running) return E.toast('Espera a que termine la generación antes de crear un proyecto.');
    opener = source || document.activeElement;
    status.textContent = ''; $('#startDesignForm').reset(); $('#startDesignForm').hidden = true;
    $('#startCustomSize').hidden = true;
    $('#startDesignChoice').setAttribute('aria-pressed', 'false');
    if (!dialog.open) dialog.showModal();
    $('#startDesignChoice').focus();
    const design = designPresets[preset];
    if (design) {
      $('#startDesignFormat').value = design.format;
      $('#startProjectName').value = design.name;
      $('#startDesignChoice').click();
    }
  }
  function close() { if (working) return; dialog.close(); opener?.focus(); }
  $('#closeProjectStart').onclick = close;
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  $('#startDesignChoice').onclick = () => {
    $('#startDesignChoice').setAttribute('aria-pressed', 'true');
    $('#startDesignForm').hidden = false; $('#startProjectName').focus(); $('#startProjectName').select();
  };
  function presentation(source) {
    if (working) return;
    if (E.running) return E.toast('Espera a que termine la generación antes de crear un proyecto.');
    const native = $('#newPresentation');
    if (!native) { status.textContent = 'La configuración de presentaciones aún se está preparando. Inténtalo de nuevo.'; return; }
    if (dialog.open) close();
    else opener = source || document.activeElement;
    native.click();
  }
  $('#startPresentationChoice').onclick = () => presentation($('#startPresentationChoice'));
  $('#startDesignFormat').onchange = () => { $('#startCustomSize').hidden = $('#startDesignFormat').value !== 'custom'; };
  $('#startDesignForm').onsubmit = async event => {
    event.preventDefault(); if (working) return;
    if (E.running) { status.textContent = 'Espera a que termine la generación.'; return; }
    const preset = $('#startDesignFormat').value;
    const [width, height] = preset === 'custom' ? [Number($('#startDesignWidth').value), Number($('#startDesignHeight').value)] : preset.split(',').map(Number);
    const documentValue = {version: 1, name: $('#startProjectName').value.trim() || 'Nuevo diseño', width, height, background: '#ffffff', layers: [], flow: []};
    if (!window.UnesCore.validProject(documentValue)) { status.textContent = 'Usa dimensiones de 100 a 8192 px, hasta 32 millones de píxeles.'; return; }
    working = true; status.textContent = 'Conservando tu proyecto actual…';
    const controls = [...dialog.querySelectorAll('button,input,select')]; controls.forEach(node => { node.disabled = true; });
    try {
      const store = window.UnesStore;
      await E.save();
      const recovered = await store.preservePending?.(); if (recovered) E.replace(recovered);
      if (!await store.flush()) throw Error('No se pudieron conservar los cambios actuales. Vuelve al editor e inténtalo de nuevo.');
      E.replace(await store.create(documentValue));
      if ($('#homeView')) $('#homeView').hidden = true;
      $('.app').hidden = false; E.refresh();
      dialog.close(); E.toast('Diseño creado. Añade texto, imágenes o una plantilla.');
    } catch (error) { status.textContent = error.message; }
    finally { working = false; controls.forEach(node => { node.disabled = false; }); }
  };
  // Capture just the two native new-project entries; import and template actions stay intact.
  for (const id of ['homeCreate', 'newBtn']) {
    const button = $('#'+id); if (!button) continue;
    if (id === 'homeCreate') button.textContent = '＋ Crear diseño';
    else { const label = button.querySelector('span'); if (label) label.textContent = 'Crear proyecto nuevo'; }
    button.setAttribute('aria-label', id === 'homeCreate' ? 'Crear diseño' : 'Crear proyecto'); button.title = 'Crear diseño o presentación';
    button.addEventListener('click', event => { event.preventDefault(); event.stopImmediatePropagation(); open(button); }, {capture: true});
  }
  const homeIntro = $('#homeView .home-intro');
  if (homeIntro) {
    const shortcuts = document.createElement('nav'); shortcuts.className = 'home-create-shortcuts';
    shortcuts.setAttribute('aria-label', 'Elige qué quieres crear');
    const choices = [
      {kind: 'presentation', name: 'Presentación', detail: '16:9 o 4:3', path: 'M3 4h18v13H3z M12 17v4 M7 22l5-3 5 3'},
      {kind: 'poster', name: 'Cartel', detail: '1400 × 2000', path: 'M5 2h14v20H5z M5 17l5-5 4 4 2-2 3 3 M15.5 8h.01'},
      {kind: 'infographic', name: 'Infografía', detail: '800 × 2000', path: 'M5 2h14v20H5z M8 7h8 M8 10h5 M8 18v-3 M12 18v-5 M16 18v-6'},
      {kind: 'publication', name: 'Redes sociales', detail: '1080 × 1080', path: 'M4 4h16v16H4z M9 12h6 M12 9v6'},
      {kind: 'story', name: 'Historia', detail: '1080 × 1920', path: 'M7 2h10v20H7z'}
    ];
    for (const choice of choices) {
      const button = document.createElement('button'); button.type = 'button';
      button.dataset.createKind = choice.kind;
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+choice.path+'"/></svg><strong>'+choice.name+'</strong><small>'+choice.detail+'</small>';
      button.onclick = () => choice.kind === 'presentation' ? presentation(button) : open(button, choice.kind);
      shortcuts.append(button);
    }
    homeIntro.classList.add('with-create-shortcuts'); homeIntro.firstElementChild.append(shortcuts);
    // Home owns section navigation. Follow its existing create-button visibility.
    const sync = () => { shortcuts.hidden = !!$('#homeCreate')?.hidden; };
    const observer = new MutationObserver(sync);
    if ($('#homeCreate')) observer.observe($('#homeCreate'), {attributes: true, attributeFilter: ['hidden']});
    window.addEventListener('pagehide', () => observer.disconnect(), {once: true}); sync();
  }
  window.UnesProjectStart = {open};
  return {ready: true};
})();
