(async () => {
  'use strict';
  const E = window.UnesEditor, F = window.UnesFormats, C = window.UnesCore;
  await E.ready;
  const modal = document.createElement('dialog');
  modal.id = 'canvasFormatDialog'; modal.className = 'canvas-format-dialog project-resize-dialog';
  modal.setAttribute('aria-labelledby', 'resizeTitle');
  modal.innerHTML = `
    <header><div><span class="resize-eyebrow">TAMAÑO Y FORMATOS</span><h2 id="resizeTitle">Adapta tu diseño</h2><p>Elige dónde lo vas a usar. Las capas seguirán siendo editables.</p></div><button id="closeCanvasFormats" aria-label="Cerrar formatos">×</button></header>
    <div class="resize-layout"><section class="resize-options" aria-label="Opciones de formato">
      <label>Formato<select id="canvasPreset" aria-label="Formato de destino"></select></label>
      <div id="resizeQuickPresets" class="resize-quick-presets"></div>
      <div class="canvas-format-dimensions"><label>Ancho (px)<input id="canvasWidth" type="number" min="100" max="8192" step="1" required></label><button id="swapCanvasSize" title="Intercambiar ancho y alto" aria-label="Intercambiar ancho y alto">⇄</button><label>Alto (px)<input id="canvasHeight" type="number" min="100" max="8192" step="1" required></label></div>
      <label>Cómo adaptar el contenido<select id="canvasResizeMode"><option value="fit">Encajar · mantener todo el contenido</option><option value="fill">Rellenar · ocupar todo el formato</option><option value="keep">Solo lienzo · conservar los elementos</option></select></label>
      <p id="resizeModeHint" class="resize-hint"></p>
      <label>Aplicar a<select id="canvasResizeScope"><option value="current">Página actual</option><option value="all">Todas las páginas</option></select></label>
      <p id="canvasFormatStatus" class="resize-status" role="status" aria-live="polite"></p>
    </section><aside class="resize-preview" aria-label="Vista previa del formato"><div class="resize-preview-heading"><span>VISTA PREVIA</span><span id="resizeCurrentSize"></span></div><div id="resizePreviewBoard" class="resize-preview-board"></div><strong id="resizeTargetSize"></strong><p>La vista muestra la página actual. El cambio se realiza al aplicar.</p></aside></div>
    <footer><span>Capas editables · Puedes deshacer</span><div><button id="cancelCanvasFormat">Cancelar</button><button id="applyCanvasFormat" class="btn primary">Aplicar formato</button></div></footer>`;
  document.body.append(modal);
  const $ = selector => modal.querySelector(selector);
  const option = (value, text) => { const node = document.createElement('option'); node.value = value; node.textContent = text; return node; };
  $('#canvasPreset').append(option('custom', 'Medidas personalizadas'));
  const groups = new Map();
  for (const preset of F.presets) {
    const category = preset.category || 'Formatos digitales';
    if (!groups.has(category)) { const group = document.createElement('optgroup'); group.label = category; groups.set(category, group); $('#canvasPreset').append(group); }
    groups.get(category).append(option(preset.id, preset.name + ' · ' + preset.width + ' × ' + preset.height));
  }
  const quick = [['thumbnail', 'YouTube'], ['story', 'Historia / Reel'], ['square', 'Cuadrado'], ['portrait', 'Vertical 4:5'], ['video', 'Presentación'], ['a4-portrait', 'A4']];
  for (const [id, label] of quick) {
    if (!F.presets.some(preset => preset.id === id)) continue;
    const button = document.createElement('button'); button.type = 'button'; button.dataset.resizePreset = id; button.textContent = label; button.setAttribute('aria-pressed', 'false');
    button.onclick = () => { $('#canvasPreset').value = id; choosePreset(); }; $('#resizeQuickPresets').append(button);
  }
  let busy = false;
  const hints = {
    fit: 'Escala y centra la composición sin deformarla. Puede dejar espacio libre en los bordes.',
    fill: 'Escala sin deformar hasta cubrir el formato. Parte del contenido puede quedar fuera del lienzo.',
    keep: 'Cambia las medidas del lienzo. Conserva el tamaño y la posición de cada elemento.'
  };
  function parameters() { return { width: Number($('#canvasWidth').value), height: Number($('#canvasHeight').value), mode: $('#canvasResizeMode').value, scope: $('#canvasResizeScope').value }; }
  function candidate() { const p = parameters(); return F.resize(E.document(), p.width, p.height, p.mode, { scope: p.scope }); }
  function preview() {
    $('#resizeModeHint').textContent = hints[$('#canvasResizeMode').value];
    modal.querySelectorAll('[data-resize-preset]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.resizePreset === $('#canvasPreset').value)));
    try {
      const next = candidate();
      $('#canvasFormatStatus').textContent = '';
      $('#resizeTargetSize').textContent = next.width + ' × ' + next.height + ' px';
      $('#applyCanvasFormat').disabled = busy;
      const root = $('#resizePreviewBoard');
      if (window.UnesPreviews) window.UnesPreviews.document(root, next);
      else { root.textContent = next.name; root.style.aspectRatio = next.width + ' / ' + next.height; }
    } catch (error) {
      $('#canvasFormatStatus').textContent = error.message;
      $('#applyCanvasFormat').disabled = true; $('#resizeTargetSize').textContent = 'Revisa las medidas';
    }
  }
  function choosePreset() {
    const preset = F.presets.find(preset => preset.id === $('#canvasPreset').value);
    if (preset) { $('#canvasWidth').value = preset.width; $('#canvasHeight').value = preset.height; }
    preview();
  }
  function open() {
    if (E.running || E.editing) return E.toast('Termina la edición o generación antes de redimensionar.');
    const doc = E.document(), pages = C.projectPages(doc);
    $('#canvasWidth').value = doc.width; $('#canvasHeight').value = doc.height;
    $('#canvasPreset').value = F.presets.find(preset => preset.width === doc.width && preset.height === doc.height)?.id || 'custom';
    $('#canvasResizeMode').value = 'fit'; $('#canvasResizeScope').value = pages.length > 1 ? 'all' : 'current';
    $('#canvasResizeScope').disabled = pages.length === 1;
    $('#resizeCurrentSize').textContent = 'Actual: ' + doc.width + ' × ' + doc.height;
    if (!modal.open) modal.showModal(); preview();
  }
  function close() { if (!busy) modal.close(); }
  $('#closeCanvasFormats').onclick = close; $('#cancelCanvasFormat').onclick = close;
  modal.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  // Keep document shortcuts away from controls inside this dialog.
  modal.addEventListener('keydown', event => event.stopPropagation());
  $('#canvasPreset').onchange = choosePreset;
  for (const id of ['canvasWidth', 'canvasHeight']) $('#'+id).oninput = () => { $('#canvasPreset').value = 'custom'; preview(); };
  $('#canvasResizeMode').onchange = $('#canvasResizeScope').onchange = preview;
  $('#swapCanvasSize').onclick = () => { const width = $('#canvasWidth').value; $('#canvasWidth').value = $('#canvasHeight').value; $('#canvasHeight').value = width; $('#canvasPreset').value = 'custom'; preview(); };
  $('#applyCanvasFormat').onclick = async () => {
    if (busy) return;
    if (E.running || E.editing) { $('#canvasFormatStatus').textContent = 'Termina la edición o generación antes de redimensionar.'; return; }
    busy = true;
    const controls = [...modal.querySelectorAll('button,input,select')].map(node => ({ node, disabled: node.disabled }));
    controls.forEach(({ node }) => { node.disabled = true; });
    let applied = false;
    try {
      const before = E.document(), next = candidate();
      if (JSON.stringify(next) === JSON.stringify(before)) { modal.close(); return; }
      E.applyDocument(next); applied = true;
      const result = await E.save();
      if (result?.error) throw Error(result.error);
      if (window.UnesStore.flushLocal) await window.UnesStore.flushLocal();
      modal.close(); E.toast('Formato aplicado. Puedes deshacer el cambio.');
    } catch (error) {
      $('#canvasFormatStatus').textContent = (applied ? 'Formato aplicado, guardado pendiente. Puedes deshacer. ' : '') + error.message;
    } finally {
      busy = false; controls.forEach(({ node, disabled }) => { node.disabled = disabled; });
    }
  };
  const button = document.createElement('button'); button.id = 'openCanvasFormats'; button.type = 'button'; button.className = 'btn quiet'; button.textContent = 'Redimensionar'; button.onclick = open;
  document.querySelector('.top-actions').prepend(button);
  window.UnesCanvasFormats = { open };
})();
