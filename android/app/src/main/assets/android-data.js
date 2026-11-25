(() => {
  'use strict';
  const stores = ['projects', 'versions', 'assets', 'folders', 'fonts', 'templates', 'components',
    'brands', 'packs', 'settings', 'backups', 'requests', 'jobs'];
  let opening;

  function database() {
    if (!opening) {
      opening = new Promise((resolve, reject) => {
        const request = indexedDB.open('tecmi-designer-android', 1);
        request.onupgradeneeded = () => {
          for (const store of stores) {
            if (!request.result.objectStoreNames.contains(store)) {
              request.result.createObjectStore(store, {keyPath: 'id'});
            }
          }
        };
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => { db.close(); opening = null; };
          resolve(db);
        };
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error('El almacenamiento local está ocupado.'));
      }).catch(error => { opening = null; throw error; });
    }
    return opening;
  }

  const result = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  async function transaction(names, action, mode = 'readwrite') {
    const db = await database();
    const tx = db.transaction(names, mode);
    const complete = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || new Error('Se canceló la escritura local.'));
    });
    const store = name => tx.objectStore(name);
    const view = {
      read: (name, id) => result(store(name).get(id)),
      list: name => result(store(name).getAll()),
      write: (name, value) => result(store(name).put(value)),
      remove: (name, id) => result(store(name).delete(id)),
    };
    // Keep only IndexedDB work inside the callback so the transaction stays active.
    const run = Promise.resolve().then(() => action(view)).catch(error => {
      try { tx.abort(); } catch {}
      throw error;
    });
    const [value] = await Promise.all([run, complete]);
    return value;
  }

  function fail(status, message) {
    return Object.assign(new Error(message), {status});
  }

  function validDocument(document) {
    return window.UnesCore.validProject(document) && new Blob([JSON.stringify(document)]).size <= 45 * 1024 * 1024;
  }

  window.UnesAndroidData = {
    ready: database,
    transaction,
    read: (store, id) => transaction([store], tx => tx.read(store, id), 'readonly'),
    list: store => transaction([store], tx => tx.list(store), 'readonly'),
    write: (store, value) => transaction([store], tx => tx.write(store, value)),
    remove: (store, id) => transaction([store], tx => tx.remove(store, id)),
    validDocument,
    fail,
  };
})();
