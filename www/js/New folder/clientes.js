/**
 * /js/clientes.js
 * Administración de clientes del POS con enlace a tipo_clientes,
 * control de crédito (allowCredit) y débito/saldo (debito).
 * Persiste en pos_sqlite_fallback_v1.clientes.
 */
(() => {
  const DEFAULT_CLIENT_TYPES = [
    { id: 1, nombre: 'Minorista', activo: 1 },
    { id: 2, nombre: 'Mayorista', activo: 1 },
    { id: 3, nombre: 'VIP / Crédito', activo: 1 }
  ];

  const DEFAULT_CLIENTS = [
    {
      id: 1,
      nombre: 'Consumidor Final',
      tipo_cliente: 'Minorista',
      telefono: '',
      email: '',
      direccion: 'Venta en mostrador',
      debito: 0,
      allowCredit: 0,
      activo: 1
    },
    {
      id: 2,
      nombre: 'Distribuidora El Sol',
      tipo_cliente: 'Mayorista',
      telefono: '555-0102',
      email: 'compras@elsol.example',
      direccion: 'Av. Central #45',
      debito: 1250.0,
      allowCredit: 1,
      activo: 1
    },
    {
      id: 3,
      nombre: 'Cafetería Central',
      tipo_cliente: 'VIP / Crédito',
      telefono: '555-0198',
      email: 'admin@cafecentral.example',
      direccion: 'Calle 12 y Parque',
      debito: 480.5,
      allowCredit: 1,
      activo: 1
    },
    {
      id: 4,
      nombre: 'Elena Vargas',
      tipo_cliente: 'Minorista',
      telefono: '555-0144',
      email: '',
      direccion: '',
      debito: 0,
      allowCredit: 0,
      activo: 0
    }
  ];

  const state = {
    types: [],
    clients: [],
    search: '',
    typeFilter: 'ALL',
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

  async function loadData() {
    if (window.SqliteDb && typeof SqliteDb.init === 'function') {
      try {
        await SqliteDb.init();
      } catch (_) {}
    }

    const store = readStore();

    if (!Array.isArray(store.tipo_clientes) || store.tipo_clientes.length === 0) {
      store.tipo_clientes = DEFAULT_CLIENT_TYPES.slice();
    }
    state.types = store.tipo_clientes.map((t, i) => ({
      id: t.id ?? i + 1,
      nombre: t.nombre || `Tipo ${i + 1}`,
      activo: Number(t.activo) === 0 ? 0 : 1
    }));

    if (!Array.isArray(store.clientes) || store.clientes.length === 0) {
      store.clientes = DEFAULT_CLIENTS.slice();
      writeStore(store);
    }

    state.clients = store.clientes.map((c, idx) => ({
      id: c.id ?? idx + 1,
      nombre: c.nombre || '',
      tipo_cliente: c.tipo_cliente || state.types[0]?.nombre || 'Minorista',
      telefono: c.telefono || '',
      email: c.email || '',
      direccion: c.direccion || '',
      debito: toNum(c.debito, 0),
      allowCredit: Number(c.allowCredit) === 1 || c.allowCredit === true ? 1 : 0,
      activo: Number(c.activo) === 0 ? 0 : 1
    }));
  }

  function saveClients() {
    const store = readStore();
    store.clientes = state.clients.slice();
    writeStore(store);
  }

  function populateTypeSelects() {
    const filterEl = document.getElementById('filterType');
    const modalEl = document.getElementById('clientTipo');

    const names = state.types.map((t) => t.nombre);

    if (filterEl) {
      const current = filterEl.value || 'ALL';
      filterEl.innerHTML =
        `<option value="ALL">Todos los tipos</option>` +
        names.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
      filterEl.value = names.includes(current) || current === 'ALL' ? current : 'ALL';
    }

    if (modalEl) {
      modalEl.innerHTML = names
        .map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`)
        .join('');
    }
  }

  function getFilteredClients() {
    const q = state.search.trim().toLowerCase();
    return state.clients.filter((c) => {
      if (state.typeFilter !== 'ALL' && c.tipo_cliente !== state.typeFilter) return false;
      if (state.statusFilter !== 'ALL' && String(c.activo) !== state.statusFilter) return false;
      if (q) {
        const hay = `${c.nombre} ${c.tipo_cliente} ${c.telefono} ${c.email} ${c.direccion}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderKpis() {
    const total = state.clients.length;
    const active = state.clients.filter((c) => c.activo === 1).length;
    const withCredit = state.clients.filter((c) => c.allowCredit === 1).length;
    const totalDebit = state.clients.reduce((acc, c) => acc + toNum(c.debito, 0), 0);

    document.getElementById('kpiTotalClients').textContent = total;
    document.getElementById('kpiActiveClients').textContent = active;
    document.getElementById('kpiCreditClients').textContent = withCredit;
    document.getElementById('kpiTotalDebit').textContent = fmtMoney(totalDebit);
  }

  function renderTable() {
    const rows = getFilteredClients();
    const tbody = document.getElementById('clientsTableBody');
    const lblCount = document.getElementById('lblResultCount');
    if (lblCount) lblCount.textContent = `${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}`;

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center; padding:1.5rem;">No se encontraron clientes con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((c) => {
        const isActive = c.activo === 1;
        const hasCredit = c.allowCredit === 1;
        const contactLine = [c.telefono, c.email].filter(Boolean).join(' · ');

        return `
          <tr>
            <td>
              <div style="font-weight:700;">${escapeHtml(c.nombre)}</div>
              ${contactLine ? `<div class="muted" style="font-size:0.78rem;">${escapeHtml(contactLine)}</div>` : ''}
            </td>
            <td><span class="type-badge">${escapeHtml(c.tipo_cliente)}</span></td>
            <td>
              <span class="credit-badge ${hasCredit ? 'credit-yes' : 'credit-no'}">
                ${hasCredit ? 'Permitido' : 'No'}
              </span>
            </td>
            <td class="num" style="text-align:right; font-weight:700;">${fmtMoney(c.debito)}</td>
            <td>
              <span class="status-pill ${isActive ? 'status-on' : 'status-off'}">
                ${isActive ? '● Activo' : '● Inactivo'}
              </span>
            </td>
            <td>
              <div class="row-actions">
                <button class="btn btn-sm" type="button" data-edit-id="${c.id}">Editar</button>
                <button class="btn btn-sm" type="button" data-toggle-id="${c.id}">${isActive ? 'Desactivar' : 'Activar'}</button>
                <button class="btn btn-sm btn-danger-soft" type="button" data-delete-id="${c.id}">Eliminar</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function openModal(client = null) {
    populateTypeSelects();
    document.getElementById('clientModalTitle').textContent = client ? 'Editar cliente' : 'Nuevo cliente';
    document.getElementById('clientId').value = client ? client.id : '';
    document.getElementById('clientNombre').value = client ? client.nombre : '';
    document.getElementById('clientTipo').value = client ? client.tipo_cliente : (state.types[0]?.nombre || 'Minorista');
    document.getElementById('clientDebito').value = client ? toNum(client.debito, 0).toFixed(2) : '0.00';
    document.getElementById('clientTelefono').value = client ? client.telefono : '';
    document.getElementById('clientEmail').value = client ? client.email : '';
    document.getElementById('clientDireccion').value = client ? client.direccion : '';
    document.getElementById('clientAllowCredit').checked = client ? client.allowCredit === 1 : false;
    document.getElementById('clientActivo').checked = client ? client.activo === 1 : true;
    document.getElementById('clientModal').classList.add('is-open');
    document.getElementById('clientNombre').focus();
  }

  function closeModal() {
    document.getElementById('clientModal').classList.remove('is-open');
  }

  async function refresh() {
    await loadData();
    populateTypeSelects();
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

    document.getElementById('btnNewClient')?.addEventListener('click', () => openModal(null));
    document.getElementById('btnCloseClientModal')?.addEventListener('click', closeModal);
    document.getElementById('btnCancelClientModal')?.addEventListener('click', closeModal);

    document.getElementById('txtSearchClient')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderTable();
    });

    document.getElementById('filterType')?.addEventListener('change', (e) => {
      state.typeFilter = e.target.value;
      renderTable();
    });

    document.getElementById('filterStatus')?.addEventListener('change', (e) => {
      state.statusFilter = e.target.value;
      renderTable();
    });

    document.getElementById('clientsTableBody')?.addEventListener('click', (e) => {
      const editBtn = e.target.closest('button[data-edit-id]');
      if (editBtn) {
        const c = state.clients.find((x) => String(x.id) === String(editBtn.dataset.editId));
        if (c) openModal(c);
        return;
      }

      const toggleBtn = e.target.closest('button[data-toggle-id]');
      if (toggleBtn) {
        const c = state.clients.find((x) => String(x.id) === String(toggleBtn.dataset.toggleId));
        if (c) {
          c.activo = c.activo === 1 ? 0 : 1;
          saveClients();
          renderKpis();
          renderTable();
        }
        return;
      }

      const delBtn = e.target.closest('button[data-delete-id]');
      if (delBtn) {
        const idStr = String(delBtn.dataset.deleteId);
        const c = state.clients.find((x) => String(x.id) === idStr);
        if (!c) return;
        if (!confirm(`¿Eliminar al cliente "${c.nombre}"?`)) return;
        state.clients = state.clients.filter((x) => String(x.id) !== idStr);
        saveClients();
        renderKpis();
        renderTable();
      }
    });

    document.getElementById('clientForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const idVal = document.getElementById('clientId').value;
      const nombre = document.getElementById('clientNombre').value.trim();
      const tipo_cliente = document.getElementById('clientTipo').value;
      const debito = toNum(document.getElementById('clientDebito').value, 0);
      const telefono = document.getElementById('clientTelefono').value.trim();
      const email = document.getElementById('clientEmail').value.trim();
      const direccion = document.getElementById('clientDireccion').value.trim();
      const allowCredit = document.getElementById('clientAllowCredit').checked ? 1 : 0;
      const activo = document.getElementById('clientActivo').checked ? 1 : 0;

      if (!nombre) return;

      if (idVal) {
        const idx = state.clients.findIndex((x) => String(x.id) === String(idVal));
        if (idx !== -1) {
          state.clients[idx] = {
            ...state.clients[idx],
            nombre,
            tipo_cliente,
            debito,
            telefono,
            email,
            direccion,
            allowCredit,
            activo
          };
        }
      } else {
        const nextId = state.clients.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
        state.clients.push({
          id: nextId,
          nombre,
          tipo_cliente,
          debito,
          telefono,
          email,
          direccion,
          allowCredit,
          activo
        });
      }

      saveClients();
      closeModal();
      renderKpis();
      renderTable();
    });

    refresh().catch((err) => console.error('Error cargando clientes:', err));
  });
})();