/* Tecmilenio Designer · landing
   Lee la API pública de GitHub Releases para:
   1) enlazar el instalador más reciente de Windows (y Android/macOS cuando existan),
   2) sumar las descargas reales (download_count) de los instaladores publicados.
   Si la API falla o se agota el límite (60 consultas/h por IP), la página conserva los
   enlaces de respaldo a /releases/latest y oculta el contador sin romper nada. */
(function () {
  'use strict';
  var REPO = 'Cacosbit99/tecmi_designer';
  var API = 'https://api.github.com/repos/' + REPO + '/releases?per_page=100';
  var CACHE_KEY = 'tecmi_landing_releases_v1';
  var CACHE_MS = 10 * 60 * 1000;

  var PATTERNS = {
    windows: /Windows.*Setup\.exe$/i,
    android: /\.apk$/i,
    macosArm: /macOS.*arm64.*\.dmg$/i,
    macosX64: /macOS.*(x64|intel).*\.dmg$/i,
    macosAny: /macOS.*\.dmg$/i,
    manifest: /^release-manifest\.json$/i
  };
  // Solo cuentan los paquetes instalables; los manifiestos y checksums no son descargas del programa.
  var COUNTED = /\.(exe|apk|aab|dmg|zip|msi|appimage|deb)$/i;

  function published(releases) {
    return (Array.isArray(releases) ? releases : []).filter(function (r) { return r && !r.draft && !r.prerelease; });
  }
  function versionOf(release) { return String(release.tag_name || '').replace(/^v/i, ''); }
  function findAsset(releases, pattern) {
    for (var i = 0; i < releases.length; i++) {
      var assets = releases[i].assets || [];
      for (var j = 0; j < assets.length; j++) if (pattern.test(assets[j].name)) return { release: releases[i], asset: assets[j] };
    }
    return null;
  }
  function totalDownloads(releases) {
    var total = 0;
    (Array.isArray(releases) ? releases : []).forEach(function (r) {
      (r.assets || []).forEach(function (a) { if (COUNTED.test(a.name)) total += Number(a.download_count) || 0; });
    });
    return total;
  }
  function summarize(releases) {
    var list = published(releases);
    return {
      total: totalDownloads(list),
      windows: findAsset(list, PATTERNS.windows),
      android: findAsset(list, PATTERNS.android),
      macosArm: findAsset(list, PATTERNS.macosArm),
      macosX64: findAsset(list, PATTERNS.macosX64),
      macosAny: findAsset(list, PATTERNS.macosAny)
    };
  }
  function formatNumber(n) { try { return new Intl.NumberFormat('es-MX').format(n); } catch (e) { return String(n); } }
  function formatSize(bytes) { return bytes ? (bytes / 1048576).toFixed(0) + ' MB' : ''; }

  function readCache() {
    try {
      var raw = JSON.parse(localStorage.getItem(CACHE_KEY));
      if (raw && Date.now() - raw.at < CACHE_MS && Array.isArray(raw.data)) return raw.data;
    } catch (e) {}
    return null;
  }
  function writeCache(data) {
    try {
      // Solo se guarda lo necesario para no llenar localStorage.
      var slim = data.map(function (r) {
        return { tag_name: r.tag_name, draft: r.draft, prerelease: r.prerelease, html_url: r.html_url,
          assets: (r.assets || []).map(function (a) { return { name: a.name, size: a.size, download_count: a.download_count, browser_download_url: a.browser_download_url }; }) };
      });
      localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data: slim }));
    } catch (e) {}
  }
  function load(fetchImpl) {
    var cached = readCache();
    if (cached) return Promise.resolve(cached);
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 8000) : null;
    return fetchImpl(API, { headers: { Accept: 'application/vnd.github+json' }, signal: controller ? controller.signal : undefined })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (data) { if (!Array.isArray(data)) throw new Error('Respuesta inesperada'); writeCache(data); return data; })
      .finally(function () { if (timer) clearTimeout(timer); });
  }

  function animateCount(el, value) {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !window.requestAnimationFrame || value < 10) { el.textContent = formatNumber(value); return; }
    var start = null, duration = 1100;
    function step(t) {
      if (start === null) start = t;
      var p = Math.min(1, (t - start) / duration), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = formatNumber(Math.round(value * eased));
      if (p < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  function apply(doc, s) {
    var all = function (sel) { return Array.prototype.slice.call(doc.querySelectorAll(sel)); };
    // Contador
    var counter = doc.getElementById('downloadCounter');
    if (counter) counter.dataset.state = 'ok';
    all('[data-total-downloads],[data-total-downloads-mini]').forEach(function (el) { animateCount(el, s.total); });
    all('[data-total-label]').forEach(function (el) { el.textContent = s.total === 1 ? 'descarga en GitHub' : 'descargas en GitHub'; });

    // Windows
    if (s.windows) {
      var v = versionOf(s.windows.release);
      all('[data-download="windows"]').forEach(function (a) { a.href = s.windows.asset.browser_download_url; a.setAttribute('download', ''); });
      all('[data-windows-label]').forEach(function (el) { el.textContent = 'Versión ' + v + ' · ' + formatSize(s.windows.asset.size); });
      all('[data-windows-meta]').forEach(function (el) { el.textContent = 'Versión ' + v + ' · ' + formatSize(s.windows.asset.size) + ' · instalador sin conexión con todo incluido.'; });
      var manifest = (s.windows.release.assets || []).filter(function (a) { return PATTERNS.manifest.test(a.name); })[0];
      all('[data-windows-manifest]').forEach(function (a) { if (manifest) a.href = manifest.browser_download_url; });
      all('[data-release-note]').forEach(function (el) { el.textContent = 'Última versión publicada: ' + v + '.'; });
    }
    // Android: el botón solo aparece si existe un .apk publicado.
    if (s.android) {
      var card = doc.querySelector('[data-platform="android"]');
      if (card) {
        card.dataset.state = 'ready';
        var btn = card.querySelector('[data-download="android"]');
        btn.href = s.android.asset.browser_download_url; btn.hidden = false;
        var badge = card.querySelector('[data-android-badge]'); badge.textContent = 'Disponible'; badge.className = 'badge badge-ok';
        card.querySelector('[data-android-meta]').textContent = 'Versión ' + versionOf(s.android.release) + ' · ' + formatSize(s.android.asset.size) + ' · APK para instalación directa.';
      }
    }
    // macOS: se activa solo si existe un .dmg publicado.
    if (s.macosAny) {
      var mac = doc.querySelector('[data-platform="macos"]');
      if (mac) {
        mac.dataset.state = 'ready';
        mac.querySelector('[data-macos-buttons]').hidden = false;
        var arm = mac.querySelector('[data-download="macos-arm64"]'), x64 = mac.querySelector('[data-download="macos-x64"]');
        arm.href = (s.macosArm || s.macosAny).asset.browser_download_url;
        if (s.macosX64) x64.href = s.macosX64.asset.browser_download_url; else x64.hidden = true;
        var mb = mac.querySelector('[data-macos-badge]'); mb.textContent = 'Disponible'; mb.className = 'badge badge-ok';
        mac.querySelector('[data-macos-meta]').textContent = 'Versión ' + versionOf(s.macosAny.release) + '. Primera apertura: clic derecho sobre la app → Abrir.';
      }
    }
  }

  function degrade(doc) {
    var counter = doc.getElementById('downloadCounter');
    if (counter) { counter.dataset.state = 'error'; }
    Array.prototype.slice.call(doc.querySelectorAll('[data-total-label]')).forEach(function (el) {
      el.innerHTML = '<a href="https://github.com/' + REPO + '/releases">Ver descargas en GitHub</a>';
    });
    Array.prototype.slice.call(doc.querySelectorAll('[data-total-downloads-mini]')).forEach(function (el) { el.textContent = '1.7'; el.nextElementSibling && (el.nextElementSibling.textContent = 'versión actual'); });
  }

  function init(doc, fetchImpl) {
    Array.prototype.slice.call(doc.querySelectorAll('[data-year]')).forEach(function (el) { el.textContent = new Date().getFullYear(); });
    if (typeof fetchImpl !== 'function') { degrade(doc); return Promise.resolve(null); }
    return load(fetchImpl).then(function (data) { var s = summarize(data); apply(doc, s); return s; })
      .catch(function () { degrade(doc); return null; });
  }

  var api = { summarize: summarize, totalDownloads: totalDownloads, init: init, PATTERNS: PATTERNS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined' && window.document) {
    window.TecmiLanding = api;
    window.TecmiLandingReady = init(window.document, window.fetch && window.fetch.bind(window));
  }
})();
