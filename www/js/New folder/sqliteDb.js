/**
 * /js/sqliteDb.js
 * Usa Capacitor SQLite cuando está disponible y cae a localStorage en navegador (localhost).
 */
const SqliteDb = (() => {
  const DB_NAME = 'pos';
  const DB_VERSION = 1;
  const WEB_STORAGE_KEY = 'pos_sqlite_fallback_v1';

  let sqliteConn = null;
  let db = null;
  let initPromise = null;
  let useWebFallback = false;

  function getCapacitor() {
    return window.Capacitor || null;
  }

  function isNativeAndroid() {
    const cap = getCapacitor();
    return Boolean(
      cap &&
        typeof cap.isNativePlatform === 'function' &&
        cap.isNativePlatform() &&
        cap.getPlatform() === 'android'
    );
  }

  function getSqlitePlugin() {
    const cap = getCapacitor();
    if (cap && cap.Plugins && cap.Plugins.CapacitorSQLite) {
      return cap.Plugins.CapacitorSQLite;
    }
    return window.CapacitorSQLite || null;
  }

  function loadWebStore() {
    try {
      const raw = localStorage.getItem(WEB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          categorias: Array.isArray(parsed.categorias) ? parsed.categorias : [],
          productos: Array.isArray(parsed.productos) ? parsed.productos : [],
          nextCatId: Number(parsed.nextCatId) || 1,
          nextProdId: Number(parsed.nextProdId) || 1
        };
      }
    } catch (_) {}
    return { categorias: [], productos: [], nextCatId: 1, nextProdId: 1 };
  }

  function saveWebStore(store) {
    localStorage.setItem(WEB_STORAGE_KEY, JSON.stringify(store));
  }

  function nowLocal() {
    return new Date().toISOString().replace('T', ' ').slice(0, 19);
  }

  function webQuery(sql, params = []) {
    const store = loadWebStore();
    const s = sql.replace(/\s+/g, ' ').trim().toLowerCase();

    if (s.includes('from categorias') && s.includes('where lower(nombre)')) {
      const target = String(params[0] || '').toLowerCase();
      return store.categorias
        .filter((c) => String(c.nombre || '').toLowerCase() === target)
        .slice(0, 1)
        .map((c) => ({ id: c.id }));
    }

    if (s.includes('from categorias')) {
      return store.categorias
        .filter((c) => Number(c.activa) === 1)
        .sort((a, b) => (a.orden - b.orden) || String(a.nombre).localeCompare(String(b.nombre)))
        .map((c) => ({ ...c }));
    }

    if (s.includes('from productos')) {
      const catMap = new Map(store.categorias.map((c) => [Number(c.id), c.nombre]));
      let list = store.productos.map((p) => ({
        ...p,
        categoria_nombre: p.id_categoria != null ? (catMap.get(Number(p.id_categoria)) || null) : null
      }));

      let pIdx = 0;
      if (s.includes('p.activo = 1')) list = list.filter((p) => Number(p.activo) === 1);
      if (s.includes('p.activo = 0')) list = list.filter((p) => Number(p.activo) === 0);
      if (s.includes("p.tipo = 'supply'")) list = list.filter((p) => p.tipo === 'SUPPLY');
      if (s.includes('p.id_categoria is null')) list = list.filter((p) => p.id_categoria == null);
      if (s.includes('p.id_categoria = ?')) {
        const cid = Number(params[pIdx++]);
        list = list.filter((p) => Number(p.id_categoria) === cid);
      }
      if (s.includes('(p.nombre like ? or p.codigo like ?)')) {
        const q = String(params[pIdx] || '').replace(/%/g, '').toLowerCase();
        pIdx += 2;
        if (q) {
          list = list.filter(
            (p) =>
              String(p.nombre || '').toLowerCase().includes(q) ||
              String(p.codigo || '').toLowerCase().includes(q)
          );
        }
      }

      return list.sort((a, b) => String(a.nombre).localeCompare(String(b.nombre)) || (a.id - b.id));
    }

    return [];
  }

  function webRun(sql, params = []) {
    const store = loadWebStore();
    const s = sql.replace(/\s+/g, ' ').trim().toLowerCase();

    if (s.startsWith('insert into categorias')) {
      const nombre = String(params[0] || '').trim();
      if (!nombre) return { changes: { changes: 0 } };
      const existing = store.categorias.find(
        (c) => String(c.nombre || '').toLowerCase() === nombre.toLowerCase()
      );
      if (existing) {
        existing.activa = 1;
        saveWebStore(store);
        return { changes: { changes: 1, lastId: existing.id } };
      }
      const id = store.nextCatId++;
      store.categorias.push({
        id,
        nombre,
        orden: 0,
        activa: 1,
        creado_en: nowLocal()
      });
      saveWebStore(store);
      return { changes: { changes: 1, lastId: id } };
    }

    if (s.startsWith('insert into productos')) {
      const id = store.nextProdId++;
      const prod = {
        id,
        nombre: params[0],
        codigo: params[1] ?? null,
        unidad: params[2] || 'UND',
        id_categoria: params[3] ?? null,
        tipo: params[4] || 'PRODUCT',
        isStock: params[5] ?? 1,
        peso_variable: params[6] ?? 0,
        costo: params[7] ?? 0,
        precio_venta: params[8] ?? 0,
        stock: params[9] ?? 0,
        stock_minimo: params[10] ?? 0,
        mayorista_activo: params[11] ?? 0,
        precio_mayorista: params[12] ?? null,
        min_mayorista: params[13] ?? 1,
        activo: params[14] ?? 1,
        creado_en: nowLocal(),
        actualizado_en: nowLocal()
      };
      store.productos.push(prod);
      saveWebStore(store);
      return { changes: { changes: 1, lastId: id } };
    }

    if (s.startsWith('update productos') && s.includes('set stock = ?')) {
      const newStock = Number(params[0]);
      const id = Number(params[1]);
      const prod = store.productos.find((p) => Number(p.id) === id);
      if (prod) {
        prod.stock = newStock;
        prod.actualizado_en = nowLocal();
        saveWebStore(store);
      }
      return { changes: { changes: prod ? 1 : 0 } };
    }

    if (s.startsWith('update productos') && s.includes('set activo = ?')) {
      const nextActive = Number(params[0]);
      const id = Number(params[1]);
      const prod = store.productos.find((p) => Number(p.id) === id);
      if (prod) {
        prod.activo = nextActive;
        prod.actualizado_en = nowLocal();
        saveWebStore(store);
      }
      return { changes: { changes: prod ? 1 : 0 } };
    }

    if (s.startsWith('update productos')) {
      const id = Number(params[14]);
      const prod = store.productos.find((p) => Number(p.id) === id);
      if (prod) {
        prod.nombre = params[0];
        prod.codigo = params[1] ?? null;
        prod.unidad = params[2] || 'UND';
        prod.id_categoria = params[3] ?? null;
        prod.tipo = params[4] || 'PRODUCT';
        prod.isStock = params[5] ?? 1;
        prod.peso_variable = params[6] ?? 0;
        prod.costo = params[7] ?? 0;
        prod.precio_venta = params[8] ?? 0;
        prod.stock = params[9] ?? 0;
        prod.stock_minimo = params[10] ?? 0;
        prod.mayorista_activo = params[11] ?? 0;
        prod.precio_mayorista = params[12] ?? null;
        prod.min_mayorista = params[13] ?? 1;
        prod.actualizado_en = nowLocal();
        saveWebStore(store);
      }
      return { changes: { changes: prod ? 1 : 0 } };
    }

    return { changes: { changes: 0 } };
  }

  async function ensureWebJeepSqlite() {
    if (typeof customElements !== 'undefined' && !customElements.get('jeep-sqlite')) {
      const jeepEl = document.createElement('jeep-sqlite');
      document.body.appendChild(jeepEl);
      await customElements.whenDefined('jeep-sqlite');
    }
    await sqliteConn.initWebStore();
  }

  async function openConnection() {
    const plugin = getSqlitePlugin();
    const SQLiteConnectionCtor =
      window.SQLiteConnection ||
      (window.CapacitorCommunitySqlite && window.CapacitorCommunitySqlite.SQLiteConnection);

    if (!plugin || !SQLiteConnectionCtor) {
      useWebFallback = true;
      loadWebStore();
      return null;
    }

    if (!sqliteConn) {
      sqliteConn = new SQLiteConnectionCtor(plugin);
    }

    if (!isNativeAndroid()) {
      await ensureWebJeepSqlite();
    }

    const consistency = await sqliteConn.checkConnectionsConsistency();
    const isConn = await sqliteConn.isConnection(DB_NAME, false);

    if (consistency.result && isConn.result) {
      db = await sqliteConn.retrieveConnection(DB_NAME, false);
    } else {
      db = await sqliteConn.createConnection(DB_NAME, false, 'no-encryption', DB_VERSION, false);
    }

    const isOpen = await db.isDBOpen();
    if (!isOpen.result) {
      await db.open();
    }

    await db.execute('PRAGMA foreign_keys = ON;', false);
    return db;
  }

  async function init() {
    if (useWebFallback) return null;
    if (db) {
      const isOpen = await db.isDBOpen();
      if (isOpen.result) return db;
    }
    if (!initPromise) {
      initPromise = openConnection().finally(() => {
        initPromise = null;
      });
    }
    return initPromise;
  }

  async function query(sql, params = []) {
    await init();
    if (useWebFallback) return webQuery(sql, params);
    const res = await db.query(sql, params);
    return res && Array.isArray(res.values) ? res.values : [];
  }

  async function run(sql, params = [], returnChanges = false) {
    await init();
    if (useWebFallback) return webRun(sql, params);
    return db.run(sql, params, returnChanges);
  }

  async function executeBatch(statements) {
    await init();
    if (useWebFallback) {
      return statements.map((item) => webRun(item.sql, item.params || []));
    }
    const set = statements.map((item) => ({
      statement: item.sql,
      values: Array.isArray(item.params) ? item.params : []
    }));
    return db.executeSet(set, true);
  }

  async function close() {
    if (useWebFallback || !sqliteConn || !db) return;
    await sqliteConn.closeConnection(DB_NAME, false);
    db = null;
  }

  return {
    DB_NAME,
    DB_VERSION,
    init,
    query,
    run,
    executeBatch,
    close
  };
})();

if (typeof window !== 'undefined') {
  window.SqliteDb = SqliteDb;
}