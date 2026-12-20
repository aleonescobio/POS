/**
 * /js/setting.js
 * Tabla resumen de configuración de módulos (nombre, tabla, icono, link_page, orden, role_access)
 * donde cada tarjeta habilitada es un enlace 3D completo hacia link_page.
 */
(() => {
  const STORAGE_KEY_MODULES = 'pos_setting_modulos_v1';
  const STORAGE_KEY_ROLE = 'pos-rol-activo';

  const DEFAULT_MODULES = [
    {
      id: 1,
      tabla: 'usuarios',
      nombre: 'Usuarios',
      icono: 'users',
      link_page: 'usuarios.html',
      orden: 1,
      role_access: ['ADMIN']
    },
    {
      id: 2,
      tabla: 'accesos',
      nombre: 'Accesos',
      icono: 'user-check',
      link_page: 'accesos.html',
      orden: 2,
      role_access: ['ADMIN']
    },
    {
      id: 3,
      tabla: 'tipo_clientes',
      nombre: 'Tipo Clientes',
      icono: 'list-bullets',
      link_page: 'tipo-clientes.html',
      orden: 3,
      role_access: ['ADMIN', 'MANAGER']
    },
    {
      id: 4,
      tabla: 'clientes',
      nombre: 'Clientes',
      icono: 'clients',
      link_page: 'clientes.html',
      orden: 4,
      role_access: ['ADMIN', 'MANAGER', 'CASHIER']
    },
    {
      id: 5,
      tabla: 'monedas',
      nombre: 'Monedas',
      icono: 'coin-dollar',
      link_page: 'monedas.html',
      orden: 5,
      role_access: ['ADMIN', 'MANAGER']
    },
    {
      id: 6,
      tabla: 'categorias',
      nombre: 'Categorias',
      icono: 'tag',
      link_page: 'categorias.html',
      orden: 6,
      role_access: ['ADMIN', 'MANAGER']
    },
    {
      id: 7,
      tabla: 'productos',
      nombre: 'Productos',
      icono: 'barcode',
      link_page: 'productos.html',
      orden: 7,
      role_access: ['ADMIN', 'MANAGER']
    },
    {
      id: 8,
      tabla: 'unidades',
      nombre: 'Unidades de medida',
      icono: 'cube',
      link_page: 'unidades.html',
      orden: 8,
      role_access: ['ADMIN', 'MANAGER']
    },
    {
      id: 9,
      tabla: 'parameter',
      nombre: 'Parametros',
      icono: 'gear',
      link_page: 'parameter.html',
      orden: 9,
      role_access: ['ADMIN']
    }
  ];

  const ICONS = {
    users:
      '<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    'user-check':
      '<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>',
    'list-bullets':
      '<svg viewBox="0 0 24 24"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',
    clients:
      '<svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    'coin-dollar':
      '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.5 2.5 0 0 0-5 0c0 2 5 1.5 5 4a2.5 2.5 0 0 1-5 0"/><line x1="12" y1="5.5" x2="12" y2="18.5"/></svg>',
    tag:
      '<svg viewBox="0 0 24 24"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
    barcode:
      '<svg viewBox="0 0 28 24"><path d="M3 3v14" stroke-width="2"/><path d="M6.2 3v14" stroke-width="1"/><path d="M8.8 3v14" stroke-width="2.2"/><path d="M12.2 3v14" stroke-width="1"/><path d="M14.8 3v14" stroke-width="1.6"/><path d="M17.8 3v14" stroke-width="2.2"/><path d="M21 3v14" stroke-width="1"/><path d="M23.5 3v14" stroke-width="1.8"/><text x="14" y="22.2" text-anchor="middle" font-size="5.6" font-weight="700" letter-spacing="0.4" fill="currentColor" stroke="none">128912</text></svg>',
    cube:
      '<svg viewBox="0 0 24 24"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
    gear:
      '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getActiveRole() {
    return localStorage.getItem(STORAGE_KEY_ROLE) || 'ADMIN';
  }

  function setActiveRole(role) {
    localStorage.setItem(STORAGE_KEY_ROLE, role);
  }

  function getModuleDefinitions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_MODULES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) {
          return parsed.map((m) =>
            m.tabla === 'parameter'
              ? { ...m, link_page: 'parameter.html' }
              : m
          );
        }
      }
    } catch (_) {}
    localStorage.setItem(STORAGE_KEY_MODULES, JSON.stringify(DEFAULT_MODULES));
    return DEFAULT_MODULES.slice();
  }

  function hasEditAccess(mod, role) {
    const allowed = Array.isArray(mod.role_access) ? mod.role_access : [];
    return allowed.includes(role);
  }

  function readFallbackStore() {
    const rawFallback = localStorage.getItem('pos_sqlite_fallback_v1');
    return rawFallback ? JSON.parse(rawFallback) : {};
  }

  async function getParameterLines(store) {
    const getVal = async (variable, fallback) => {
      const key = String(variable || '').trim().toUpperCase();
      if (window.ParameterService && typeof window.ParameterService.get === 'function') {
        try {
          const v = await window.ParameterService.get(key, fallback);
          if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
        } catch (_) {}
      }
      const list = Array.isArray(store.parameter) ? store.parameter : [];
      const found = list.find((p) => String(p?.variable || '').trim().toUpperCase() === key);
      if (found && found.valor !== undefined && found.valor !== null && String(found.valor).trim() !== '') {
        return String(found.valor).trim();
      }
      return fallback;
    };

    const nombre = await getVal('NEGOCIO_NOMBRE', 'SmartBiz POS');
    const direccion = await getVal('NEGOCIO_DIRECCION', '');
    const telefono = await getVal('NEGOCIO_TELEFONO', '');
    const localidad = await getVal('ID_LOCALIDAD', '—');

    const line1 = nombre || 'SmartBiz POS';
    const line2 = [direccion, telefono].filter(Boolean).join(' · ') || 'Sin dirección / tel.';
    const line3 = `Localidad: ${localidad}`;

    return [line1, line2, line3];
  }

  async function fetchTableCounts(store) {
    const countRows = (tableName) => {
      const rows = Array.isArray(store[tableName]) ? store[tableName] : null;
      if (!rows) return null;
      const active = rows.filter((r) => r.activo === undefined || r.activo === null || Number(r.activo) === 1);
      return { total: rows.length, active: active.length };
    };

    const fallbackDefaults = {
      usuarios: { total: 4, active: 3 },
      accesos: { total: null, active: null },
      tipo_clientes: { total: 3, active: 3 },
      clientes: { total: 15, active: 13 },
      monedas: { total: 4, active: 3 },
      categorias: { total: null, active: null },
      productos: { total: null, active: 3 },
      unidades: { total: null, active: 3 },
      parameter: { total: null, active: null },
      config: { total: null, active: null }
    };

    const result = {};
    for (const key of Object.keys(fallbackDefaults)) {
      const real = countRows(key);
      result[key] = real && real.total > 0 ? real : fallbackDefaults[key];
    }
    return result;
  }

  function renderCard(mod, counts, role, paramLines) {
    const st = counts[mod.tabla] || { total: null, active: null };
    const canEdit = hasEditAccess(mod, role);
    const svgIcon = ICONS[mod.icono] || ICONS.gear;
    const targetHref = mod.tabla === 'parameter' ? 'parameter.html' : mod.link_page;

    const isParam = mod.tabla === 'parameter';
    const middleHtml = isParam
      ? `
        <div class="module-param-lines" style="margin:0.35rem 0 0.25rem; display:flex; flex-direction:column; gap:0.1rem; line-height:1.25;">
          <span style="font-size:0.76rem; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(paramLines[0])}</span>
          <span style="font-size:0.73rem; opacity:0.78; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(paramLines[1])}</span>
          <span style="font-size:0.73rem; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(paramLines[2])}</span>
        </div>
      `
      : (st.total !== null && st.total !== undefined
          ? `<div class="module-count num">${st.total}</div>`
          : `<div class="module-count num" style="visibility:hidden;">0</div>`);

    const activeHtml = isParam
      ? `<span class="module-sub"></span>`
      : (st.active !== null && st.active !== undefined
          ? `<span class="module-sub num">${st.active} activos</span>`
          : `<span class="module-sub"></span>`);

    const innerHtml = `
      <div class="module-top">
        <span class="module-title">${escapeHtml(mod.nombre)}</span>
        <span class="module-icon" aria-hidden="true">${svgIcon}</span>
      </div>
      ${middleHtml}
      <div class="module-bottom">
        ${activeHtml}
        ${canEdit ? '' : `<span class="locked-tag">Sin acceso</span>`}
      </div>
    `;

    if (canEdit) {
      return `
        <a class="module-card" href="${escapeHtml(targetHref)}" data-table="${escapeHtml(mod.tabla)}" data-orden="${mod.orden}">
          ${innerHtml}
        </a>
      `;
    }

    return `
      <article class="module-card is-restricted" aria-disabled="true" data-table="${escapeHtml(mod.tabla)}" data-orden="${mod.orden}">
        ${innerHtml}
      </article>
    `;
  }

  async function refreshSetting() {
    if (window.SqliteDb && typeof SqliteDb.init === 'function') {
      try {
        await SqliteDb.init();
      } catch (_) {}
    }

    const role = getActiveRole();
    const roleSelect = document.getElementById('roleSelector');
    if (roleSelect) roleSelect.value = role;

    const modules = getModuleDefinitions()
      .slice()
      .sort((a, b) => (Number(a.orden) || 999) - (Number(b.orden) || 999));

    const store = readFallbackStore();
    const [counts, paramLines] = await Promise.all([
      fetchTableCounts(store),
      getParameterLines(store)
    ]);

    const grid = document.getElementById('settingGrid');
    if (!grid) return;

    grid.innerHTML = modules.map((mod) => renderCard(mod, counts, role, paramLines)).join('');
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('roleSelector')?.addEventListener('change', (e) => {
      setActiveRole(e.target.value);
      refreshSetting().catch(console.error);
    });

    document.getElementById('btnRefresh')?.addEventListener('click', () => {
      refreshSetting().catch(console.error);
    });

    document.getElementById('btnTheme')?.addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark');
      localStorage.setItem('pos-tema', isDark ? 'oscuro' : 'claro');
    });

    refreshSetting().catch((err) => console.error('Error cargando setting:', err));
  });
})();