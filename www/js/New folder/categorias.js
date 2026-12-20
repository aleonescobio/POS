/**
 * /js/categorias.js
 * Administración de categorías del POS con comisión (% o $) y bandera sinComision,
 * además de helper global `window.calcularComisionVenta` para el cierre de turno
 * (prioridad: producto -> categoría -> comisión genérica, respetando sinComision).
 * Persiste en pos_sqlite_fallback_v1.categorias.
 */
(() => {
  const DEFAULT_CATEGORIES = [
    { id: 1, codigo: 'LIQ', nombre: 'Liquidos', descripcion: '', sinComision: 0, comisionTipo: 'PCT', comisionValor: 3, activo: 1 },
    { id: 2, codigo: 'BEB', nombre: 'Bebidas', descripcion: '', sinComision: 0, comisionTipo: 'PCT', comisionValor: 5, activo: 1 },
    { id: 3, codigo: 'MER', nombre: 'Mercado', descripcion: '', sinComision: 0, comisionTipo: '', comisionValor: 0, activo: 1 },
    { id: 4, codigo: 'ASE', nombre: 'Aseo', descripcion: '', sinComision: 1, comisionTipo: '', comisionValor: 0, activo: 1 },
    { id: 5, codigo: 'CON', nombre: 'Confituras', descripcion: '', sinComision: 0, comisionTipo: 'MONTO', comisionValor: 0.25, activo: 1 },
    { id: 6, codigo: 'CNG', nombre: 'Congelados', descripcion: '', sinComision: 0, comisionTipo: 'PCT', comisionValor: 4, activo: 1 }
  ];

  const state = {
    categories: [],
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

  function readStore() {
    const raw = localStorage.getItem('pos_sqlite_fallback_v1');
    return raw ? JSON.parse(raw) : {};
  }

  function writeStore(store) {
    localStorage.setItem('pos_sqlite_fallback_v1', JSON.stringify(store));
  }

  /**
   * Calcula la comisión de un ítem vendido al cierre de turno:
   * 1. Si producto.sinComision o categoria.sinComision está activo -> 0 (no da comisión).
   * 2. Si el producto tiene comisión propia (tipo + valor > 0) -> usa la del producto.
   * 3. Si no, si la categoría tiene comisión propia (tipo + valor > 0) -> usa la de la categoría.
   * 4. Si no, usa la comisión genérica (config/settings: { tipo: 'PCT'|'MONTO', valor }).
   */
  function calcularComisionVenta(itemVenta, contexto = {}) {
    const cantidad = toNum(itemVenta?.cantidad, 1);
    const subtotal = toNum(itemVenta?.subtotal ?? (toNum(itemVenta?.precio, 0) * cantidad), 0);

    const producto = contexto.producto || itemVenta?.producto || null;
    const categorias = Array.isArray(contexto.categorias) ? contexto.categorias : state.categories;
    const catName = producto?.categoria ?? itemVenta?.categoria ?? '';
    const categoria =
      contexto.categoria ||
      categorias.find((c) => String(c.nombre || '').trim().toLowerCase() === String(catName || '').trim().toLowerCase()) ||
      null;

    const noCommProd = Boolean(producto && (Number(producto.sinComision) === 1 || producto.sinComision === true));
    const noCommCat = Boolean(categoria && (Number(categoria.sinComision) === 1 || categoria.sinComision === true));
    if (noCommProd || noCommCat) {
      return { comision: 0, origen: 'SIN_COMISION', tipo: '', valor: 0 };
    }

    const prodTipo = normalizeCommTipo(producto?.comisionTipo);
    const prodVal = toNum(producto?.comisionValor, 0);
    if (prodTipo && prodVal > 0) {
      const comision = prodTipo === 'PCT' ? (subtotal * prodVal) / 100 : prodVal * cantidad;
      return { comision, origen: 'PRODUCTO', tipo: prodTipo, valor: prodVal };
    }

    const catTipo = normalizeCommTipo(categoria?.comisionTipo);
    const catVal = toNum(categoria?.comisionValor, 0);
    if (catTipo && catVal > 0) {
      const comision = catTipo === 'PCT' ? (subtotal * catVal) / 100 : catVal * cantidad;
      return { comision, origen: 'CATEGORIA', tipo: catTipo, valor: catVal };
    }

    const store = readStore();
    const cfg = store.config_comision || store.config || {};
    const genTipo = normalizeCommTipo(contexto.comisionGenericaTipo ?? cfg.comisionGenericaTipo ?? cfg.comisionTipo);
    const genVal = toNum(contexto.comisionGenericaValor ?? cfg.comisionGenericaValor ?? cfg.comisionValor, 0);
    if (genTipo && genVal > 0) {
      const comision = genTipo === 'PCT' ? (subtotal * genVal) / 100 : genVal * cantidad;
      return { comision, origen: 'GENERICA', tipo: genTipo, valor: genVal };
    }

    return { comision: 0, origen: 'NINGUNA', tipo: '', valor: 0 };
  }

  window.calcularComisionVenta = calcularComisionVenta;

  async function loadData() {
    if (window.SqliteDb && typeof SqliteDb.init === 'function') {
      try {
        await SqliteDb.init();
      } catch (_) {}
    }

    const store = readStore();

    if (!Array.isArray(store.categorias) || store.categorias.length === 0) {
      store.categorias = DEFAULT_CATEGORIES.slice();
      writeStore(store);
    }

    state.categories = store.categorias.map((c, idx) => {
      const tipo = normalizeCommTipo(c.comisionTipo);
      const val = toNum(c.comisionValor, 0);
      const sinComision = Number(c.sinComision) === 1 || c.sinComision === true ? 1 : 0;
      return {
        id: c.id ?? idx + 1,
        codigo: c.codigo || '',
        nombre: c.nombre || `Categoría ${idx + 1}`,
        descripcion: c.descripcion || '',
        sinComision,
        comisionTipo: sinComision ? '' : tipo,
        comisionValor: sinComision ? 0 : val,
        activo: Number(c.activo) === 0 ? 0 : 1
      };
    });

    state.products = Array.isArray(store.productos) ? store.productos : [];
  }

  function saveCategories(oldNameToNewName = null) {
    const store = readStore();
    store.categorias = state.categories.slice();

    if (oldNameToNewName && Array.isArray(store.productos)) {
      store.productos = store.productos.map((p) => {
        const nextCat = oldNameToNewName.get(String(p.categoria ?? ''));
        if (nextCat) return { ...p, categoria: nextCat };
        return p;
      });
      state.products = store.productos.slice();
    }

    writeStore(store);
  }

  function countProductsInCategory(catName) {
    const target = String(catName || '').trim().toLowerCase();
    return state.products.filter((p) => String(p.categoria || '').trim().toLowerCase() === target).length;
  }

  function getFilteredCategories() {
    const q = state.search.trim().toLowerCase();
    return state.categories.filter((c) => {
      if (state.statusFilter !== 'ALL' && String(c.activo) !== state.statusFilter) return false;
      if (q) {
        const hay = `${c.nombre} ${c.codigo} ${c.descripcion}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderKpis() {
    const total = state.categories.length;
    const active = state.categories.filter((c) => c.activo === 1).length;
    const withComm = state.categories.filter(
      (c) => c.sinComision !== 1 && normalizeCommTipo(c.comisionTipo) && toNum(c.comisionValor, 0) > 0
    ).length;
    const noComm = state.categories.filter((c) => c.sinComision === 1).length;

    document.getElementById('kpiTotalCategories').textContent = total;
    document.getElementById('kpiActiveCategories').textContent = active;
    document.getElementById('kpiWithComm').textContent = withComm;
    document.getElementById('kpiNoComm').textContent = noComm;
  }

  function renderCommBadge(cat) {
    if (cat.sinComision === 1) {
      return `<span class="pill pill-comm-none">Sin comisión</span>`;
    }
    const tipo = normalizeCommTipo(cat.comisionTipo);
    const val = toNum(cat.comisionValor, 0);
    if (tipo === 'PCT' && val > 0) {
      return `<span class="pill pill-comm-pct num">${val.toFixed(2)}%</span>`;
    }
    if (tipo === 'MONTO' && val > 0) {
      return `<span class="pill pill-comm-amt num">$${val.toFixed(2)}</span>`;
    }
    return `<span class="pill pill-comm-none">Hereda / Genérica</span>`;
  }

  function renderTable() {
    const rows = getFilteredCategories();
    const tbody = document.getElementById('categoriesTableBody');
    const lblCount = document.getElementById('lblResultCount');
    if (lblCount) lblCount.textContent = `${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}`;

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center; padding:1.5rem;">No hay categorías con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((c) => {
        const isActive = c.activo === 1;
        const prodCount = countProductsInCategory(c.nombre);
        const productsUrl = `productos.html?categoria=${encodeURIComponent(c.nombre)}`;

        return `
          <tr>
            <td>
              <div style="font-weight:700;">
                ${escapeHtml(c.nombre)}
                ${c.codigo ? `<span class="muted" style="font-size:0.78rem; font-weight:600;">(${escapeHtml(c.codigo)})</span>` : ''}
              </div>
            </td>
            <td class="muted">${escapeHtml(c.descripcion || '—')}</td>
            <td style="text-align:right;">
              <a class="cat-link num" href="${productsUrl}" title="Ver productos de ${escapeHtml(c.nombre)}">
                ${prodCount} ${prodCount === 1 ? 'producto' : 'productos'} →
              </a>
            </td>
            <td>${renderCommBadge(c)}</td>
            <td>
              <span class="pill ${isActive ? 'pill-on' : 'pill-off'}">
                ${isActive ? '● Activa' : '● Inactiva'}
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

  function syncCommModalState() {
    const noComm = document.getElementById('categorySinComision').checked;
    const tipoSelect = document.getElementById('categoryComisionTipo');
    const valInput = document.getElementById('categoryComisionValor');
    const lblVal = document.getElementById('lblCategoryComisionValor');

    tipoSelect.disabled = noComm;
    valInput.disabled = noComm;

    if (noComm) {
      tipoSelect.value = '';
      valInput.value = '0.00';
      lblVal.textContent = 'Valor de comisión';
      return;
    }

    if (tipoSelect.value === 'PCT') {
      lblVal.textContent = 'Porcentaje de comisión (%)';
    } else if (tipoSelect.value === 'MONTO') {
      lblVal.textContent = 'Monto de comisión ($)';
    } else {
      lblVal.textContent = 'Valor de comisión';
    }
  }

  function openModal(item = null) {
    document.getElementById('categoryModalTitle').textContent = item ? 'Editar categoría' : 'Nueva categoría';
    document.getElementById('categoryId').value = item ? item.id : '';
    document.getElementById('categoryNombre').value = item ? item.nombre : '';
    document.getElementById('categoryCodigo').value = item ? item.codigo : '';
    document.getElementById('categoryDescripcion').value = item ? item.descripcion : '';
    document.getElementById('categorySinComision').checked = item ? item.sinComision === 1 : false;
    document.getElementById('categoryComisionTipo').value = item ? normalizeCommTipo(item.comisionTipo) : '';
    document.getElementById('categoryComisionValor').value = item ? toNum(item.comisionValor, 0).toFixed(2) : '0.00';
    document.getElementById('categoryActivo').checked = item ? item.activo === 1 : true;
    syncCommModalState();
    document.getElementById('categoryModal').classList.add('is-open');
    document.getElementById('categoryNombre').focus();
  }

  function closeModal() {
    document.getElementById('categoryModal').classList.remove('is-open');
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

    document.getElementById('btnNewCategory')?.addEventListener('click', () => openModal(null));
    document.getElementById('btnCloseCategoryModal')?.addEventListener('click', closeModal);
    document.getElementById('btnCancelCategoryModal')?.addEventListener('click', closeModal);

    document.getElementById('categorySinComision')?.addEventListener('change', syncCommModalState);
    document.getElementById('categoryComisionTipo')?.addEventListener('change', syncCommModalState);

    document.getElementById('txtSearchCategory')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderTable();
    });

    document.getElementById('filterStatus')?.addEventListener('change', (e) => {
      state.statusFilter = e.target.value;
      renderTable();
    });

    document.getElementById('categoriesTableBody')?.addEventListener('click', (e) => {
      const editBtn = e.target.closest('button[data-edit-id]');
      if (editBtn) {
        const c = state.categories.find((x) => String(x.id) === String(editBtn.dataset.editId));
        if (c) openModal(c);
        return;
      }

      const toggleBtn = e.target.closest('button[data-toggle-id]');
      if (toggleBtn) {
        const c = state.categories.find((x) => String(x.id) === String(toggleBtn.dataset.toggleId));
        if (c) {
          c.activo = c.activo === 1 ? 0 : 1;
          saveCategories();
          renderKpis();
          renderTable();
        }
        return;
      }

      const delBtn = e.target.closest('button[data-delete-id]');
      if (delBtn) {
        const idStr = String(delBtn.dataset.deleteId);
        const c = state.categories.find((x) => String(x.id) === idStr);
        if (!c) return;
        const linked = countProductsInCategory(c.nombre);
        const msg = linked
          ? `La categoría "${c.nombre}" tiene ${linked} producto(s) asociado(s). ¿Eliminarla de todas formas?`
          : `¿Eliminar la categoría "${c.nombre}"?`;
        if (!confirm(msg)) return;
        state.categories = state.categories.filter((x) => String(x.id) !== idStr);
        saveCategories();
        renderKpis();
        renderTable();
      }
    });

    document.getElementById('categoryForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const idVal = document.getElementById('categoryId').value;
      const nombre = document.getElementById('categoryNombre').value.trim();
      const codigo = document.getElementById('categoryCodigo').value.trim().toUpperCase();
      const descripcion = document.getElementById('categoryDescripcion').value.trim();
      const sinComision = document.getElementById('categorySinComision').checked ? 1 : 0;
      const comisionTipo = sinComision ? '' : normalizeCommTipo(document.getElementById('categoryComisionTipo').value);
      const comisionValor = sinComision || !comisionTipo ? 0 : toNum(document.getElementById('categoryComisionValor').value, 0);
      const activo = document.getElementById('categoryActivo').checked ? 1 : 0;

      if (!nombre) return;

      const renameMap = new Map();

      if (idVal) {
        const idx = state.categories.findIndex((x) => String(x.id) === String(idVal));
        if (idx !== -1) {
          const prevName = state.categories[idx].nombre;
          state.categories[idx] = {
            ...state.categories[idx],
            nombre,
            codigo,
            descripcion,
            sinComision,
            comisionTipo,
            comisionValor,
            activo
          };
          if (prevName && prevName !== nombre) {
            renameMap.set(prevName, nombre);
          }
        }
      } else {
        const nextId = state.categories.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
        state.categories.push({
          id: nextId,
          nombre,
          codigo,
          descripcion,
          sinComision,
          comisionTipo,
          comisionValor,
          activo
        });
      }

      saveCategories(renameMap.size ? renameMap : null);
      closeModal();
      renderKpis();
      renderTable();
    });

    refresh().catch((err) => console.error('Error cargando categorías:', err));
  });
})();