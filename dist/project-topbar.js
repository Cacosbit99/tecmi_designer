window.UnesTopbarReady = (async () => {
  'use strict';
  const E = window.UnesEditor;
  await Promise.all([E.ready, window.UnesPanelsReady, window.UnesContent?.ready, window.UnesDesignAids?.ready]);
  if (document.readyState === 'loading') await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  const $ = selector => document.querySelector(selector);
  const header = $('.topbar');
  if (!header || header.classList.contains('project-command-bar')) return;
  const paths = {
    home: 'm3 10 9-7 9 7v10H3z M9 20v-7h6v7',
    file: 'M5 3h9l5 5v13H5z M14 3v6h5 M9 13h6 M9 17h6',
    resize: 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5 M8 8h8v8H8z',
    edit: 'm4 16 12-12 4 4L8 20H4z M13 7l4 4',
    settings: 'M9 3h6l.8 3 2.7 1.5 3 .8v5.4l-3 .8L15.8 16l-.8 3H9l-.8-3-2.7-1.5-3-.8V8.3l3-.8L8.2 6z M15 11a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
    folder: 'M3 7h7l2-3h8v16H3z M3 8h17',
    theme: 'M12 3a9 9 0 1 0 0 18V3z M12 3a9 9 0 0 1 0 18',
    speed: 'm13 2-9 12h7l-1 8L20 9h-7z',
    connection: 'M9 8 7 6a4 4 0 0 0-6 6l5 5a4 4 0 0 0 6 0 M15 16l2 2a4 4 0 0 0 6-6l-5-5a4 4 0 0 0-6 0 M8 12h8',
    update: 'M20 8a8 8 0 1 0 0 8 M20 3v5h-5',
    content: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    save: 'M4 4h13l3 3v13H4z M8 4v6h8V4 M8 20v-6h8v6',
    undo: 'M9 5 3 10l6 5 M3 10h10a7 7 0 0 1 7 7',
    redo: 'm15 5 6 5-6 5 M21 10H11a7 7 0 0 0-7 7',
    layers: 'm12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
    export: 'M12 15V3 M7 8l5-5 5 5 M4 14v6h16v-6',
    preview: 'm8 4 12 8-12 8z',
    plus: 'M12 4v16 M4 12h16',
    check: 'm5 12 4 4L19 6',
    open: 'M3 7h7l2 3h9l-3 10H3z M3 7V4h7l2 3h7v3'
  };
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', paths[name] || paths.settings); svg.append(path); return svg;
  }
  function decorate(node, label, glyph, compact = false) {
    if (!node) return;
    const text = document.createElement('span'); text.textContent = label;
    node.replaceChildren(icon(glyph), text); node.title = label; node.setAttribute('aria-label', label);
    node.classList.add('project-command'); if (compact) node.classList.add('command-icon-only');
    return node;
  }
  const menus = [];
  function menu(id, label, glyph, compact = false) {
    const root = document.createElement('details'); root.id = id; root.className = 'project-command-menu';
    const summary = document.createElement('summary'); decorate(summary, label, glyph, compact);
    summary.setAttribute('aria-expanded', 'false');
    const panel = document.createElement('div'); panel.className = 'project-command-panel';
    root.append(summary, panel); menus.push(root);
    root.addEventListener('toggle', () => {
      summary.setAttribute('aria-expanded', String(root.open));
      if (root.open) menus.filter(other => other !== root).forEach(other => { other.open = false; });
    });
    return { root, panel };
  }
  function action(panel, id, label, glyph, callback) {
    const node = document.createElement('button'); node.type = 'button'; node.id = id;
    decorate(node, label, glyph); panel.append(node);
    node.onclick = async () => {
      menus.forEach(menu => { menu.open = false; }); node.disabled = true;
      try { await callback(); } catch (error) { E.toast(error.message || 'No se pudo completar la acción.'); }
      finally { node.disabled = false; }
    };
    return node;
  }
  const move = (parent, ...nodes) => nodes.filter(Boolean).forEach(node => parent.append(node));
  const nav = document.createElement('nav'); nav.className = 'project-command-nav'; nav.setAttribute('aria-label', 'Archivo y edición del proyecto');
  const file = menu('projectFileMenu', 'Archivo', 'file');
  action(file.panel, 'commandSave', 'Guardar proyecto', 'save', async () => {
    const result = await E.save();
    if (result?.error) throw Error(result.error);
    if (window.UnesStore.flushLocal) await window.UnesStore.flushLocal();
    E.toast('Proyecto guardado en este equipo.');
  });
  const newButton = decorate($('#newBtn'), 'Crear diseño nuevo', 'plus');
  move(file.panel, newButton);
  action(file.panel, 'commandOpen', 'Abrir proyecto editable', 'open', () => $('#importJsonBtn')?.click());
  action(file.panel, 'commandSaveFile', 'Guardar archivo .tecmi', 'save', () => $('#saveJsonBtn')?.click());
  move(file.panel, decorate($('#projectFilesButton'), 'Archivos y respaldos', 'file'));
  const resize = decorate($('#openCanvasFormats'), 'Redimensionar', 'resize');
  const edit = menu('projectEditMenu', 'Editar', 'edit');
  action(edit.panel, 'commandElements', 'Agregar texto y elementos', 'plus', () => $('[data-panel="elements"]')?.click());
  action(edit.panel, 'commandTools', 'Herramientas de edición', 'edit', () => $('[data-panel="tools"]')?.click());
  action(edit.panel, 'commandSelect', 'Elegir un elemento', 'layers', () => $('#openElementPicker')?.click());
  const home = decorate($('#homeButton'), 'Inicio', 'home', true);
  move(nav, home, file.root, resize, edit.root);

  const settings = menu('projectSettingsMenu', 'Configuración del proyecto', 'settings', true);
  settings.root.classList.add('settings-unified');
  settings.root.querySelector('summary').title = 'Configuración del proyecto y la aplicación';
  const settingsHeading = document.createElement('div'); settingsHeading.className = 'settings-menu-heading';
  const settingsTitle = document.createElement('h2'); settingsTitle.textContent = 'Configuración';
  settingsHeading.append(icon('settings'), settingsTitle); settings.panel.append(settingsHeading);
  function settingsGroup(id, title) {
    const section = document.createElement('section'), heading = document.createElement('h3'), body = document.createElement('div');
    section.id = id; section.className = 'settings-group'; heading.id = id+'Title'; heading.textContent = title;
    section.setAttribute('aria-labelledby', heading.id); body.className = 'settings-group-body';
    section.append(heading, body); settings.panel.append(section); return {section, body};
  }
  const projectSettings = settingsGroup('settingsProject', 'Proyecto');
  const info = document.createElement('p'); info.id = 'commandProjectInfo'; info.className = 'command-project-info'; projectSettings.body.append(info);
  action(projectSettings.body, 'commandProjectSize', 'Tamaño y formatos', 'resize', () => $('#openCanvasFormats')?.click());
  action(projectSettings.body, 'commandRename', 'Cambiar nombre', 'edit', () => { $('#projectName').focus(); $('#projectName').select(); });
  action(projectSettings.body, 'commandPages', 'Organizar páginas', 'layers', () => $('#openPageOverview')?.click());
  const filePreferences = settingsGroup('settingsFiles', 'Archivos');
  const fileSettings = $('#fileSettingsButton');
  if (fileSettings) move(filePreferences.body, decorate(fileSettings, 'Carpetas y respaldos', 'folder'));
  else action(filePreferences.body, 'commandFileSettings', 'Archivos y respaldos', 'folder', () => window.UnesProjectFiles?.open());
  const appearance = settingsGroup('settingsAppearance', 'Apariencia');
  const appearanceControls = $('.top-actions .appearance-controls');
  if (appearanceControls) {
    const theme = appearanceControls.querySelector('[data-ui-theme]'), smooth = appearanceControls.querySelector('[data-ui-smooth]');
    if (theme) {
      const label = document.createElement('label'), text = document.createElement('span');
      label.className = 'settings-preference-row'; text.textContent = 'Tema';
      label.append(icon('theme'), text, theme); appearanceControls.prepend(label);
    }
    if (smooth) {
      decorate(smooth, 'Modo fluido', 'speed');
      smooth.title = 'Modo fluido: reduce transparencias, sombras y animaciones';
    }
    move(appearance.body, appearanceControls);
  } else appearance.section.hidden = true;
  const services = settingsGroup('settingsServices', 'Servicios locales');
  const mcp = $('#mcpEditorStatus');
  if (mcp) {
    const row = document.createElement('div'); row.className = 'settings-service-row';
    mcp.classList.add('project-command'); row.append(icon('connection'), mcp); services.body.append(row);
    // Keep the icon outside the native button: its heartbeat replaces textContent.
  }
  if ($('#manageContentPacks')) action(services.body, 'commandContent', 'Contenido y desarrollo local', 'content', () => $('#manageContentPacks').click());
  if (window.UnesAppUpdates) action(services.body, 'commandUpdates', 'Actualizaciones locales', 'update', () => window.UnesAppUpdates.open());
  const connection = $('#desktopConnection');
  if (connection) {
    const row = document.createElement('div'); row.className = 'settings-connection'; row.append(icon('check'), connection); services.body.append(row);
  }
  services.section.hidden = !services.body.children.length;
  const actions = $('.top-actions');
  const undo = decorate($('#undoBtn'), 'Deshacer (Ctrl+Z)', 'undo', true);
  const redo = decorate($('#redoBtn'), 'Rehacer (Ctrl+Y)', 'redo', true);
  const inspector = decorate($('#toggleInspector'), 'Capas', 'layers');
  inspector.setAttribute('aria-controls', 'layersPane');
  const preview = document.createElement('button'); preview.id = 'commandPreview'; preview.type = 'button';
  decorate(preview, 'Presentar', 'preview'); preview.onclick = () => $('#previewCurrent')?.click();
  const exportButton = decorate($('#exportBtn'), 'Exportar', 'export');
  const name = $('.project-name');
  const save = $('#saveState');
  const status = document.createElement('span'); status.className = 'project-save-status'; status.title = 'Estado del guardado local';
  status.append(icon('check')); move(status, save); name.append(status);
  // Preserve extensions registered by other modules in the Edit menu.
  for (const node of [...actions.children]) {
    if (![undo, redo, inspector, exportButton].includes(node) && !node.matches('.crystal-badge,.divider')) move(edit.panel, node);
  }
  actions.replaceChildren(); move(actions, undo, redo, inspector, settings.root, preview, exportButton);
  header.classList.add('project-command-bar');
  header.insertBefore(nav, name);
  function sync() {
    const doc = E.document(), pages = window.UnesCore.projectPages(doc);
    info.textContent = doc.width + ' × ' + doc.height + ' px · ' + pages.length + (pages.length === 1 ? ' página' : ' páginas');
  }
  function closeOutside(event) { menus.forEach(menu => { if (!menu.contains(event.target)) menu.open = false; }); }
  function keyboard(event) {
    const current = menus.find(menu => menu.open);
    if (event.key === 'Escape' && current) { event.preventDefault(); event.stopPropagation(); current.open = false; current.querySelector('summary').focus(); }
  }
  document.addEventListener('pointerdown', closeOutside); header.addEventListener('keydown', keyboard);
  window.addEventListener('unes:document', sync);
  window.addEventListener('pagehide', () => {
    document.removeEventListener('pointerdown', closeOutside); header.removeEventListener('keydown', keyboard); window.removeEventListener('unes:document', sync);
  }, { once: true });
  sync(); E.refresh();
  return { ready: true };
})();
