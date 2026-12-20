/**
 * /js/productos.js
 * Administración de productos del POS vía DataService + DemoSeed + ParameterService.
 * Soporta comisiones propias con herencia de 3 niveles: Producto -> Categoría -> parameter.
 */
(() => {
  const state = {
    categories: [],
    units: [],
    products: [],
    genericComm: { tipo: '', valor: 0 },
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

  function normalizeCommTipo(val) {
    const clean = String(val || '').trim().toUpperCase();
    if (clean === 'PCT' || clean === '%' || clean === 'PORCENTAJE') return 'PCT';
    if (clean === 'MONTO' || clean === '$' || clean === 'FIJO' || clean === 'AMOUNT') return 'MONTO';
    return '';
  }

  function fmtMoney(val) {
    return '$' + toNum(val, 0).toFixed(2);
  }

  function fmtStock(val) {
    const n = toNum(val, 0);
    return Number.isInteger(n) ? String(n) : n.toFixed(2);
  }

  function findCategoryByName(catName) {
    const target = String(catName || '').trim().toLowerCase();
    return state.categories.find((c) => String(c.nombre || '').trim().toLowerCase() === target) || null;
  }

  async function loadGenericCommission(store = {}) {
    if (window.ParameterService && typeof window.ParameterService.get === 'function') {
      const tipo = await window.ParameterService.get('COMISION_GENERICA_TIPO', '');
      const valor = await window.ParameterService.get('COMISION_GENERICA_VALOR', 0);
      return { tipo: normalizeCommTipo(tipo), valor: toNum(valor, 0) };
    }
    const params = Array.isArray(store.parameter) ? store.parameter : [];
    const tipoRow = params.find((p) => String(p.variable || '').toUpperCase() === 'COMISION_GENERICA_TIPO');
    const valRow = params.find((p) => String(p.variable || '').toUpperCase() === 'COMISION_GENERICA_VALOR');
    return {
      tipo: normalizeCommTipo(tipoRow?.valor),
      valor: toNum(valRow?.valor, 0)
    };
  }

  /**
   * Resuelve la comisión efectiva de un producto en 3 niveles:
   * 1) Propio (producto)
   * 2) Categoría
   * 3) Parameter (COMISION_GENERICA_TIPO / COMISION_GENERICA_VALOR)
   * Respetando sinComision en producto o categoría.
   */
  function resolveProductCommission(product) {
    const cat = findCategoryByName(product.categoria);
    const prodSin = Number(product.sinComision) === 1 || product.sinComision === true;
    const catSin = Boolean(cat && (Number(cat.sinComision) === 1 || cat.sinComision === true));

    if (prodSin || catSin) {
      return { origen: 'SIN_COMISION', tipo: '', valor: 0, heredada: false };
    }

    const prodTipo = normalizeCommTipo(product.comisionTipo);
    const prodVal = toNum(product.comisionValor, 0);
    if (prodTipo && prodVal > 0) {
      return { origen: 'PRODUCTO', tipo: prodTipo, valor: prodVal, heredada: false };
    }

    const catTipo = normalizeCommTipo(cat?.comisionTipo);
    const catVal = toNum(cat?.comisionValor, 0);
    if (catTipo && catVal > 0) {
      return { origen: 'CATEGORIA', tipo: catTipo, valor: catVal, heredada: true };
    }

    const genTipo = normalizeCommTipo(state.genericComm?.tipo);
    const genVal = toNum(state.genericComm?.valor, 0);
    if (genTipo && genVal > 0) {
      return { origen: 'PARAMETER', tipo: genTipo, valor: genVal, heredada: true };
    }

    return { origen: 'NINGUNA', tipo: '', valor: 0, heredada: false };
  }

  async function loadData() {
    if (window.DemoSeed?.seedIfEmpty) {
      await DemoSeed.seedIfEmpty(['categorias', 'unidades', 'productos', 'parameter']);
    }

    const store = window.DataService ? await DataService.getStore() : {};
    const rawCats = window.DataService ? await DataService.getCollection('categorias') : [];
    state.categories = rawCats.map((c, i) => ({
      id: c.id ?? i + 1,
      nombre: c.nombre || `Categoría ${i + 1}`,
      sinComision: Number(c.sinComision) === 1 || c.sinComision === true ? 1 : 0,
      comisionTipo: normalizeCommTipo(c.comisionTipo),
      comisionValor: toNum(c.comisionValor, 0),
      activo: Number(c.activo) === 0 ? 0 : 1
    }));

    const rawUnits = window.DataService ? await DataService.getCollection('unidades') : [];
    state.units = rawUnits.map((u, i) => ({
      id: u.id ?? i + 1,
      nombre: u.nombre || `Unidad ${i + 1}`,
      abreviatura: u.abreviatura || u.nombre || 'und',
      activo: Number(u.activo) === 0 ? 0 : 1
    }));

    state.genericComm = await loadGenericCommission(store);

    const rawProds = window.DataService ? await DataService.getCollection('productos') : [];
    state.products = rawProds.map((p, idx) => {
      const sinComision = Number(p.sinComision) === 1 || p.sinComision === true ? 1 : 0;
      const comisionTipo = sinComision ? '' : normalizeCommTipo(p.comisionTipo);
      const comisionValor = sinComision || !comisionTipo ? 0 : toNum(p.comisionValor, 0);
      return {
        id: p.id ?? idx + 1,
        sku: p.sku || p.codigo || '',
        nombre: p.nombre || '',
        categoria: p.categoria || state.categories[0]?.nombre || 'General',
        unidad: p.unidad || state.units[0]?.abreviatura || 'und',
        precio: toNum(p.precio ?? p.precioVenta, 0),
        costo: toNum(p.costo ?? p.precioCosto, 0),
        stock: toNum(p.stock ?? p.existencia, 0),
        sinComision,
        comisionTipo,
        comisionValor,
        activo: Number(p.activo) === 0 ? 0 : 1
      };
    });
  }

  async function saveProducts() {
    if (!window.DataService) return;
    await DataService.saveCollection('productos', state.products);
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
      modalCat.innerHTML = catNames.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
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
    const totalStock = state.products.reduce((acc, p) => acc + toNum(p.stock, 0), 0);
    const invValue = state.products.reduce((acc, p) => acc + toNum(p.stock, 0) * toNum(p.costo, 0), 0);
    const ownCommCount = state.products.filter(
      (p) => p.sinComision !== 1 && normalizeCommTipo(p.comisionTipo) && toNum(p.comisionValor, 0) > 0
    ).length;

    document.getElementById('kpiTotalProducts').textContent = state.products.length;
    document.getElementById('kpiActiveProducts').textContent = state.products.filter((p) => p.activo === 1).length;
    document.getElementById('kpiTotalStock').textContent = fmtStock(totalStock);
    document.getElementById('kpiInventoryValue').textContent = fmtMoney(invValue);

    const ownEl = document.getElementById('kpiOwnCommProducts');
    if (ownEl) ownEl.textContent = ownCommCount;
  }

  function renderCommBadge(product) {
    const res = resolveProductCommission(product);
    if (res.origen === 'SIN_COMISION') {
      return `<span class="pill pill-comm-none" title="Bloqueado por sinComision">Sin comisión</span>`;
    }
    if (res.origen === 'NINGUNA') {
      return `<span class="pill pill-comm-none">0.00</span>`;
    }
    const label = res.tipo === 'PCT' ? `${res.valor.toFixed(2)}%` : `$${res.valor.toFixed(2)}`;
    const tag = res.heredada ? ` · ${res.origen}` : ' · Propia';
    const cls = res.tipo === 'PCT' ? 'pill-comm-pct' : 'pill-comm-amt';
    return `<span class="pill ${cls} num" title="Origen: ${escapeHtml(res.origen)}">${escapeHtml(label + tag)}</span>`;
  }

  function renderTable() {
    const rows = getFilteredProducts();
    const tbody = document.getElementById('productsTableBody');
    const lblCount = document.getElementById('lblResultCount');
    if (lblCount) lblCount.textContent = `${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}`;

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="muted" style="text-align:center; padding:1.5rem;">No se encontraron productos con ese filtro.</td></tr>`;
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
            <td>${renderCommBadge(p)}</td>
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

  function syncCommModalState() {
    const noCommEl = document.getElementById('productSinComision');
    const tipoEl = document.getElementById('productComisionTipo');
    const valEl = document.getElementById('productComisionValor');
    const lblVal = document.getElementById('lblProductComisionValor');
    if (!noCommEl || !tipoEl || !valEl) return;

    const noComm = noCommEl.checked;
    tipoEl.disabled = noComm;
    valEl.disabled = noComm;

    if (noComm) {
      tipoEl.value = '';
      valEl.value = '0.00';
      if (lblVal) lblVal.textContent = 'Valor de comisión';
      return;
    }

    if (lblVal) {
      lblVal.textContent =
        tipoEl.value === 'PCT'
          ? 'Porcentaje de comisión (%)'
          : tipoEl.value === 'MONTO'
            ? 'Monto de comisión ($)'
            : 'Valor de comisión (vacío = hereda)';
    }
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

    const sinComEl = document.getElementById('productSinComision');
    const tipoEl = document.getElementById('productComisionTipo');
    const valEl = document.getElementById('productComisionValor');
    if (sinComEl) sinComEl.checked = product ? product.sinComision === 1 : false;
    if (tipoEl) tipoEl.value = product ? normalizeCommTipo(product.comisionTipo) : '';
    if (valEl) valEl.value = product ? toNum(product.comisionValor, 0).toFixed(2) : '0.00';

    document.getElementById('productActivo').checked = product ? product.activo === 1 : true;
    syncCommModalState();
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

    document.getElementById('btnRefresh')?.addEventListener('click', () => refresh().catch(console.error));
    document.getElementById('btnNewProduct')?.addEventListener('click', () => openModal(null));
    document.getElementById('btnCloseProductModal')?.addEventListener('click', closeModal);
    document.getElementById('btnCancelProductModal')?.addEventListener('click', closeModal);

    document.getElementById('productSinComision')?.addEventListener('change', syncCommModalState);
    document.getElementById('productComisionTipo')?.addEventListener('change', syncCommModalState);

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

    document.getElementById('productsTableBody')?.addEventListener('click', async (e) => {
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
          await saveProducts();
          renderKpis();
          renderTable();
        }
        return;
      }

      const delBtn = e.target.closest('button[data-delete-id]');
      if (delBtn) {
        const idStr = String(delBtn.dataset.deleteId);
        const p = state.products.find((x) => String(x.id) === idStr);
        if (!p || !confirm(`¿Eliminar el producto "${p.nombre}"?`)) return;
        state.products = state.products.filter((x) => String(x.id) !== idStr);
        await saveProducts();
        renderKpis();
        renderTable();
      }
    });

    document.getElementById('productForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const idVal = document.getElementById('productId').value;
      const nombre = document.getElementById('productNombre').value.trim();
      const sku = document.getElementById('productSku').value.trim().toUpperCase();
      const categoria = document.getElementById('productCategoria').value;
      const unidad = document.getElementById('productUnidad').value;
      const precio = toNum(document.getElementById('productPrecio').value, 0);
      const costo = toNum(document.getElementById('productCosto').value, 0);
      const stock = toNum(document.getElementById('productStock').value, 0);

      const sinComision = document.getElementById('productSinComision')?.checked ? 1 : 0;
      const rawTipo = sinComision ? '' : normalizeCommTipo(document.getElementById('productComisionTipo')?.value);
      const rawVal = sinComision ? 0 : toNum(document.getElementById('productComisionValor')?.value, 0);
      const comisionTipo = rawTipo && rawVal > 0 ? rawTipo : '';
      const comisionValor = comisionTipo ? rawVal : 0;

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
            sinComision,
            comisionTipo,
            comisionValor,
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
          sinComision,
          comisionTipo,
          comisionValor,
          activo
        });
      }

      await saveProducts();
      closeModal();
      renderKpis();
      renderTable();
    });

    refresh().catch((err) => console.error('Error cargando productos:', err));
  });
})();