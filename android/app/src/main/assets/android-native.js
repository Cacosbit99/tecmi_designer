(function () {
  'use strict';

  const bridge = window.UnesAndroid;
  const chunkSize = 192 * 1024;
  const maximumSize = 128 * 1024 * 1024;
  let active = false;
  let request = null;

  if (bridge) bridge.onmessage = event => {
    let result;
    try { result = JSON.parse(event.data); } catch { return; }
    if (!request || request.id !== result.id) return;
    const current = request;
    request = null;
    if (result.ok) current.resolve(result);
    else current.reject(new Error(result.error || 'Android no pudo exportar el archivo.'));
  };

  function send(type, id, contents) {
    return new Promise((resolve, reject) => {
      request = { id, resolve, reject };
      try { bridge.postMessage(JSON.stringify({ type, id, ...contents })); }
      catch (error) { request = null; reject(error); }
    });
  }

  function encodeChunk(bytes) {
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 8192) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
    }
    return btoa(binary);
  }

  async function deliver(mode, blob, name) {
    if (!bridge) throw new Error('Actualiza Android System WebView para exportar archivos.');
    if (active) throw new Error('Ya hay una exportación en curso.');
    if (!(blob instanceof Blob)) throw new TypeError('La exportación necesita un archivo.');
    if (blob.size > maximumSize) throw new Error('La exportación supera el límite de 128 MB.');

    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
    active = true;
    try {
      await send('start', id, { mode, bytes: blob.size, mime: blob.type, name: String(name || 'diseno-tecmi') });
      for (let offset = 0; offset < blob.size; offset += chunkSize) {
        const bytes = new Uint8Array(await blob.slice(offset, offset + chunkSize).arrayBuffer());
        await send('append', id, { data: encodeChunk(bytes) });
      }
      const result = await send('finish', id);
      return result.cancelled ? null : { name: result.name };
    } catch (error) {
      await send('abort', id).catch(() => {});
      throw error;
    } finally {
      active = false;
    }
  }

  async function downloadUrl(url, name) {
    if (!url.startsWith(`blob:${location.origin}/`)) return null;
    try {
      const response = await fetch(url);
      return await deliver('save', await response.blob(), name);
    } catch (error) {
      window.UnesEditor?.toast?.(error.message);
      return null;
    }
  }

  function back() {
    const dialog = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (dialog) {
      if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
      return true;
    }

    for (const [backdrop, closer] of [['#exportBackdrop', '#closeExport'], ['#modalBackdrop', '#closeModal']]) {
      if (document.querySelector(`${backdrop}:not([hidden])`)) {
        document.querySelector(closer)?.click();
        return true;
      }
    }
    const target = document.activeElement || document;
    if (!target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))) return true;

    const aiClose = document.querySelector('body.ai-studio-expanded #closeAiStudio');
    if (aiClose?.getClientRects().length) {
      aiClose.click();
      return true;
    }
    const editorHome = document.querySelector('.app:not([hidden]) #homeButton');
    if (editorHome) {
      editorHome.click();
      return true;
    }
    const homeStart = document.querySelector('#homeView:not([hidden]) .home-sidebar [data-home="start"]');
    if (homeStart && !homeStart.classList.contains('active')) {
      homeStart.click();
      return true;
    }
    return false;
  }

  window.UnesNativeFiles = Object.freeze({
    save: (blob, name) => deliver('save', blob, name),
    share: (blob, name) => deliver('share', blob, name),
    downloadUrl,
    back
  });
})();
