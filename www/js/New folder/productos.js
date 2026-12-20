/**
 * /js/productos.js
 * Administración de productos del POS con enlace a categorías y unidades de medida,
 * control de precios, costo, stock y estado. Persiste en pos_sqlite_fallback_v1.productos.
 */
(() => {
  const DEFAULT_CATEGORIES = [
    { id: 1, nombre: 'Bebidas', activo: 1 },
    { id: 2, nombre: 'Panadería', activo: 1 },
    { id: 3, nombre: 'Abarrotes', activo: 1 }
  ];

  const DEFAULT_UNITS = [
    { id: 1, nombre: 'Unidad', abreviatura: 'und', activo: 1 },
    { id: 2, nombre: 'Kilogramo', abreviatura: 'kg', activo: 1 },
    { id: 3, nombre: 'Litro', abreviatura: 'lt', activo: 1 }
  ];

  const DEFAULT_PRODUCTS = [
    {
      id: 1,
      sku: 'BEB-001',
      nombre: 'Café Americano',
      categoria: 'Bebidas',
      unidad: 'und',
      precio: 2.5,
      costo: 0.8,
      stock: 45,
      activo: 1
    },
    {
      id: 2,
      sku: 'PAN-002',
      nombre: 'Croissant Mantequilla',
      categoria: 'Panadería',
      unidad: 'und',
      precio: 3.0,
      costo: 1.1,
      stock: 24,
      activo: 1
    },
    {
      id: 3,
      sku: 'ABR-003',
      nombre: 'Aceite Girasol 1L',
      categoria: 'Abarrotes',
      unidad: 'lt',
      precio: 4.25,
      costo: 2.9,
      stock: 18,
      activo: 1
    }
  ];

  const state = {
    categories: [],
    units: [],
    products: [],
    search: '',
    categoryFilter: 'ALL',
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

  function fmtStock(val) {
    const n = toNum(val, 0);
    return Number.isInteger(n) ? String(n) : n.toFixed(2);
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

    if (!Array.isArray(store.categorias) || store.categorias.length === 0) {
      store.categorias = DEFAULT_CATEGORIES.slice();
    }
    state.categories = store.categorias.map((c, i) => ({
      id: c.id ?? i + 1,
      nombre: c.nombre || `Categoría ${i + 1}`,
      activo: Number(c.activo) === 0 ? 0 : 1
    }));

    if (!Array.isArray(store.unidades) || store.unidades.length === 0) {
      store.unidades = DEFAULT_UNITS.slice();
    }
    state.units = store.unidades.map((u, i) => ({
      id: u.id ?? i + 1,
      nombre: u.nombre || `Unidad ${i + 1}`,
      abreviatura: u.abreviatura || u.nombre || 'und',
      activo: Number(u.activo) === 0 ? 0 : 1
    }));

    if (!Array.isArray(store.productos) || store.productos.length === 0) {
      store.productos = DEFAULT_PRODUCTS.slice();
      writeStore(store);
    }

    state.products = store.productos.map((p, idx) => ({
      id: p.id ?? idx + 1,
      sku: p.sku || p.codigo || '',
      nombre: p.nombre || '',
      categoria: p.categoria || state.categories[0]?.nombre || 'General',
      unidad: p.unidad || state.units[0]?.abreviatura || 'und',
      precio: toNum(p.precio ?? p.precioVenta, 0),
      costo: toNum(p.costo ?? p.precioCosto, 0),
      stock: toNum(p.stock ?? p.existencia, 0),
      activo: Number(p.activo) === 0 ? 0 : 1
    }));
  }

  function saveProducts() {
    const store = readStore();
    store.productos = state.products.slice();
    writeStore(store);
  }

  function populateSelects() {
    const filterCat = document.getElementById('filterCategory');
    const modalCat = document.getElementById('productCategoria');
    const modalUnit = document.getElementById('productUnidad');

    const catNames = state.categories.map((c) => c.nombre);
    if (filterCat) {
      const current = filterCat.value || 'ALL';
      filterCat.innerHTML =
        `<option value="ALL">Todas las categorías</option>` +
        catNames.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
      filterCat.value = catNames.includes(current) || current === 'ALL' ? current : 'ALL';
    }

    if (modalCat) {
      modalCat.innerHTML = catNames
        .map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`)
        .join('');
    }

    if (modalUnit) {
      modalUnit.innerHTML = state.units
        .map((u) => {
          const val = u.abreviatura || u.nombre;
          const label = u.abreviatura ? `${u.nombre} (${u.abreviatura})` : u.nombre;
          return `<option value="${escapeHtml(val)}">${escapeHtml(label)}</option>`;
        })
        .join('');
    }
  }

  function getFilteredProducts() {
    const q = state.search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (state.categoryFilter !== 'ALL' && p.categoria !== state.categoryFilter) return false;
      if (state.statusFilter !== 'ALL' && String(p.activo) !== state.statusFilter) return false;
      if (q) {
        const hay = `${p.nombre} ${p.sku} ${p.categoria} ${p.unidad}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderKpis() {
    const total = state.products.length;
    const active = state.products.filter((p) => p.activo === 1).length;
    const totalStock = state.products.reduce((acc, p) => acc + toNum(p.stock, 0), 0);
    const invValue = state.products.reduce((acc, p) => acc + toNum(p.stock, 0) * toNum(p.costo, 0), 0);

    document.getElementById('kpiTotalProducts').textContent = total;
    document.getElementById('kpiActiveProducts').textContent = active;
    document.getElementById('kpiTotalStock').textContent = fmtStock(totalStock);
    document.getElementById('kpiInventoryValue').textContent = fmtMoney(invValue);
  }

  function renderTable() {
    const rows = getFilteredProducts();
    const tbody = document.getElementById('productsTableBody');
    const lblCount = document.getElementById('lblResultCount');
    if (lblCount) lblCount.textContent = `${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}`;

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center; padding:1.5rem;">No se encontraron productos con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((p) => {
        const isActive = p.activo === 1;
        return `
          <tr>
            <td>
              <div style="font-weight:700;">${escapeHtml(p.nombre)}</div>
              ${p.sku ? `<div class="muted num" style="font-size:0.78rem;">SKU: ${escapeHtml(p.sku)}</div>` : ''}
            </td>
            <td><span class="cat-badge">${escapeHtml(p.categoria)}</span></td>
            <td class="num" style="text-align:right; font-weight:700;">
              ${fmtMoney(p.precio)}
              <span class="muted" style="font-size:0.78rem; font-weight:500;">/ ${escapeHtml(p.unidad)}</span>
            </td>
            <td class="num" style="text-align:right; font-weight:700;">${fmtStock(p.stock)}</td>
            <td>
              <span class="status-pill ${isActive ? 'status-on' : 'status-off'}">
                ${isActive ? '● Activo' : '● Inactivo'}
              </span>
            </td>
            <td>
              <div class="row-actions">
                <button class="btn btn-sm" type="button" data-edit-id="${p.id}">Editar</button>
                <button class="btn btn-sm" type="button" data-toggle-id="${p.id}">${isActive ? 'Desactivar' : 'Activar'}</button>
                <button class="btn btn-sm btn-danger-soft" type="button" data-delete-id="${p.id}">Eliminar</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function openModal(product = null) {
    populateSelects();
    document.getElementById('productModalTitle').textContent = product ? 'Editar producto' : 'Nuevo producto';
    document.getElementById('productId').value = product ? product.id : '';
    document.getElementById('productNombre').value = product ? product.nombre : '';
    document.getElementById('productSku').value = product ? product.sku : '';
    document.getElementById('productCategoria').value = product ? product.categoria : (state.categories[0]?.nombre || 'General');
    document.getElementById('productUnidad').value = product ? product.unidad : (state.units[0]?.abreviatura || 'und');
    document.getElementById('productPrecio').value = product ? toNum(product.precio, 0).toFixed(2) : '0.00';
    document.getElementById('productCosto').value = product ? toNum(product.costo, 0).toFixed(2) : '0.00';
    document.getElementById('productStock').value = product ? fmtStock(product.stock) : '0';
    document.getElementById('productActivo').checked = product ? product.activo === 1 : true;
    document.getElementById('productModal').classList.add('is-open');
    document.getElementById('productNombre').focus();
  }

  function closeModal() {
    document.getElementById('productModal').classList.remove('is-open');
  }

  async function refresh() {
    await loadData();
    populateSelects();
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

    document.getElementById('btnNewProduct')?.addEventListener('click', () => openModal(null));
    document.getElementById('btnCloseProductModal')?.addEventListener('click', closeModal);
    document.getElementById('btnCancelProductModal')?.addEventListener('click', closeModal);

    document.getElementById('txtSearchProduct')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderTable();
    });

    document.getElementById('filterCategory')?.addEventListener('change', (e) => {
      state.categoryFilter = e.target.value;
      renderTable();
    });

    document.getElementById('filterStatus')?.addEventListener('change', (e) => {
      state.statusFilter = e.target.value;
      renderTable();
    });

    document.getElementById('productsTableBody')?.addEventListener('click', (e) => {
      const editBtn = e.target.closest('button[data-edit-id]');
      if (editBtn) {
        const p = state.products.find((x) => String(x.id) === String(editBtn.dataset.editId));
        if (p) openModal(p);
        return;
      }

      const toggleBtn = e.target.closest('button[data-toggle-id]');
      if (toggleBtn) {
        const p = state.products.find((x) => String(x.id) === String(toggleBtn.dataset.toggleId));
        if (p) {
          p.activo = p.activo === 1 ? 0 : 1;
          saveProducts();
          renderKpis();
          renderTable();
        }
        return;
      }

      const delBtn = e.target.closest('button[data-delete-id]');
      if (delBtn) {
        const idStr = String(delBtn.dataset.deleteId);
        const p = state.products.find((x) => String(x.id) === idStr);
        if (!p) return;
        if (!confirm(`¿Eliminar el producto "${p.nombre}"?`)) return;
        state.products = state.products.filter((x) => String(x.id) !== idStr);
        saveProducts();
        renderKpis();
        renderTable();
      }
    });

    document.getElementById('productForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const idVal = document.getElementById('productId').value;
      const nombre = document.getElementById('productNombre').value.trim();
      const sku = document.getElementById('productSku').value.trim().toUpperCase();
      const categoria = document.getElementById('productCategoria').value;
      const unidad = document.getElementById('productUnidad').value;
      const precio = toNum(document.getElementById('productPrecio').value, 0);
      const costo = toNum(document.getElementById('productCosto').value, 0);
      const stock = toNum(document.getElementById('productStock').value, 0);
      const activo = document.getElementById('productActivo').checked ? 1 : 0;

      if (!nombre) return;

      if (idVal) {
        const idx = state.products.findIndex((x) => String(x.id) === String(idVal));
        if (idx !== -1) {
          state.products[idx] = {
            ...state.products[idx],
            nombre,
            sku,
            categoria,
            unidad,
            precio,
            costo,
            stock,
            activo
          };
        }
      } else {
        const nextId = state.products.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
        state.products.push({
          id: nextId,
          nombre,
          sku,
          categoria,
          unidad,
          precio,
          costo,
          stock,
          activo
        });
      }

      saveProducts();
      closeModal();
      renderKpis();
      renderTable();
    });

    refresh().catch((err) => console.error('Error cargando productos:', err));
  });
})();