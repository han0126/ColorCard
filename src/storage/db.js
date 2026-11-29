/**
 * ColorCard IndexedDB & Local JSON Backup Layer
 * - Stores all palettes, favorites, settings, and optional FileSystemFileHandle in IndexedDB.
 * - Maintains an in-memory JSON snapshot for reliable synchronous export on pagehide/beforeunload.
 */
(() => {
  'use strict';

  const DB_NAME = 'ColorCardDB';
  const DB_VERSION = 1;
  const STORE_PALETTES = 'palettes';
  const STORE_META = 'meta';

  const LS_FAVS = 'colorcard_favorites_v1';
  const LS_CUSTOM = 'colorcard_custom_palettes_v1';

  let dbInstance = null;

  function openDB() {
    if (dbInstance) return Promise.resolve(dbInstance);
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('当前浏览器不支持 IndexedDB'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_PALETTES)) {
          const store = db.createObjectStore(STORE_PALETTES, { keyPath: 'id' });
          store.createIndex('category', 'category', { unique: false });
          store.createIndex('isCustom', 'isCustom', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = e => {
        dbInstance = e.target.result;
        resolve(dbInstance);
      };
      req.onerror = () => reject(req.error || new Error('无法打开 IndexedDB'));
    });
  }

  function withStore(storeName, mode, fn) {
    return openDB().then(
      db =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(storeName, mode);
          const store = tx.objectStore(storeName);
          let result;
          try {
            result = fn(store, tx);
          } catch (err) {
            reject(err);
            return;
          }
          tx.oncomplete = () => resolve(result && 'result' in result ? result.result : result);
          tx.onerror = () => reject(tx.error || new Error('IndexedDB 事务失败'));
        })
    );
  }

  function getAllPalettes() {
    return withStore(STORE_PALETTES, 'readonly', store => store.getAll());
  }

  function putPalette(palette) {
    return withStore(STORE_PALETTES, 'readwrite', store => store.put(palette));
  }

  function deletePalette(id) {
    return withStore(STORE_PALETTES, 'readwrite', store => store.delete(id));
  }

  function getMeta(key, fallback = null) {
    return withStore(STORE_META, 'readonly', store => store.get(key)).then(rec =>
      rec ? rec.value : fallback
    );
  }

  function setMeta(key, value) {
    return withStore(STORE_META, 'readwrite', store => store.put({ key, value }));
  }

  function readLegacyLocalStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  async function initData(builtInPalettes) {
    await openDB();

    const existing = await getAllPalettes();
    const existingMap = new Map(existing.map(p => [p.id, p]));

    // Seed built-in palettes if not yet in IndexedDB
    for (let i = 0; i < builtInPalettes.length; i++) {
      const p = builtInPalettes[i];
      if (!existingMap.has(p.id)) {
        await putPalette({
          ...p,
          isCustom: false,
          orderIndex: i
        });
      }
    }

    // One-time migration from legacy localStorage
    const migrated = await getMeta('migratedFromLS', false);
    let favorites = await getMeta('favorites', null);

    if (!migrated) {
      const legacyCustom = readLegacyLocalStorage(LS_CUSTOM, []);
      for (const cp of legacyCustom) {
        if (cp && cp.id && !existingMap.has(cp.id)) {
          await putPalette({ ...cp, isCustom: true });
        }
      }
      const legacyFavs = readLegacyLocalStorage(LS_FAVS, ['npg', 'okabe-ito', 'viridis', 'rdbu']);
      if (!favorites) {
        favorites = legacyFavs;
        await setMeta('favorites', favorites);
      }
      await setMeta('migratedFromLS', true);
    }

    if (!favorites) {
      favorites = ['npg', 'okabe-ito', 'viridis', 'rdbu'];
      await setMeta('favorites', favorites);
    }

    const autoSaveOnClose = await getMeta('autoSaveOnClose', true);
    const fileHandle = await getMeta('backupFileHandle', null);
    const allPalettes = await getAllPalettes();

    // Sort: custom palettes first (newest first), then built-in orderIndex
    allPalettes.sort((a, b) => {
      if (Boolean(a.isCustom) !== Boolean(b.isCustom)) {
        return a.isCustom ? -1 : 1;
      }
      if (a.isCustom && b.isCustom) {
        return (b.createdAt || 0) - (a.createdAt || 0);
      }
      return (a.orderIndex ?? 9999) - (b.orderIndex ?? 9999);
    });

    return {
      palettes: allPalettes,
      favorites,
      autoSaveOnClose: Boolean(autoSaveOnClose),
      fileHandle
    };
  }

  function buildBackupObject(palettes, favorites) {
    const customPalettes = palettes.filter(p => p.isCustom);
    return {
      app: 'ColorCard',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      favorites: Array.from(favorites),
      customPalettes,
      palettes
    };
  }

  async function importBackupObject(data, builtInPalettes) {
    if (!data || typeof data !== 'object') {
      throw new Error('无效的 JSON 备份格式');
    }
    const builtInIds = new Set(builtInPalettes.map(p => p.id));
    const incomingPalettes = Array.isArray(data.palettes)
      ? data.palettes
      : Array.isArray(data.customPalettes)
      ? data.customPalettes
      : [];

    let importedCustomCount = 0;
    for (const p of incomingPalettes) {
      if (!p || !p.id || !Array.isArray(p.colors) || p.colors.length < 2) continue;
      if (p.isCustom || !builtInIds.has(p.id)) {
        await putPalette({
          ...p,
          isCustom: true,
          createdAt: p.createdAt || Date.now()
        });
        importedCustomCount++;
      }
    }

    const incomingFavs = Array.isArray(data.favorites) ? data.favorites : null;
    if (incomingFavs) {
      await setMeta('favorites', incomingFavs);
    }

    const allPalettes = await getAllPalettes();
    allPalettes.sort((a, b) => {
      if (Boolean(a.isCustom) !== Boolean(b.isCustom)) return a.isCustom ? -1 : 1;
      if (a.isCustom && b.isCustom) return (b.createdAt || 0) - (a.createdAt || 0);
      return (a.orderIndex ?? 9999) - (b.orderIndex ?? 9999);
    });

    return {
      palettes: allPalettes,
      favorites: incomingFavs,
      importedCustomCount
    };
  }

  function supportsFileSystemAccess() {
    return typeof window.showSaveFilePicker === 'function' && window.isSecureContext;
  }

  async function pickAndBindBackupFile(initialJson) {
    if (!supportsFileSystemAccess()) {
      throw new Error('当前环境不支持直接绑定本地文件（需在 localhost 或 https 下使用 Chrome/Edge）');
    }
    const handle = await window.showSaveFilePicker({
      suggestedName: 'colorcard-backup.json',
      types: [
        {
          description: 'ColorCard JSON Backup',
          accept: { 'application/json': ['.json'] }
        }
      ]
    });
    await writeToFileHandle(handle, initialJson, true);
    await setMeta('backupFileHandle', handle);
    return handle;
  }

  async function writeToFileHandle(handle, jsonString, requestIfNeeded = false) {
    if (!handle) return false;
    let perm = await handle.queryPermission({ mode: 'readwrite' });
    if (perm !== 'granted' && requestIfNeeded) {
      perm = await handle.requestPermission({ mode: 'readwrite' });
    }
    if (perm !== 'granted') return false;
    const writable = await handle.createWritable();
    await writable.write(jsonString);
    await writable.close();
    return true;
  }

  function downloadJsonSync(jsonString, filename) {
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'colorcard-backup.json';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadJsonDataUriSync(jsonString, filename) {
    const url = 'data:application/json;charset=utf-8,' + encodeURIComponent(jsonString);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'colorcard-backup.json';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  window.ColorCardDB = {
    initData,
    putPalette,
    deletePalette,
    setMeta,
    getMeta,
    buildBackupObject,
    importBackupObject,
    supportsFileSystemAccess,
    pickAndBindBackupFile,
    writeToFileHandle,
    downloadJsonSync,
    downloadJsonDataUriSync
  };
})();
