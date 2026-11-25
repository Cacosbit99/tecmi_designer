(() => {
  'use strict';

  const root = document.documentElement;
  const systemTheme = window.matchMedia?.('(prefers-color-scheme: dark)');
  const themes = { light: 'Claro', dark: 'Oscuro', graphite: 'Grafito', system: 'Sistema' };
  const textSizes = { 100: 'Normal', 115: 'Grande', 130: 'Muy grande' };
  const zoomSizes = { 85: '85 %', 100: '100 %', 115: '115 %', 125: '125 %' };

  function read(key) {
    try { return localStorage.getItem('tecmi-ui-' + key); }
    catch { return null; }
  }

  function write(key, value) {
    try { localStorage.setItem('tecmi-ui-' + key, value); }
    catch { /* Preferences continue to apply for this session. */ }
  }

  function preference(key, choices, fallback) {
    const saved = read(key);
    return Object.hasOwn(choices, saved) ? saved : fallback;
  }

  let theme = preference('theme', themes, 'light');
  let textSize = preference('text', textSizes, '100');
  let zoom = preference('zoom', zoomSizes, '100');
  let smooth = read('smooth') !== 'false';

  function apply() {
    root.dataset.theme = theme === 'system' ? (systemTheme?.matches ? 'dark' : 'light') : (theme === 'graphite' ? 'dark' : theme);
    root.dataset.palette = theme === 'graphite' ? 'graphite' : 'default';
    root.dataset.smooth = String(smooth);
    root.dataset.uiText = textSize;
    root.dataset.uiZoom = zoom;
    root.style.colorScheme = root.dataset.theme;
    root.style.setProperty('--ui-text-scale', String(Number(textSize) / 100));
    root.style.setProperty('--ui-zoom', String(Number(zoom) / 100));
    for (const [selector, value] of [['[data-ui-theme]', theme], ['[data-ui-text-size]', textSize], ['[data-ui-zoom-size]', zoom]]) {
      for (const select of document.querySelectorAll(selector)) select.value = value;
    }
    for (const selection of document.querySelectorAll('[data-home-theme-selection]')) {
      selection.textContent = themes[theme];
    }
    for (const button of document.querySelectorAll('[data-home-theme]')) {
      button.setAttribute('aria-pressed', String(button.dataset.homeTheme === theme));
    }
    for (const button of document.querySelectorAll('[data-ui-smooth]')) {
      button.setAttribute('aria-pressed', String(smooth));
    }
  }

  function select(label, attribute, options, update) {
    const field = document.createElement('select');
    field.setAttribute(attribute, '');
    field.setAttribute('aria-label', label);
    for (const [value, caption] of Object.entries(options)) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = caption;
      field.append(option);
    }
    field.onchange = () => {
      if (!Object.hasOwn(options, field.value)) return;
      update(field.value);
      apply();
    };
    return field;
  }

  function labelField(label, field) {
    const wrapper = document.createElement('label');
    wrapper.className = 'settings-preference-row';
    const text = document.createElement('span');
    text.textContent = label;
    wrapper.append(text, field);
    return wrapper;
  }

  function homeMenu(className, label) {
    const details = document.createElement('details');
    details.classList.add('appearance-menu', className);
    const summary = document.createElement('summary');
    summary.textContent = label;
    details.append(summary);
    summary.addEventListener('click', () => {
      if (details.open) return;
      for (const menu of details.parentElement.querySelectorAll('.appearance-menu[open]')) menu.open = false;
    });
    function close(focus = false) {
      details.open = false;
      if (focus) summary.focus();
    }
    details.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !details.open) return;
      event.preventDefault();
      event.stopPropagation();
      close(true);
    });
    document.addEventListener('pointerdown', event => {
      if (details.open && !details.contains(event.target)) close();
    });
    return { details, summary, close };
  }

  function setTheme(value) {
    theme = value;
    write('theme', value);
  }

  function addControls(target, isHome) {
    if (!target || target.querySelector('.appearance-controls')) return;

    const wrap = document.createElement('div');
    wrap.className = 'appearance-controls';
    const textField = labelField('Tamaño del texto', select('Tamaño del texto de la interfaz', 'data-ui-text-size', textSizes, value => {
      textSize = value;
      write('text', value);
    }));
    const zoomField = labelField('Zoom de interfaz', select('Zoom de la interfaz', 'data-ui-zoom-size', zoomSizes, value => {
      zoom = value;
      write('zoom', value);
    }));

    if (isHome) {
      wrap.classList.add('home-appearance-controls');
      const themeMenu = homeMenu('appearance-theme-menu', '');
      const themeLabel = document.createElement('span');
      themeLabel.className = 'appearance-theme-label';
      themeLabel.textContent = 'Tema';
      const selection = document.createElement('strong');
      selection.dataset.homeThemeSelection = '';
      themeMenu.summary.append(themeLabel, selection);
      const choices = document.createElement('div');
      choices.className = 'appearance-menu-panel appearance-theme-options';
      choices.setAttribute('role', 'group');
      choices.setAttribute('aria-label', 'Tema de la interfaz');
      for (const [value, name] of Object.entries(themes)) {
        const choice = document.createElement('button');
        choice.type = 'button';
        choice.dataset.homeTheme = value;
        choice.textContent = name;
        choice.onclick = () => {
          setTheme(value);
          apply();
          themeMenu.close(true);
        };
        choices.append(choice);
      }
      themeMenu.details.append(choices);

      const settings = homeMenu('appearance-size-menu', 'Tamaño y zoom');
      const fields = document.createElement('div');
      fields.className = 'appearance-menu-panel appearance-size-fields';
      fields.append(textField, zoomField);
      settings.details.append(fields);
      wrap.append(themeMenu.details, settings.details);
    } else {
      const themeSelect = select('Tema de la interfaz', 'data-ui-theme', themes, setTheme);
      const fluidButton = document.createElement('button');
      fluidButton.type = 'button';
      fluidButton.setAttribute('data-ui-smooth', '');
      fluidButton.setAttribute('aria-label', 'Modo fluido');
      fluidButton.title = 'Reduce transparencias, sombras y animaciones de la interfaz';
      fluidButton.textContent = 'Modo fluido';
      fluidButton.onclick = () => {
        smooth = !smooth;
        write('smooth', String(smooth));
        apply();
      };
      wrap.append(themeSelect, textField, zoomField, fluidButton);
    }

    target.append(wrap);
  }

  function controls() {
    addControls(document.querySelector('.top-actions'), false);
    addControls(document.querySelector('.home-header'), true);
    apply();
  }

  apply();
  systemTheme?.addEventListener('change', apply);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', controls, { once: true });
  else controls();
})();
