/**
 * /js/sqliteDb.js
 * Capa de acceso a SQLite real para POS MiPyME (Capacitor SQLite + fallback web jeep-sqlite).
 */
const SqliteDb = (() => {
  const DB_NAME = 'pos';
  const DB_VERSION = 1;

  let sqliteConn = null;
  let db = null;
  let initPromise = null;

  function getCapacitor() {
    return window.Capacitor || null;
  }

  function isNativeAndroid() {
    const cap = getCapacitor();
    return Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform() && cap.getPlatform() === 'android');
  }

  function getSqlitePlugin() {
    const cap = getCapacitor();
    if (cap && cap.Plugins && cap.Plugins.CapacitorSQLite) {
      return cap.Plugins.CapacitorSQLite;
    }
    return window.CapacitorSQLite || null;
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
    if (!plugin) {
      throw new Error('Plugin CapacitorSQLite no disponible. Verifica el entorno Capacitor o el script del plugin.');
    }

    const SQLiteConnectionCtor =
      window.SQLiteConnection ||
      (window.CapacitorCommunitySqlite && window.CapacitorCommunitySqlite.SQLiteConnection);

    if (!SQLiteConnectionCtor) {
      throw new Error('Clase SQLiteConnection no encontrada en el contexto global.');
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
    const conn = await init();
    const res = await conn.query(sql, params);
    return res && Array.isArray(res.values) ? res.values : [];
  }

  async function run(sql, params = [], returnChanges = false) {
    const conn = await init();
    return conn.run(sql, params, returnChanges);
  }

  async function executeBatch(statements) {
    const conn = await init();
    const set = statements.map((item) => ({
      statement: item.sql,
      values: Array.isArray(item.params) ? item.params : []
    }));
    return conn.executeSet(set, true);
  }

  async function close() {
    if (!sqliteConn || !db) return;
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