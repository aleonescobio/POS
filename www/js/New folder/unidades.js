/**
 * /js/unidades.js
 * Administración de unidades de medida del POS.
 * Persiste en pos_sqlite_fallback_v1.unidades y sincroniza abreviaturas en productos.
 */
(() => {
  const DEFAULT_UNITS = [
    { id: 1, nombre: 'Unidad', abreviatura: 'und', permiteDecimales: 0, activo: 1 },
    { id: 2, nombre: 'Kilogramo', abreviatura: 'kg', permiteDecimales: 1, activo: 1 },
    { id: 3, nombre: 'Libra', abreviatura: 'lb', permiteDecimales: 1, activo: 1 },
    { id: 4, nombre: 'Litro', abreviatura: 'lt', permiteDecimales: 1, activo: 1 },
    { id: 5, nombre: 'Caja', abreviatura: 'caja', permiteDecimales: 0, activo: 1 }
  ];

  const state = {
    units: [],
    products: [],
    search: '',
    statusFilter: 'ALL'
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function readStore() {
    const raw = localStorage.getItem('pos_sqlite_fallback_v1');
    return raw ? JSON.parse(raw) : {};
  }

  function writeStore(store) {
    localStorage.setItem('pos_sqlite_fallback_v1', JSON.stringify(store));
  }

  async function loadData() {
    if (window.SqliteDb && typeof SqliteDb.init === 'function') {
      try {
        await SqliteDb.init();
      } catch (_) {}
    }

    const store = readStore();

    if (!Array.isArray(store.unidades) || store.unidades.length === 0) {
      store.unidades = DEFAULT_UNITS.slice();
      writeStore(store);
    }

    state.units = store.unidades.map((u, idx) => ({
      id: u.id ?? idx + 1,
      nombre: u.nombre || `Unidad ${idx + 1}`,
      abreviatura: u.abreviatura || u.nombre || 'und',
      permiteDecimales: Number(u.permiteDecimales) === 1 || u.permiteDecimales === true ? 1 : 0,
      activo: Number(u.activo) === 0 ? 0 : 1
    }));

    state.products = Array.isArray(store.productos) ? store.productos : [];
  }

  function saveUnits(renameMap = null) {
    const store = readStore();
    store.unidades = state.units.slice();

    if (renameMap && Array.isArray(store.productos)) {
      store.productos = store.productos.map((p) => {
        const nextAbbr = renameMap.get(String(p.unidad ?? ''));
        if (nextAbbr) return { ...p, unidad: nextAbbr };
        return p;
      });
      state.products = store.productos.slice();
    }

    writeStore(store);
  }

  function countProductsWithUnit(abbr) {
    const target = String(abbr || '').trim().toLowerCase();
    return state.products.filter((p) => String(p.unidad || '').trim().toLowerCase() === target).length;
  }

  function getFilteredUnits() {
    const q = state.search.trim().toLowerCase();
    return state.units.filter((u) => {
      if (state.statusFilter !== 'ALL' && String(u.activo) !== state.statusFilter) return false;
      if (q) {
        const hay = `${u.nombre} ${u.abreviatura}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderKpis() {
    const total = state.units.length;
    const active = state.units.filter((u) => u.activo === 1).length;
    const decimal = state.units.filter((u) => u.permiteDecimales === 1).length;
    const linked = state.products.length;

    document.getElementById('kpiTotalUnits').textContent = total;
    document.getElementById('kpiActiveUnits').textContent = active;
    document.getElementById('kpiDecimalUnits').textContent = decimal;
    document.getElementById('kpiLinkedProducts').textContent = linked;
  }

  function renderTable() {
    const rows = getFilteredUnits();
    const tbody = document.getElementById('unitsTableBody');
    const lblCount = document.getElementById('lblResultCount');
    if (lblCount) lblCount.textContent = `${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}`;

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center; padding:1.5rem;">No hay unidades con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((u) => {
        const isActive = u.activo === 1;
        const prodCount = countProductsWithUnit(u.abreviatura);

        return `
          <tr>
            <td style="font-weight:700;">${escapeHtml(u.nombre)}</td>
            <td><span class="unit-badge">${escapeHtml(u.abreviatura)}</span></td>
            <td>
              <span class="pill ${u.permiteDecimales === 1 ? 'pill-dec' : 'pill-int'}">
                ${u.permiteDecimales === 1 ? 'Decimal' : 'Entero'}
              </span>
            </td>
            <td class="num" style="text-align:right; font-weight:700;">${prodCount}</td>
            <td>
              <span class="pill ${isActive ? 'pill-on' : 'pill-off'}">
                ${isActive ? '● Activa' : '● Inactiva'}
              </span>
            </td>
            <td>
              <div class="row-actions">
                <button class="btn btn-sm" type="button" data-edit-id="${u.id}">Editar</button>
                <button class="btn btn-sm" type="button" data-toggle-id="${u.id}">${isActive ? 'Desactivar' : 'Activar'}</button>
                <button class="btn btn-sm btn-danger-soft" type="button" data-delete-id="${u.id}">Eliminar</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function openModal(item = null) {
    document.getElementById('unitModalTitle').textContent = item ? 'Editar unidad' : 'Nueva unidad';
    document.getElementById('unitId').value = item ? item.id : '';
    document.getElementById('unitNombre').value = item ? item.nombre : '';
    document.getElementById('unitAbreviatura').value = item ? item.abreviatura : '';
    document.getElementById('unitPermiteDecimales').checked = item ? item.permiteDecimales === 1 : false;
    document.getElementById('unitActivo').checked = item ? item.activo === 1 : true;
    document.getElementById('unitModal').classList.add('is-open');
    document.getElementById('unitNombre').focus();
  }

  function closeModal() {
    document.getElementById('unitModal').classList.remove('is-open');
  }

  async function refresh() {
    await loadData();
    renderKpis();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btnTheme')?.addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark');
      localStorage.setItem('pos-tema', isDark ? 'oscuro' : 'claro');
    });

    document.getElementById('btnRefresh')?.addEventListener('click', () => {
      refresh().catch(console.error);
    });

    document.getElementById('btnNewUnit')?.addEventListener('click', () => openModal(null));
    document.getElementById('btnCloseUnitModal')?.addEventListener('click', closeModal);
    document.getElementById('btnCancelUnitModal')?.addEventListener('click', closeModal);

    document.getElementById('txtSearchUnit')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderTable();
    });

    document.getElementById('filterStatus')?.addEventListener('change', (e) => {
      state.statusFilter = e.target.value;
      renderTable();
    });

    document.getElementById('unitsTableBody')?.addEventListener('click', (e) => {
      const editBtn = e.target.closest('button[data-edit-id]');
      if (editBtn) {
        const u = state.units.find((x) => String(x.id) === String(editBtn.dataset.editId));
        if (u) openModal(u);
        return;
      }

      const toggleBtn = e.target.closest('button[data-toggle-id]');
      if (toggleBtn) {
        const u = state.units.find((x) => String(x.id) === String(toggleBtn.dataset.toggleId));
        if (u) {
          u.activo = u.activo === 1 ? 0 : 1;
          saveUnits();
          renderKpis();
          renderTable();
        }
        return;
      }

      const delBtn = e.target.closest('button[data-delete-id]');
      if (delBtn) {
        const idStr = String(delBtn.dataset.deleteId);
        const u = state.units.find((x) => String(x.id) === idStr);
        if (!u) return;
        const linked = countProductsWithUnit(u.abreviatura);
        const msg = linked
          ? `La unidad "${u.nombre} (${u.abreviatura})" está asignada a ${linked} producto(s). ¿Eliminarla de todas formas?`
          : `¿Eliminar la unidad "${u.nombre} (${u.abreviatura})"?`;
        if (!confirm(msg)) return;
        state.units = state.units.filter((x) => String(x.id) !== idStr);
        saveUnits();
        renderKpis();
        renderTable();
      }
    });

    document.getElementById('unitForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const idVal = document.getElementById('unitId').value;
      const nombre = document.getElementById('unitNombre').value.trim();
      const abreviatura = document.getElementById('unitAbreviatura').value.trim();
      const permiteDecimales = document.getElementById('unitPermiteDecimales').checked ? 1 : 0;
      const activo = document.getElementById('unitActivo').checked ? 1 : 0;

      if (!nombre || !abreviatura) return;

      const renameMap = new Map();

      if (idVal) {
        const idx = state.units.findIndex((x) => String(x.id) === String(idVal));
        if (idx !== -1) {
          const prevAbbr = state.units[idx].abreviatura;
          state.units[idx] = {
            ...state.units[idx],
            nombre,
            abreviatura,
            permiteDecimales,
            activo
          };
          if (prevAbbr && prevAbbr !== abreviatura) {
            renameMap.set(prevAbbr, abreviatura);
          }
        }
      } else {
        const nextId = state.units.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
        state.units.push({
          id: nextId,
          nombre,
          abreviatura,
          permiteDecimales,
          activo
        });
      }

      saveUnits(renameMap.size ? renameMap : null);
      closeModal();
      renderKpis();
      renderTable();
    });

    refresh().catch((err) => console.error('Error cargando unidades:', err));
  });
})();