/**
 * /js/tipo-clientes.js
 * Administración de tipos de clientes del POS con los atributos definidos:
 * id, nombre, codigo, descripcion, listaPrecio, descuentoPct,
 * allowCredit, limiteCredito, debitoPorDefecto, activo.
 * Persiste en pos_sqlite_fallback_v1.tipo_clientes.
 */
(() => {
  const DEFAULT_TYPES = [
    {
      id: 1,
      nombre: 'Minorista',
      codigo: 'MIN',
      descripcion: 'Cliente de mostrador a precio detalle',
      listaPrecio: 'RETAIL',
      descuentoPct: 0,
      allowCredit: 0,
      limiteCredito: 0,
      debitoPorDefecto: 0,
      activo: 1
    },
    {
      id: 2,
      nombre: 'Mayorista',
      codigo: 'MAY',
      descripcion: 'Compra por volumen con tarifa mayorista',
      listaPrecio: 'WHOLESALE',
      descuentoPct: 10,
      allowCredit: 1,
      limiteCredito: 5000,
      debitoPorDefecto: 0,
      activo: 1
    },
    {
      id: 3,
      nombre: 'VIP / Crédito',
      codigo: 'VIP',
      descripcion: 'Cuenta corriente aprobada con línea de crédito',
      listaPrecio: 'WHOLESALE',
      descuentoPct: 5,
      allowCredit: 1,
      limiteCredito: 2500,
      debitoPorDefecto: 0,
      activo: 1
    }
  ];

  const state = {
    types: [],
    search: '',
    creditFilter: 'ALL',
    statusFilter: 'ALL'
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toNum(val, fallback = 0) {
    const n = parseFloat(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function fmtMoney(val) {
    return '$' + toNum(val, 0).toFixed(2);
  }

  function readStore() {
    const raw = localStorage.getItem('pos_sqlite_fallback_v1');
    return raw ? JSON.parse(raw) : {};
  }

  function writeStore(store) {
    localStorage.setItem('pos_sqlite_fallback_v1', JSON.stringify(store));
  }

  async function loadTypes() {
    if (window.SqliteDb && typeof SqliteDb.init === 'function') {
      try {
        await SqliteDb.init();
      } catch (_) {}
    }

    const store = readStore();
    if (!Array.isArray(store.tipo_clientes) || store.tipo_clientes.length === 0) {
      store.tipo_clientes = DEFAULT_TYPES.slice();
      writeStore(store);
    }

    state.types = store.tipo_clientes.map((t, idx) => ({
      id: t.id ?? idx + 1,
      nombre: t.nombre || `Tipo ${idx + 1}`,
      codigo: t.codigo || '',
      descripcion: t.descripcion || '',
      listaPrecio: t.listaPrecio === 'WHOLESALE' ? 'WHOLESALE' : 'RETAIL',
      descuentoPct: toNum(t.descuentoPct, 0),
      allowCredit: Number(t.allowCredit) === 1 || t.allowCredit === true ? 1 : 0,
      limiteCredito: toNum(t.limiteCredito, 0),
      debitoPorDefecto: toNum(t.debitoPorDefecto, 0),
      activo: Number(t.activo) === 0 ? 0 : 1
    }));
  }

  function saveTypes(previousNameById = null) {
    const store = readStore();
    store.tipo_clientes = state.types.slice();

    if (previousNameById && Array.isArray(store.clientes)) {
      store.clientes = store.clientes.map((c) => {
        const mappedName = previousNameById.get(String(c.tipo_cliente_id ?? ''));
        if (mappedName) return { ...c, tipo_cliente: mappedName };
        return c;
      });
    }

    writeStore(store);
  }

  function getFilteredTypes() {
    const q = state.search.trim().toLowerCase();
    return state.types.filter((t) => {
      if (state.creditFilter !== 'ALL' && String(t.allowCredit) !== state.creditFilter) return false;
      if (state.statusFilter !== 'ALL' && String(t.activo) !== state.statusFilter) return false;
      if (q) {
        const hay = `${t.nombre} ${t.codigo} ${t.descripcion} ${t.listaPrecio}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderKpis() {
    const total = state.types.length;
    const active = state.types.filter((t) => t.activo === 1).length;
    const credit = state.types.filter((t) => t.allowCredit === 1).length;
    const avgDisc = total
      ? state.types.reduce((acc, t) => acc + toNum(t.descuentoPct, 0), 0) / total
      : 0;

    document.getElementById('kpiTotalTypes').textContent = total;
    document.getElementById('kpiActiveTypes').textContent = active;
    document.getElementById('kpiCreditTypes').textContent = credit;
    document.getElementById('kpiAvgDiscount').textContent = `${avgDisc.toFixed(1)}%`;
  }

  function renderTable() {
    const rows = getFilteredTypes();
    const tbody = document.getElementById('typesTableBody');
    const lblCount = document.getElementById('lblResultCount');
    if (lblCount) lblCount.textContent = `${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}`;

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="muted" style="text-align:center; padding:1.5rem;">No hay tipos de cliente con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((t) => {
        const isActive = t.activo === 1;
        const hasCredit = t.allowCredit === 1;
        const priceLabel = t.listaPrecio === 'WHOLESALE' ? 'Mayorista' : 'Detalle';

        return `
          <tr>
            <td>
              <div style="font-weight:700;">
                ${escapeHtml(t.nombre)}
                ${t.codigo ? `<span class="muted" style="font-size:0.78rem; font-weight:600;">(${escapeHtml(t.codigo)})</span>` : ''}
              </div>
              ${t.descripcion ? `<div class="muted" style="font-size:0.78rem;">${escapeHtml(t.descripcion)}</div>` : ''}
            </td>
            <td><span class="pill pill-blue">${escapeHtml(priceLabel)}</span></td>
            <td class="num" style="text-align:right; font-weight:700;">${toNum(t.descuentoPct, 0).toFixed(2)}%</td>
            <td>
              <span class="pill ${hasCredit ? 'pill-amber' : 'pill-muted'}">
                ${hasCredit ? 'allowCredit' : 'No'}
              </span>
            </td>
            <td class="num" style="text-align:right;">
              <div style="font-weight:700;">Lím: ${fmtMoney(t.limiteCredito)}</div>
              <div class="muted" style="font-size:0.78rem;">Déb: ${fmtMoney(t.debitoPorDefecto)}</div>
            </td>
            <td>
              <span class="pill ${isActive ? 'pill-on' : 'pill-off'}">
                ${isActive ? '● Activo' : '● Inactivo'}
              </span>
            </td>
            <td>
              <div class="row-actions">
                <button class="btn btn-sm" type="button" data-edit-id="${t.id}">Editar</button>
                <button class="btn btn-sm" type="button" data-toggle-id="${t.id}">${isActive ? 'Desactivar' : 'Activar'}</button>
                <button class="btn btn-sm btn-danger-soft" type="button" data-delete-id="${t.id}">Eliminar</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function openModal(item = null) {
    document.getElementById('typeModalTitle').textContent = item ? 'Editar tipo de cliente' : 'Nuevo tipo de cliente';
    document.getElementById('typeId').value = item ? item.id : '';
    document.getElementById('typeNombre').value = item ? item.nombre : '';
    document.getElementById('typeCodigo').value = item ? item.codigo : '';
    document.getElementById('typeListaPrecio').value = item ? item.listaPrecio : 'RETAIL';
    document.getElementById('typeDescuento').value = item ? toNum(item.descuentoPct, 0).toFixed(2) : '0.00';
    document.getElementById('typeLimiteCredito').value = item ? toNum(item.limiteCredito, 0).toFixed(2) : '0.00';
    document.getElementById('typeDebitoBase').value = item ? toNum(item.debitoPorDefecto, 0).toFixed(2) : '0.00';
    document.getElementById('typeDescripcion').value = item ? item.descripcion : '';
    document.getElementById('typeAllowCredit').checked = item ? item.allowCredit === 1 : false;
    document.getElementById('typeActivo').checked = item ? item.activo === 1 : true;
    document.getElementById('typeModal').classList.add('is-open');
    document.getElementById('typeNombre').focus();
  }

  function closeModal() {
    document.getElementById('typeModal').classList.remove('is-open');
  }

  async function refresh() {
    await loadTypes();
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

    document.getElementById('btnNewType')?.addEventListener('click', () => openModal(null));
    document.getElementById('btnCloseTypeModal')?.addEventListener('click', closeModal);
    document.getElementById('btnCancelTypeModal')?.addEventListener('click', closeModal);

    document.getElementById('txtSearchType')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderTable();
    });

    document.getElementById('filterCredit')?.addEventListener('change', (e) => {
      state.creditFilter = e.target.value;
      renderTable();
    });

    document.getElementById('filterStatus')?.addEventListener('change', (e) => {
      state.statusFilter = e.target.value;
      renderTable();
    });

    document.getElementById('typesTableBody')?.addEventListener('click', (e) => {
      const editBtn = e.target.closest('button[data-edit-id]');
      if (editBtn) {
        const t = state.types.find((x) => String(x.id) === String(editBtn.dataset.editId));
        if (t) openModal(t);
        return;
      }

      const toggleBtn = e.target.closest('button[data-toggle-id]');
      if (toggleBtn) {
        const t = state.types.find((x) => String(x.id) === String(toggleBtn.dataset.toggleId));
        if (t) {
          t.activo = t.activo === 1 ? 0 : 1;
          saveTypes();
          renderKpis();
          renderTable();
        }
        return;
      }

      const delBtn = e.target.closest('button[data-delete-id]');
      if (delBtn) {
        const idStr = String(delBtn.dataset.deleteId);
        const t = state.types.find((x) => String(x.id) === idStr);
        if (!t) return;
        if (!confirm(`¿Eliminar el tipo de cliente "${t.nombre}"?`)) return;
        state.types = state.types.filter((x) => String(x.id) !== idStr);
        saveTypes();
        renderKpis();
        renderTable();
      }
    });

    document.getElementById('typeForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const idVal = document.getElementById('typeId').value;
      const nombre = document.getElementById('typeNombre').value.trim();
      const codigo = document.getElementById('typeCodigo').value.trim().toUpperCase();
      const listaPrecio = document.getElementById('typeListaPrecio').value === 'WHOLESALE' ? 'WHOLESALE' : 'RETAIL';
      const descuentoPct = toNum(document.getElementById('typeDescuento').value, 0);
      const limiteCredito = toNum(document.getElementById('typeLimiteCredito').value, 0);
      const debitoPorDefecto = toNum(document.getElementById('typeDebitoBase').value, 0);
      const descripcion = document.getElementById('typeDescripcion').value.trim();
      const allowCredit = document.getElementById('typeAllowCredit').checked ? 1 : 0;
      const activo = document.getElementById('typeActivo').checked ? 1 : 0;

      if (!nombre) return;

      const nameMap = new Map();

      if (idVal) {
        const idx = state.types.findIndex((x) => String(x.id) === String(idVal));
        if (idx !== -1) {
          state.types[idx] = {
            ...state.types[idx],
            nombre,
            codigo,
            listaPrecio,
            descuentoPct,
            limiteCredito,
            debitoPorDefecto,
            descripcion,
            allowCredit,
            activo
          };
          nameMap.set(String(state.types[idx].id), nombre);
        }
      } else {
        const nextId = state.types.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
        state.types.push({
          id: nextId,
          nombre,
          codigo,
          listaPrecio,
          descuentoPct,
          limiteCredito,
          debitoPorDefecto,
          descripcion,
          allowCredit,
          activo
        });
      }

      saveTypes(nameMap.size ? nameMap : null);
      closeModal();
      renderKpis();
      renderTable();
    });

    refresh().catch((err) => console.error('Error cargando tipos de clientes:', err));
  });
})();