/**
 * /js/monedas.js
 * Administración de monedas y declaración de denominaciones posibles (billetes/monedas)
 * para el POS multimoneda. Persiste en pos_sqlite_fallback_v1.monedas.
 */
(() => {
  const DEFAULT_CURRENCIES = [
    {
      id: 1,
      codigo: 'USD',
      nombre: 'Dólar estadounidense',
      simbolo: '$',
      tasaCambio: 1,
      esBase: 1,
      permiteEfectivo: 1,
      denominaciones: [100, 50, 20, 10, 5, 1, 0.25, 0.1, 0.05, 0.01],
      activo: 1
    },
    {
      id: 2,
      codigo: 'MN',
      nombre: 'Moneda Nacional',
      simbolo: '$MN',
      tasaCambio: 120,
      esBase: 0,
      permiteEfectivo: 1,
      denominaciones: [1000, 500, 200, 100, 50, 20, 10, 5, 1],
      activo: 1
    },
    {
      id: 3,
      codigo: 'TX',
      nombre: 'Transferencia / Tarjeta',
      simbolo: 'TX',
      tasaCambio: 1,
      esBase: 0,
      permiteEfectivo: 0,
      denominaciones: [],
      activo: 1
    },
    {
      id: 4,
      codigo: 'ZELLE',
      nombre: 'Zelle USD',
      simbolo: 'ZL$',
      tasaCambio: 1,
      esBase: 0,
      permiteEfectivo: 0,
      denominaciones: [],
      activo: 0
    }
  ];

  const state = {
    currencies: [],
    draftDenoms: [],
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

  function toNum(val, fallback = 0) {
    const n = parseFloat(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function normalizeDenominations(raw) {
    const list = Array.isArray(raw)
      ? raw
      : typeof raw === 'string'
        ? raw.split(/[,\s;]+/)
        : [];

    const set = new Set();
    for (const item of list) {
      const n = toNum(item, NaN);
      if (Number.isFinite(n) && n > 0) {
        set.add(Math.round(n * 10000) / 10000);
      }
    }
    return Array.from(set).sort((a, b) => b - a);
  }

  function formatDenom(val) {
    const n = toNum(val, 0);
    return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
  }

  function readStore() {
    const raw = localStorage.getItem('pos_sqlite_fallback_v1');
    return raw ? JSON.parse(raw) : {};
  }

  function writeStore(store) {
    localStorage.setItem('pos_sqlite_fallback_v1', JSON.stringify(store));
  }

  async function loadCurrencies() {
    if (window.SqliteDb && typeof SqliteDb.init === 'function') {
      try {
        await SqliteDb.init();
      } catch (_) {}
    }

    const store = readStore();
    if (!Array.isArray(store.monedas) || store.monedas.length === 0) {
      store.monedas = DEFAULT_CURRENCIES.slice();
      writeStore(store);
    }

    state.currencies = store.monedas.map((m, idx) => ({
      id: m.id ?? idx + 1,
      codigo: String(m.codigo || '').toUpperCase(),
      nombre: m.nombre || '',
      simbolo: m.simbolo || '$',
      tasaCambio: toNum(m.tasaCambio, 1),
      esBase: Number(m.esBase) === 1 || m.esBase === true ? 1 : 0,
      permiteEfectivo: m.permiteEfectivo === undefined ? 1 : Number(m.permiteEfectivo) === 1 ? 1 : 0,
      denominaciones: normalizeDenominations(m.denominaciones),
      activo: Number(m.activo) === 0 ? 0 : 1
    }));
  }

  function saveCurrencies() {
    const store = readStore();
    store.monedas = state.currencies.slice();
    writeStore(store);
  }

  function getFilteredCurrencies() {
    const q = state.search.trim().toLowerCase();
    return state.currencies.filter((m) => {
      if (state.statusFilter !== 'ALL' && String(m.activo) !== state.statusFilter) return false;
      if (q) {
        const denomsText = m.denominaciones.map(formatDenom).join(' ');
        const hay = `${m.codigo} ${m.nombre} ${m.simbolo} ${denomsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderKpis() {
    const total = state.currencies.length;
    const active = state.currencies.filter((m) => m.activo === 1).length;
    const base = state.currencies.find((m) => m.esBase === 1) || state.currencies[0];
    const totalDenoms = state.currencies.reduce((acc, m) => acc + m.denominaciones.length, 0);

    document.getElementById('kpiTotalCurrencies').textContent = total;
    document.getElementById('kpiActiveCurrencies').textContent = active;
    document.getElementById('kpiBaseCurrency').textContent = base ? `${base.codigo} (${base.simbolo})` : '—';
    document.getElementById('kpiTotalDenoms').textContent = totalDenoms;
  }

  function renderTable() {
    const rows = getFilteredCurrencies();
    const tbody = document.getElementById('currenciesTableBody');
    const lblCount = document.getElementById('lblResultCount');
    if (lblCount) lblCount.textContent = `${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}`;

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center; padding:1.5rem;">No hay monedas con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((m) => {
        const isActive = m.activo === 1;
        const isBase = m.esBase === 1;
        const denomsHtml = m.denominaciones.length
          ? `<div class="denom-list">${m.denominaciones
              .map((d) => `<span class="denom-chip num">${escapeHtml(m.simbolo)} ${escapeHtml(formatDenom(d))}</span>`)
              .join('')}</div>`
          : `<span class="muted" style="font-size:0.82rem;">Sin denominaciones físicas</span>`;

        return `
          <tr>
            <td>
              <div style="display:flex; align-items:center; gap:0.45rem; flex-wrap:wrap;">
                <span style="font-weight:800;">${escapeHtml(m.codigo)}</span>
                ${isBase ? `<span class="pill pill-base">Base</span>` : ''}
              </div>
              <div class="muted" style="font-size:0.8rem;">${escapeHtml(m.nombre)} (${escapeHtml(m.simbolo)})</div>
            </td>
            <td class="num" style="text-align:right; font-weight:700;">${toNum(m.tasaCambio, 1).toFixed(4)}</td>
            <td>${denomsHtml}</td>
            <td class="muted" style="font-size:0.82rem;">
              ${m.permiteEfectivo === 1 ? 'Efectivo / Caja' : 'Electrónico'}
            </td>
            <td>
              <span class="pill ${isActive ? 'pill-on' : 'pill-off'}">
                ${isActive ? '● Activa' : '● Inactiva'}
              </span>
            </td>
            <td>
              <div class="row-actions">
                <button class="btn btn-sm" type="button" data-edit-id="${m.id}">Editar</button>
                <button class="btn btn-sm" type="button" data-toggle-id="${m.id}">${isActive ? 'Desactivar' : 'Activar'}</button>
                <button class="btn btn-sm btn-danger-soft" type="button" data-delete-id="${m.id}">Eliminar</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderDenomChips() {
    const container = document.getElementById('currencyDenomChips');
    if (!container) return;

    if (!state.draftDenoms.length) {
      container.innerHTML = `<span class="muted" style="font-size:0.8rem;">No hay denominaciones agregadas.</span>`;
      return;
    }

    container.innerHTML = state.draftDenoms
      .map(
        (d, idx) =>
          `<button type="button" class="denom-tag-btn num" data-remove-denom="${idx}" title="Quitar denominación">${escapeHtml(formatDenom(d))} ✕</button>`
      )
      .join('');
  }

  function addDenominationsFromInput() {
    const input = document.getElementById('currencyDenomInput');
    if (!input) return;
    const raw = input.value.trim();
    if (!raw) return;

    const parsed = normalizeDenominations(raw);
    if (!parsed.length) return;

    state.draftDenoms = normalizeDenominations([...state.draftDenoms, ...parsed]);
    input.value = '';
    renderDenomChips();
    input.focus();
  }

  function openModal(item = null) {
    document.getElementById('currencyModalTitle').textContent = item ? 'Editar moneda' : 'Nueva moneda';
    document.getElementById('currencyId').value = item ? item.id : '';
    document.getElementById('currencyCodigo').value = item ? item.codigo : '';
    document.getElementById('currencySimbolo').value = item ? item.simbolo : '$';
    document.getElementById('currencyNombre').value = item ? item.nombre : '';
    document.getElementById('currencyTasa').value = item ? toNum(item.tasaCambio, 1).toFixed(4) : '1.0000';
    document.getElementById('currencyEsBase').checked = item ? item.esBase === 1 : false;
    document.getElementById('currencyEfectivo').checked = item ? item.permiteEfectivo === 1 : true;
    document.getElementById('currencyActivo').checked = item ? item.activo === 1 : true;
    document.getElementById('currencyDenomInput').value = '';

    state.draftDenoms = item ? normalizeDenominations(item.denominaciones) : [];
    renderDenomChips();

    document.getElementById('currencyModal').classList.add('is-open');
    document.getElementById('currencyCodigo').focus();
  }

  function closeModal() {
    document.getElementById('currencyModal').classList.remove('is-open');
  }

  async function refresh() {
    await loadCurrencies();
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

    document.getElementById('btnNewCurrency')?.addEventListener('click', () => openModal(null));
    document.getElementById('btnCloseCurrencyModal')?.addEventListener('click', closeModal);
    document.getElementById('btnCancelCurrencyModal')?.addEventListener('click', closeModal);

    document.getElementById('btnAddDenom')?.addEventListener('click', addDenominationsFromInput);
    document.getElementById('currencyDenomInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addDenominationsFromInput();
      }
    });

    document.getElementById('currencyDenomChips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-remove-denom]');
      if (!btn) return;
      const idx = Number(btn.dataset.removeDenom);
      state.draftDenoms.splice(idx, 1);
      renderDenomChips();
    });

    document.getElementById('txtSearchCurrency')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderTable();
    });

    document.getElementById('filterStatus')?.addEventListener('change', (e) => {
      state.statusFilter = e.target.value;
      renderTable();
    });

    document.getElementById('currenciesTableBody')?.addEventListener('click', (e) => {
      const editBtn = e.target.closest('button[data-edit-id]');
      if (editBtn) {
        const m = state.currencies.find((x) => String(x.id) === String(editBtn.dataset.editId));
        if (m) openModal(m);
        return;
      }

      const toggleBtn = e.target.closest('button[data-toggle-id]');
      if (toggleBtn) {
        const m = state.currencies.find((x) => String(x.id) === String(toggleBtn.dataset.toggleId));
        if (m) {
          m.activo = m.activo === 1 ? 0 : 1;
          saveCurrencies();
          renderKpis();
          renderTable();
        }
        return;
      }

      const delBtn = e.target.closest('button[data-delete-id]');
      if (delBtn) {
        const idStr = String(delBtn.dataset.deleteId);
        const m = state.currencies.find((x) => String(x.id) === idStr);
        if (!m) return;
        if (!confirm(`¿Eliminar la moneda "${m.codigo} - ${m.nombre}"?`)) return;
        state.currencies = state.currencies.filter((x) => String(x.id) !== idStr);
        saveCurrencies();
        renderKpis();
        renderTable();
      }
    });

    document.getElementById('currencyForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      // Si el usuario escribió algo en denominaciones y no pulsó "+ Agregar", lo incorporamos
      if (document.getElementById('currencyDenomInput').value.trim()) {
        addDenominationsFromInput();
      }

      const idVal = document.getElementById('currencyId').value;
      const codigo = document.getElementById('currencyCodigo').value.trim().toUpperCase();
      const simbolo = document.getElementById('currencySimbolo').value.trim();
      const nombre = document.getElementById('currencyNombre').value.trim();
      const tasaCambio = toNum(document.getElementById('currencyTasa').value, 1);
      const esBase = document.getElementById('currencyEsBase').checked ? 1 : 0;
      const permiteEfectivo = document.getElementById('currencyEfectivo').checked ? 1 : 0;
      const activo = document.getElementById('currencyActivo').checked ? 1 : 0;
      const denominaciones = normalizeDenominations(state.draftDenoms);

      if (!codigo || !nombre || !simbolo) return;

      if (esBase === 1) {
        state.currencies.forEach((m) => {
          m.esBase = 0;
        });
      }

      if (idVal) {
        const idx = state.currencies.findIndex((x) => String(x.id) === String(idVal));
        if (idx !== -1) {
          state.currencies[idx] = {
            ...state.currencies[idx],
            codigo,
            simbolo,
            nombre,
            tasaCambio,
            esBase,
            permiteEfectivo,
            denominaciones,
            activo
          };
        }
      } else {
        const nextId = state.currencies.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
        state.currencies.push({
          id: nextId,
          codigo,
          simbolo,
          nombre,
          tasaCambio,
          esBase,
          permiteEfectivo,
          denominaciones,
          activo
        });
      }

      saveCurrencies();
      closeModal();
      renderKpis();
      renderTable();
    });

    refresh().catch((err) => console.error('Error cargando monedas:', err));
  });
})();