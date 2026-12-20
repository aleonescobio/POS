/**
 * /js/dataService.js
 * Capa única de acceso a datos (APK SQLite/fallback hoy; API .NET/SQL Server mañana).
 */
(() => {
  const STORAGE_KEY = 'pos_sqlite_fallback_v1';

  const config = {
    mode: 'sqlite', // 'sqlite' | 'api'
    apiBaseUrl: '/api',
    headers: {}
  };

  function readLocalStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function writeLocalStore(store) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  }

  async function init() {
    if (config.mode === 'sqlite' && window.SqliteDb && typeof SqliteDb.init === 'function') {
      try {
        await SqliteDb.init();
      } catch (_) {}
    }
  }

  async function apiRequest(path, options = {}) {
    const url = `${config.apiBaseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...config.headers,
        ...(options.headers || {})
      },
      ...options
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} en ${path}`);
    return res.json();
  }

  async function getStore() {
    await init();
    return readLocalStore();
  }

  async function setStore(store) {
    await init();
    writeLocalStore(store && typeof store === 'object' ? store : {});
  }

  async function getCollection(key) {
    await init();
    if (config.mode === 'api') {
      const data = await apiRequest(key);
      return Array.isArray(data) ? data : [];
    }
    const store = readLocalStore();
    return Array.isArray(store[key]) ? store[key].map((item) => ({ ...item })) : [];
  }

  async function saveCollection(key, items) {
    await init();
    const clean = Array.isArray(items) ? items.map((item) => ({ ...item })) : [];
    if (config.mode === 'api') {
      await apiRequest(`${key}/bulk`, { method: 'PUT', body: JSON.stringify(clean) });
    }
    const store = readLocalStore();
    store[key] = clean;
    writeLocalStore(store);
  }

  async function upsertItem(key, item, idField = 'id') {
    const list = await getCollection(key);
    const targetId = item?.[idField];
    const idx = targetId !== undefined && targetId !== null && targetId !== ''
      ? list.findIndex((x) => String(x[idField]) === String(targetId))
      : -1;

    if (idx >= 0) {
      list[idx] = { ...list[idx], ...item };
    } else {
      const nextId = list.reduce((m, x) => Math.max(m, Number(x[idField]) || 0), 0) + 1;
      list.push({ ...item, [idField]: targetId ?? nextId });
    }

    await saveCollection(key, list);
    return list;
  }

  async function removeItem(key, id, idField = 'id') {
    const list = await getCollection(key);
    const filtered = list.filter((x) => String(x[idField]) !== String(id));
    await saveCollection(key, filtered);
    return filtered;
  }

  function configure(next = {}) {
    if (next.mode) config.mode = next.mode;
    if (next.apiBaseUrl) config.apiBaseUrl = next.apiBaseUrl;
    if (next.headers && typeof next.headers === 'object') {
      config.headers = { ...config.headers, ...next.headers };
    }
  }

  window.DataService = {
    STORAGE_KEY,
    configure,
    init,
    getStore,
    setStore,
    getCollection,
    saveCollection,
    upsertItem,
    removeItem
  };
})();